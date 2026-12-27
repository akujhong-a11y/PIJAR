from contextlib import closing

import boto3
from boto3.s3.transfer import TransferConfig
from botocore import UNSIGNED
from botocore.config import Config

from app.core.config import Settings


def make_s3_client(settings: Settings, *, signed: bool = True):
    signature = "s3v4" if signed else UNSIGNED
    return boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint,
        aws_access_key_id=settings.s3_access_key,
        aws_secret_access_key=settings.s3_secret_key.get_secret_value(),
        region_name="us-east-1",
        config=Config(
            signature_version=signature,
            connect_timeout=2,
            read_timeout=2,
            retries={"total_max_attempts": 1},
            s3={"addressing_style": "path"},
        ),
    )


class ObjectStorage:
    def __init__(self, settings: Settings):
        self.bucket = settings.s3_bucket
        self.client = make_s3_client(settings)

    def check(self) -> None:
        self.client.head_bucket(Bucket=self.bucket)

    def upload(self, key: str, content: bytes) -> None:
        self.client.put_object(Bucket=self.bucket, Key=key, Body=content)

    def put(self, key: str, content, media_type: str) -> None:
        self.client.put_object(Bucket=self.bucket, Key=key, Body=content, ContentType=media_type)

    def open(self, key: str):
        return closing(self.open_stream(key))

    def open_stream(self, key: str):
        return self.client.get_object(Bucket=self.bucket, Key=key)["Body"]

    def check_object(self, key: str) -> None:
        self.client.head_object(Bucket=self.bucket, Key=key)

    def put_archive(self, key: str, stream) -> None:
        self.client.upload_fileobj(
            stream, self.bucket, key, ExtraArgs={"ContentType": "application/zip"},
            Config=TransferConfig(use_threads=False, max_concurrency=1, multipart_chunksize=5 * 1024 * 1024),
        )

    def read(self, key: str) -> bytes:
        with self.open(key) as body:
            return body.read()

    def delete_prefix(self, prefix: str) -> None:
        if not prefix.startswith(("development/photos/", "test/photos/")) or not prefix.endswith("/"):
            raise ValueError("Invalid photo object prefix")
        for page in self.client.get_paginator("list_objects_v2").paginate(Bucket=self.bucket, Prefix=prefix):
            for item in page.get("Contents", []):
                self.delete(item["Key"])

    def delete(self, key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=key)

    def close(self) -> None:
        self.client.close()
