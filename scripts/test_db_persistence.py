"""Write and verify one synthetic row across a disposable PostgreSQL restart."""

from pathlib import Path
import subprocess
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
COMPOSE = ["docker", "compose", "--profile", "test"]


def compose(*arguments, **options):
    return subprocess.run([*COMPOSE, *arguments], cwd=ROOT, check=True, text=True, **options)


def query(sql: str) -> str:
    result = compose(
        "exec", "-T", "postgres-test", "sh", "-ec",
        'exec psql -X -Aqt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d pijar_phase01_test',
        input=sql, stdout=subprocess.PIPE,
    )
    return result.stdout.strip()


def main():
    table = f"phase01_probe_{uuid4().hex}"
    compose("up", "-d", "--wait", "--wait-timeout", "60", "postgres-test")
    if query("SELECT current_database()") != "pijar_phase01_test":
        raise RuntimeError("Expected the disposable Phase 01 database")
    query(f"CREATE TABLE {table} (value text NOT NULL); INSERT INTO {table} VALUES ('PIJAR fixture');")
    try:
        compose("restart", "postgres-test")
        compose("up", "-d", "--wait", "--wait-timeout", "60", "postgres-test")
        if query(f"SELECT value FROM {table}") != "PIJAR fixture":
            raise RuntimeError("The synthetic row did not survive restart")
        print("PASS — synthetic row survived PostgreSQL container restart")
    finally:
        query(f"DROP TABLE IF EXISTS {table}")


if __name__ == "__main__":
    main()
