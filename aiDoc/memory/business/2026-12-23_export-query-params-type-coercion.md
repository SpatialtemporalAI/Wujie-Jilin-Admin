# 导出异步任务查询参数数字型 ID 兼容

## 需求描述

语音问诊记录导出提交成功但右上角报错任务失败：`robot_id Input should be a valid string [type=string_type, input_value=3366922452606976, input_type=int]`。原因是导出走 JSON body 时数字 ID 保持 int，而后台异步任务重建 `QueryParams` 时字段声明为 `Optional[str]`，Pydantic v2 不做 int→str 自动转换。

## 状态

已完成（2.0 main 与 3.0 dev3.0 同步修改）

## 涉及范围

### 后端

- `backend/modules/admin/services/sys/export_task_service.py`：
  - 新增 `_is_str_annotation` / `_normalize_query_params_dict`
  - `_execute_task` 在从 `query_params_json` 重建 `query_params_class` 前，按字段注解把声明为 `str` / `Optional[str]` 且值为非字符串的标量统一 `str()` 转换（None 保持 None）
  - 一次性覆盖语音问诊 `robot_id`、机器人事件日志 `robot_id`、商户调用日志 `merchant_id` 等同类导出模块

### 前端

- 无改动

## 约束与备注

- 列表/统计接口走 URL query 协议天然是字符串，不受影响；仅异步导出 JSON 序列化存在该问题
- 未改动各模块 QueryParams schema，避免影响 FastAPI query 模型兼容性
- 验证：`_normalize_query_params_dict` 处理 `robot_id=3366922452606976` 后成功构造 `VoiceConsultationSessionQueryParams` 且 `robot_id` 为 `str`

## 相关文件

- `backend/modules/admin/services/sys/export_task_service.py`
- `backend/modules/voice_consultation/schemas/session.py`

## 记录日期

2026-12-23
