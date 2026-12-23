# 前后端边界与数据契约

## 责任边界

| 层面 | 后端负责 | 前端负责 |
|------|----------|----------|
| 数据验证 | 请求参数校验、业务规则验证 | 表单验证、输入格式化 |
| 业务逻辑 | 全部业务逻辑 | 仅页面交互逻辑 |
| 数据存储 | 数据库读写、缓存管理 | 本地存储（localStorage） |
| 响应结构 | 统一响应格式 | 响应解析与展示 |
| 状态管理 | 会话状态（Redis） | 页面状态（Pinia） |
| 路由 | API 路由注册 | 页面路由与守卫 |

共享行为通过明确的 API 契约实现，不依赖隐式耦合。

---

## 统一响应结构

### 普通响应

```json
{
  "code": 200,
  "msg": "成功",
  "data": { ... },
  "request_id": "uuid-string",
  "err_code": null
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `code` | `number` | HTTP 状态码 |
| `msg` | `string` | 响应消息 |
| `data` | `T \| null` | 响应数据 |
| `request_id` | `string \| null` | 请求追踪 ID |
| `err_code` | `number \| null` | 业务错误码 |

### 分页响应

```json
{
  "code": 200,
  "msg": "成功",
  "data": {
    "records": [ ... ],
    "page": 1,
    "page_size": 10,
    "total": 100,
    "total_pages": 10
  },
  "request_id": "uuid-string",
  "err_code": null
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `records` | `T[]` | 当前页数据 |
| `page` | `number` | 当前页码（从 1 开始） |
| `page_size` | `number` | 每页条数（最大 200） |
| `total` | `number` | 总记录数 |
| `total_pages` | `number` | 总页数 |

---

## 字段命名

- API 请求和响应中字段名统一使用 `snake_case`
- 前端 TypeScript 类型定义与后端字段名保持一致
- 示例：`created_at`、`page_size`、`user_name`

---

## Status 字段桥接

这是前后端类型转换中最关键的约定。

### 转换流程

```
前端（展示/编辑）          后端（存储/逻辑）
"1" / "2"                True / False
    │                        │
    │ 前端发送请求            │ 数据库存储
    │ enableStatusToBoolean()│
    ├───────────────────────>│ bool
    │                        │
    │ 前端接收响应            │ BaseRespEntity 序列化
    │                        │ @field_serializer("status")
    │<───────────────────────┤ "1" / "2"
```

### 后端处理

- **存储类型**：`bool`（`True` = 启用，`False` = 禁用）
- **反序列化**（前端→后端）：`BoolField` 使用 `parse_bool` 处理
  - `"1"` / `"true"` / `"yes"` → `True`
  - `"2"` / `"false"` / `"no"` → `False`
  - 空值 → `None`
- **序列化**（后端→前端）：`BaseRespEntity` 的 `@field_serializer("status")`
  - `True` → `"1"`
  - `False` → `"2"`
- 定义位置：`app/models/common/base.py`

### 前端处理

- **TypeScript 类型**：`EnableStatus`（`"1" | "2"`）
- **发送请求时**：使用 `enableStatusToBoolean()` 将 `"1"`/`"2"` 转为 `boolean`
- **接收响应时**：后端已自动转换为 `"1"`/`"2"` 字符串
- **转换函数**：`src/utils/status.ts`

### `is_system` 字段

与 `status` 字段处理方式相同：`BaseRespEntity` 自动序列化 `is_system`（`True` → `"1"`，`False` → `"2"`）。

---

## 枚举字段与可选 ID 查询参数

查询参数（query）经 URL 编码后一律为字符串，空值可能以 `""`/`" "`/`"null"`/`"undefined"`/缺省等形式出现。后端在 `app/models/common/base.py` 提供两个统一收敛器，**所有可能为空的 query 字段都应使用**，避免裸 `int`/`str` 在空值时直接 422：

- `OptionalIntField`：空值 → `None`，`"123"` → `123`，非数字字符串 → 422
- `parse_optional_enum(allowed)`（工厂）：空值 → `None`，命中允许集 → 原值，非法值 → 422；用法 `Annotated[str | None, BeforeValidator(parse_optional_enum({...}))]`

> 仅用于 query 参数。请求体（body）走 JSON，前端给的是带类型值，保持 `Optional[int]`/`Optional[str]` 即可。

### 机器人状态枚举

机器人 `status` 是字符串枚举（**不走**上面的 `"1"/"2"` bool 桥接），前后端取值必须一致：

| 字段 | 取值 |
|------|------|
| `status` | `online` / `offline` / `inactive` |
| `speed_level` | `normal` / `slow` / `low` |

- 后端：`RobotStatusField` / `SpeedLevelField`（`modules/robot/schemas/robot.py`）
- 前端：`RobotStatusEnum`（`typings/api/robot.d.ts`），表单选项须与上表一致

### 其它已收敛枚举查询字段

| 模块 | 字段 | 取值 |
|------|------|------|
| 机器人事件日志 | `event_type` / `event_status` | `task,alarm` / `info,warning,critical` |
| 任务执行记录 | `status` / `source` | `pending,running,paused,cancelled,completed,failed` / `platform_schedule,voice_trigger,manual` |
| 调度任务日志 | `status` | `running,success,timeout,failed` |

---

## 时间字段桥接

### 后端 → 前端（响应序列化）

| 层面 | 类型 | 格式 |
|------|------|------|
| 后端数据库 | `datetime`（带时区） | UTC 存储 |
| 后端序列化 | `string` | `Asia/Shanghai`，`YYYY-MM-DD HH:mm:ss` |
| 前端接收 | `string` | `YYYY-MM-DD HH:mm:ss` |

序列化由 `BaseEntity` 的 `json_encoders` 自动处理（`app/models/common/base.py`）。

> **Excel 导出列**与**手动 `from_orm_with_format` 响应**（如 `ExportTaskResponse`/`ExportTemplateResponse`）都不走 Pydantic 的 `json_encoders`，时间须用 `database.utils.timezone.timezone.ftime`（同样转 `Asia/Shanghai` 再 strftime；naive 视为 UTC 兜底）。直接对 ORM datetime 调 `strftime` 会输出 UTC，比页面慢 8 小时。

### 前端 → 后端（请求参数）

| 层面 | 类型 | 格式示例 |
|------|------|----------|
| 前端选择 | `number`（时间戳） | NDatePicker 返回毫秒时间戳 |
| 前端发送 | `string` | `2026-05-21T16:39:23+08:00`（本地时间 + 时区偏移） |
| 后端解析 | `datetime` | `fromisoformat()` → `astimezone(UTC)` → UTC datetime |

**强制规则**：

1. **前端发送时间参数时，必须携带时区偏移**：使用 `dayjs(val).format()` 生成 `YYYY-MM-DDTHH:mm:ssZ` 格式（如 `+08:00`），禁止使用 `new Date(val).toISOString()` —— 后者会转为 UTC 导致与用户选择不一致
2. **后端解析时间参数时，必须区分有无时区**：
   ```python
   dt = datetime.fromisoformat(time_str)
   result = dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
   ```
   禁止直接使用 `.replace(tzinfo=timezone.utc)` —— 对带时区偏移的字符串会丢失转换

**原因**：用户在前端选择 `2026-05-21 16:39:23`，API 传参也应体现为 `16:39:23+08:00`，而非 UTC 时间 `08:39:23Z`。

---

## 变更规则

- 破坏性接口变更（字段名/类型/结构改变）必须记录变更说明
- Swagger 注释必须与真实实现保持一致
- 前端 API 封装统一放在 `src/service/api/`
- 跨栈变更必须同步更新 `aiDoc/frontend-backend/` 下的文档

## 任务管理 · 机器人绑定契约

任务新增/编辑接口（`POST /task/manage/add`、`PUT /task/manage/{task_id}`）中，`robot_ids` 字段按任务类型差异化约束：

- **巡逻任务（patrol）**：仅支持单选，数组长度必须为 1
- **播报任务（broadcast）**：支持多选，数组长度 ≥ 1

限制通过后端 Schema 的 `field_validator('robot_ids')` 实现（依据同请求体的 `task_type` 判断；`TaskUpdate` 中 `task_type` 缺省时不限制）。数据库 `task_robot` 关联表与 `Task.robots` relationship 本就是多对多，无需迁移。

- 后端：`TaskCreate.robot_ids` / `TaskUpdate.robot_ids` 仅保留 `min_length=1`，巡逻场景由 validator 校验 `len > 1` 抛错
- 前端：`task-operate-drawer.vue` 巡逻任务单选 `NSelect`（受场景地图约束），播报任务 `multiple` 多选（不受场景约束，且隐藏场景地图输入框与 NAlert 提示）
- 类型：`robot_ids` 仍为 `number[]`

## 任务管理 · 列表筛选契约

`GET /task/manage/list`（`TaskQueryParams`）支持 `name` / `task_type` / `enabled` / `map_id` / `robot_id` / `schedule_enabled`，各筛选项互相独立组合：

- `schedule_enabled`：`1`（定时，`task.schedule_enabled=true`）/ `2`（无定时，`false`），与 `enabled` 同为 bool→`"1"/"2"` 字符串桥接，后端 `parse_optional_bool_value` 解析、空值/脏值收敛为 None
- 前端 `task-search.vue` 新增「定时状态」下拉（定时 / 无定时），`task-list-tab.vue` 搜索参数默认 `schedule_enabled: null`

## 任务管理 · 表演任务契约（养生操/八段锦）

`task_type` 新增取值 `performance`（前后端字符串约定，无枚举类）。行为与播报任务同型：机器人多选、不绑定场景地图、复用定时配置。

- `performance_steps: JSON`（`task` 表，复用 `broadcast_steps` 模式）：每套动作一个元素
  `[{ "action": "baduanjin_1", "music": "bdj_1", "play_count": 1, "interval": 0 }, ...]`
  - `action`：后端预设标识，前端只能下拉选择
  - `music`：**可选**（2026-10-21 起非必填，不选则无配乐）；预设标识 `bdj_*` 或用户上传 `upload:<sys_file_id>`（2026-10-19 起支持上传，仅自己可见；mp3/wav ≤20MB，超 5 分钟后端自动截取前 300s）
  - 套数 1-30（`PERFORMANCE_MAX_STEPS=30`）；`play_count` 1-99999；非最后一套 `interval` 必填（0-300 秒），最后一套为 `null`
  - 校验：后端 `PerformanceStepSchema` + `TaskCreate.validate_performance_steps`（`modules/task/schemas/task.py`），`upload:` 引用由 `PerformanceMusicService.validate_music_refs` 在创建/更新时校验（记录存在未删除 + **存储中文件物理存在**，防止绑定无法播放的脏引用）；前端弹窗提交前逐项校验
- 预设枚举接口（挂在 `/task/manage` 下，仅需登录）：
  - `GET /task/manage/performance/actions` → `PerformanceActionOption[]`（`value/label/duration_seconds`）
  - `GET /task/manage/performance/music` → `PerformanceMusicOption[]`（预设 + 当前用户上传；上传项 `duration_seconds` 为列表时实时探测的实际时长（截取后应为 300），探测失败为 null；`file_url` 预留为 null）
  - 试听契约：`file_id` 非空即可试听，统一走 `GET /admin/sys/file/{file_id}/preview?token=<JWT>`（支持 Range），前端 `getFilePreviewUrl(file_id)` 拼 URL、`<audio>` 播放。上传音乐 `file_id` 为自身；预设音乐 `file_id` 来自 `sys_file` 种子数据（alembic `0019_seed_performance_preset_music`，`file_path` 前缀 `performance_music/`，`PerformanceMusicService.get_preset_music_file_map` 动态查询，无硬编码 ID），未种入的预设试听按钮禁用；`bdj_full_12min` 已于 2026-10-21 从预设目录下线（`VALID_PERFORMANCE_MUSIC` 保留校验值兼容历史任务）
  - `POST /task/manage/performance/music/upload`（multipart）→ `PerformanceMusicUploadResult`（`value/label/duration_seconds/file_id/truncated`，`truncated=true` 表示超 5 分钟已截取）
  - `DELETE /task/manage/performance/music/{file_id}` → 删除自己上传的音乐，被表演任务引用返回 409
  - 预设清单（标识/名称/时长）来源是后端模块级常量（`_PERFORMANCE_ACTIONS`/`_PERFORMANCE_MUSIC`），不建表；预设音频文件种入 `sys_file`（固定 ID，`created_by=0` 系统内置，实体文件由迁移从 `database/seed_assets/performance_music/` 复制到存储）；上传音频复用 `sys_file` + `core.storage`，按 `created_by` + 扩展名（mp3/wav）识别
- 前端：`task-operate-drawer.vue` 表演类型渲染「表演动作编排」卡片（动作/音乐 NSelect + 播放次数/套间间隔 NInputNumber + 上移/下移/删除，最多 3 套）；类型文案/颜色映射在各 tab 同步（`performance` → 表演 / 自定义紫色）
- `TaskDefinitionSnapshot` 同步含 `performance_steps`（宽松 dict，容纳历史脏数据）；`TaskResponseData.performance_steps` 同样为宽松 dict（2026-10-22：防止单行脏数据导致整个任务列表 422，写入侧仍由 `TaskCreate`/`TaskUpdate` 严格校验）。执行详情表演时间线复用 `progress.points_status` 展示每套执行状态
- 内置任务：`TaskResponseData.is_builtin: boolean`（默认 `false`）。固定种子任务 `id=1`、名称“八段锦”、`is_builtin=true`，允许列表/详情查询和立即启动；任务管理更新请求仅在字段严格等于 `{robot_ids}` 时允许，其他字段更新及复制、删除、启禁用由后端拒绝。执行列表和执行记录不区分内置任务，暂停/恢复/停止与普通任务一致。前端名称旁显示“内置”，任务管理操作列只显示立即启动和编辑；编辑抽屉保留表演动作编排但禁用除机器人外的全部控件，提交仅携带 `robot_ids`。任务列表后端按 `is_builtin DESC, id DESC` 排序。历史快照中的 `sets` 由执行详情响应模型规范化为 `performance_steps`

## 机器人管理 · 麦克风蓝牙状态契约（2026-10-29）

- 链路：后端 gRPC 直连机器人 **agent 端**（`robot.grpc_config.agent`），不走控制面板 HTTP；proto 在子模块 `backend/grpc`：`protos/config/mic_bluetooth.proto`（`MicBluetoothService.GetMicBluetoothStatus` / `ReconnectMicBluetooth` / `DisconnectMicBluetooth`）
- 端点（挂 `/robot/manage`）：
  - `GET /robot/manage/{id}/mic-bluetooth/status`（权限 `robot:manage:list`）→ `{ status }`，status ∈ `已连接 / 未连接 / 未知`（机器人不可达、gRPC 未启用/未配置时为「未知」）
  - `POST /robot/manage/{id}/mic-bluetooth/reconnect`（权限 `robot:manage:restart`，复用重启权限点）→ 同上，返回重连（连接）后状态；机器人不可达/重连失败返回业务错误
  - `POST /robot/manage/{id}/mic-bluetooth/disconnect`（权限 `robot:manage:restart`）→ 同上，返回断开后状态；机器人不可达/断开失败返回业务错误
- `MicBluetoothStatusData` 为纯 BaseModel（不能用 `BaseRespEntity`，status 序列化器会把中文字符串转成 "1"）
- 前端：机器人卡片「服务器自启状态」行下方新增「麦克风蓝牙状态」行（权限 `robot:manage:restart` 控制整行）；已连接 success / 未连接 error / 未知 default；按钮随状态切换——未连接显示「连接」（调 reconnect），已连接显示「断开」（调 disconnect，带二次确认）；按钮带 loading，完成后单独刷新该台状态
- 单连接约束（2026-11-09）：麦克风同一时间最多连接一台机器人。连接某台机器人时，若列表中已有其他机器人处于「已连接」，前端弹窗二次确认并提示会先断开已连接的机器人（实际断开由 agent 端完成）
- 状态为实时查询不落库；agent 端需实现对应三个 RPC，未实现时前端显示「未知」
- **列表聚合（2026-10-29）**：`GET /robot/manage/list` 每条记录附带 `slot_status` / `mic_bluetooth_status`（后端逐台并发查询，单机失败兜底「未知」不拖垮整页）；前端列表页 10s 静默轮询只调 list 一个接口，初始加载与轮询不再逐台调状态接口（单独状态接口保留，供重启/重连动作后单台刷新）

## 参数配置 · 会议模式状态契约

会议指令配置已下线（2026-10-16）：参数配置页不再提供进入/退出指令输入，`robot_voice_config` 的两个指令列与 `NotifyMeetingModeChanged` gRPC 推送链路已移除。

仅保留会议模式**状态展示**：

| 字段 | 类型 | 说明 |
|------|------|------|
| `robot.meeting_mode` | `bool` | 会议模式状态（机器人表字段，随机器人列表接口返回）：`true`-已进入会议模式 |

- 状态由机器人侧上报写入（上报通道另行对接）；机器人侧仍可能以预设指令进入会议模式
- 前端：机器人列表卡片直接读 `robot.meeting_mode` 展示「监听中/未开启」tag（`robots/index.vue`）

### 会议模式手动切换（2026-10-30）

- 链路：与麦克风蓝牙同一模式 —— 后端 gRPC 直连机器人 **agent 端**，proto 在子模块 `backend/grpc`：`protos/config/meeting_mode.proto`（`MeetingModeService.SetMeetingMode(robot_id, enabled) → { success, meeting_mode, message }`）
- 端点：`POST /robot/manage/{id}/meeting-mode`（权限 `robot:manage:restart`，复用重启权限点），请求体 `{ enabled: bool }` → `{ meeting_mode }`；切换成功后后端把最新状态落库 `robot.meeting_mode`；机器人不可达/切换失败返回业务错误
- `MeetingModeUpdate` / `MeetingModeStatusData` 为纯 BaseModel
- 前端：机器人卡片「会议模式」行与自启/蓝牙行同款交互（状态 tag + 开启/关闭按钮，按钮带 loading，成功后就地更新 `robot.meeting_mode`）；按钮需 `robot:manage:restart` 权限
- agent 端需实现 `SetMeetingMode` RPC，未实现时切换提示「机器人当前不可达」（状态展示不受影响）

## 参数配置 · 音量控制契约（2026-12-18）

参数配置 → 语音合成设置新增「音量控制」卡片：

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `backpack_volume` | `int`（0-100） | `70` | 语音交互音量（原「背包音量」文案改名，字段名不变），滑至 0 即为静音 |
| `bgm_volume` | `int`（0-100） | `30` | 背景音乐音量（BGM 音量），滑至 0 即为静音 |

- 后端：`robot_voice_config` 新增两列（2.0 迁移 `0024`，非空 + server_default 兜底存量行）；`RobotVoiceConfigSchema` / `RobotVoiceConfigResponse` 增加两字段，null/空兜底为默认值，范围校验 0-100
- gRPC：`voice.proto` 的 `TTSConfigChangedRequest` 新增 `backpack_volume = 5`、`bgm_volume = 6`（proto3 新增字段向后兼容），随 TTS 音色/语速/音量并入同一变更组推送 middleware（重试队列 payload 同步携带）
- 前端：`Api.RobotConfig.VoiceConfig` 增加 `backpack_volume?` / `bgm_volume?`；`voice-synthesis-tab.vue` 单独一张「音量控制」卡片承载两行滑块（右侧百分比展示），位于语音合成设置卡片正下方同列；原语音合成设置的 TTS「音量」滑块已移除（`tts_volume` 字段保留，测试语音仍使用），随「保存设置」一起提交

## 机器人与场景绑定契约

## 场景地图新增/编辑字段契约

`POST /scene/map/add` 与 `PUT /scene/map/{map_id}` 共用同一套 Schema，前端两个入口（地图管理、地图编辑器）提交相同的核心字段集合。

### 前端提交字段（两个入口一致）

以下字段均为必填：

| 字段 | 前端类型 | 后端 Schema | 说明 |
|------|----------|-------------|------|
| `name` | `string` | `str` | 地图/场景名称 |
| `image_id` | `number` | `int` | 地图/场景图片文件ID |
| `width` | `number` | `int` | 图片宽度（像素），由上传图片自动回填 |
| `height` | `number` | `int` | 图片高度（像素），由上传图片自动回填 |
| `resolution` | `number` | `float` | 映射比例 |
| `start_point_x` | `number` | `float` | 扫图起始点X坐标 |
| `start_point_y` | `number` | `float` | 扫图起始点Y坐标 |

### 不在前端表单中填写的字段

| 字段 | 后端行为 |
|------|----------|
| `status` | 创建默认 `True`（启用），更新时不传则保持原值 |
| `group_id` / `group_name` | 不传则保持 `null`（未分组） |

### 后端 Schema 说明

- `SceneMapCreate` / `SceneMapUpdate` 中 `name`、`image_id`、`width`、`height`、`resolution`、`start_point_x`、`start_point_y` 必填。
- `group_id`、`group_name`、`status` 为可选。
- `nav_image_id` 仍可选，为空时后端保持原值或自动与 `image_id` 同步。

## 商户管理 + 商户开放 API 契约

### 数据模型

- `merchant`：`id, name, code(唯一), contact_name/phone/email, api_key(唯一,明文), api_secret_encrypted(Fernet加密), status, remark`
- `merchant_robot`：`merchant_id × robot_id` 多对多关联（商户绑定的可操作机器人）

### 后台管理接口（`/merchant`，JWT + 权限码 `merchant:list/add/edit/delete`）

- `GET /merchant/list`（分页）、`GET /merchant/{id}`（详情含 `robot_ids`）
- `POST /merchant/add` → 响应含 `api_secret` 明文（**仅本次返回**）
- `PUT /merchant/{id}`、`DELETE /merchant/{id}`、`PUT /merchant/{id}/toggle`
- `POST /merchant/{id}/reset-api-key` → 旧密钥立即失效，响应含新 `api_key`+`api_secret`（仅本次返回）
- `PUT /merchant/{id}/robots`（全量替换绑定机器人）
- 列表/详情响应**不含** `api_secret`；`status` 走 `BaseRespEntity` 的 `"1"/"2"` 桥接

### 商户开放 API（`/openapi/v1`，HMAC 签名鉴权，独立于 JWT）

请求头：`X-Api-Key` / `X-Timestamp`(秒) / `X-Nonce` / `X-Signature`
待签名串：`{METHOD}\n{path}\n{timestamp}\n{nonce}\n{sha256(raw_body 十六进制)}`
签名：`HMAC-SHA256(api_secret, 待签名串)` → 十六进制；时间戳容差 `MERCHANT__SIGN_TTL_SECONDS`；nonce 经 Redis `SET NX EX` 防重放。控制类接口请求体必须带 `robot_sn`，按 `Robot.serial_number` 解析并校验该机器人已绑定到当前商户；查询类接口 `robot_sn` 可选（`robots` 接口无参数）。

| 方法 | 路径 | 入参 | 复用实现 |
|------|------|------|----------|
| POST | `/openapi/v1/robots` | `{}` | `OpenApiService.list_robots`（返回 `id/name/sn`） |
| POST | `/openapi/v1/goto_point` | `robot_sn, point_id` | `NavigationClient.navigate_to_point`（gRPC `NavigationService.NavigateToPoint`，下发到 robot.agent；不落 Task） |
| POST | `/openapi/v1/navigate_route` | `robot_sn, point_ids[]` | `NavigationClient.navigate_route`（gRPC `NavigationService.NavigateRoute`，多点按序） |
| POST | `/openapi/v1/execute_task` | `robot_sn, task_id` | `start_execution`（仅下发 gRPC `run_now`，不写执行记录；响应 `data.action="started"`，不再返回 `record_id`/区分 resumed） |
| POST | `/openapi/v1/pause_task` | `robot_sn` | 查该 robot 活跃记录 → `pause_execution` |
| POST | `/openapi/v1/resume_task` | `robot_sn` | 查 paused 记录 → `resume_execution` |
| POST | `/openapi/v1/stop_task` | `robot_sn` | 查活跃记录 → `stop_execution` |
| POST | `/openapi/v1/speak` | `robot_sn, text, tts_params{voice,speed,volume}` | `VoiceConfigClient.test_tts`（复用 `VoiceConfigService.TestTTSConfig`，按入参即时播报） |

响应统一走 `ResponseModel`，`data` 为 `{ success, message, data? }`。鉴权/重放/超时失败 → 401（`TokenError`）；商户禁用/机器人未绑定 → 403（`ForbiddenError`）。

### 前端

- 页面 `frontend/src/views/open-merchant/merchant/`（已从 `views/merchant/` 迁入「开放商户」一级目录），样板参考 `manage/role`（NDrawer 表单 + NDataTable + TableHeaderOperation）
- API `frontend/src/service/api/merchant.ts`，类型 `frontend/src/typings/api/merchant.d.ts`
- 新增/重置成功用 `MerchantApiKeyModal` 展示 `api_key`+`api_secret`（secret 默认掩码、可切换显示、复制按钮），`NAlert` 提示"仅展示一次"

### 商户调用日志（`/merchant/call-log`，JWT + 权限码 `merchant:call-log:list/delete`）

由 `MerchantCallLogMiddleware` 自动捕获所有 `/openapi/v1/*` 调用（含鉴权失败）并落库到 `merchant_call_log` 表，**全程脱敏**：

- 数据模型 `merchant_call_log`：`merchant_id/name/code`(商户快照，api_key 无效时为空)、`api_key_masked`(脱敏)、`method/path/action`、`ip`、`request_params/response_result`(脱敏+截断 2000)、`response_code`、`success`、`elapsed_ms`、`error_msg`、`created_at`
- **脱敏边界**：`api_key` 经 `mask_api_key`(首6+`****`+尾4) 掩码；`X-Signature/X-Timestamp/X-Nonce` 绝不入库；请求/响应体经 `mask_secret_fields` 把 `secret/sign/password/token/api_key` 等键值替换 `***` 并截断；**保留** `robot_sn/point_ids/task_id/map_id/text` 等业务字段（排查必需、非凭证）。工具在 `core/security/mask.py`
- 后台接口（仿 operation-log）：`GET /merchant/call-log/list`(分页) / `/{id}`(详情含 params/result) / `/export`(同步 Excel) / `DELETE /batch/delete` / `/clear?days=` / `DELETE /{id}`；导出复用注册表 `merchant_call_log`
- 前端页面 `frontend/src/views/open-merchant/call-log/`，API `frontend/src/service/api/call-log.ts`，类型 `Api.Merchant.CallLog*`；导出按钮复用异步导出任务 `submitExport('merchant_call_log', ...)`

## 参数配置 · 人脸识别契约

「参数配置」页人脸识别（`/robot/config/face*`）**不走设备 gRPC**，增删改直接调用阿里云 facebody（`FaceService`），把每条本地记录注册为人脸库 `lvya` 的一个 entity。

- `RobotFaceRecognitionResponse` 字段：`id, person_name, photo_url, broadcast_text, entity_id?, face_id?, created_at, updated_at, grpc_status?`
- `entity_id`：阿里云实体 ID，取本地记录主键字符串 `str(id)`；`face_id`：阿里云人脸图片 ID（换图替换时用于定位旧图）
- `grpc_status` 对 face 恒为 `"synced"`（不再出现 `pending_retry`/`disabled`）；注册失败由后端抛错返回，前端按统一错误处理
- 一致性语义：create/update 阿里云注册失败 → 回滚本地（不留残桩）；delete 以本地为准，阿里云删除 best-effort
- 语音 / 速度 / 电量三类配置仍走 gRPC 推送 + 重试队列，不受影响

## 参数配置 · gRPC 推送 1s 防重契约

语音 / 速度 / 电量三类配置保存会触发 gRPC 推送，前后端各有防重，避免 1s 内重复下发：

- **后端兜底**：推送唯一入口 `RobotConfigService._push_with_retry`（`modules/robot/services/robot_config_service.py`）在调 RPC 前先过进程内去重门 `modules/grpc/push_dedup.py`，键 = `(service, method, robot_id, payload_hash)`，窗口 1s；只压「字节级完全相同」的重复（不同值如速度 low→high 照常下发），命中即返回 `"synced"` 并记 `grpc push suppressed(dedup ...)` 日志。仅进程内、非权威（误压由重试队列兜底）。
- **前端源头**：`settings` 下 voice / speed / battery 三个保存 handler 用顶层互斥（`if (saving.value) return` → 立即 `saving.value = true` → try/finally 释放），锁先于任何 await 置位，挡双击。
- `grpc_status` 取值不变：`synced` / `pending_retry` / `disabled`；前端按现有文案映射，无需改类型。地图保存 / 任务广播 / 切换地图暂未接入去重门，结构类似可后续复用。
- **超时对齐**：实时 RPC 单次超时 `settings.GRPC.TIMEOUT_SECONDS=30s`（默认 + `.env.prod`/`.env.test`）；前端 `robot-config.ts` 触发 gRPC 的 5 个接口（语音保存/测试、速度、电量）用 `timeout: ROBOT_CONFIG_GRPC_TIMEOUT_MS(30s)` 覆盖全局默认 10s，避免前端先于后端 RPC 超时。其余接口仍走全局 10s。
- **地图保存推送并发**：`SceneMapNavImageService._notify_map_saved` 用 `asyncio.gather + Semaphore(16)` 并发下发，每机器人独立 db session（`_push_map_to_one`，AsyncSession 不可跨任务共享）。仍是「广播全部启用 middleware/agent 的机器人」；同一机器人配两端会收到两次（不同服务地址，设计内）。地图保存为后台 `asyncio.create_task` 即发即忘，并发只影响设备收图延迟。

## 完成前检查清单

- [ ] 后端响应结构与前端类型定义匹配
- [ ] 字段名 `snake_case` 一致
- [ ] Status 字段桥接正确（`enableStatusToBoolean()` + `BaseRespEntity` 序列化）
- [ ] 时间字段格式正确（`YYYY-MM-DD HH:mm:ss`）
- [ ] Swagger 注释与实现一致
- [ ] 分页参数和返回格式符合 `ResponsePageModel` 规范
