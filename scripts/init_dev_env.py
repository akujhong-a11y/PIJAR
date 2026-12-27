"""Create the ignored local development environment with unique credentials."""

from base64 import urlsafe_b64encode
from pathlib import Path
from secrets import token_bytes, token_urlsafe

ROOT = Path(__file__).resolve().parents[1]
TEST_SECRET_KEYS = ("POSTGRES_TEST_ADMIN_PASSWORD", "POSTGRES_TEST_PASSWORD")
DRIVE_KEY = "GOOGLE_DRIVE_ENCRYPTION_KEY"
DRIVE_SETTINGS = (
    "GOOGLE_DRIVE_API_KEY",
    "GOOGLE_DRIVE_CLIENT_ID",
    "GOOGLE_DRIVE_CLIENT_SECRET",
    "GOOGLE_DRIVE_REDIRECT_URI",
    "GOOGLE_DRIVE_PICKER_API_KEY",
    "GOOGLE_DRIVE_PROJECT_NUMBER",
)
SECRET_KEYS = (
    "POSTGRES_ADMIN_PASSWORD",
    "POSTGRES_PASSWORD",
    *TEST_SECRET_KEYS,
    "REDIS_PASSWORD",
    "MINIO_ROOT_PASSWORD",
    "S3_SECRET_KEY",
)


def drive_key() -> str:
    return urlsafe_b64encode(token_bytes(32)).decode("ascii")


def complete_existing_env(path: Path) -> None:
    with path.open("r+", encoding="utf-8", newline="") as env:
        content = env.read()
        lines = content.splitlines(keepends=True)
        settings = {
            line.partition("=")[0].strip(): (index, line.partition("=")[2].strip())
            for index, line in enumerate(lines)
            if "=" in line and not line.lstrip().startswith("#")
        }
        added = {key: token_urlsafe(32) for key in TEST_SECRET_KEYS if key not in settings}
        added.update({key: "" for key in DRIVE_SETTINGS if key not in settings})
        existing = settings.get(DRIVE_KEY)
        if existing is None:
            added[DRIVE_KEY] = drive_key()
        elif existing[1] in {"", '""', "''"} or existing[1].startswith("#"):
            index = existing[0]
            line = lines[index]
            lines[index] = f"{DRIVE_KEY}={drive_key()}" + line[len(line.rstrip("\r\n")):]
        updated = "".join(lines)
        if not added and updated == content:
            print("Existing .env kept")
            return
        if added and updated and not updated.endswith(("\r", "\n")):
            updated += "\n"
        env.seek(0)
        env.write(updated + "".join(f"{key}={value}\n" for key, value in added.items()))
        env.truncate()
    print("Completed missing local PostgreSQL test and Google Drive settings")


def main():
    lines = (ROOT / ".env.example").read_text(encoding="utf-8").splitlines()
    for key in SECRET_KEYS:
        lines[lines.index(f"{key}=")] = f"{key}={token_urlsafe(32)}"
    lines[lines.index(f"{DRIVE_KEY}=")] = f"{DRIVE_KEY}={drive_key()}"
    try:
        with (ROOT / ".env").open("x", encoding="utf-8", newline="\n") as env:
            env.write("\n".join(lines) + "\n")
    except FileExistsError:
        complete_existing_env(ROOT / ".env")
    else:
        print("Created .env with local development credentials")


if __name__ == "__main__":
    main()
