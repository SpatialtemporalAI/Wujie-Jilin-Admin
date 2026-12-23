#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import re

# 中文（含扩展区与兼容区）字符
_CHINESE_RE = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]")


def validate_password_no_chinese(value: str) -> str:
    """密码禁止包含中文字符。"""
    if value and _CHINESE_RE.search(value):
        raise ValueError("密码不能包含中文")
    return value
