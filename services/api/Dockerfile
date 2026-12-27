# syntax=docker/dockerfile:1
FROM python:3.13.7-slim-bookworm@sha256:adafcc17694d715c905b4c7bebd96907a1fd5cf183395f0ebc4d3428bd22d92d AS base
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /srv/pijar
RUN useradd --create-home --uid 10001 pijar
COPY services/api/requirements.lock .
RUN pip install --no-cache-dir --require-hashes -r requirements.lock
COPY services/api/app app
COPY services/api/alembic alembic
COPY services/api/alembic.ini .
COPY services/ai-worker/worker worker

FROM base AS test
COPY services/api/requirements-test.lock .
RUN pip install --no-cache-dir --require-hashes -r requirements-test.lock
COPY services/api/pytest.ini services/api/conftest.py ./
COPY services/api/tests tests
COPY tests/integration integration
USER pijar

FROM base AS runtime
USER pijar
CMD ["uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000", "--no-access-log", "--no-proxy-headers"]
