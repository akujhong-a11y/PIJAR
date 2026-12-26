from sqlalchemy import create_engine

from app.core.config import DatabaseSettings


def make_engine(settings: DatabaseSettings):
    return create_engine(
        settings.database_url,
        hide_parameters=True,
        pool_pre_ping=True,
        pool_size=3,
        max_overflow=2,
        pool_timeout=2,
        connect_args={"connect_timeout": 2, "options": "-c statement_timeout=2000"},
    )
