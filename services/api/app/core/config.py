import re
from urllib.parse import quote, urlsplit

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL


class DatabaseSettings(BaseSettings):
    model_config = SettingsConfigDict(hide_input_in_errors=True)

    postgres_host: str = "postgres"
    postgres_port: int = Field(default=5432, ge=1, le=65535)
    postgres_db: str = Field(pattern=r"^[a-z][a-z0-9_]{0,62}$")
    postgres_user: str = Field(pattern=r"^[a-z][a-z0-9_]{0,62}$")
    postgres_password: SecretStr = Field(min_length=16)

    @property
    def database_url(self) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=self.postgres_user,
            password=self.postgres_password.get_secret_value(),
            host=self.postgres_host,
            port=self.postgres_port,
            database=self.postgres_db,
        )


class QueueSettings(BaseSettings):
    model_config = SettingsConfigDict(hide_input_in_errors=True)

    redis_host: str = Field(default="redis", pattern=r"^[a-zA-Z0-9.-]+$")
    redis_port: int = Field(default=6379, ge=1, le=65535)
    redis_password: SecretStr = Field(min_length=16)

    def redis_url(self, database: int) -> str:
        password = quote(self.redis_password.get_secret_value(), safe="")
        return f"redis://:{password}@{self.redis_host}:{self.redis_port}/{database}"


class Settings(DatabaseSettings, QueueSettings):
    app_env: str = "development"
    web_base_url: str = "http://localhost:3100"
    s3_endpoint: str = "http://minio:9000"
    s3_bucket: str = Field(pattern=r"^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$")
    s3_access_key: str = Field(min_length=3)
    s3_secret_key: SecretStr = Field(min_length=16)

    @field_validator("app_env")
    @classmethod
    def validate_environment(cls, value: str) -> str:
        if value not in {"development", "test"}:
            raise ValueError("Expected a development or test environment")
        return value

    @field_validator("web_base_url", "s3_endpoint")
    @classmethod
    def validate_origin(cls, value: str) -> str:
        origin = value.rstrip("/")
        parsed = urlsplit(origin)
        if not re.fullmatch(r"https?://[A-Za-z0-9.-]+(?::[0-9]+)?", origin):
            raise ValueError("Expected a plain HTTP(S) origin")
        if parsed.port == 0:
            raise ValueError("Invalid port")
        return origin
