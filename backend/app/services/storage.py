"""Fayl saqlash — lokal disk. Abstract: keyin S3'ga almashtirish oson."""
import os
import uuid
from pathlib import Path

from app.core.config import settings


class LocalStorage:
    def __init__(self, base_dir: str) -> None:
        self.base = Path(base_dir)
        self.base.mkdir(parents=True, exist_ok=True)

    def save_bytes(self, data: bytes, subdir: str, suffix: str) -> str:
        folder = self.base / subdir
        folder.mkdir(parents=True, exist_ok=True)
        name = f"{uuid.uuid4().hex}{suffix}"
        path = folder / name
        path.write_bytes(data)
        return str(path)

    def read_bytes(self, path: str) -> bytes:
        return Path(path).read_bytes()

    def exists(self, path: str) -> bool:
        return os.path.exists(path)


storage = LocalStorage(settings.storage_dir)
