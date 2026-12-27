from contextlib import closing
from io import BytesIO
import re
import stat
import struct
from typing import BinaryIO
from unicodedata import normalize
from zipfile import BadZipFile, ZIP_DEFLATED, ZIP_STORED, ZipFile
from zlib import error as ZlibError

from PIL import Image, ImageOps, UnidentifiedImageError

MIB = 1024 * 1024
MAX_IMAGE_BYTES = 10 * MIB
MAX_ARCHIVE_BYTES = 32 * MIB
MAX_REQUEST_BYTES = 40 * MIB
MAX_EXPANDED_BYTES = 80 * MIB
MAX_ZIP_ENTRIES = 50
MAX_IMAGE_FILES = 10
MAX_RATIO = 100
MAX_PIXELS = 20_000_000
THUMBNAIL_SIZE = (640, 640)

IMAGE_TYPES = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png"}
ZIP_TYPES = {"application/zip", "application/x-zip-compressed", "application/octet-stream"}
INVALID_ZIP = (BadZipFile, EOFError, NotImplementedError, RuntimeError, ZlibError, UnicodeError)


class InputRejected(ValueError):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def image_type(header: bytes) -> str | None:
    if header.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    return None


def extension(name: str) -> str:
    return "." + name.rsplit(".", 1)[-1].lower() if "." in name else ""


def thumbnail(data: bytes, mime: str) -> tuple[int, int, bytes]:
    if not data or len(data) > MAX_IMAGE_BYTES or image_type(data[:8]) != mime:
        raise InputRejected("invalid_image")
    try:
        format_name = "JPEG" if mime == "image/jpeg" else "PNG"
        with Image.open(BytesIO(data), formats=[format_name]) as image:
            width, height = image.size
            if width * height > MAX_PIXELS or getattr(image, "n_frames", 1) != 1:
                raise InputRejected("invalid_image")
            image.verify()
        with Image.open(BytesIO(data), formats=[format_name]) as image:
            with ImageOps.exif_transpose(image) as oriented:
                width, height = oriented.size
                oriented.thumbnail(THUMBNAIL_SIZE, Image.Resampling.LANCZOS)
                with oriented.convert("RGB") as rgb:
                    rgb.info.clear()
                    output = BytesIO()
                    rgb.save(output, format="JPEG", quality=82, optimize=True)
                    return width, height, output.getvalue()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError, OverflowError, Image.DecompressionBombError) as exc:
        raise InputRejected("invalid_image") from exc


def checked_members(archive: ZipFile):
    entries = archive.infolist()
    if not entries or len(entries) > MAX_ZIP_ENTRIES:
        raise InputRejected("unsafe_archive")
    seen = set()
    photos = []
    expanded = 0
    for member in entries:
        name = member.orig_filename
        path = name[:-1] if member.is_dir() else name
        parts = path.split("/")
        canonical = normalize("NFC", path).casefold()
        mode = stat.S_IFMT(member.external_attr >> 16)
        if (
            not path or len(path) > 255 or len(parts) > 12
            or re.search(r'[\\:\x00-\x1f\x7f]', path)
            or any(part in {"", ".", ".."} for part in parts)
            or canonical in seen or member.flag_bits & 1
            or member.compress_type not in {ZIP_STORED, ZIP_DEFLATED}
            or mode not in {0, stat.S_IFDIR if member.is_dir() else stat.S_IFREG}
        ):
            raise InputRejected("unsafe_archive")
        seen.add(canonical)
        if member.is_dir():
            if member.file_size:
                raise InputRejected("unsafe_archive")
            continue
        mime = IMAGE_TYPES.get(extension(path))
        if mime is None or not 0 < member.file_size <= MAX_IMAGE_BYTES:
            raise InputRejected("unsafe_archive")
        expanded += member.file_size
        if expanded > MAX_EXPANDED_BYTES or member.file_size > MAX_RATIO * max(1, member.compress_size):
            raise InputRejected("unsafe_archive")
        photos.append((member, mime))
    if not photos:
        raise InputRejected("unsafe_archive")
    return photos


def read_member(archive: ZipFile, member) -> bytes:
    try:
        with archive.open(member, "r") as content:
            data = content.read(member.file_size + 1)
        if len(data) != member.file_size:
            raise InputRejected("unsafe_archive")
        return data
    except INVALID_ZIP as exc:
        raise InputRejected("unsafe_archive") from exc


def validated_archive(file: BinaryIO) -> ZipFile:
    try:
        end = file.seek(0, 2)
        file.seek(max(0, end - 65_557))
        tail = file.read()
        marker = tail.rfind(b"PK\x05\x06")
        if marker < 0 or len(tail) - marker < 22:
            raise InputRejected("unsafe_archive")
        disk, start, local_count, count, directory_bytes, offset, comment = struct.unpack_from("<4H2IH", tail, marker + 4)
        if (
            disk or start or count != local_count or not 0 < count <= MAX_ZIP_ENTRIES
            or not 0 < directory_bytes <= 128 * 1024
            or offset + directory_bytes != end - len(tail) + marker
            or marker + 22 + comment != len(tail)
        ):
            raise InputRejected("unsafe_archive")
        file.seek(0)
        archive = ZipFile(file)
        with closing(archive):
            members = checked_members(archive)
            # Verify all member data and headers before admitting an archive to processing.
            for member, _ in members:
                read_member(archive, member)
        file.seek(0)
        return ZipFile(file)
    except INVALID_ZIP as exc:
        raise InputRejected("unsafe_archive") from exc
