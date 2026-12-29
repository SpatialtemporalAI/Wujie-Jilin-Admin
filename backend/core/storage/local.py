#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
本地文件存储后端
"""
import os
import shutil
from collections.abc import AsyncGenerator

import aiofiles

from core.exception.errors import NotFoundError
from .base import StorageBackend

_DEFAULT_CHUNK_SIZE = 64 * 1024  # 64 KB


class LocalStorageBackend(StorageBackend):
    """本地文件系统存储

    支持多个候选根目录：新上传优先写入主目录；主目录不可写时自动落到兼容目录；
    读取时若主目录没有文件，会到历史目录查找并尽力回写一份到主目录，
    避免部署切换目录后历史文件全部丢失。
    """

    def __init__(self, base_dir: str = "uploads", fallback_dirs: list[str] | None = None):
        self._base_dir = base_dir
        roots = [base_dir]
        for directory in fallback_dirs or []:
            if directory and all(
                os.path.abspath(directory) != os.path.abspath(existing) for existing in roots
            ):
                roots.append(directory)
        self._base_dirs = roots

    def _promote(self, source_path: str, file_path: str) -> None:
        """把历史目录中找到的文件回写到主目录，失败不影响本次读取"""
        if os.path.abspath(source_path) == os.path.abspath(
            os.path.join(self._base_dir, file_path)
        ):
            return
        try:
            target_path = os.path.join(self._base_dir, file_path)
            os.makedirs(os.path.dirname(target_path), exist_ok=True)
            if not os.path.exists(target_path):
                shutil.copyfile(source_path, target_path)
        except OSError:
            pass

    def _resolve(self, file_path: str) -> str:
        for root in self._base_dirs:
            full_path = os.path.join(root, file_path)
            if os.path.exists(full_path):
                self._promote(full_path, file_path)
                return full_path
        raise NotFoundError(msg="文件不存在")

    async def save(self, file_data: bytes, stored_name: str, path_prefix: str) -> str:
        file_path = f"{path_prefix}/{stored_name}"

        last_error: OSError | None = None
        for root in self._base_dirs:
            dir_path = os.path.join(root, path_prefix)
            full_path = os.path.join(root, path_prefix, stored_name)
            try:
                os.makedirs(dir_path, exist_ok=True)
                async with aiofiles.open(full_path, "wb") as f:
                    await f.write(file_data)
                return file_path
            except OSError as exc:
                last_error = exc
                continue

        if last_error is not None:
            raise last_error
        raise NotFoundError(msg="文件保存失败")

    async def read(self, file_path: str) -> bytes:
        full_path = self._resolve(file_path)
        async with aiofiles.open(full_path, "rb") as f:
            return await f.read()

    async def delete(self, file_path: str) -> bool:
        deleted = False
        for root in self._base_dirs:
            full_path = os.path.join(root, file_path)
            if os.path.exists(full_path):
                os.remove(full_path)
                deleted = True
        return deleted

    def get_full_url(self, file_path: str) -> str:
        return f"/uploads/{file_path}"

    def file_size(self, file_path: str) -> int:
        return os.path.getsize(self._resolve(file_path))

    def exists(self, file_path: str) -> bool:
        return any(os.path.exists(os.path.join(root, file_path)) for root in self._base_dirs)

    def get_full_path(self, file_path: str) -> str:
        return self._resolve(file_path)

    async def stream(
        self, file_path: str, start: int = 0, end: int | None = None, chunk_size: int = _DEFAULT_CHUNK_SIZE
    ) -> AsyncGenerator[bytes, None]:
        full_path = self._resolve(file_path)
        total = os.path.getsize(full_path)
        if end is None:
            end = total - 1

        async with aiofiles.open(full_path, "rb") as f:
            await f.seek(start)
            remaining = end - start + 1
            while remaining > 0:
                chunk = await f.read(min(chunk_size, remaining))
                if not chunk:
                    break
                remaining -= len(chunk)
                yield chunk
