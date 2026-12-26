# syntax=docker/dockerfile:1
FROM golang:1.24.13-bookworm@sha256:1a6d4452c65dea36aac2e2d606b01b4a029ec90cc1ae53890540ce6173ea77ac AS build
ENV GOTOOLCHAIN=local CGO_ENABLED=0 GOMAXPROCS=4 GOBIN=/out
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    go install -trimpath -ldflags='-s -w' github.com/minio/minio@v0.0.0-20251015172955-9e49d5e7a648 && \
    go install -trimpath -ldflags='-s -w' github.com/minio/mc@v0.0.0-20250813083541-7394ce0dd2a8

FROM python:3.13.7-slim-bookworm@sha256:adafcc17694d715c905b4c7bebd96907a1fd5cf183395f0ebc4d3428bd22d92d
RUN useradd --create-home --uid 10001 minio && install -d -o minio -g minio /data
COPY --from=build /out/minio /out/mc /usr/local/bin/
COPY storage-init.sh /usr/local/bin/pijar-storage-init
USER minio
EXPOSE 9000
