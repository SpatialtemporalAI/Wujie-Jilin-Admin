#!/usr/bin/env python3
# -*- coding: utf-8 -*-

from datetime import datetime

from pydantic import Field

from app.models.common.base import BaseEntity, BaseRespEntity


class MinuteQueryParams(BaseEntity):
    """会议纪要列表查询参数"""

    keyword: str | None = Field(None, description="搜索会议标题/总结")
    robot_id: str | None = Field(None, description="机器人ID")
    time_range: str | None = Field(None, description="时间范围：all/today/7/30")
    sort: str | None = Field(None, description="排序：desc-由近到远，asc-由远到近")


class MinuteListItem(BaseRespEntity):
    """会议纪要列表项"""

    id: int
    meeting_no: str
    title: str
    robot_id: int
    robot_name: str | None = None
    robot_model_name: str | None = None
    started_at: datetime
    duration_seconds: int = 0
    overview: str | None = None
    conclusions: list | None = None
    risks: list | None = None
    summary_generated_at: datetime | None = None
    audio_url: str | None = None
    deleted_at: datetime | None = None
    created_at: datetime | None = None


class MinuteDetailResponse(MinuteListItem):
    """会议纪要详情"""


class MinuteExportQuery(BaseEntity):
    """纪要导出参数"""

    format: str | None = Field("md", description="导出格式：md/txt，默认 md")


class MinuteTrashClearResponse(BaseEntity):
    """清空回收站结果"""

    purged_count: int = Field(0, description="彻底删除的会议数量")


class MinuteExportData(BaseEntity):
    """纪要导出内容"""

    filename: str = Field(..., description="建议文件名")
    content: str = Field(..., description="文件内容")
    mime_type: str = Field(..., description="MIME类型")
