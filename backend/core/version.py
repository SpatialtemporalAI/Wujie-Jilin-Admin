#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
业务版本与版本专属数据库规则。

2.0（main 分支）与 3.0（dev3.0 分支）必须使用互相隔离的数据库，
避免 Alembic 迁移链与种子数据互相污染。

该文件是数据库归属的唯一真源：
- 2.0 分支：BUSINESS_VERSION = "2.0"，数据库固定后缀 "_2_0"
- 3.0 分支：BUSINESS_VERSION = "3.0"，数据库固定后缀 "_3_0"

无论 .env / .env.prod 中 DATABASE__DATABASE 写的是什么（即使仍写旧库名
wujie_jinlin），运行时与迁移时都会自动归一化为当前版本的专属数据库。
"""

BUSINESS_VERSION = "2.0"
DATABASE_NAME_SUFFIX = "_2_0"
DEFAULT_DATABASE_NAME = "wujie_jinlin"

# 历史上可能出现的版本后缀，统一剥离后再追加当前版本后缀
_KNOWN_VERSION_SUFFIXES = ("_2_0", "_2.0", "_2-0", "_3_0", "_3.0", "_3-0")


def resolve_version_database(raw_name: str | None) -> str:
    """将配置的数据库名归一化为当前版本的专属数据库名。

    示例（2.0 分支）：
    - wujie_jinlin        -> wujie_jinlin_2_0
    - wujie_jinlin_2_0    -> wujie_jinlin_2_0
    - wujie_jinlin_3_0    -> wujie_jinlin_2_0（防止误连到 3.0 库）
    """
    name = (raw_name or "").strip() or DEFAULT_DATABASE_NAME
    for suffix in _KNOWN_VERSION_SUFFIXES:
        if name.endswith(suffix):
            name = name[: -len(suffix)]
            break
    return f"{name}{DATABASE_NAME_SUFFIX}"
