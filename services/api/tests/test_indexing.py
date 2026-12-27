from dataclasses import replace
from hashlib import sha256
from io import BytesIO
import json

import pytest
from PIL import Image

from app.indexing.registry import Binding, RegistryError, load_verified_registry
from app.indexing.worker import Input, evaluate
from integration.indexing_fixtures import SyntheticDetector, SyntheticEmbedder, synthetic_release


def test_registry_requires_approval_and_exact_local_artifact(tmp_path):
    manifest = tmp_path / "manifest.json"
    cache = tmp_path / "cache"
    release = synthetic_release()
    document = {"schema_version": 1, "approval_status": "pending", "artifacts": []}
    manifest.write_text(json.dumps(document))
    assert load_verified_registry(manifest, cache) == {}
    document.update(approval_status="approved", artifacts=[release.model_dump()])
    manifest.write_text(json.dumps(document))
    with pytest.raises(RegistryError):
        load_verified_registry(manifest, cache)
    cache.mkdir()
    for artifact in release.artifacts:
        (cache / artifact.file).write_bytes(artifact.role.encode())
    verified = load_verified_registry(manifest, cache)[("synthetic-test", "1")]
    assert verified.release.fingerprint == release.fingerprint
    (cache / release.artifacts[0].file).write_bytes(b"corrupt!")
    with pytest.raises(RegistryError, match="checksum"):
        load_verified_registry(manifest, cache)
    document["artifacts"][0]["artifacts"][0]["file"] = "../detector.test"
    manifest.write_text(json.dumps(document))
    with pytest.raises(RegistryError, match="unsafe"):
        load_verified_registry(manifest, cache)


@pytest.mark.parametrize(("count", "vector", "state", "failure"), [
    (1, (3, 4), "succeeded", None),
    (0, (), "skipped", "no_face"),
    (2, (), "skipped", "ambiguous_crop"),
    (1, (1,), "failed", "invalid_embedding"),
    (1, (float("inf"), 1), "failed", "invalid_embedding"),
    (1, (0, 0), "failed", "invalid_embedding"),
])
def test_bounded_synthetic_results(count, vector, state, failure):
    content = BytesIO()
    with Image.new("RGB", (24, 16), "orange") as image:
        image.save(content, format="PNG")
    raw = content.getvalue()

    class Storage:
        def open(self, key):
            assert key == "fixture/original"
            return BytesIO(raw)

    data = Input("fixture/", sha256(raw).hexdigest(), "image/png", (0, 0, 5000, 10000))
    binding = Binding(synthetic_release(dimension=2), SyntheticDetector(count), SyntheticEmbedder(vector))
    result = evaluate(Storage(), data, binding)
    assert (result.state, result.failure) == (state, failure)
    assert result.vector == (pytest.approx([0.6, 0.8]) if state == "succeeded" else None)
    changed = replace(data, sha256="0" * 64)
    assert evaluate(Storage(), changed, binding).failure == "invalid_photo"
    raw = raw[:20]
    assert evaluate(Storage(), replace(data, sha256=sha256(raw).hexdigest()), binding).failure == "invalid_photo"
