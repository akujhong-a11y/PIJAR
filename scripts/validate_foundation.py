"""Phase 00 static checks only; no network or dependencies."""
from pathlib import Path
import json
import re
import sys
ROOT = Path(__file__).resolve().parents[1]
REQUIRED = """
AGENTS.md README.md PROMPT.md TASKS.md PROGRESS.md CHANGELOG.md SECURITY.md
CONTRIBUTING.md .env.example .gitignore .editorconfig
docs/MASTER_BLUEPRINT.md docs/PRD.md docs/ROADMAP.md docs/ARCHITECTURE.md
docs/DATABASE.md docs/API_SPEC.md docs/AI_PIPELINE.md docs/MODEL_LICENSES.md
docs/DATASET_GUIDE.md docs/DESIGN_SYSTEM.md docs/UI_UX_GUIDELINES.md
docs/AUTH_RBAC.md docs/GOOGLE_INTEGRATION.md docs/PRIVACY.md docs/THREAT_MODEL.md
docs/TESTING.md docs/DEPLOYMENT.md docs/adr/README.md
docs/adr/0001-web-first.md docs/adr/0002-data.md docs/adr/0003-ai-privacy.md
docs/adr/0004-google.md docs/adr/0005-phase-workflow.md
models/manifest.json datasets/README.md models/README.md scripts/validate_foundation.py
""".split()
DIRS = """
.github/workflows
apps/mobile/android
apps/mobile/ios
apps/mobile/lib/core
apps/mobile/lib/features
apps/mobile/lib/shared
apps/mobile/test
apps/web/public
apps/web/src/app/(auth)
apps/web/src/app/(public)
apps/web/src/app/admin
apps/web/src/app/client
apps/web/src/app/superadmin
apps/web/src/components
apps/web/src/features
apps/web/src/hooks
apps/web/src/lib
apps/web/src/services
apps/web/src/styles
apps/web/src/types
apps/web/tests
datasets/evaluation
datasets/processed
datasets/raw
infrastructure/database
infrastructure/deployment
infrastructure/docker
infrastructure/monitoring
infrastructure/nginx
packages/config
packages/contracts
packages/ui
services/ai-worker/tests
services/ai-worker/worker/detection
services/ai-worker/worker/embedding
services/ai-worker/worker/evaluation
services/ai-worker/worker/indexing
services/ai-worker/worker/preprocessing
services/ai-worker/worker/similarity
services/ai-worker/worker/tasks
services/api/alembic
services/api/app/api
services/api/app/core
services/api/app/models
services/api/app/repositories
services/api/app/schemas
services/api/app/security
services/api/app/services
services/api/tests
tests/e2e
tests/integration
tests/performance
tests/security
""".split()
errors = []
def check(condition, message):
    if not condition:
        errors.append(message)
def read(name):
    path = ROOT / name
    return path.read_text(encoding="utf-8") if path.is_file() else ""
for name in REQUIRED:
    file = ROOT / name
    check(file.is_file() and file.stat().st_size > 0, f"Missing or empty: {name}")
for name in DIRS:
    check((ROOT / name / ".gitkeep").is_file(), f"Missing placeholder: {name}")
roadmap = read("docs/ROADMAP.md")
tasks = read("TASKS.md")
pattern = r"^## Phase (\d{2}) — (.+)$"
phases = re.findall(pattern, roadmap, re.M)
check([n for n, _ in phases] == [f"{i:02d}" for i in range(18)], "Roadmap phase count/order")
check(re.findall(pattern, tasks, re.M) == phases, "Task and roadmap phase names differ")
for section in re.split(pattern, roadmap, flags=re.M)[3::3]:
    check(all(label in section for label in ("**Scope:**", "**Acceptance criteria:**", "**Verification:**", "**Gate:**")), "Incomplete phase gate")
check("Phase 00" in read("PROMPT.md") and "Phase 01" in read("PROMPT.md"), "Missing phase boundary")
for md in ROOT.rglob("*.md"):
    if ".git" in md.parts:
        continue
    for target in re.findall(r"\]\(([^)]+)\)", md.read_text(encoding="utf-8")):
        if not target.startswith(("https://", "http://", "#", "mailto:")):
            check((md.parent / target.split("#", 1)[0]).exists(), f"Broken link: {md.relative_to(ROOT)} -> {target}")
for line in read(".env.example").splitlines():
    if "=" in line and not line.startswith("#"):
        key, value = line.split("=", 1)
        if any(word in key for word in ("SECRET", "PASSWORD", "ACCESS_KEY", "CLIENT_ID", "DATABASE_URL", "REDIS_URL")):
            check(not value, f"Credential field must be blank: {key}")
try:
    manifest = json.loads(read("models/manifest.json"))
    check(manifest.get("artifacts") == [] and manifest.get("approval_status") == "pending", "Model manifest must be empty and pending")
except ValueError:
    errors.append("Invalid model manifest")
for directory, allowed in (("datasets", (".gitkeep", "README.md")), ("models", ("README.md", "manifest.json"))):
    for path in (ROOT / directory).rglob("*"):
        if path.is_file():
            check(path.name in allowed, f"Unexpected private data/model: {path.relative_to(ROOT)}")
for path in ROOT.rglob("*"):
    if path.is_file() and ".git" not in path.parts:
        check(path.name == ".env.example" or not path.name.startswith(".env"), f"Local env file: {path.relative_to(ROOT)}")
        check(path.suffix.lower() not in (".onnx",".pt",".pth",".safetensors",".pem",".key",".p12",".jks",".jpg",".jpeg",".png",".webp",".zip",".heic"), f"Unexpected binary/private file: {path.relative_to(ROOT)}")
for name in ("docker-compose.yml", "docker-compose.dev.yml", "docker-compose.prod.yml", "apps/web/package.json", "apps/mobile/pubspec.yaml", "services/api/app/main.py"):
    check(not (ROOT / name).exists(), f"Phase 01+ implementation: {name}")
if errors:
    print("FAIL — Phase 00 structural validation")
    for error in errors:
        print("-", error)
    sys.exit(1)
print(f"PASS — {len(REQUIRED)} required files, {len(DIRS)} directory placeholders, 18 consistent phase gates; Markdown links, empty model manifest, dataset and credential checks.")
print("NOT RUN — local environment audit, runtime, AI accuracy, Google integration, deployment.")
