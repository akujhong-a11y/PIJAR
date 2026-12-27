from collections.abc import Sequence
from dataclasses import dataclass
from hashlib import file_digest, sha256
from pathlib import Path
from typing import Annotated, Literal, Protocol

from PIL import Image
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError, model_validator

ModelName = Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$")]
Digest = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{64}$")]
MAX_DIMENSION = 16_000


class RegistryError(ValueError):
    pass


class Artifact(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["detector", "embedder"]
    file: str = Field(min_length=1, max_length=240)
    bytes: int = Field(gt=0, strict=True)
    sha256: Digest
    rights_evidence: str = Field(min_length=1)


class Release(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: ModelName
    version: ModelName
    preprocessing: ModelName
    dimension: int = Field(ge=1, le=MAX_DIMENSION, strict=True)
    approval_status: Literal["approved"]
    approval_reference: str = Field(min_length=1)
    artifacts: tuple[Artifact, Artifact]

    @model_validator(mode="after")
    def roles(self):
        if {artifact.role for artifact in self.artifacts} != {"detector", "embedder"}:
            raise ValueError("a release requires a detector and an embedder")
        return self

    @property
    def fingerprint(self) -> str:
        return sha256(self.model_dump_json().encode()).hexdigest()


class Manifest(BaseModel):
    schema_version: Literal[1]
    approval_status: Literal["pending", "approved", "rejected"]
    artifacts: list[Release]


@dataclass(frozen=True)
class VerifiedRelease:
    release: Release
    detector_path: Path
    embedder_path: Path


def validate_artifact(root: Path, artifact: Artifact) -> Path:
    parts = artifact.file.split("/")
    if any(part in {"", ".", ".."} or "\\" in part or ":" in part for part in parts):
        raise RegistryError("unsafe artifact path")
    path = root
    for part in parts:
        path = path / part
        if path.is_symlink():
            raise RegistryError("unsafe artifact path")
    try:
        path = path.resolve(strict=True)
        if not path.is_relative_to(root) or not path.is_file() or path.stat().st_size != artifact.bytes:
            raise RegistryError("artifact missing or size mismatch")
        with path.open("rb") as stream:
            if file_digest(stream, "sha256").hexdigest() != artifact.sha256:
                raise RegistryError("artifact checksum mismatch")
    except OSError:
        raise RegistryError("artifact unavailable") from None
    return path


def load_verified_registry(manifest: Path, cache: Path) -> dict[tuple[str, str], VerifiedRelease]:
    try:
        content = Manifest.model_validate_json(manifest.read_bytes())
    except (OSError, ValidationError):
        raise RegistryError("invalid model manifest") from None
    if content.approval_status != "approved":
        return {}
    root = cache.resolve()
    registry = {}
    for release in content.artifacts:
        key = (release.id, release.version)
        if key in registry:
            raise RegistryError("duplicate approved model version")
        paths = {artifact.role: validate_artifact(root, artifact) for artifact in release.artifacts}
        registry[key] = VerifiedRelease(release, paths["detector"], paths["embedder"])
    return registry


@dataclass(frozen=True)
class Detection:
    box: tuple[int, int, int, int]
    landmarks: tuple[tuple[float, float], ...] = ()


class Detector(Protocol):
    def detect(self, crop: Image.Image) -> Sequence[Detection]: ...


class Embedder(Protocol):
    def embed(self, crop: Image.Image, detection: Detection) -> Sequence[float]: ...


@dataclass(frozen=True)
class Binding:
    release: Release
    detector: Detector
    embedder: Embedder
