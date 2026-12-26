from botocore.exceptions import BotoCoreError, ClientError
from redis.exceptions import RedisError
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError


class DependencyUnavailable(Exception):
    pass


def verify_readiness(engine, redis, storage) -> None:
    try:
        with engine.connect() as connection:
            vector_ready = connection.execute(
                text("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector')")
            ).scalar_one()
        if not vector_ready or not redis.ping():
            raise DependencyUnavailable
        storage.check()
    except (SQLAlchemyError, RedisError, BotoCoreError, ClientError):
        raise DependencyUnavailable from None
