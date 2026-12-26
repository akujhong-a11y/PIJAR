from celery import Celery

from app.core.config import QueueSettings

settings = QueueSettings()
celery_app = Celery("pijar", broker=settings.redis_url(0), backend=settings.redis_url(1))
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
)


@celery_app.task(name="pijar.diagnostics.worker_probe", max_retries=2)
def worker_probe() -> dict[str, str]:
    return {"status": "completed", "source": "celery-worker"}
