"""Create the ignored local development environment with unique credentials."""

from pathlib import Path
from secrets import token_urlsafe

ROOT = Path(__file__).resolve().parents[1]
SECRET_KEYS = (
    "POSTGRES_ADMIN_PASSWORD",
    "POSTGRES_PASSWORD",
    "REDIS_PASSWORD",
    "MINIO_ROOT_PASSWORD",
    "S3_SECRET_KEY",
)


def main():
    lines = (ROOT / ".env.example").read_text(encoding="utf-8").splitlines()
    for key in SECRET_KEYS:
        lines[lines.index(f"{key}=")] = f"{key}={token_urlsafe(32)}"
    try:
        with (ROOT / ".env").open("x", encoding="utf-8", newline="\n") as env:
            env.write("\n".join(lines) + "\n")
    except FileExistsError:
        print("Existing .env kept")
    else:
        print("Created .env with local development credentials")


if __name__ == "__main__":
    main()
