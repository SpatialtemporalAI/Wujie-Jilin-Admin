# 版本与数据库强绑定

## 规则描述

部署分支必须强制绑定版本专属数据库，禁止 2.0 与 3.0 共用同一数据库：

- `main` 分支 = 2.0，数据库 `wujie_jinlin_2_0`
- `dev3.0` 分支 = 3.0，数据库 `wujie_jinlin_3_0`
- 唯一真源为父仓库 `backend/core/version.py`（`BUSINESS_VERSION` + `DATABASE_NAME_SUFFIX` + `resolve_version_database()`）
- 无论 `.env` 中 `DATABASE__DATABASE` 写什么（旧值 `wujie_jinlin` 或另一版本库名），运行时都会被归一化为当前分支版本库名
- Alembic 迁移与运行时共用 `database.config.settings.database`，不得在 `alembic.ini` 硬编码数据库 URL
- `backend/database` 子模块改动需同步到两个子模块分支（2.0 对应 `feat/volume-control-2.0`，3.0 对应 `main`）并更新主仓库 gitlink

## 适用场景

- 新增/修改数据库配置、迁移脚本、部署脚本时
- 切换 2.0 / 3.0 分支开发或部署时
- 排查连接错库、迁移到错库问题时

## 来源

2026-12-23 用户要求「部署 2.0 就是 2.0 的数据库，3.0 就是 3.0 的数据库，从根本上解决」。
