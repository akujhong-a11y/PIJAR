"""Keep configured credentials out of pytest failure reports."""
import os

import pytest

_SECRET_KEYS = (
    "POSTGRES_PASSWORD",
    "POSTGRES_ADMIN_PASSWORD",
    "POSTGRES_TEST_PASSWORD",
    "POSTGRES_TEST_ADMIN_PASSWORD",
    "PIJAR_APP_PASSWORD",
    "PIJAR_TEST_POSTGRES_PASSWORD",
    "REDIS_PASSWORD",
    "S3_SECRET_KEY",
    "MINIO_ROOT_PASSWORD",
    "GOOGLE_CLIENT_SECRET",
)


def _redact_report(report: pytest.TestReport | pytest.CollectReport) -> None:
    secrets = sorted(
        {os.environ[key] for key in _SECRET_KEYS if len(os.environ.get(key, "")) >= 8},
        key=len,
        reverse=True,
    )

    def redacted(text: str) -> str:
        for value in secrets:
            text = text.replace(value, "[REDACTED]")
        return text

    if report.longrepr:
        message = str(report.longrepr)
        cleaned = redacted(message)
        if message != cleaned:
            report.longrepr = cleaned
    report.sections[:] = [(name, redacted(text)) for name, text in report.sections]


@pytest.hookimpl(wrapper=True, tryfirst=True)
def pytest_runtest_makereport(item, call):
    report = yield
    _redact_report(report)
    return report


@pytest.hookimpl(tryfirst=True)
def pytest_collectreport(report):
    _redact_report(report)
