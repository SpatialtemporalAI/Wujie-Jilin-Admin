# 2.0 / 3.0 版本数据库强制隔离

## 需求描述

用户要求从根本上解决 2.0 与 3.0 部署共用数据库的问题：部署 2.0 永远连接 2.0 专属库，部署 3.0 永远连接 3.0 专属库，不再依赖每次部署时手工修改 `.env` 或 `alembic.ini`。

## 状态

已完成

## 涉及范围

### 后端

- 新增 `backend/core/version.py` 作为唯一真源：`BUSINESS_VERSION`、`DATABASE_NAME_SUFFIX`、`resolve_version_database()`（剥离旧后缀后强制追加版本后缀）
  - main（2.0）：`BUSINESS_VERSION = "2.0"`、`DATABASE_NAME_SUFFIX = "_2_0"` → `wujie_jinlin_2_0`
  - dev3.0（3.0）：`BUSINESS_VERSION = "3.0"`、`DATABASE_NAME_SUFFIX = "_3_0"` → `wujie_jinlin_3_0`
- `backend/database/config.py`（子模块）：`DatabaseModel.database` 增加 `field_validator`，通过父仓库 `core.version.resolve_version_database` 归一化库名（兼容 Nuitka standalone 加载）；`_resolve_env_file()` 兼容从子目录运行 alembic；新增 `ensure_database_exists()` 自动建 PostgreSQL 库，目标库不存在时优先从旧共享库 `wujie_jinlin` 复制存量数据（必要时终止旧库连接重试）
- `backend/main.py`：应用启动（lifespan）在 `init_pool()` 前自动调用 `ensure_database_exists()`，避免未先跑迁移时因版本专属库不存在导致启动失败
- 存量兼容：2.0 的 `0024` 迁移改为幂等（字段已存在不重复加列）并补充清理 3.0 专属声纹/蓝牙菜单（避免旧库 alembic_version 撞号跳过 0023）
- 部署恢复：`deploy/deploy.sh` 代码无变化时不再直接跳过，仍执行迁移与重启；`deploy/standalone.sh` 迁移或健康检查失败时自动回滚上一版本并重启
- `backend/database/alembic/env.py`：不再读取 `alembic.ini` 的 `sqlalchemy.url`，改由 `database.config.settings.database.build_url()` 构建，并打印目标库；online 模式先 `ensure_database_exists()`
- `backend/database/alembic.ini`：移除硬编码的明文数据库 URL
- `backend/core/config/config.py`、`backend/migration_runner.py`：加载后统一归一化并打印「业务版本 | 目标数据库」；迁移前自动建库
- `backend/.env`、`.env.prod`、`.env.dev`、`.env.test`：显式写入版本专属库名（2.0 分支为 `wujie_jinlin_2_0`）
- `deploy/deploy.sh`：`version_db_suffix` / `resolve_target_database` / `read_configured_database` / `show_target_database`；部署并打印目标数据库，配置值与解析值不一致时告警；迁移统一通过 `run_migrations()` 在 `backend` 目录以 `ENVIR=prod` 执行

### 前端

- 无改动

## 约束与备注

- 版本与技术栈绑定规则：`main` = 2.0（database 子模块分支 `feat/volume-control-2.0`），`dev3.0` = 3.0（database 子模块分支 `main`）
- 存量数据切换需一次性复制：停服确保无活动连接后执行 `CREATE DATABASE wujie_jinlin_2_0 WITH TEMPLATE wujie_jinlin OWNER postgres;`（3.0 用 `wujie_jinlin_3_0`），再运行迁移
- 子模块改动需同时 cherry-pick 到两个子模块分支并更新主仓库 gitlink
- 相关部署文档：`docs/deployment.md`、`docs/standalone-deployment.md`（仅 2.0 分支有）

## 相关文件

- `backend/core/version.py`
- `backend/database/config.py`
- `backend/database/alembic/env.py`
- `backend/database/alembic.ini`
- `backend/core/config/config.py`
- `backend/migration_runner.py`
- `deploy/deploy.sh`
- `docs/deployment.md`
- `docs/standalone-deployment.md`

## 记录日期

2026-12-23
