# 吉大二院智能机器人管理平台数据库设计文档

| 项目 | 内容 |
| --- | --- |
| 文档版本 | V1.0 |
| 编制日期 | 2026-12-21 |
| 数据库 | PostgreSQL |
| ORM | SQLAlchemy 2.0（异步，`asyncpg`） |
| 迁移工具 | Alembic，当前代码迁移头为 `0024` |
| 设计依据 | `backend/database/models/`、`backend/database/alembic/versions/`、`backend/plugins/multi_tenant/` |
| 结构规模 | 47 张模型表：44 张核心迁移表、1 张模型定义表、2 张可选多租户表 |

> 本文依据当前代码静态生成，未连接运行环境数据库执行元数据核验。`doc/db/init.sql` 是 2026-06-04 的 PostgreSQL 17.6 快照，早于当前迁移基线；本文优先采用当前模型及截至 `0024` 的迁移定义。

## 1. 设计目标与范围

数据库支撑以下能力：

- 平台用户、应用用户、角色、菜单和权限管理。
- 机器人型号、设备、实时状态、事件、语音及人脸识别配置。
- 场景分组、地图、标注、物体和导航路径管理。
- 巡逻、播报、表演任务的定义、调度、机器人分配和执行记录。
- 商户开放 API、商户与机器人授权关系及调用审计。
- 语音问诊会话与问答轮次存储。
- 会议纪要、发言人及逐字稿片段存储。
- 文件、通知、字典、配置、日志、导出、定时任务和 gRPC 重试等通用能力。
- 可选的多租户行级数据隔离。

### 1.1 表规模口径

| 分类 | 数量 | 说明 |
| --- | ---: | --- |
| 核心迁移表 | 44 | 由当前 `0001`～`0024` 迁移链创建并保留 |
| 模型定义表 | 1 | `sys_permission` 有 ORM 模型和业务代码，但当前迁移链未创建 |
| 多租户插件表 | 2 | `sys_tenant`、`sys_user_tenant`，安装插件后生成 |
| 合计 | 47 | 加载全部核心模型及多租户模型后的 ORM 元数据数量 |

Alembic 自动维护 `alembic_version` 版本表，该表不属于业务模型，未计入上述 47 张表。

## 2. 总体设计

### 2.1 通用字段

除关联表外，业务表均继承 `Base = DataClassBase + LogicMixin + DateTimeMixin`，包含以下公共字段。后文各表仅列业务字段，公共字段不再重复。

| 字段 | PostgreSQL 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `id` | `BIGINT` | 是 | 雪花算法生成 | 主键，同时建立唯一索引 |
| `deleted_at` | `TIMESTAMPTZ` | 否 | `NULL` | 软删除时间；`NULL` 表示有效数据 |
| `created_at` | `TIMESTAMPTZ` | 是 | ORM 当前时间 | 创建时间 |
| `updated_at` | `TIMESTAMPTZ` | 否 | `NULL`，更新时刷新 | 最近更新时间 |

设计约定：

- 主键统一使用 64 位整数，由 `database/utils/snowflake.py` 在应用侧生成，不依赖数据库自增序列。
- 默认查询通过 ORM 事件追加 `deleted_at IS NULL`；审计或恢复场景可使用 `include_deleted=True` 显式查询已删除数据。
- 时间字段带时区，应用时区为 `Asia/Shanghai`；接口统一格式化为 `YYYY-MM-DD HH:mm:ss`。
- 表名、字段名使用 `snake_case`；普通表主键为 `id`，关联表使用复合主键。
- `status` 并非统一类型：启用状态使用 `BOOLEAN`，登录结果也使用 `BOOLEAN`，流程状态使用字符串。前端启用状态按 `"1"`/`"2"` 与后端布尔值桥接。
- 下文“默认值”主要指 ORM 客户端默认值；数据库服务端默认值以对应 Alembic DDL 为准。
- `JSON` 为 SQLAlchemy JSON 类型；部分历史结构使用 `TEXT` 保存 JSON 字符串，两者不可混用。

### 2.2 类型映射

| 设计类型 | 用途 |
| --- | --- |
| `BIGINT` | 主键、外键、用户 ID、文件大小 |
| `VARCHAR(n)` | 编码、名称、状态及有限长度文本 |
| `TEXT` | 长文本、日志、部分 JSON 字符串 |
| `BOOLEAN` | 启用、系统内置、成功/失败等二值状态 |
| `INTEGER` | 数量、排序、时长、百分比、重试次数 |
| `FLOAT` | 坐标、速度、电量、耗时及置信度以外的浮点数 |
| `TIMESTAMPTZ` | 业务时间、审计时间 |
| `DATE` / `TIME` | 单次调度日期与开始时间 |
| `JSON` | 任务快照、步骤、进度、配置和请求载荷 |
| `BIGINT[]` | 通知目标角色、目标用户 ID 列表 |
| PostgreSQL `ENUM` | `robotstatus`、`menutype`、`configtype`、`configgroup` |

### 2.3 外键与删除策略

| 策略 | 使用场景 |
| --- | --- |
| `CASCADE` | 字典与字典项、菜单树、场景分组树、地图与地图内容、任务与点位，以及多对多关联记录 |
| `SET NULL` | 任务与地图、执行记录与机器人/地图/触发用户、任务点位与标注 |
| 默认 `NO ACTION` | 机器人型号、机器人绑定地图、会议及语音问诊等主要归属关系 |
| 逻辑关联 | 日志操作人、文件上传人、通知阅读人、导出任务模板等未声明物理外键的字段 |

业务删除通常先写 `deleted_at`，不会触发物理外键的级联动作；物理级联主要在真正执行 `DELETE` 时生效。

## 3. 核心关系图

### 3.1 用户、角色与菜单

```mermaid
erDiagram
    SYS_USER ||--o{ SYS_USER_ROLE : "用户角色"
    SYS_ROLE ||--o{ SYS_USER_ROLE : "角色用户"
    SYS_ROLE ||--o{ SYS_ROLE_MENU : "角色菜单"
    SYS_MENU ||--o{ SYS_ROLE_MENU : "菜单授权"
    SYS_MENU ||--o{ SYS_MENU : "父子菜单"
    SYS_USER ||--o{ SYS_USER_TENANT : "可选"
    SYS_TENANT ||--o{ SYS_USER_TENANT : "可选"
```

`sys_permission` 是独立细粒度权限定义表；当前模型没有它与角色、菜单之间的物理关联表。现行 RBAC 主链为“用户—角色—菜单/权限标识”。

### 3.2 机器人、地图与任务

```mermaid
erDiagram
    ROBOT_MODEL ||--o{ ROBOT : "型号"
    SCENE_GROUP ||--o{ SCENE_GROUP : "父分组"
    SCENE_GROUP ||--o{ SCENE_MAP : "地图分组"
    SCENE_MAP ||--o{ SCENE_MAP_ANNOTATION : "标注"
    SCENE_MAP ||--o{ SCENE_MAP_OBJECT : "物体"
    SCENE_MAP ||--o{ SCENE_MAP_PATH : "路径"
    SCENE_MAP_ANNOTATION ||--o{ SCENE_MAP_PATH : "起点/终点"
    SCENE_MAP ||--o{ ROBOT : "绑定地图"
    ROBOT ||--|| ROBOT_STATUS_RECORD : "实时状态"
    ROBOT ||--|| ROBOT_VOICE_CONFIG : "语音配置"
    ROBOT ||--o{ ROBOT_EVENT_LOG : "事件"
    TASK ||--o{ TASK_POINT : "巡逻点位"
    TASK ||--o{ TASK_ROBOT : "任务分配"
    ROBOT ||--o{ TASK_ROBOT : "机器人任务"
    SCENE_MAP ||--o{ TASK : "执行地图"
    ROBOT ||--o{ TASK_EXECUTION_RECORD : "执行记录"
    SCENE_MAP ||--o{ TASK_EXECUTION_RECORD : "执行场景"
    SYS_USER ||--o{ TASK_EXECUTION_RECORD : "触发用户"
```

### 3.3 开放 API、问诊与会议纪要

```mermaid
erDiagram
    MERCHANT ||--o{ MERCHANT_ROBOT : "授权"
    ROBOT ||--o{ MERCHANT_ROBOT : "被授权"
    MERCHANT ||--o{ MERCHANT_CALL_LOG : "逻辑关联"
    ROBOT ||--o{ VOICE_CONSULTATION_SESSION : "问诊会话"
    VOICE_CONSULTATION_SESSION ||--o{ VOICE_CONSULTATION_TURN : "问答轮次"
    ROBOT ||--o{ MEETING_MINUTE : "会议纪要"
    MEETING_MINUTE ||--o{ MEETING_MINUTE_SPEAKER : "发言人"
    MEETING_MINUTE ||--o{ MEETING_MINUTE_SEGMENT : "逐字稿"
    MEETING_MINUTE_SPEAKER ||--o{ MEETING_MINUTE_SEGMENT : "发言归属"
```

`merchant_call_log.merchant_id` 仅为逻辑关联，没有物理外键；无效或缺失 API Key 的调用也允许落日志。

## 4. 表清单

| 领域 | 表 |
| --- | --- |
| 用户与权限 | `sys_user`、`app_user`、`sys_role`、`sys_user_role`、`sys_menu`、`sys_role_menu`、`sys_permission` |
| 系统支撑 | `sys_config`、`sys_dict`、`sys_dict_item`、`sys_file`、`sys_notice`、`sys_notice_read`、`sys_login_log`、`sys_operation_log`、`sys_ip_blacklist`、`sys_export_template`、`sys_export_task`、`sys_scheduled_task`、`sys_scheduled_task_log`、`plugin_registry` |
| 多租户（可选） | `sys_tenant`、`sys_user_tenant` |
| 机器人 | `robot_model`、`robot`、`robot_status_record`、`robot_event_log`、`robot_voice_config`、`robot_face_recognition` |
| 场景地图 | `scene_group`、`scene_map`、`scene_map_annotation`、`scene_map_object`、`scene_map_path` |
| 任务 | `task`、`task_point`、`task_robot`、`task_execution_record`、`grpc_retry_task` |
| 商户开放 API | `merchant`、`merchant_robot`、`merchant_call_log` |
| 语音问诊 | `voice_consultation_session`、`voice_consultation_turn` |
| 会议纪要 | `meeting_minute`、`meeting_minute_speaker`、`meeting_minute_segment` |

## 5. 数据字典

### 5.1 用户与权限

#### 5.1.1 `sys_user`：系统用户表

存储后台管理用户及认证信息。

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `username` | `VARCHAR(50)` | 是 | — | 登录用户名 |
| `password` | `VARCHAR(255)` | 是 | — | bcrypt 密码哈希 |
| `nickname` | `VARCHAR(100)` | 否 | `NULL` | 昵称 |
| `email` | `VARCHAR(100)` | 否 | `NULL` | 邮箱 |
| `phone` | `VARCHAR(20)` | 否 | `NULL` | 手机号 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `is_superuser` | `BOOLEAN` | 是 | `FALSE` | 超级管理员标识 |
| `last_login_at` | `TIMESTAMPTZ` | 否 | `NULL` | 最后登录时间 |
| `last_login_ip` | `VARCHAR(50)` | 否 | `NULL` | 最后登录 IP |
| `avatar` | `TEXT` | 否 | `NULL` | 头像 URL |
| `last_tenant_id` | `BIGINT` | 否 | `NULL` | 最后选择的租户 ID，逻辑关联 |

约束与索引：`username` 唯一并建立 `ix_sys_user_username`；主键使用公共唯一索引。

#### 5.1.2 `app_user`：应用用户表

存储移动端或外部应用用户，与后台 `sys_user` 分离。

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(255)` | 是 | — | 用户名称 |
| `phone_code` | `VARCHAR(10)` | 是 | — | 国际区号，如 `+86` |
| `phone` | `VARCHAR(13)` | 是 | — | 手机号 |
| `password` | `VARCHAR(255)` | 否 | 空字符串 | 密码哈希 |
| `email` | `VARCHAR(255)` | 否 | `NULL` | 邮箱 |
| `wx_openid` | `VARCHAR(255)` | 否 | `NULL` | 微信 OpenID |
| `wx_unionid` | `VARCHAR(255)` | 否 | `NULL` | 微信 UnionID |

当前模型未对手机号、邮箱、OpenID 或 UnionID 声明唯一约束。

#### 5.1.3 `sys_role`：系统角色表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 角色名称 |
| `desc` | `TEXT` | 否 | `NULL` | 角色描述；`desc` 在 SQL 中需转义 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `is_default` | `BOOLEAN` | 是 | `FALSE` | 默认角色标识 |
| `is_system` | `BOOLEAN` | 是 | `FALSE` | 系统内置标识 |
| `sort` | `INTEGER` | 是 | `0` | 排序号 |

约束：`name` 唯一。

#### 5.1.4 `sys_user_role`：用户角色关联表

| 字段 | 类型 | 必填 | 外键/约束 | 说明 |
| --- | --- | --- | --- | --- |
| `user_id` | `BIGINT` | 是 | PK，FK → `sys_user.id`，`CASCADE` | 用户 ID |
| `role_id` | `BIGINT` | 是 | PK，FK → `sys_role.id`，`CASCADE` | 角色 ID |

复合主键 `(user_id, role_id)` 防止重复授权。

#### 5.1.5 `sys_menu`：系统菜单表

菜单、目录、按钮和外部链接统一存储，通过 `parent_id` 构成树。

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `parent_id` | `BIGINT` | 否 | `NULL` | 父菜单；FK → `sys_menu.id`，`CASCADE` |
| `name` | `VARCHAR(100)` | 是 | — | 菜单名称/路由名 |
| `path` | `VARCHAR(255)` | 否 | `NULL` | 路由路径 |
| `component` | `VARCHAR(255)` | 否 | `NULL` | 前端组件路径 |
| `redirect` | `VARCHAR(255)` | 否 | `NULL` | 重定向路径 |
| `permission` | `VARCHAR(100)` | 否 | `NULL` | 权限标识，如 `sys:user:list` |
| `meta_icon` | `VARCHAR(50)` | 否 | `NULL` | 图标 |
| `meta_icon_type` | `VARCHAR(2)` | 是 | `'1'` | `1`-Iconify，`2`-本地图标 |
| `meta_hidden` | `BOOLEAN` | 是 | `FALSE` | 是否隐藏 |
| `meta_href` | `VARCHAR(500)` | 否 | `NULL` | 外部链接 |
| `meta_keep_alive` | `BOOLEAN` | 是 | `FALSE` | 是否缓存路由 |
| `meta_affix` | `BOOLEAN` | 是 | `FALSE` | 是否固定标签页 |
| `meta_breadcrumb` | `BOOLEAN` | 是 | `TRUE` | 是否显示面包屑 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `is_system` | `BOOLEAN` | 是 | `FALSE` | 系统内置标识 |
| `type` | `ENUM menutype` | 是 | `MENU` | `CATALOG`/`MENU`/`BUTTON`/`EXTERNAL` |
| `sort` | `INTEGER` | 是 | `0` | 同级排序 |

#### 5.1.6 `sys_role_menu`：角色菜单关联表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `role_id` | `BIGINT` | 是 | — | PK，FK → `sys_role.id`，`CASCADE` |
| `menu_id` | `BIGINT` | 是 | — | PK，FK → `sys_menu.id`，`CASCADE` |
| `permission` | `VARCHAR(255)` | 是 | `read` | 权限类型，如 `read`、`write`、`delete` |

复合主键为 `(role_id, menu_id)`。

#### 5.1.7 `sys_permission`：系统权限表（模型定义）

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 权限名称 |
| `code` | `VARCHAR(100)` | 是 | — | 权限编码 |
| `description` | `TEXT` | 否 | `NULL` | 权限描述 |
| `resource_path` | `VARCHAR(255)` | 否 | `NULL` | API 路径或菜单 URL |
| `method` | `VARCHAR(10)` | 否 | `NULL` | HTTP 方法 |
| `category` | `VARCHAR(50)` | 否 | `NULL` | 权限分类 |
| `type` | `VARCHAR(20)` | 是 | `api` | `api`/`menu`/`button`/`data` 等 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `sort` | `INTEGER` | 是 | `0` | 排序号 |

约束与索引：`code` 唯一并建立 `ix_sys_permission_code`。

> 当前 `alembic/env.py` 未导入该模型，迁移链中也没有对应 `create_table`。部署核验时应确认目标库是否已有该表；若需通过 Alembic 全量重建，应补充独立迁移并注册模型。

### 5.2 系统支撑

#### 5.2.1 `sys_config`：系统配置表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `key` | `VARCHAR(100)` | 是 | — | 配置键 |
| `value` | `VARCHAR(255)` | 是 | — | 当前配置值 |
| `default_value` | `VARCHAR(255)` | 否 | `NULL` | 默认值 |
| `validation_rule` | `VARCHAR(255)` | 否 | `NULL` | 校验规则 |
| `description` | `VARCHAR(255)` | 否 | `NULL` | 描述 |
| `type` | `ENUM configtype` | 是 | `STRING` | `STRING`/`NUMBER`/`BOOLEAN`/`JSON`/`ARRAY` |
| `group` | `ENUM configgroup` | 是 | `SYSTEM` | `SYSTEM`/`SECURITY`/`LOG`/`NETWORK`/`STORAGE`/`CUSTOM` |
| `is_system` | `BOOLEAN` | 是 | `FALSE` | 系统内置配置标识 |

约束与索引：`key` 唯一并建立 `ix_sys_config_key`；`group` 是 SQL 关键字，手写 SQL 时使用 `"group"`。

#### 5.2.2 `sys_dict`：系统字典表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 字典名称 |
| `code` | `VARCHAR(100)` | 是 | — | 字典编码 |
| `description` | `TEXT` | 否 | `NULL` | 描述 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `is_system` | `BOOLEAN` | 是 | `FALSE` | 系统内置标识 |
| `sort` | `INTEGER` | 是 | `0` | 排序号 |

约束与索引：`code` 唯一并建立 `ix_sys_dict_code`。

#### 5.2.3 `sys_dict_item`：系统字典项表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `dict_id` | `BIGINT` | 是 | — | 所属字典；FK → `sys_dict.id`，`CASCADE` |
| `value` | `VARCHAR(100)` | 是 | — | 字典项值 |
| `label` | `VARCHAR(100)` | 是 | — | 展示文本 |
| `description` | `TEXT` | 否 | `NULL` | 描述 |
| `ext_info` | `TEXT` | 否 | `NULL` | JSON 格式扩展信息 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `sort` | `INTEGER` | 是 | `0` | 排序号 |

#### 5.2.4 `sys_file`：系统文件表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `original_name` | `VARCHAR(500)` | 是 | — | 原始文件名 |
| `stored_name` | `VARCHAR(500)` | 是 | — | 存储文件名 |
| `file_path` | `VARCHAR(1000)` | 是 | — | 存储路径 |
| `file_size` | `BIGINT` | 是 | — | 文件大小，字节 |
| `mime_type` | `VARCHAR(200)` | 是 | — | MIME 类型 |
| `extension` | `VARCHAR(20)` | 是 | — | 扩展名 |
| `created_by` | `BIGINT` | 是 | — | 上传用户 ID，逻辑关联 |
| `storage_platform` | `VARCHAR(50)` | 是 | `local` | 存储平台标识 |
| `hash` | `VARCHAR(64)` | 否 | `NULL` | SHA-256 哈希 |

#### 5.2.5 `sys_notice`：系统通知表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `title` | `VARCHAR(200)` | 是 | — | 标题 |
| `content` | `TEXT` | 是 | — | 内容，可包含 HTML |
| `sender_id` | `BIGINT` | 是 | — | 发送者 ID，逻辑关联 |
| `sender_name` | `VARCHAR(100)` | 是 | — | 发送者名称快照 |
| `type` | `VARCHAR(50)` | 是 | `system` | `announcement`/`system`/`operation`/`approval` |
| `target_type` | `VARCHAR(50)` | 是 | `all` | `all`/`role`/`user` |
| `target_role_ids` | `BIGINT[]` | 否 | `NULL` | 按角色推送时的角色 ID 数组 |
| `target_user_ids` | `BIGINT[]` | 否 | `NULL` | 指定用户推送时的用户 ID 数组 |
| `priority` | `VARCHAR(20)` | 是 | `normal` | `low`/`normal`/`high`/`urgent` |
| `status` | `BOOLEAN` | 是 | `FALSE` | `FALSE`-草稿，`TRUE`-已发布 |
| `published_at` | `TIMESTAMPTZ` | 否 | `NULL` | 发布时间 |

#### 5.2.6 `sys_notice_read`：通知阅读记录表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `user_id` | `BIGINT` | 是 | — | 用户 ID，逻辑关联 |
| `notice_id` | `BIGINT` | 是 | — | 通知 ID，逻辑关联 |
| `is_read` | `BOOLEAN` | 是 | `FALSE` | 已读标识 |
| `read_at` | `TIMESTAMPTZ` | 否 | `NULL` | 阅读时间 |

约束与索引：唯一约束 `(user_id, notice_id)`；普通索引 `notice_id`、`user_id`。

#### 5.2.7 `sys_login_log`：登录日志表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `username` | `VARCHAR(50)` | 是 | — | 登录用户名快照 |
| `ip` | `VARCHAR(50)` | 否 | `NULL` | 客户端 IP |
| `status` | `BOOLEAN` | 是 | — | `TRUE`-成功，`FALSE`-失败 |
| `detail` | `VARCHAR(255)` | 否 | `NULL` | 登录结果详情 |
| `user_agent` | `VARCHAR(500)` | 否 | `NULL` | 客户端 User-Agent |
| `login_time` | `TIMESTAMPTZ` | 是 | — | 登录时间 |

索引：`ix_sys_login_log_username(username)`。

#### 5.2.8 `sys_operation_log`：操作日志表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `user_id` | `BIGINT` | 是 | — | 操作人 ID，逻辑关联 |
| `username` | `VARCHAR(50)` | 是 | — | 操作人用户名快照 |
| `module` | `VARCHAR(50)` | 是 | — | 操作模块 |
| `action` | `VARCHAR(50)` | 是 | — | 操作类型 |
| `description` | `VARCHAR(255)` | 否 | `NULL` | 操作描述 |
| `method` | `VARCHAR(10)` | 否 | `NULL` | HTTP 方法 |
| `path` | `VARCHAR(255)` | 否 | `NULL` | 请求路径 |
| `ip` | `VARCHAR(50)` | 否 | `NULL` | 客户端 IP |
| `request_params` | `TEXT` | 否 | `NULL` | 请求参数 |
| `response_code` | `INTEGER` | 否 | `NULL` | 响应状态码 |
| `response_result` | `TEXT` | 否 | `NULL` | 响应结果 |
| `elapsed_ms` | `FLOAT` | 否 | `NULL` | 请求耗时，毫秒 |

索引：`ix_sys_operation_log_user_id(user_id)`。

#### 5.2.9 `sys_ip_blacklist`：IP 黑名单表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `ip` | `VARCHAR(64)` | 是 | — | IPv4/IPv6 地址 |
| `type` | `VARCHAR(16)` | 是 | `permanent` | `permanent`/`temporary` |
| `reason` | `VARCHAR(255)` | 否 | `NULL` | 加入原因 |
| `expire_at` | `TIMESTAMPTZ` | 否 | `NULL` | 过期时间；临时类型应填写 |
| `creator_id` | `BIGINT` | 否 | `NULL` | 创建人 ID，系统自动写入时为空 |

约束与索引：`ip` 唯一并建立 `ix_sys_ip_blacklist_ip`。

#### 5.2.10 `sys_export_template`：导出模板表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(200)` | 是 | — | 模板名称 |
| `module_key` | `VARCHAR(50)` | 是 | — | 模块标识 |
| `columns` | `TEXT` | 是 | — | 列配置 JSON 字符串 |
| `joins_config` | `TEXT` | 否 | `NULL` | JOIN 配置 JSON；为空表示单表 |
| `description` | `VARCHAR(500)` | 否 | `NULL` | 模板描述 |
| `created_by` | `BIGINT` | 是 | — | 创建者 ID，逻辑关联 |

索引：`ix_sys_export_template_module_key(module_key)`。

#### 5.2.11 `sys_export_task`：异步导出任务表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `task_name` | `VARCHAR(200)` | 是 | — | 任务名称 |
| `module_key` | `VARCHAR(50)` | 是 | — | 模块标识 |
| `template_id` | `BIGINT` | 否 | `NULL` | 导出模板 ID，逻辑关联 |
| `query_params_json` | `TEXT` | 是 | — | 查询参数 JSON 字符串 |
| `created_by` | `BIGINT` | 是 | — | 创建者 ID，逻辑关联 |
| `status` | `VARCHAR(20)` | 是 | `pending` | `pending`/`processing`/`completed`/`failed`/`expired` |
| `total_rows` | `INTEGER` | 否 | `NULL` | 导出总行数 |
| `file_path` | `VARCHAR(500)` | 否 | `NULL` | 导出文件路径 |
| `file_size` | `INTEGER` | 否 | `NULL` | 文件大小，字节 |
| `error_message` | `TEXT` | 否 | `NULL` | 错误信息 |
| `started_at` | `TIMESTAMPTZ` | 否 | `NULL` | 开始时间 |
| `finished_at` | `TIMESTAMPTZ` | 否 | `NULL` | 完成时间 |

索引：`ix_sys_export_task_module_key(module_key)`。

#### 5.2.12 `sys_scheduled_task`：定时任务表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 任务名称 |
| `task_key` | `VARCHAR(200)` | 是 | — | 任务唯一标识 |
| `cron_expression` | `VARCHAR(100)` | 是 | — | Cron 表达式 |
| `description` | `VARCHAR(500)` | 否 | `NULL` | 描述 |
| `trigger_type` | `VARCHAR(20)` | 是 | `cron` | `cron`/`interval`/`date` |
| `trigger_params` | `TEXT` | 否 | `NULL` | 触发参数 JSON 字符串 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `module` | `VARCHAR(100)` | 否 | `NULL` | 来源模块 |
| `function_path` | `VARCHAR(200)` | 否 | `NULL` | 执行函数路径 |
| `is_system` | `BOOLEAN` | 是 | `FALSE` | 系统任务标识 |
| `last_run_at` | `TIMESTAMPTZ` | 否 | `NULL` | 上次执行时间 |
| `next_run_at` | `TIMESTAMPTZ` | 否 | `NULL` | 下次执行时间 |
| `last_status` | `VARCHAR(20)` | 否 | `NULL` | `success`/`failed`/`running` |
| `timeout` | `INTEGER` | 是 | `300` | 超时时间，秒 |
| `max_retries` | `INTEGER` | 是 | `0` | 最大重试次数 |
| `concurrent_policy` | `VARCHAR(20)` | 是 | `skip` | `skip`/`replace`/`run` |

约束与索引：`task_key` 唯一并建立 `ix_sys_scheduled_task_task_key`。

#### 5.2.13 `sys_scheduled_task_log`：定时任务执行日志表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `task_id` | `BIGINT` | 是 | — | 定时任务 ID，逻辑关联 |
| `task_name` | `VARCHAR(100)` | 是 | — | 任务名称快照 |
| `task_key` | `VARCHAR(200)` | 是 | — | 任务标识快照 |
| `status` | `VARCHAR(20)` | 是 | `running` | `running`/`success`/`failed`/`timeout` |
| `start_time` | `TIMESTAMPTZ` | 否 | `NULL` | 开始时间 |
| `end_time` | `TIMESTAMPTZ` | 否 | `NULL` | 结束时间 |
| `duration_ms` | `FLOAT` | 否 | `NULL` | 执行耗时，毫秒 |
| `result` | `TEXT` | 否 | `NULL` | 执行结果 |
| `error_message` | `TEXT` | 否 | `NULL` | 错误信息 |
| `retry_count` | `INTEGER` | 是 | `0` | 已重试次数 |
| `triggered_by` | `VARCHAR(20)` | 是 | `scheduler` | `scheduler`/`manual` |

索引：`ix_sys_scheduled_task_log_task_id(task_id)`。

#### 5.2.14 `plugin_registry`：插件注册表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 插件名称 |
| `version` | `VARCHAR(50)` | 是 | — | 已安装版本 |
| `is_installed` | `BOOLEAN` | 是 | `TRUE` | 安装状态 |
| `installed_at` | `TIMESTAMPTZ` | 是 | — | 安装时间 |

约束与索引：`name` 唯一并建立 `ix_plugin_registry_name`。

### 5.3 多租户插件（可选）

安装多租户插件后增加 `sys_tenant` 和 `sys_user_tenant`。插件还会为以下 7 张表现有字段之外动态追加可空 `tenant_id BIGINT`：

- 严格隔离：`sys_role`、`sys_file`、`app_user`、`sys_operation_log`、`sys_login_log`。
- 可选隔离：`sys_menu`、`sys_notice`；`tenant_id IS NULL` 表示全局数据。

这些动态列没有声明到 `sys_tenant.id` 的物理外键，隔离依赖租户上下文、查询插件和中间件共同实现。

#### 5.3.1 `sys_tenant`：租户表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 租户名称 |
| `code` | `VARCHAR(50)` | 是 | — | 租户编码 |
| `description` | `TEXT` | 否 | `NULL` | 描述 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `config` | `TEXT` | 否 | `NULL` | 租户配置 JSON 字符串 |
| `contact_name` | `VARCHAR(100)` | 否 | `NULL` | 联系人 |
| `contact_email` | `VARCHAR(100)` | 否 | `NULL` | 联系邮箱 |
| `contact_phone` | `VARCHAR(20)` | 否 | `NULL` | 联系手机 |
| `max_users` | `INTEGER` | 是 | `100` | 最大用户数 |

约束与索引：`name` 唯一；`code` 唯一并建立 `ix_sys_tenant_code`。

#### 5.3.2 `sys_user_tenant`：用户租户关联表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `user_id` | `BIGINT` | 是 | — | PK，FK → `sys_user.id`，`CASCADE` |
| `tenant_id` | `BIGINT` | 是 | — | PK，FK → `sys_tenant.id`，`CASCADE` |
| `role` | `VARCHAR(50)` | 是 | `member` | 租户内角色：`owner`/`admin`/`member` |

复合主键为 `(user_id, tenant_id)`。

### 5.4 机器人

#### 5.4.1 `robot_model`：机器人型号表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 型号名称 |
| `brand` | `VARCHAR(100)` | 是 | — | 品牌 |
| `model` | `VARCHAR(100)` | 是 | — | 型号标识 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `sort` | `INTEGER` | 是 | `0` | 排序号 |

#### 5.4.2 `robot`：机器人表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 机器人名称 |
| `model_id` | `BIGINT` | 是 | — | 型号 ID；FK → `robot_model.id` |
| `serial_number` | `VARCHAR(100)` | 是 | — | 设备序列号 |
| `map_id` | `BIGINT` | 否 | `NULL` | 绑定地图；FK → `scene_map.id` |
| `status` | `ENUM robotstatus` | 是 | `inactive` | `online`/`offline`/`inactive` |
| `speed_level` | `VARCHAR(20)` | 否 | `NULL` | `normal`/`slow`/`low` |
| `battery_threshold` | `INTEGER` | 否 | `NULL` | 电量报警阈值，百分比 |
| `grpc_config` | `JSON` | 否 | `NULL` | agent、middleware、ros 三套连接配置 |
| `meeting_mode` | `BOOLEAN` | 是 | `FALSE` | 机器人侧上报的会议模式状态 |

约束：`serial_number` 唯一。

#### 5.4.3 `robot_status_record`：机器人状态记录表

与机器人一对一，保存最近一次状态，不是历史采样流水表。

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `robot_id` | `BIGINT` | 是 | — | 机器人 ID；FK → `robot.id` |
| `battery` | `FLOAT` | 是 | `0` | 电量百分比 |
| `signal` | `INTEGER` | 是 | `0` | 信号强度 |
| `speed` | `FLOAT` | 是 | `0` | 速度，m/s |
| `location` | `TEXT` | 否 | `NULL` | 历史位置 JSON 字符串字段 |
| `location_info` | `JSON` | 否 | `NULL` | 结构化位置信息 |

约束：`robot_id` 唯一。

#### 5.4.4 `robot_event_log`：机器人事件日志表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `robot_id` | `BIGINT` | 是 | — | 机器人 ID；FK → `robot.id` |
| `event_type` | `VARCHAR(20)` | 是 | — | `task`-任务，`alarm`-告警 |
| `event_status` | `VARCHAR(20)` | 是 | — | `info`/`warning`/`critical` |
| `event_content` | `TEXT` | 否 | `NULL` | 事件内容 |

#### 5.4.5 `robot_voice_config`：机器人语音配置表

与机器人一对一。

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `robot_id` | `BIGINT` | 是 | — | 机器人 ID；FK → `robot.id` |
| `wake_word_enabled` | `BOOLEAN` | 是 | `FALSE` | 是否启用唤醒词 |
| `wake_word` | `VARCHAR(20)` | 否 | `NULL` | 唤醒词 |
| `tts_voice` | `VARCHAR(50)` | 否 | `NULL` | TTS 音色 |
| `tts_speed` | `FLOAT` | 否 | `NULL` | 语速，设计范围 0.5～2.0 |
| `tts_volume` | `INTEGER` | 否 | `NULL` | TTS 音量 |
| `backpack_volume` | `INTEGER` | 是 | `70` | 背包音量，0～100，0 为静音 |
| `bgm_volume` | `INTEGER` | 是 | `30` | 背景音乐音量，0～100，0 为静音 |
| `greeting_mode` | `VARCHAR(20)` | 是 | `wave` | `wave`/`no_wave` |
| `wake_reply_mode` | `VARCHAR(20)` | 是 | `corpus` | `corpus`-配置语料，`llm`-大模型 |
| `wake_reply_text` | `VARCHAR(1000)` | 否 | `NULL` | 唤醒回复语料，可含 `【唤醒词】` 占位符 |

约束：`robot_id` 唯一。`backpack_volume` 和 `bgm_volume` 由迁移 `0024` 增加，DDL 同时提供服务端默认值。

#### 5.4.6 `robot_face_recognition`：人脸识别播报配置表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `person_name` | `VARCHAR(100)` | 是 | — | 人员名称 |
| `photo_url` | `VARCHAR(255)` | 是 | — | 人像图片 URL |
| `broadcast_text` | `TEXT` | 是 | — | 识别后的 TTS 播报内容 |
| `entity_id` | `VARCHAR(64)` | 否 | `NULL` | 阿里云人脸库实体 ID |
| `face_id` | `VARCHAR(64)` | 否 | `NULL` | 阿里云人脸图片 ID |

### 5.5 场景地图

#### 5.5.1 `scene_group`：场景分组表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 分组名称 |
| `parent_id` | `BIGINT` | 否 | `NULL` | 父分组；FK → `scene_group.id`，`CASCADE` |
| `sort` | `INTEGER` | 是 | `0` | 排序号 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |

#### 5.5.2 `scene_map`：场景地图表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 地图名称 |
| `group_id` | `BIGINT` | 否 | `NULL` | 分组 ID；FK → `scene_group.id` |
| `image_id` | `BIGINT` | 否 | `NULL` | 展示地图图片；FK → `sys_file.id` |
| `nav_image_id` | `BIGINT` | 否 | `NULL` | 导航地图图片；FK → `sys_file.id` |
| `width` | `INTEGER` | 否 | `NULL` | 图片宽度，像素 |
| `height` | `INTEGER` | 否 | `NULL` | 图片高度，像素 |
| `resolution` | `FLOAT` | 是 | `1` | 映射比例 |
| `start_point_x` | `FLOAT` | 是 | `0` | 扫图起始点 X |
| `start_point_y` | `FLOAT` | 是 | `0` | 扫图起始点 Y |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `version` | `INTEGER` | 是 | `0` | 编辑保存时递增的内容版本 |
| `target_version` | `INTEGER` | 否 | `NULL` | 导览服务已同步版本，由定时任务回填 |

#### 5.5.3 `scene_map_annotation`：地图标注表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `map_id` | `BIGINT` | 是 | — | 地图 ID；FK → `scene_map.id`，`CASCADE` |
| `x` | `FLOAT` | 是 | — | X 坐标 |
| `y` | `FLOAT` | 是 | — | Y 坐标 |
| `name` | `VARCHAR(100)` | 是 | — | 标注名称 |
| `type` | `VARCHAR(50)` | 是 | — | 标注类型，对应字典值 |
| `angle` | `FLOAT` | 是 | `0` | 朝向角度，度 |

#### 5.5.4 `scene_map_object`：地图物体表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `map_id` | `BIGINT` | 是 | — | 地图 ID；FK → `scene_map.id`，`CASCADE` |
| `type` | `VARCHAR(50)` | 是 | — | 物体类型，对应字典值 |
| `x` | `FLOAT` | 是 | — | X 坐标 |
| `y` | `FLOAT` | 是 | — | Y 坐标 |
| `width` | `FLOAT` | 是 | `0` | 宽度 |
| `height` | `FLOAT` | 是 | `0` | 高度 |
| `points` | `TEXT` | 否 | `NULL` | 多边形顶点 JSON 数组字符串 |
| `name` | `VARCHAR(100)` | 否 | `NULL` | 物体名称 |
| `angle` | `FLOAT` | 是 | `0` | 旋转角度，度 |

#### 5.5.5 `scene_map_path`：地图路径表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `map_id` | `BIGINT` | 是 | — | 地图 ID；FK → `scene_map.id`，`CASCADE` |
| `start_annotation_id` | `BIGINT` | 是 | — | 起点标注；FK → `scene_map_annotation.id`，`CASCADE` |
| `end_annotation_id` | `BIGINT` | 是 | — | 终点标注；FK → `scene_map_annotation.id`，`CASCADE` |
| `name` | `VARCHAR(100)` | 否 | `NULL` | 路径名称 |
| `points` | `TEXT` | 否 | `NULL` | 中间路径点 JSON 数组字符串 |

### 5.6 任务与重试

#### 5.6.1 `task`：任务表

统一保存巡逻、播报和表演任务，并保存平台调度状态。

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(20)` | 是 | — | 任务名称 |
| `task_type` | `VARCHAR(20)` | 是 | — | `patrol`/`broadcast`/`performance` |
| `is_builtin` | `BOOLEAN` | 是 | `FALSE` | 内置只读任务标识 |
| `map_id` | `BIGINT` | 否 | `NULL` | 场景地图；FK → `scene_map.id`，`SET NULL` |
| `broadcast_text` | `TEXT` | 否 | `NULL` | 历史播报文本字段 |
| `broadcast_count` | `VARCHAR(10)` | 否 | `NULL` | `1`/`2`/`3`/`5`/`loop` |
| `broadcast_steps` | `JSON` | 否 | `NULL` | 播报步骤列表 |
| `performance_steps` | `JSON` | 否 | `NULL` | 表演步骤列表，最多 3 套 |
| `schedule_enabled` | `BOOLEAN` | 是 | `FALSE` | 是否启用调度 |
| `schedule_date` | `DATE` | 否 | `NULL` | 单次调度日期 |
| `schedule_start_time` | `TIME` | 否 | `NULL` | 调度开始时间 |
| `schedule_repeat_cycle` | `VARCHAR(100)` | 否 | `NULL` | 逗号分隔的星期值 |
| `enabled` | `BOOLEAN` | 是 | `TRUE` | 任务启用状态 |
| `status` | `VARCHAR(20)` | 是 | `idle` | `idle`/`running`/`paused` |
| `last_run_at` | `TIMESTAMPTZ` | 否 | `NULL` | 最近开始时间 |
| `next_run_at` | `TIMESTAMPTZ` | 否 | `NULL` | 下次计划执行时间 |
| `finish_at` | `TIMESTAMPTZ` | 否 | `NULL` | 最近结束时间 |
| `error_message` | `TEXT` | 否 | `NULL` | 最近失败或取消原因 |

#### 5.6.2 `task_point`：任务巡逻点位表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `task_id` | `BIGINT` | 是 | — | 任务 ID；FK → `task.id`，`CASCADE` |
| `sort_order` | `INTEGER` | 是 | `0` | 点位执行顺序 |
| `point_name` | `VARCHAR(100)` | 否 | `NULL` | 点位名称快照 |
| `annotation_id` | `BIGINT` | 否 | `NULL` | 地图标注；FK → `scene_map_annotation.id`，`SET NULL` |
| `actions` | `JSON` | 否 | `NULL` | 点位动作列表 |

#### 5.6.3 `task_robot`：任务机器人关联表

| 字段 | 类型 | 必填 | 外键/约束 |
| --- | --- | --- | --- |
| `task_id` | `BIGINT` | 是 | PK，FK → `task.id`，`CASCADE` |
| `robot_id` | `BIGINT` | 是 | PK，FK → `robot.id`，`CASCADE` |

复合主键为 `(task_id, robot_id)`。

#### 5.6.4 `task_execution_record`：任务执行记录表

执行记录保留任务定义快照，因此源任务变更或删除后仍可追溯。`task_id` 无物理外键。

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `robot_id` | `BIGINT` | 否 | `NULL` | 执行机器人；FK → `robot.id`，`SET NULL` |
| `task_id` | `BIGINT` | 否 | `NULL` | 来源任务 ID，逻辑关联 |
| `scene_id` | `BIGINT` | 否 | `NULL` | 执行地图；FK → `scene_map.id`，`SET NULL` |
| `user_id` | `BIGINT` | 否 | `NULL` | 触发用户；FK → `sys_user.id`，`SET NULL` |
| `task_definition` | `JSON` | 否 | `NULL` | 任务定义快照 |
| `progress` | `JSON` | 否 | `NULL` | 点位与动作详细进度 |
| `progress_per` | `INTEGER` | 是 | `0` | 冗余执行百分比，0～100 |
| `status` | `VARCHAR(20)` | 是 | `pending` | `pending`/`running`/`paused`/`completed`/`cancelled`/`failed` |
| `source` | `VARCHAR(20)` | 是 | `manual` | `platform_schedule`/`voice_trigger`/`manual` |
| `error_msg` | `TEXT` | 否 | `NULL` | 错误信息 |
| `start_time` | `TIMESTAMPTZ` | 否 | `NULL` | 开始时间 |
| `finish_time` | `TIMESTAMPTZ` | 否 | `NULL` | 结束时间 |

#### 5.6.5 `grpc_retry_task`：gRPC 配置推送重试表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `service_name` | `VARCHAR(32)` | 是 | — | ConfigService，如 `voice`、`speed`、`battery`、`face_recognition` |
| `method_name` | `VARCHAR(64)` | 是 | — | RPC 方法名 |
| `payload` | `JSON` | 是 | — | 请求参数快照，包含机器人及业务字段 |
| `robot_id` | `BIGINT` | 否 | `NULL` | 机器人 ID，逻辑关联 |
| `map_id` | `BIGINT` | 否 | `NULL` | 地图 ID；地图类推送按机器人与地图去重 |
| `status` | `VARCHAR(16)` | 是 | `pending` | `pending`/`completed`/`dead`/`cancelled` |
| `retry_count` | `INTEGER` | 是 | `0` | 已重试次数 |
| `max_retries` | `INTEGER` | 是 | `3` | 最大重试次数 |
| `next_retry_at` | `TIMESTAMPTZ` | 是 | — | 下次重试时间，采用指数退避 |
| `last_error` | `TEXT` | 否 | `NULL` | 最近错误 |
| `completed_at` | `TIMESTAMPTZ` | 否 | `NULL` | 完成时间 |

索引：`robot_id`；组合索引 `(status, next_retry_at)` 支撑待重试任务扫描。

### 5.7 商户开放 API

#### 5.7.1 `merchant`：商户表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `name` | `VARCHAR(100)` | 是 | — | 商户名称 |
| `code` | `VARCHAR(50)` | 是 | — | 商户编码 |
| `api_key` | `VARCHAR(64)` | 是 | — | API Key，用于路由查找 |
| `api_secret_encrypted` | `TEXT` | 是 | — | Fernet 加密后的 API Secret |
| `contact_name` | `VARCHAR(100)` | 否 | `NULL` | 联系人 |
| `contact_phone` | `VARCHAR(20)` | 否 | `NULL` | 联系电话 |
| `contact_email` | `VARCHAR(100)` | 否 | `NULL` | 联系邮箱 |
| `status` | `BOOLEAN` | 是 | `TRUE` | 启用状态 |
| `remark` | `VARCHAR(255)` | 否 | `NULL` | 备注 |

约束与索引：`code`、`api_key` 分别唯一并建立索引。API Secret 不得记录明文；调用日志中的 API Key、请求和响应内容按业务规则脱敏。

#### 5.7.2 `merchant_robot`：商户机器人授权表

| 字段 | 类型 | 必填 | 外键/约束 |
| --- | --- | --- | --- |
| `merchant_id` | `BIGINT` | 是 | PK，FK → `merchant.id`，`CASCADE` |
| `robot_id` | `BIGINT` | 是 | PK，FK → `robot.id`，`CASCADE` |

复合主键为 `(merchant_id, robot_id)`。

#### 5.7.3 `merchant_call_log`：商户 API 调用日志表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `merchant_id` | `BIGINT` | 否 | `NULL` | 商户 ID，逻辑关联；无法识别商户时为空 |
| `merchant_name` | `VARCHAR(100)` | 否 | `NULL` | 商户名称快照 |
| `merchant_code` | `VARCHAR(50)` | 否 | `NULL` | 商户编码快照 |
| `api_key_masked` | `VARCHAR(64)` | 是 | 空字符串 | 脱敏 API Key |
| `method` | `VARCHAR(10)` | 是 | 空字符串 | HTTP 方法 |
| `path` | `VARCHAR(255)` | 是 | 空字符串 | 请求路径 |
| `action` | `VARCHAR(50)` | 是 | 空字符串 | 动作，如 `goto_point`、`speak` |
| `ip` | `VARCHAR(50)` | 否 | `NULL` | 客户端 IP |
| `request_params` | `TEXT` | 否 | `NULL` | 脱敏请求参数 |
| `response_code` | `INTEGER` | 否 | `NULL` | 响应状态码 |
| `response_result` | `TEXT` | 否 | `NULL` | 脱敏响应结果 |
| `success` | `BOOLEAN` | 是 | `FALSE` | 是否成功 |
| `elapsed_ms` | `FLOAT` | 否 | `NULL` | 耗时，毫秒 |
| `error_msg` | `VARCHAR(500)` | 否 | `NULL` | 错误信息 |

索引：`ix_merchant_call_log_merchant_id(merchant_id)`。

### 5.8 语音问诊

数据由外部应用直接写入数据库，平台负责查询和展示。

#### 5.8.1 `voice_consultation_session`：语音问诊会话表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `robot_id` | `BIGINT` | 是 | — | 机器人 ID；FK → `robot.id` |
| `occurred_at` | `TIMESTAMPTZ` | 是 | — | 交互发生时间 |
| `trigger_method` | `VARCHAR(30)` | 是 | — | `wake_word`/`face_recognition` |
| `turn_count` | `INTEGER` | 是 | `0` | 冗余轮次数，由外部写入方维护 |
| `question_summary` | `VARCHAR(500)` | 否 | `NULL` | 提问摘要 |
| `duration_seconds` | `INTEGER` | 否 | `NULL` | 会话时长，秒 |
| `status` | `VARCHAR(20)` | 是 | `completed` | `in_progress`/`completed`/`interrupted` |
| `intent_type` | `VARCHAR(40)` | 是 | — | 会话主意图，取值见第 6 章 |

索引：`occurred_at`、`intent_type`、`status`、`robot_id`。

#### 5.8.2 `voice_consultation_turn`：语音问诊轮次表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `session_id` | `BIGINT` | 是 | — | 会话 ID；FK → `voice_consultation_session.id` |
| `turn_no` | `INTEGER` | 是 | — | 轮次序号，从 1 开始 |
| `question` | `TEXT` | 否 | `NULL` | 用户提问 |
| `answer` | `TEXT` | 否 | `NULL` | 机器人回答 |
| `intent_type` | `VARCHAR(40)` | 否 | `NULL` | 本轮意图，取值同会话表 |
| `duration_seconds` | `INTEGER` | 否 | `NULL` | 本轮耗时，秒 |
| `occurred_at` | `TIMESTAMPTZ` | 否 | `NULL` | 本轮发生时间 |

索引：`ix_voice_consultation_turn_session_id(session_id)`。

### 5.9 会议纪要

会议数据由机器人 Agent 上报。当前版本中，发言人和逐字稿表仅用于存储，不在列表、详情或导出中展示。

#### 5.9.1 `meeting_minute`：会议纪要主表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `meeting_no` | `VARCHAR(40)` | 是 | — | 会议编号，如 `M-20261125-01` |
| `title` | `VARCHAR(200)` | 是 | — | 会议标题 |
| `robot_id` | `BIGINT` | 是 | — | 录制机器人；FK → `robot.id` |
| `started_at` | `TIMESTAMPTZ` | 是 | — | 会议开始时间 |
| `duration_seconds` | `INTEGER` | 是 | `0` | 会议时长，秒 |
| `overview` | `TEXT` | 否 | `NULL` | 会议概览 |
| `conclusions` | `JSON` | 否 | `NULL` | 关键结论列表 |
| `risks` | `JSON` | 否 | `NULL` | 待确认提醒列表 |
| `summary_generated_at` | `TIMESTAMPTZ` | 否 | `NULL` | 总结生成时间 |
| `speaker_count` | `INTEGER` | 是 | `0` | 冗余发言人数 |
| `segment_count` | `INTEGER` | 是 | `0` | 冗余逐字稿段数 |
| `audio_file_id` | `BIGINT` | 否 | `NULL` | 整场录音文件 ID，逻辑关联 `sys_file` |
| `audio_url` | `VARCHAR(500)` | 否 | `NULL` | 整场录音访问地址 |
| `source` | `VARCHAR(20)` | 是 | `agent` | 数据来源，目前为 `agent` |

约束与索引：`meeting_no` 唯一并建立索引；另有 `started_at`、`robot_id` 普通索引。

#### 5.9.2 `meeting_minute_speaker`：会议发言人表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `minute_id` | `BIGINT` | 是 | — | 会议纪要 ID；FK → `meeting_minute.id` |
| `speaker_key` | `VARCHAR(40)` | 是 | — | Agent 侧发言人标识，如 `s1` |
| `name` | `VARCHAR(50)` | 是 | — | 发言人姓名 |
| `role` | `VARCHAR(50)` | 否 | `NULL` | 发言人角色 |
| `color` | `VARCHAR(20)` | 否 | `NULL` | `blue`/`purple`/`green`/`orange` |
| `match_score` | `INTEGER` | 否 | `NULL` | 声纹匹配度，0～100 |
| `voiceprint_id` | `VARCHAR(64)` | 否 | `NULL` | 外部声纹 ID |
| `sort` | `INTEGER` | 是 | `0` | 展示排序 |

索引：`ix_meeting_minute_speaker_minute_id(minute_id)`。

#### 5.9.3 `meeting_minute_segment`：会议逐字稿片段表

| 字段 | 类型 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- | --- |
| `minute_id` | `BIGINT` | 是 | — | 会议纪要 ID；FK → `meeting_minute.id` |
| `seq` | `INTEGER` | 是 | — | 片段序号，从 1 开始 |
| `text` | `TEXT` | 是 | — | 逐字稿文本 |
| `speaker_id` | `BIGINT` | 否 | `NULL` | 发言人；FK → `meeting_minute_speaker.id` |
| `speaker_key` | `VARCHAR(40)` | 否 | `NULL` | Agent 上报时的发言人标识 |
| `timecode` | `VARCHAR(16)` | 否 | `NULL` | 时间码，如 `04:01` |
| `start_seconds` | `FLOAT` | 否 | `NULL` | 片段起始秒数，用于音频跳转 |
| `confidence` | `INTEGER` | 否 | `NULL` | 声纹匹配置信度，0～100 |
| `need_confirm` | `BOOLEAN` | 是 | `FALSE` | 低置信待确认标识 |
| `audio_file_id` | `BIGINT` | 否 | `NULL` | 片段音频文件 ID，逻辑关联 `sys_file` |
| `audio_url` | `VARCHAR(500)` | 否 | `NULL` | 片段音频访问地址 |

索引：`minute_id`、`speaker_id`。

## 6. 状态与业务取值

| 字段 | 取值 |
| --- | --- |
| 通用启用状态 | `TRUE`-启用/成功/已读，`FALSE`-禁用/失败/未读；具体语义以字段说明为准 |
| `robot.status` | `online`、`offline`、`inactive` |
| `robot.speed_level` | `normal`、`slow`、`low` |
| `robot_event_log.event_type` | `task`、`alarm` |
| `robot_event_log.event_status` | `info`、`warning`、`critical` |
| `task.task_type` | `patrol`、`broadcast`、`performance` |
| `task.status` | `idle`、`running`、`paused` |
| `task_execution_record.status` | `pending`、`running`、`paused`、`completed`、`cancelled`、`failed` |
| `task_execution_record.source` | `platform_schedule`、`voice_trigger`、`manual` |
| `grpc_retry_task.status` | `pending`、`completed`、`dead`、`cancelled` |
| `sys_export_task.status` | `pending`、`processing`、`completed`、`failed`、`expired` |
| `sys_scheduled_task.trigger_type` | `cron`、`interval`、`date` |
| `sys_scheduled_task.concurrent_policy` | `skip`、`replace`、`run` |
| `sys_scheduled_task_log.status` | `running`、`success`、`failed`、`timeout` |
| `voice_consultation_session.status` | `in_progress`、`completed`、`interrupted` |
| `voice_consultation_session.trigger_method` | `wake_word`、`face_recognition` |
| `sys_notice.target_type` | `all`、`role`、`user` |
| `sys_notice.priority` | `low`、`normal`、`high`、`urgent` |
| `sys_user_tenant.role` | `owner`、`admin`、`member` |

语音问诊 `intent_type` 取值：

| 值 | 含义 |
| --- | --- |
| `indoor_navigation` | 院内问路 |
| `triage_qa` | 分诊问答 |
| `medical_guide` | 就医指南 |
| `health_check_notice` | 体检须知 |
| `insurance_guide` | 医保指南 |
| `admission_notice` | 住院须知 |
| `general_chat` | 闲聊问答 |

字符串状态主要由应用校验，数据库未统一设置 `CHECK` 约束；写入方应使用本文及模型注释中的取值。

## 7. JSON 与结构化字段设计

### 7.1 机器人 gRPC 配置

`robot.grpc_config`：

```json
{
  "agent": { "host": "127.0.0.1", "port": 50051, "enabled": true },
  "middleware": { "host": "127.0.0.1", "port": 50052, "enabled": true },
  "ros": { "host": "127.0.0.1", "port": 50053, "enabled": false }
}
```

三个服务键均可选，单套配置包含 `host`、`port`、`enabled`。

### 7.2 播报步骤

`task.broadcast_steps`：

```json
[
  { "content": "欢迎来院就诊", "interval": 3, "actions": ["wave"] }
]
```

### 7.3 表演步骤

`task.performance_steps`：

```json
[
  { "action": "baduanjin_1", "music": "bdj_1", "play_count": 1, "interval": 0 }
]
```

`music` 使用 `bdj_*` 表示预设音乐，使用 `upload:<sys_file_id>` 表示用户上传文件。

### 7.4 点位动作

`task_point.actions`：

```json
[
  { "action": "wave", "voice_text": "欢迎" }
]
```

### 7.5 执行快照与进度

`task_execution_record.task_definition` 保存任务类型、名称、点位和播报内容等执行时快照；`progress` 保存总点位数、已完成点位数、当前点位索引和各点位/动作状态。`progress_per` 是面向列表查询的冗余百分比，应与详细进度同步更新。

### 7.6 文本 JSON 字段

以下字段使用 `TEXT` 存 JSON 字符串，读取和写入由应用负责序列化、反序列化及格式校验：

- `sys_dict_item.ext_info`
- `sys_export_template.columns`、`joins_config`
- `sys_export_task.query_params_json`
- `sys_scheduled_task.trigger_params`
- `scene_map_object.points`、`scene_map_path.points`
- `sys_tenant.config`
- 历史字段 `robot_status_record.location`

## 8. 索引与查询设计

### 8.1 已有索引原则

- 所有普通表主键 `id` 都具有唯一索引。
- 关联表依靠复合主键保证唯一性。
- 登录名、角色名、配置键、字典编码、权限编码、任务标识、商户编码、API Key、会议编号等自然键具有唯一约束或唯一索引。
- 高频外键过滤字段中，`robot_id`、`session_id`、`minute_id`、`merchant_id` 等按业务需要建立普通索引。
- `grpc_retry_task(status, next_retry_at)` 是明确的任务扫描组合索引。
- `voice_consultation_session` 对时间、机器人、意图和状态分别建立索引，支撑列表筛选。

### 8.2 查询注意事项

- 软删除过滤由 ORM 自动追加；手写 SQL 必须显式添加 `deleted_at IS NULL`，否则可能读到已删除记录。
- 唯一约束通常不包含 `deleted_at`，因此软删除记录仍会占用唯一键。
- `task_execution_record.task_id`、`sys_notice_read.notice_id` 等逻辑关联没有数据库外键，数据一致性由服务层维护。
- 数组字段 `target_role_ids`、`target_user_ids` 不应替代关联表参与通用关系查询；它们用于通知目标快照。
- 日志、执行记录和问诊数据具有持续增长特征，保留周期、归档或分区策略应结合部署规模另行制定。

## 9. 安全、事务与维护

### 9.1 敏感数据

- `sys_user.password`、`app_user.password` 只保存密码哈希。
- `merchant.api_secret_encrypted` 保存 Fernet 密文，加密密钥由部署环境安全管理。
- 商户调用日志保存脱敏 API Key、请求参数和响应结果。
- 手机号、邮箱、人脸图片 URL、声纹 ID、问诊和会议内容属于敏感业务数据，应通过数据库账号权限、访问审计和备份加密进行保护。
- 通知 HTML 和日志内容在写入、展示时需遵循应用层消毒与输出编码规则。

### 9.2 事务边界

以下操作应在同一事务中完成：

- 角色与用户、菜单关联的整体更新。
- 地图及其标注、物体、路径的整体保存，并同步递增 `scene_map.version`。
- 任务、巡逻点位、机器人分配的整体保存。
- 任务执行状态、详细进度和冗余百分比的更新。
- 会话/会议主表冗余计数与其明细写入的一致性维护。
- gRPC 重试状态、重试次数、下次重试时间和错误信息更新。

### 9.3 迁移与版本

- 新环境通过 Alembic 迁移链升级至 `head`，当前为 `0024`。
- 已执行迁移不可直接修改；结构修正应新增迁移。
- 新增模型必须注册到 `backend/database/alembic/env.py`，否则自动生成无法发现。
- 自动生成后需人工检查重命名、数据回填、非空约束、服务端默认值和索引。
- 多租户插件在安装时注册模型、追加动态列并生成插件迁移；启用插件的环境应额外核验这些结构。

## 10. 部署核验清单

1. 执行 `alembic current` 与 `alembic heads`，确认数据库版本和代码 `0024` 一致。
2. 对照本文第 4 章核验 44 张核心迁移表，并确认废弃的 `task_execution` 已由 `task_execution_record` 取代。
3. 核验 `sys_permission` 是否实际存在；当前模型与迁移覆盖范围存在差异。
4. 启用多租户时，核验两张插件表及 7 张隔离表上的 `tenant_id`。
5. 核验 `robot_voice_config.backpack_volume`、`bgm_volume` 的非空约束及默认值 `70`、`30`。
6. 核验 `meeting_minute`、`voice_consultation_session` 等后期新增表及索引。
7. 核对 PostgreSQL 枚举 `menutype`、`configtype`、`configgroup`、`robotstatus` 的实际取值。
8. 对手写 SQL、报表和外部直连写入方检查软删除、时区、JSON 序列化和状态取值约定。

## 附录 A：主要代码位置

| 内容 | 路径 |
| --- | --- |
| ORM 公共基类 | `backend/database/models/base.py` |
| 系统模型 | `backend/database/models/sys/` |
| 业务模型 | `backend/database/models/business/` |
| Alembic 环境 | `backend/database/alembic/env.py` |
| 初始合并基线 | `backend/database/alembic/versions/0001_initial_schema.py` |
| 种子数据 | `backend/database/alembic/versions/0002_seed_data.py` |
| 最新迁移 | `backend/database/alembic/versions/0024_add_volume_control_to_robot_voice_config.py` |
| 多租户动态结构 | `backend/plugins/multi_tenant/plugin.py` |
| 多租户模型 | `backend/plugins/multi_tenant/models/tenant.py` |
| 软删除查询插件 | `backend/database/plugins/setup_database.py` |
| 历史数据库快照 | `doc/db/init.sql` |
