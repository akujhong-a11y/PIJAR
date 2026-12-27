import logging
import os

from celery import Celery
from celery.exceptions import SoftTimeLimitExceeded

from app.core.config import QueueSettings, Settings
from app.core.database import make_engine
from app.services.photo_jobs import run_ingestion
from app.services.storage import ObjectStorage

settings = QueueSettings()
broker_db = int(os.environ.get("PIJAR_WORKER_BROKER_DB", "0"))
celery_app = Celery("pijar", broker=settings.redis_url(broker_db), backend=settings.redis_url(broker_db + 1))
logger = logging.getLogger(__name__)
celery_app.conf.update(
    task_default_queue="pijar.diagnostics",
    accept_content=["json"],
    task_serializer="json",
    result_serializer="json",
    result_expires=300,
    broker_connection_retry_on_startup=True,
    broker_connection_max_retries=5,
    broker_connection_timeout=3,
    task_publish_retry_policy={"max_retries": 2, "interval_start": 0, "interval_step": 0.5},
    redis_socket_connect_timeout=3,
    redis_socket_timeout=3,
    result_backend_always_retry=True,
    result_backend_max_retries=3,
    worker_concurrency=1,
    worker_prefetch_multiplier=1,
    worker_hijack_root_logger=False,
    task_soft_time_limit=5,
    task_time_limit=10,
    beat_schedule={
        "drain-photo-ingestion": {
            "task": "pijar.photos.drain",
            "schedule": 5,
            "options": {"expires": 5},
        },
    },
)


@celery_app.task(name="pijar.diagnostics.worker_probe", max_retries=2)
def worker_probe() -> dict[str, str]:
    return {"status": "completed", "source": "celery-worker"}


@celery_app.task(name="pijar.photos.drain", ignore_result=True, soft_time_limit=100, time_limit=110)
def drain_photos() -> None:
    config = Settings()
    engine = make_engine(config)
    storage = ObjectStorage(config)
    try:
        run_ingestion(engine, storage)
    except SoftTimeLimitExceeded:
        logger.warning("Photo ingestion reached its time limit")
    except Exception as exc:
        logger.error("Photo ingestion interrupted: %s", type(exc).__name__)
    finally:
        storage.close()
        engine.dispose()
