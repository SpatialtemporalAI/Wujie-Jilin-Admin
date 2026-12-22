# 前后端编译打包与位置配置

## 需求描述

提供独立的前后端编译打包功能：前端复用 Vue/Vite 生产构建，后端使用 Nuitka standalone 编译，分别生成可交付压缩包，并支持配置源码、构建和输出位置。

## 状态

开发中

## 涉及范围

### 后端

- 新增 `backend/standalone_main.py` 作为编译入口，默认使用生产配置并直接运行 Uvicorn，支持 `HOST`、`PORT`、`LOG_LEVEL`。
- 提供 `--check` 应用加载检查，不启动数据库、Redis 和定时任务生命周期。
- `backend/pyproject.toml` 新增独立 `build` 依赖组，引入 Nuitka；生产默认依赖组不增加该构建工具。
- 新增 `backend/migration_runner.py`，将 0001–0024 Alembic 版本模块注册为编译后的 RevisionMap，通过 `--migrate-current`、`--migrate-heads`、`--migrate` 查询和执行迁移，无需外部迁移源码或 `alembic.ini`。
- 数据库连接读取后端现有 `.env.prod`，包内迁移支持全部历史升级路径和 0019 音频种子资源。
- 构建时显式包含动态加载的第一方模块、gRPC 生成模块、日志配置及验证码静态资源。FFmpeg 由 Nuitka 自带的 imageio-ffmpeg 配置作为可执行文件收集。
- Nuitka 锁定在 4.3.5。4.4 起会因静态 FFmpeg 的 `ldd` 返回非零退出码而中止 Linux 构建，升级前需重新验证 standalone 打包及包内 FFmpeg 执行。

### 前端

- 复用 `frontend/package.json` 的 `build` 命令，不修改页面、组件或前端 API。

### 构建与部署

- 根目录 `build.sh` 默认同时生成：
  - `frontend-<UTC时间戳>-<短commit>.tar.gz`，包含 `dist/`。
  - `backend-<UTC时间戳>-<短commit>.tar.gz`，包含 `standalone/`。
- 支持 `--frontend-only`、`--backend-only` 单独构建。
- `FRONTEND_DIR`、`BACKEND_DIR` 配置源码目录。
- `BACKEND_BUILD_DIR` 配置 Nuitka 中间产物和 standalone 目录，默认 `backend/.nuitka`。
- `NUITKA_JOBS` 配置 C 编译并发，默认 2，避免 Windows 高并发编译耗尽资源。
- `PACKAGE_DIR` 配置默认压缩包目录，命令行参数 `output_dir` 可临时覆盖。
- 后端编译后自动执行 `--check` 和 `--migrate-heads`，确认应用路由及包内迁移版本能够加载。
- 压缩时显式排除 `graphify-out/` 和 `.graphify_*`，知识图谱不进入部署包。
- 更新 `README.md`、`.gitignore` 和业务需求索引。

## 约束与备注

- 打包格式为 `.tar.gz`，前后端分别交付。
- Nuitka standalone 提高 Python 源码逆向门槛，但不能保证绝对不可破解。
- 后端应在与生产服务器兼容的 Linux 系统、架构和运行库环境中构建。
- standalone 模式直接运行 Uvicorn；现有 Gunicorn 多 Worker 部署不直接复用。
- `.env.prod`、日志和上传文件外置，不写入部署压缩包。
- Alembic 版本模块和迁移所需种子资源包含在后端包内，服务器无需 Python 源码、`alembic.ini` 或独立虚拟环境。
- 新增 `deploy/standalone.sh` 和 systemd 模板，支持 setup、deploy、rollback、包内迁移、健康检查、状态和日志命令；staging 检查通过后才切换版本。
- Standalone 使用 `wujie-backend` 可执行文件、`wujie-cloud-standalone` 服务和 `wujie` 运行用户，默认部署目录为 `/opt/wujie-cloud`，日志目录为 `/var/log/wujie_cloud`。
- 独立脚本不接入传统 `deploy/deploy.sh`，不改变现有源码/Gunicorn 部署、迁移和服务重启流程。

## 相关文件

- `build.sh`
- `deploy/standalone.sh`
- `deploy/wujie-cloud-standalone.service`
- `.gitignore`
- `README.md`
- `docs/standalone-deployment.md`
- `backend/standalone_main.py`
- `backend/migration_runner.py`
- `backend/pyproject.toml`
- `backend/uv.lock`
- `frontend/package.json`
- `frontend/vite.config.ts`

## 记录日期

2026-12-21
