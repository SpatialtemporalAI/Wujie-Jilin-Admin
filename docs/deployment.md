# Wujie-Jilin-Admin 部署文档

本文基于仓库现有的 `deploy/deploy.sh`、`deploy/wujie-cloud.service`、`deploy/nginx.conf` 和 `backend/start_prod.sh` 整理，适用于 Linux 生产环境。

默认采用以下部署方式：

- 前端：Node.js + pnpm 构建，Nginx 托管 `frontend/dist/`。
- 后端：Gunicorn + Uvicorn Worker，由 systemd 管理。
- 数据库与缓存：PostgreSQL + Redis。
- 日志：应用文件日志 + journald + logrotate。
- 示例域名：`admin.example.com` 提供前端，`api.example.com` 提供后端。实际部署时统一替换。

## 1. 部署架构与目录

```text
浏览器
  ├─ https://admin.example.com ──> Nginx ──> 前端静态文件
  └─ https://api.example.com   ──> Nginx ──> 127.0.0.1:8000
                                              └─ FastAPI
                                                 ├─ PostgreSQL
                                                 └─ Redis
```

| 项目 | 默认值 |
| --- | --- |
| 项目目录 | `/opt/wujie-cloud` |
| 后端目录 | `/opt/wujie-cloud/backend` |
| Python 虚拟环境 | `/opt/wujie-cloud/backend/.venv` |
| 后端环境文件 | `/opt/wujie-cloud/backend/.env.prod` |
| 数据库迁移目录 | `/opt/wujie-cloud/backend/database` |
| 后端监听地址 | `0.0.0.0:8000` |
| systemd 服务 | `wujie-cloud.service` |
| 运行用户/用户组 | `wujie-cloud` / `wujie-cloud` |
| 应用与 Gunicorn 日志目录 | `/var/log/wujie-cloud` |
| 前端发布目录 | `/var/www/wujie-cloud/releases` |
| 前端当前版本软链接 | `/var/www/wujie-cloud/current` |

后端端口只需开放给本机 Nginx；公网仅开放 80/443 等必要端口。

## 2. 环境要求与版本约束

### 2.1 软件版本

| 软件 | 要求 | 用途 |
| --- | --- | --- |
| Linux + systemd | 生产环境 | 运行后端与开机自启 |
| Python | `>= 3.11` | 后端运行 |
| uv | 已安装且部署用户可执行 | 安装锁定依赖 |
| PostgreSQL | 建议 `>= 14` | 数据库 |
| Redis | 建议 `>= 6.2` | 会话、验证码、限流与缓存 |
| Nginx | 稳定版 | 静态站点与反向代理 |
| logrotate | 系统常用版本 | 应用日志轮转 |
| Git、curl | 系统常用版本 | 拉取代码与健康检查 |
| Node.js | `>= 20.19.0` | 前端构建 |
| pnpm | `>= 10.5.0` | 前端依赖安装与构建 |

Node.js 和 pnpm 只需安装在构建机；如果将构建产物复制到应用服务器，服务器无需运行 Node.js。

### 2.2 主仓库与数据库子模块绑定

部署脚本只允许以下分支，并会校验 `backend/database` 子模块：

| 主仓库分支 | 业务版本 | 专属数据库 | `backend/database` 应属分支 |
| --- | --- | --- | --- |
| `main` | 2.0 | `wujie_jinlin_2_0` | `feat/volume-control-2.0` |
| `dev3.0` | 3.0 | `wujie_jinlin_3_0` | `main` |

2.0 与 3.0 必须使用相互独立的数据库。数据库名由分支代码 `backend/core/version.py` 强制绑定：运行时配置加载、Alembic 源码迁移和 standalone 包内迁移都会把 `DATABASE__DATABASE` 自动归一化为当前版本的专属库名，即使环境文件里仍写着旧库名 `wujie_jinlin`，部署 2.0 也只会连接 `wujie_jinlin_2_0`，部署 3.0 也只会连接 `wujie_jinlin_3_0`。`backend/grpc` 和 `backend/database` 都是 Git 子模块，克隆和更新时不能遗漏：

```bash
git submodule update --init --recursive
```

## 3. 首次部署

### 3.1 安装基础软件并拉取代码

以下路径与脚本默认值一致。如需调整，先同步修改 `deploy/deploy.sh` 顶部的配置。

```bash
# Debian/Ubuntu 示例；Python、Node.js、PostgreSQL 和 Redis 请按版本要求单独安装
sudo apt-get update
sudo apt-get install -y git curl nginx logrotate

# 安装 uv 后确认 root 和部署用户均能执行
uv --version

sudo install -d -o "$(id -un)" -g "$(id -gn)" /opt/wujie-cloud
git clone --recurse-submodules <主仓库地址> /opt/wujie-cloud
cd /opt/wujie-cloud

# 二选一，必须与目标版本一致
git checkout main
# git checkout dev3.0

git submodule update --init --recursive
```

确认版本和子模块状态：

```bash
git branch --show-current
git submodule status
```

### 3.2 配置后端环境

在运行 `deploy.sh setup` 前创建并完善 `backend/.env.prod`。该文件包含敏感信息，不要提交真实生产密码。

下面是关键配置示例，应合并到实际环境文件中，并按需保留其余业务配置：

```dotenv
ENVIR=prod

DATABASE__TYPE=postgresql
DATABASE__MODE=async
DATABASE__HOST=<数据库地址>
DATABASE__PORT=5432
DATABASE__USERNAME=<数据库用户>
DATABASE__PASSWORD=<数据库密码>
DATABASE__DATABASE=<2.0 或 3.0 对应数据库名>

REDIS__HOST=<Redis 地址>
REDIS__PORT=6379
REDIS__DB=0
REDIS__PASSWORD=<Redis 密码；无密码则留空>

JWT__SECRET_KEY=<独立的随机长字符串>
JWT__SECRET_SALT=<另一个独立的随机长字符串>

SERVICE__BASE_URL=https://api.example.com
SERVICE__OPENAPI_ENABLE_IN_PROD=true

SECURITY__ALLOWED_ORIGINS='["https://admin.example.com"]'
SECURITY__ALLOWED_HOSTS='["api.example.com","127.0.0.1","localhost"]'
SECURITY__TRUSTED_PROXIES='["127.0.0.1","::1"]'

LOG__DIR=/var/log/wujie-cloud
UPLOAD_LOCAL__BASE_DIR=uploads
UPLOAD_LOCAL__MAX_FILE_SIZE=52428800
```

配置说明：

- 配置项使用双下划线表示嵌套，例如 `DATABASE__HOST` 对应 `DATABASE.HOST`。
- `ENVIR=prod` 使应用加载 `.env` 后再由 `.env.prod` 覆盖；systemd 也会加载该文件。
- `JWT__SECRET_KEY`、`JWT__SECRET_SALT` 必须替换默认值，可使用 `openssl rand -hex 32` 分别生成。
- `SECURITY__ALLOWED_ORIGINS` 应填写完整前端来源，协议、域名和端口必须一致。
- `SECURITY__ALLOWED_HOSTS` 应包含后端实际域名，否则请求会被 Host 校验拒绝。
- `LOG__DIR` 必须与 `deploy/deploy.sh` 的 `LOG_DIR` 一致，否则 logrotate 无法滚动应用日志。
- 示例上传上限为 50 MiB，与参考 Nginx 配置的 `client_max_body_size 50m` 对应；调整时任一侧都不能遗漏。
- 商户开放 API、会议 agent、LiveKit、阿里云人脸识别、OSS 或 gRPC 等功能启用时，还需配置 `backend/core/config/settings_model.py` 中对应的环境变量并替换默认密钥。

**健康检查依赖说明：** 当前 `deploy/deploy.sh` 和参考 Nginx `/health` 都请求 `/openapi.json`。生产环境默认关闭 OpenAPI，因此使用现有脚本时需设置 `SERVICE__OPENAPI_ENABLE_IN_PROD=true`。若设为 `false`，必须先同步修改脚本与 Nginx 的健康检查地址，否则脚本会将正常服务判定为部署失败。

### 3.3 核对目标数据库（按版本自动隔离）

Alembic 不再从 `backend/database/alembic.ini` 读取写死的 `sqlalchemy.url`，而是与后端应用共用 `.env.prod` 的 `DATABASE__*` 配置，并按 `backend/core/version.py` 自动绑定当前版本的专属数据库：

- `main`（2.0）→ `wujie_jinlin_2_0`
- `dev3.0`（3.0）→ `wujie_jinlin_3_0`

部署脚本会打印实际生效的目标数据库；如果 `.env.prod` 里写的还是 `wujie_jinlin`，脚本会提示已自动归一化。目标数据库不存在时会自动 `CREATE DATABASE`，无需手工建库。

**历史数据一次性迁移**：如果旧库 `wujie_jinlin` 中已有生产数据，切换到版本专属库前必须先备份，并把旧库数据复制到对应版本的库（需先停止后端服务，确保源库无活动连接）：

```bash
sudo -u postgres psql -c 'CREATE DATABASE wujie_jinlin_2_0 WITH TEMPLATE wujie_jinlin OWNER postgres;'
# 3.0 部署则改为:
# sudo -u postgres psql -c 'CREATE DATABASE wujie_jinlin_3_0 WITH TEMPLATE wujie_jinlin OWNER postgres;'
```

之后 2.0 与 3.0 各自只连接自己的专属库，不再共用 `wujie_jinlin`。

可手动检查连接和迁移版本（从 `backend` 目录执行，确保加载 `.env.prod`）：

```bash
cd /opt/wujie-cloud/backend
uv sync --frozen

ENVIR=prod ./.venv/bin/alembic -c database/alembic.ini current
ENVIR=prod ./.venv/bin/alembic -c database/alembic.ini heads
```

输出首行会打印 `[alembic] 目标数据库: <host>:<port>/<版本专属库名>`，确认无误后再继续。

### 3.4 安装后端服务并执行迁移

```bash
cd /opt/wujie-cloud
sudo deploy/deploy.sh setup
```

`setup` 会依次完成：

1. 检查 Python、uv 和 Git。
2. 创建 `wujie-cloud` 用户、日志目录和上传目录。
3. 初始化并校验子模块。
4. 执行 `uv sync --frozen`。
5. 在 `backend` 目录以 `ENVIR=prod` 执行 `alembic -c database/alembic.ini upgrade head`（自动绑定当前版本的专属数据库）。
6. 安装 `wujie-cloud.service` 和 `/etc/logrotate.d/wujie-cloud`。
7. 设置服务开机自启，但不会自动启动。

限制环境文件权限并启动服务：

```bash
sudo chown root:wujie-cloud /opt/wujie-cloud/backend/.env.prod
sudo chmod 640 /opt/wujie-cloud/backend/.env.prod

sudo systemctl start wujie-cloud
sudo systemctl enable wujie-cloud
sudo deploy/deploy.sh status
curl -f http://127.0.0.1:8000/openapi.json > /dev/null
```

服务模板默认使用 4 个 Worker、120 秒超时和自动重启。需要调整时修改 `deploy/deploy.sh` 顶部的 `GUNICORN_*` 配置，再重新执行 `setup` 生成服务文件。

### 3.5 构建并发布前端

先在 `frontend/.env.prod` 中合并生产配置，保留项目已有的其余 `VITE_*` 配置：

```dotenv
VITE_BASE_URL=/
VITE_ROUTER_HISTORY_MODE=history
VITE_SERVICE_BASE_URL=https://api.example.com
```

`VITE_SERVICE_BASE_URL` 会在构建时写入静态产物，修改后必须重新构建。生产构建不会使用开发服务器的 `VITE_HTTP_PROXY`。

```bash
cd /opt/wujie-cloud/frontend
node --version
pnpm --version
pnpm install --frozen-lockfile
pnpm build
```

构建产物位于 `frontend/dist/`。也可以在仓库根目录使用 `./build.sh --frontend-only [输出目录]` 完成依赖安装、生产构建和打包，默认生成 `dist-packages/frontend-<UTC时间戳>-<短commit>.tar.gz`，压缩包内保留顶层 `dist/` 目录，适合在独立构建机生成交付物。

如果交付机需要减少 Python 源码暴露，可在与生产服务器兼容的 Linux 构建环境执行 `./build.sh --backend-only [输出目录]`，生成包含 `standalone/` 的 `backend-<UTC时间戳>-<短commit>.tar.gz`。省略 `--backend-only` 会同时构建前后端。后端包解压到后端目录后，通过 `./standalone/smilex-backend` 直接运行 Uvicorn，支持 `HOST`、`PORT`、`LOG_LEVEL`；`.env.prod`、日志和上传文件仍按本文现有流程独立管理。Alembic 迁移模块编译在后端包内，通过 `--migrate-current`、`--migrate-heads`、`--migrate` 查询和执行迁移，无需外部迁移源码或 `alembic.ini`。该启动方式不直接复用现有 Gunicorn 多 Worker 服务配置。完整步骤见 `docs/standalone-deployment.md`。

采用带版本号的目录发布，便于快速回滚：

```bash
cd /opt/wujie-cloud
RELEASE="web-$(git rev-parse --short HEAD)-$(date +%Y%m%d%H%M%S)"

sudo mkdir -p "/var/www/wujie-cloud/releases/$RELEASE"
sudo cp -a frontend/dist/. "/var/www/wujie-cloud/releases/$RELEASE/"
sudo ln -sfn "/var/www/wujie-cloud/releases/$RELEASE" /var/www/wujie-cloud/current
```

如果在独立构建机执行，只需将 `dist/` 上传到新的 release 目录并切换 `current` 软链接。

### 3.6 配置 Nginx

#### 后端站点

复制仓库参考配置，将 `server_name _;` 改为 `server_name api.example.com;`，并检查上传目录和端口是否与实际一致：

```bash
sudo cp /opt/wujie-cloud/deploy/nginx.conf /etc/nginx/sites-available/wujie-cloud-api
sudo editor /etc/nginx/sites-available/wujie-cloud-api
sudo ln -s /etc/nginx/sites-available/wujie-cloud-api /etc/nginx/sites-enabled/wujie-cloud-api
```

该配置已包含 API 反向代理、WebSocket 请求头、`/uploads/` 静态文件和 `/health`。

#### 前端站点

创建 `/etc/nginx/sites-available/wujie-cloud-web`：

```nginx
server {
    listen 80;
    server_name admin.example.com;

    root /var/www/wujie-cloud/current;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location = /index.html {
        add_header Cache-Control "no-cache";
    }

    access_log /var/log/nginx/wujie-cloud_web_access.log;
    error_log /var/log/nginx/wujie-cloud_web_error.log;
}
```

启用站点并检查配置：

```bash
sudo ln -s /etc/nginx/sites-available/wujie-cloud-web /etc/nginx/sites-enabled/wujie-cloud-web
sudo nginx -t
sudo systemctl reload nginx
```

`try_files ... /index.html` 用于支持前端 `history` 路由，缺少它会导致刷新子页面时返回 404。

生产环境应配置有效 TLS 证书，将两个站点切换为 `listen 443 ssl;`，配置 `ssl_certificate` 和 `ssl_certificate_key`，再把 80 端口请求重定向到 HTTPS。证书路径和后端 HTTPS 示例可参考 `deploy/nginx.conf` 中的注释块。

### 3.7 上线验收

依次检查：

```bash
# 后端进程与健康检查
systemctl is-active wujie-cloud
curl -f http://127.0.0.1:8000/openapi.json > /dev/null

# 外部入口
curl -f https://api.example.com/health > /dev/null
curl -I https://admin.example.com

# Nginx 与日志轮转配置
sudo nginx -t
sudo logrotate -d /etc/logrotate.d/wujie-cloud
```

最后在浏览器确认：

- 前端首页、静态资源和子页面刷新正常。
- 登录、退出和令牌刷新正常。
- 文件上传与下载正常。
- 使用 WebSocket 或实时音视频的业务连接正常。
- 后端日志中的 Host、CORS 或数据库连接错误已处理。

## 4. 日常发布

### 4.1 更新后端

先备份数据库并核对 Alembic 连接、当前分支和目标版本，再执行：

```bash
cd /opt/wujie-cloud
sudo deploy/deploy.sh deploy
```

脚本会自动拉取当前分支、更新子模块、校验数据库子模块、更新 Python 依赖、执行数据库迁移、重启后端并请求健康检查；健康检查通过后还会调用 `deploy/frontend.sh publish` 同步发布前端，避免只更新后端导致页面仍是旧版本。

如果主仓库 commit 没有变化，脚本会跳过本次部署。脚本输出中会显示更新前后的 commit，以及按当前分支自动解析出的版本专属目标数据库名（如 `wujie_jinlin_2_0`）。

### 4.2 更新前端

`deploy/deploy.sh deploy` 会在后端健康检查通过后自动调用 `deploy/frontend.sh publish` 发布前端，无需再单独手工执行。也可以手动触发统一发布脚本：

```bash
cd /opt/wujie-cloud
sudo bash deploy/frontend.sh publish
```

脚本按以下顺序选择前端产物：

1. 指定参数或环境变量 `FRONTEND_PACKAGE` 指定的前端压缩包；`standalone.sh` 还会自动查找与后端包同批次同目录的 `frontend-<相同后缀>.tar.gz`。
2. 本机存在 `frontend/package.json` 且已安装 `node`、`pnpm` 时，在 `frontend/` 执行 `pnpm install --frozen-lockfile` 与 `pnpm build`；默认以 `VITE_SERVICE_BASE_URL=""`（与页面同源）构建，需要跨域后端时可通过环境变量 `FRONTEND_BASE_URL` 覆盖。
3. 将产物复制到 `/var/www/wujie-cloud/releases/web-<UTC时间戳>-<短commit>` 并切换 `/var/www/wujie-cloud/current` 软链接；若该目录不存在，则从 `nginx -T` / `/etc/nginx/**` 中读取 `root`/`alias` 指向且 `index.html` 含 `name="buildTime"` 的本项目站点目录直接覆盖发布（可用 `WEB_TARGET` 显式指定，`FALLBACK_TARGET` 兜底）。
4. `backend/start_prod.sh start` 在启动 gunicorn 前会自动查找最新前端产物（部署目录 `frontend/dist` 及同级 `bak*/<构建号>/frontend/dist` 中 mtime 最新者）并调用 `deploy/frontend.sh publish-dist` 发布，找不到或发布失败只输出 `[WARN]`，不阻断后端启动；这覆盖了外部部署平台（如 Spug）只构建 `dist` 但不发布到 Nginx 静态目录的场景。

如果部署机既没有前端压缩包，也没有 `node/pnpm` 与前端源码，脚本会输出 `[ERROR]` / `[WARN]`，此时请先在构建机执行 `./build.sh --frontend-only`，把生成的 `frontend-*.tar.gz` 上传到服务器后执行 `sudo bash deploy/frontend.sh publish <压缩包路径>`。也可以在 `frontend/` 手工执行 `pnpm install --frozen-lockfile && pnpm build` 后参考第 3.5 节的发布步骤。

## 5. 回滚

### 5.1 后端回滚

先记录当前版本并查看目标版本：

```bash
cd /opt/wujie-cloud
git log --oneline -10
sudo deploy/deploy.sh status
```

回滚到指定 commit：

```bash
sudo deploy/deploy.sh rollback <commit>
```

省略 `<commit>` 时默认使用 `HEAD~1`。该命令会执行 `git reset --hard`，服务器上的未提交代码修改会被清除。

回滚后会更新依赖、同步子模块、执行 `alembic upgrade head` 并重启服务。**`upgrade head` 不会撤销已经应用的数据库变更**。涉及数据库结构或数据迁移时，必须事先准备兼容方案、数据库备份或明确的 Alembic downgrade 步骤，不能只依赖代码回滚。

回滚后立即检查：

```bash
sudo deploy/deploy.sh status
curl -f http://127.0.0.1:8000/openapi.json > /dev/null
```

### 5.2 前端回滚

保留上一个可用 release，重新指向软链接即可：

```bash
ls -l /var/www/wujie-cloud/releases
sudo ln -sfn /var/www/wujie-cloud/releases/<上一个可用版本> /var/www/wujie-cloud/current
sudo nginx -t
sudo systemctl reload nginx
```

## 6. 运维命令与日志

| 操作 | 命令或位置 |
| --- | --- |
| 服务状态与最近日志 | `sudo /opt/wujie-cloud/deploy/deploy.sh status` |
| 持续查看 journald 日志 | `sudo /opt/wujie-cloud/deploy/deploy.sh logs` |
| 手动启动/停止/重启 | `sudo systemctl start|stop|restart wujie-cloud` |
| Gunicorn 访问日志 | `/var/log/wujie-cloud/access.log` |
| Gunicorn 与应用错误日志 | `/var/log/wujie-cloud/error.log` |
| 应用信息日志 | `/var/log/wujie-cloud/info.log` |
| Nginx 后端日志 | `/var/log/nginx/wujie-cloud_access.log`、`wujie-cloud_error.log` |
| Nginx 前端日志 | `/var/log/nginx/wujie-cloud_web_access.log`、`wujie-cloud_web_error.log` |
| logrotate 配置检查 | `sudo logrotate -d /etc/logrotate.d/wujie-cloud` |

logrotate 每天滚动，保留 30 份，启用压缩和 `copytruncate`。应用日志目录必须与 `/etc/logrotate.d/wujie-cloud` 中的路径一致。

`backend/start_prod.sh` 适用于手动或临时运行，默认端口为 **8901**，并提供 `start`、`stop`、`restart`、`status`、`logs` 子命令：

```bash
cd /opt/wujie-cloud/backend
./start_prod.sh start
./start_prod.sh status
./start_prod.sh logs
```

不要与 systemd 方式同时运行同一实例。正式长期运行使用本文的 systemd 方案。

## 7. 常见问题

| 现象 | 排查与处理 |
| --- | --- |
| 提示当前分支未绑定版本 | 切换到 `main` 或 `dev3.0`，不要使用其他分支直接部署。 |
| database 子模块校验失败 | 按版本绑定表检查子模块 commit 是否属于目标分支，再重新同步子模块。 |
| 健康检查返回 404 | 检查 `SERVICE__OPENAPI_ENABLE_IN_PROD`；现有脚本需要 `/openapi.json` 可用。 |
| Nginx 返回 502 | 检查 `systemctl status wujie-cloud`、8000 端口和后端错误日志。 |
| 请求被 Host 校验拒绝 | 将实际后端域名加入 `SECURITY__ALLOWED_HOSTS` 并重启后端。 |
| 浏览器提示 CORS/Network Error | 核对 `SECURITY__ALLOWED_ORIGINS` 的协议、域名和端口，以及 `VITE_SERVICE_BASE_URL`。 |
| 上传返回 413 | 同时检查 Nginx `client_max_body_size`、后端上传上限和全局请求体限制。 |
| 前端子页面刷新 404 | 确认前端 Nginx `location /` 含 `try_files $uri $uri/ /index.html;`。 |
| 应用日志未滚动 | 确认 `.env.prod` 的 `LOG__DIR=/var/log/wujie-cloud`，并检查 logrotate 配置和目录权限。 |
| 更新时 `alembic.ini` 冲突 | 迁移连接已改为读取 `.env.prod`，`alembic.ini` 不再保存数据库连接；如有本地改动可直接放弃，保持与仓库一致。 |
| 修改前端环境变量后仍请求旧地址 | 前端环境变量在构建时固化，需重新执行 `pnpm build` 并发布新产物。 |

## 8. 发布检查清单

发布前：

- [ ] 主仓库分支、业务版本和 database 子模块分支匹配。
- [ ] 2.0 与 3.0 使用独立数据库（部署输出中的目标库名分别为 `wujie_jinlin_2_0` / `wujie_jinlin_3_0`）。
- [ ] 已完成数据库备份，并评估迁移是否可回滚。
- [ ] 前端生产 API 地址、后端 Host/CORS 白名单和 HTTPS 域名一致。
- [ ] 生产密钥已替换，环境文件权限已收紧。

发布后：

- [ ] `wujie-cloud` 为 active，健康检查通过。
- [ ] 前端首页、登录、子页面刷新和静态资源正常。
- [ ] 文件上传、WebSocket 等本次涉及的功能正常。
- [ ] Nginx、应用和 journald 日志无新增异常。
- [ ] 保留了可回滚的后端 commit、数据库方案和前端 release。
