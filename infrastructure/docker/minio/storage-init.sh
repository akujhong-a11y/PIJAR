#!/bin/sh
set -eu

export MC_CONFIG_DIR=/tmp/pijar-mc
policy=/tmp/pijar-s3-policy.json
trap 'rm -f "$policy"; rm -rf "$MC_CONFIG_DIR"' EXIT

python - "$policy" <<'PY'
import json
import os
import re
import sys

bucket = os.environ['S3_BUCKET']
if not re.fullmatch(r'[a-z0-9][a-z0-9-]{1,61}[a-z0-9]', bucket):
    raise SystemExit('Invalid private bucket name')
if os.environ['S3_ACCESS_KEY'] == os.environ['MINIO_ROOT_USER']:
    raise SystemExit('Use a separate application identity for object storage')
arn = f'arn:aws:s3:::{bucket}'
with open(sys.argv[1], 'w', encoding='utf-8') as output:
    json.dump({'Version': '2012-10-17', 'Statement': [
        {'Effect': 'Allow', 'Action': ['s3:ListBucket', 's3:GetBucketLocation'], 'Resource': [arn]},
        {'Effect': 'Allow', 'Action': ['s3:GetObject', 's3:PutObject', 's3:DeleteObject'], 'Resource': [f'{arn}/*']},
    ]}, output)
PY

quiet_mc() {
    if ! mc "$@" >/dev/null 2>&1; then
        echo "Object storage provisioning failed: $1 $2" >&2
        exit 1
    fi
}

quiet_mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"
quiet_mc mb --ignore-existing "local/$S3_BUCKET"
quiet_mc anonymous set none "local/$S3_BUCKET"
quiet_mc admin policy create local pijar-bucket "$policy"
quiet_mc admin user add local "$S3_ACCESS_KEY" "$S3_SECRET_KEY"

if ! mc --json admin user info local "$S3_ACCESS_KEY" | python -c 'import json,sys; sys.exit("pijar-bucket" not in (json.load(sys.stdin).get("policyName") or "").split(","))'; then
    quiet_mc admin policy attach local pijar-bucket --user "$S3_ACCESS_KEY"
fi
echo 'Private object storage is ready'
