# 会议纪要移植到 2.0（隐藏发言人数与逐字稿）

## 需求描述

将 3.0（dev3.0）「会议管理 - 会议纪要」功能移植到 2.0（main 分支）。
2.0 的列表表格、详情抽屉、导出文件中**不展示**「发言人数」与「逐字稿」；底层两张表与 agent 上报协议保留，仅隐藏展示。
菜单只移植会议纪要，不移植声纹注册与蓝牙设备连接。
后续追加：2.0 详情、导出也不再展示「会议总结」（`overview`），只保留「机器人总结」（`conclusions`）；`overview` 仍随 agent 上报落库，仅隐藏展示。

## 状态

已完成

## 涉及范围

### 后端

- 新增模块 `backend/modules/meeting/`：`minutes` 管理接口（list/trash/clear/detail/export/delete/restore/purge）与 `agent` 开放接口（音频上传、纪要上报）。
- 配置 `MEETING.AGENT_TOKEN`（settings_model / settings）。
- `FileService.upload_file` 增加 `extra_extensions` 参数，供会议音频在全局白名单外放行。
- 路由注册：`modules/admin/router.py` 挂 admin 侧路由，`backend/main.py` 挂 `/openapi/v1/meeting`。
- 数据库子模块新增模型 `meeting_minute` / `meeting_minute_speaker` / `meeting_minute_segment` 与迁移 `0021`（建表）、`0022`（菜单种子）。

### 前端

- `typings/api/meeting.d.ts`、`service/api/meeting.ts`（仅纪要接口，无改派发言人）。
- `views/meeting/minutes/index.vue`：列表、搜索、详情、导出、回收站；表格与详情已去掉发言人数、逐字稿相关列/区块。
- `components/custom/meeting-audio.vue` + `utils/meeting.ts`（录音播放器与候选地址解析）。
- `locales` 补 `route.meeting*` 中英文文案。

## 约束与备注

- 2.0 不提供 `PUT /minutes/segments/{id}/speaker`（改派发言人）。
- `MinuteListItem`/`MinuteDetail`/导出内容不含 `speaker_count`、`segment_count`、`speakers`、`segments`；`speakers`/`segments` 仍随 agent 上报落库，便于后续恢复展示。
- 关键词搜索不再匹配发言人姓名，仅匹配标题。
- 会议纪要菜单权限：`meeting:minutes:list/detail/delete/export`（无 edit）。
- 回收站相关查询必须显式加 `.execution_options(include_deleted=True)`：`database/plugins/setup_database.py` 的全局软删除事件会给所有 SELECT 追加 `deleted_at IS NULL`，不显式放行会导致「回收站永远为空、恢复/彻底删除查不到记录」。涉及 `build_query(trash=True)`、`get_minute(include_deleted=True)`、`clear_trash`、`report` 的按 `meeting_no` 查重。

## 部署约束

- `main` 对应 2.0，`dev3.0` 对应 3.0。
- `deploy/deploy.sh` 从当前分支自动识别版本，不再硬编码 `main`；分支不受支持时直接终止。
- 部署前校验 `backend/database` 子模块所属分支（2.0 → `feat/meeting-minutes-2.0`，3.0 → `main`），不匹配则终止，避免跨版本拉取与迁移混用。
- 为彻底避免共用数据问题，2.0 与 3.0 应各自使用独立数据库（`.env.prod` 的 `DATABASE__DATABASE`）；部署日志会打印目标库名便于确认。

## 相关文件

- `backend/modules/meeting/router.py`
- `backend/modules/meeting/endpoints/minutes.py`
- `backend/modules/meeting/endpoints/agent.py`
- `backend/modules/meeting/services/minute_service.py`
- `backend/modules/meeting/schemas/minutes.py`
- `backend/modules/meeting/schemas/agent.py`
- `backend/database/models/business/meeting_minute*.py`
- `backend/database/alembic/versions/0021_add_meeting_minute_tables.py`
- `backend/database/alembic/versions/0022_seed_meeting_minutes_menu.py`
- `frontend/src/views/meeting/minutes/index.vue`
- `frontend/src/service/api/meeting.ts`
- `frontend/src/typings/api/meeting.d.ts`
- `frontend/src/components/custom/meeting-audio.vue`
- `frontend/src/utils/meeting.ts`

## 记录日期

2026-12-01
