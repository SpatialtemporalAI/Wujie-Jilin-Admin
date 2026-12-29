#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
存储后端工厂
"""
import os
from pathlib import Path

from core.config import settings
from .base import StorageBackend
from .local import LocalStorageBackend

# backend/ 根目录（本文件位于 backend/core/storage/factory.py）
_BACKEND_ROOT = Path(__file__).resolve().parents[2]


def _dedupe_paths(paths: list[str]) -> list[str]:
    result: list[str] = []
    seen: set[str] = set()
    for path in paths:
        absolute = os.path.abspath(path)
        if absolute not in seen:
            seen.add(absolute)
            result.append(path)
    return result


def _resolve_local_dirs(base_dir: str) -> tuple[str, list[str]]:
    """解析本地存储主目录与历史兼容目录

    - 显式配置绝对路径：直接使用
    - 生产环境（LOG__DIR 为绝对路径）：主目录放到日志持久目录下的 uploads，
      该目录位于代码部署目录之外且已被 systemd ReadWritePaths 放行，部署清理代码目录时不会丢图
    - 开发/相对配置：锚定到 backend/，不再依赖进程 cwd
    - 历史目录用于兼容旧版本已上传文件（backend/uploads、项目根/uploads、当前 cwd/uploads）
    """
    configured = (base_dir or "uploads").strip()
    log_dir = (settings.LOG.DIR or "").strip()

    if os.path.isabs(configured):
        primary = configured
    elif os.path.isabs(log_dir):
        primary = str(Path(log_dir) / "uploads")
    else:
        primary = str(_BACKEND_ROOT / configured)

    legacy_dirs = [
        str(_BACKEND_ROOT / "uploads"),
        str(_BACKEND_ROOT.parent / "uploads"),
        str(Path.cwd() / "uploads"),
    ]
    if not os.path.isabs(configured):
        legacy_dirs.insert(0, str(_BACKEND_ROOT / configured))

    fallback_dirs = [
        directory
        for directory in _dedupe_paths(legacy_dirs)
        if os.path.abspath(directory) != os.path.abspath(primary)
    ]
    return primary, fallback_dirs


def get_storage_backend() -> StorageBackend:
    """
    根据配置返回对应的存储后端实例

    Returns:
        StorageBackend 实例
    """
    platform = settings.STORAGE.PLATFORM

    if platform == "local":
        primary_dir, fallback_dirs = _resolve_local_dirs(settings.UPLOAD_LOCAL.BASE_DIR)
        return LocalStorageBackend(base_dir=primary_dir, fallback_dirs=fallback_dirs)

    raise ValueError(f"不支持的存储平台: {platform}")
