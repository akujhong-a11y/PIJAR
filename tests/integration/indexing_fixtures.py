"""Artificial providers and metadata shared by isolated tests."""

from hashlib import sha256

from app.indexing.registry import Detection, Release


def synthetic_release(version="1", dimension=3):
    return Release.model_validate({
        "id": "synthetic-test", "version": version, "dimension": dimension,
        "preprocessing": "synthetic-crop", "approval_status": "approved",
        "approval_reference": "isolated test fixtures only",
        "artifacts": [{
            "role": role, "file": role + ".test", "bytes": len(role),
            "sha256": sha256(role.encode()).hexdigest(), "rights_evidence": "generated fixture",
        } for role in ("detector", "embedder")],
    })


class SyntheticDetector:
    def __init__(self, count=1):
        self.count = count

    def detect(self, crop):
        assert crop.mode == "RGB"
        return [Detection((0, 0, crop.width, crop.height))] * self.count


class SyntheticEmbedder:
    def __init__(self, vector=(3, 4, 0)):
        self.vector = vector

    def embed(self, crop, detection):
        return self.vector
