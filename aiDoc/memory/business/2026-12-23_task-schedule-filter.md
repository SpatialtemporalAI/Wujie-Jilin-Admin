# 任务管理列表新增「定时/无定时」筛选

## 需求描述

任务管理列表筛选项新增「定时状态」下拉，支持按「定时 / 无定时」筛选任务，对应任务表 `schedule_enabled` 字段。

## 状态

已完成（2.0 main 与 3.0 dev3.0 同步修改）

## 涉及范围

### 后端

- `backend/modules/task/schemas/task.py`：`TaskQueryParams` 新增 `schedule_enabled: Optional[str]`（`1`-定时 / `2`-无定时），沿用 query bool 字符串约定，由 service 层解析
- `backend/modules/task/services/task_service.py`：`build_query` 用 `parse_optional_bool_value` 解析 `schedule_enabled` 并追加 `Task.schedule_enabled == bool` 条件，空值/脏值静默忽略，与其它筛选条件组合独立生效

### 前端

- `frontend/src/typings/api/task.d.ts`：`TaskSearchParams` 新增 `schedule_enabled: string | null`
- `frontend/src/views/task/modules/task-list-tab.vue`：`searchParams` 默认 `schedule_enabled: null`
- `frontend/src/views/task/modules/task-search.vue`：新增「定时状态」NSelect（定时=`1` / 无定时=`2`），变更即触发查询

### 文档

- `aiDoc/frontend-backend/boundary.md`：新增「任务管理 · 列表筛选契约」小节

## 约束与备注

- 无数据库迁移，`schedule_enabled` 字段已存在（默认 `false`）
- 任务执行记录/历史记录筛选不属于本次范围

## 相关文件

- `backend/modules/task/schemas/task.py`
- `backend/modules/task/services/task_service.py`
- `frontend/src/typings/api/task.d.ts`
- `frontend/src/views/task/modules/task-list-tab.vue`
- `frontend/src/views/task/modules/task-search.vue`

## 记录日期

2026-12-23
