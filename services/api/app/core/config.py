import re
from urllib.parse import quote, urlsplit

from pydantic import Field, SecretStr, field_validator, model_validator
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
    google_client_id: str = ""
    google_client_secret: SecretStr = SecretStr("")
    google_redirect_uri: str = ""
    google_drive_client_id: str = ""
    google_drive_client_secret: SecretStr = SecretStr("")
    google_drive_redirect_uri: str = ""
    google_drive_encryption_key: SecretStr = SecretStr("")
    google_drive_api_key: SecretStr = SecretStr("")
    google_drive_picker_api_key: str = ""
    google_drive_project_number: str = ""
    auth_session_seconds: int = Field(default=28_800, ge=60, le=86_400)
    auth_rate_limit: int = Field(default=30, ge=1, le=1000)
    download_zip_max_photos: int = Field(default=100, ge=1, le=1000)
    download_zip_max_bytes: int = Field(default=256 * 1024 * 1024, ge=1, le=512 * 1024 * 1024)

    @property
    def google_enabled(self) -> bool:
        return bool(self.google_client_id)

    @property
    def oauth_callback_uri(self) -> str:
        return f"{self.web_base_url}/api/auth/google/callback"

    @property
    def drive_callback_uri(self) -> str:
        return f"{self.web_base_url}/api/drive/oauth/callback"

    @property
    def drive_oauth_enabled(self) -> bool:
        return bool(self.google_drive_client_id and self.google_drive_client_secret.get_secret_value()
                    and self.google_drive_encryption_key.get_secret_value())

    @property
    def secure_cookie(self) -> bool:
        return self.web_base_url.startswith("https://")

    @model_validator(mode="after")
    def validate_auth_configuration(self):
        if bool(self.google_client_id) != bool(self.google_client_secret.get_secret_value()):
            raise ValueError("Configure both Google web client fields, or leave both empty")
        if self.google_redirect_uri and self.google_redirect_uri != self.oauth_callback_uri:
            raise ValueError("Google callback must use the configured web origin and callback path")
        if self.google_drive_redirect_uri and self.google_drive_redirect_uri != self.drive_callback_uri:
            raise ValueError("Drive callback must use the configured web origin and Drive callback path")
        if self.google_drive_client_id and self.google_drive_client_id == self.google_client_id:
            raise ValueError("Use a dedicated OAuth client for Google Drive")
        if self.google_drive_encryption_key.get_secret_value():
            from cryptography.fernet import Fernet

            Fernet(self.google_drive_encryption_key.get_secret_value())
        if self.google_drive_project_number and not re.fullmatch(r"[0-9]{1,20}", self.google_drive_project_number):
            raise ValueError("Drive Picker requires a Google Cloud project number")
        if not self.secure_cookie and urlsplit(self.web_base_url).hostname not in {"localhost", "127.0.0.1"}:
            raise ValueError("Use HTTPS outside loopback development")
        return self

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
