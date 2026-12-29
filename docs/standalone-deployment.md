# 前后端 Standalone 部署指南

本文说明如何使用仓库根目录的 `build.sh` 构建前端静态产物和 Nuitka standalone 后端程序，并部署到 Linux 服务器。

传统源码方式仍可参考 `docs/deployment.md`。本文适用于希望减少后端 Python 源码交付、在独立构建机生成前后端部署包的场景。

## 1. 部署组成

构建完成后分别得到两个压缩包：

| 交付物 | 内容 | 服务器运行依赖 |
| --- | --- | --- |
| `frontend-<UTC时间戳>-<Git版本>.tar.gz` | Vite 生产产物，顶层为 `dist/` | Nginx 等静态文件服务器 |
| `backend-<UTC时间戳>-<Git版本>.tar.gz` | Nuitka standalone 后端，顶层为 `standalone/` | PostgreSQL、Redis 及兼容的 Linux 系统运行库 |

后端包包含 Python 运行时、业务模块、Alembic 迁移模块和第三方依赖，服务器不需要再安装 Python、uv 或创建虚拟环境。前端服务器不需要安装 Node.js。

Nuitka 会提高后端业务代码的逆向门槛，但不能保证程序绝对不可逆向。前端 JavaScript 仍需发送给浏览器执行；生产构建不得包含 `.map` 文件，也不得在前端保存密钥。

## 2. 构建环境

### 2.1 构建机要求

| 工具 | 要求 |
| --- | --- |
| Linux | 与生产服务器的发行版、CPU 架构和系统运行库兼容 |
| Python | `>= 3.11` |
| uv | 已安装，用于同步后端锁定依赖和 Nuitka 构建依赖 |
| C 编译工具链 | 支持当前 Python 和 Nuitka，具体由 Nuitka 在构建时检查 |
| Node.js | `>= 20.19.0` |
| pnpm | `>= 10.5.0` |
| tar | 支持 gzip 压缩 |

后端不应在 Windows 上构建后直接交付 Linux 使用。推荐在与生产系统一致的 Linux 机器或容器中构建。

### 2.2 获取完整源码

```bash
git clone --recurse-submodules <主仓库地址> Wujie-Jilin-Admin
cd Wujie-Jilin-Admin
git checkout <目标分支或版本>
git submodule update --init --recursive
```

`backend/database` 和 `backend/grpc` 子模块必须完整。前者用于数据库迁移，后者包含运行时需要的 gRPC 生成资源。

## 3. 构建部署包

### 3.1 同时构建前后端

```bash
./build.sh
```

默认输出目录为 `dist-packages/`。脚本依次执行：

1. 使用 `pnpm install --frozen-lockfile` 安装前端锁定依赖。
2. 使用 `pnpm build` 生成 `frontend/dist/`。
3. 检查 `dist/index.html`，然后生成前端压缩包。
4. 使用 `uv sync --frozen --group build` 同步后端及 Nuitka 构建依赖。
5. 将后端编译为 standalone 目录，并携带日志配置、验证码图片、FFmpeg、gRPC 和迁移种子资源。
6. 使用编译后的程序执行 `--check` 和 `--migrate-heads`，确认应用、路由和包内迁移版本能够加载。
7. 生成后端压缩包。

### 3.2 单独构建

```bash
# 只构建前端
./build.sh --frontend-only

# 只构建后端
./build.sh --backend-only
```

### 3.3 配置构建位置

```bash
FRONTEND_DIR=/path/to/frontend \
BACKEND_DIR=/path/to/backend \
BACKEND_BUILD_DIR=/tmp/wujie-backend-build \
PACKAGE_DIR=/srv/releases \
./build.sh
```

也可以在最后指定输出目录，该参数优先于 `PACKAGE_DIR`：

```bash
./build.sh /srv/releases
./build.sh --backend-only /srv/releases
```

| 配置 | 默认值 | 用途 |
| --- | --- | --- |
| `FRONTEND_DIR` | `<仓库根>/frontend` | 前端源码位置 |
| `BACKEND_DIR` | `<仓库根>/backend` | 后端源码位置 |
| `BACKEND_BUILD_DIR` | `<仓库根>/backend/.nuitka` | Nuitka 中间文件和 standalone 输出位置 |
| `NUITKA_JOBS` | `2` | C 编译并发数，资源紧张时保持较低值 |
| `PACKAGE_DIR` | `<仓库根>/dist-packages` | 默认压缩包输出位置 |
| `output_dir` | 未设置 | 临时覆盖 `PACKAGE_DIR` |

## 4. 服务器目录规划

以下示例沿用现有部署配置中的应用名和用户：

```text
/opt/wujie-cloud/
├── backend/
│   ├── .env.prod
│   ├── standalone/
│   │   ├── wujie-backend
│   │   ├── config/
│   │   ├── static/
│   │   └── ...
│   └── uploads/
└── dist-packages/                 # 可选，仅用于暂存上传的部署包

/var/www/wujie-cloud/
├── releases/                      # 前端历史版本
└── current -> releases/<版本>/dist

/var/log/wujie_cloud/              # 后端日志
```

运行用户使用 `wujie`。目录、用户和端口可按实际环境调整，但 systemd、Nginx 和环境配置必须保持一致。

## 5. 准备后端配置

将后端环境文件放在：

```text
/opt/wujie-cloud/backend/.env.prod
```

该文件不属于部署包，需要在服务器上独立管理。关键配置包括：

```dotenv
ENVIR=prod

DATABASE__TYPE=postgresql
DATABASE__MODE=async
DATABASE__HOST=<数据库地址>
DATABASE__PORT=5432
DATABASE__USERNAME=<数据库用户>
DATABASE__PASSWORD=<数据库密码>
DATABASE__DATABASE=<数据库名；2.0 包自动归一化为 wujie_jinlin_2_0，3.0 包自动归一化为 wujie_jinlin_3_0>

REDIS__HOST=<Redis地址>
REDIS__PORT=6379
REDIS__DB=0
REDIS__PASSWORD=<Redis密码>

JWT__SECRET_KEY=<独立随机长字符串>
JWT__SECRET_SALT=<另一个独立随机长字符串>

SECURITY__ALLOWED_ORIGINS='["https://admin.example.com"]'
SECURITY__ALLOWED_HOSTS='["api.example.com","127.0.0.1","localhost"]'

LOG__DIR=/var/log/wujie_cloud
UPLOAD_LOCAL__BASE_DIR=uploads
```

限制配置文件权限：

```bash
sudo chown root:wujie /opt/wujie-cloud/backend/.env.prod
sudo chmod 640 /opt/wujie-cloud/backend/.env.prod
```

配置项的完整说明见 `docs/deployment.md` 和 `backend/core/config/settings_model.py`。真实密码、JWT 密钥和第三方服务密钥不得写入前端环境文件或部署压缩包。

## 6. 使用包内数据库迁移

全部 Alembic 版本模块已编译进后端程序，服务器不需要 `backend/database` 源码目录、`alembic.ini`、Python 或独立虚拟环境。迁移连接直接读取 `/opt/wujie-cloud/backend/.env.prod` 中的 `DATABASE__*` 配置。

```bash
cd /opt/wujie-cloud/backend

# 查看新部署包内的最新迁移版本，不连接数据库
./standalone/wujie-backend --migrate-heads

# 查看数据库当前版本，只读
./standalone/wujie-backend --migrate-current

# 备份并确认目标数据库后，升级到包内最新版本
./standalone/wujie-backend --migrate
```

迁移会按部署包版本自动绑定专属数据库：2.0 包连接 `wujie_jinlin_2_0`，3.0 包连接 `wujie_jinlin_3_0`，即使 `.env.prod` 中仍写 `DATABASE__DATABASE=wujie_jinlin` 也不会串库；`--migrate` 与 `--migrate-current` 会先打印实际目标数据库（含业务版本），目标库不存在时会自动创建。首次部署和后端升级前，仍须备份数据库并核对 `DATABASE__HOST` 与版本是否匹配。`--migrate` 会修改数据库结构或数据，不会启动 Web 服务。

当前部署包内置 0001–0024 的完整迁移链。后续新增迁移文件时，需要同步把模块路径加入 `backend/migration_runner.py` 的 `MIGRATION_MODULES`，再重新执行 `./build.sh --backend-only`。构建脚本会将这些模块编译进 standalone，并自动执行 `--migrate-heads` 检查。

包内迁移不提供 downgrade 命令。数据库回滚继续使用事先准备的备份恢复或受控源码迁移方案。

## 7. 安装后端 standalone 程序

将 `deploy/standalone.sh` 和 `deploy/wujie-cloud-standalone.service` 一起放到部署机的 `deploy/` 目录，并准备好 `.env.prod`。首次安装直接执行：

```bash
sudo bash deploy/standalone.sh setup /path/to/backend-版本.tar.gz
```

脚本会创建运行用户和目录、在临时目录检查新包、安装 standalone、生成 systemd 服务、执行包内迁移，最后启动服务并做健康检查。脚本顶部的 `PROJECT_DIR`、`BACKEND_DIR`、`ENV_FILE`、`BACKEND_HOST`、`BACKEND_PORT`、`HEALTH_CHECK_URL` 等配置均可通过同名环境变量覆盖。

使用新服务名首次部署时，请重新构建后端包。已有 standalone 部署的服务器应先迁移 `.env.prod` 和上传目录，更新 `LOG__DIR` 和 Nginx 静态目录，并在启动新服务前停用占用同一端口的原服务。

下面是等价的手工安装步骤，便于理解目录结构：

```bash
sudo install -d -o wujie -g wujie \
  /opt/wujie-cloud/backend \
  /opt/wujie-cloud/backend/uploads \
  /var/log/wujie_cloud

sudo tar -xzf backend-<UTC时间戳>-<Git版本>.tar.gz \
  -C /opt/wujie-cloud/backend

sudo chown -R root:wujie /opt/wujie-cloud/backend/standalone
```

后端包解压后应存在：

```text
/opt/wujie-cloud/backend/standalone/wujie-backend
```

先检查应用加载，不启动监听服务：

```bash
cd /opt/wujie-cloud/backend
sudo -u wujie ./standalone/wujie-backend --check
```

检查成功时会输出已注册的路由数量。该检查验证 Python 模块、路由和静态导入，不替代数据库、Redis 和业务接口联调。

## 8. 配置 systemd

部署脚本使用 `deploy/wujie-cloud-standalone.service` 模板生成 `/etc/systemd/system/wujie-cloud-standalone.service`，并替换后端目录、运行用户、日志目录、监听地址和端口。模板内容如下：

```ini
[Unit]
Description=Wujie-Jilin-Admin Standalone Backend
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=wujie
Group=wujie
WorkingDirectory=/opt/wujie-cloud/backend
EnvironmentFile=/opt/wujie-cloud/backend/.env.prod
Environment=ENVIR=prod
Environment=HOST=127.0.0.1
Environment=PORT=8000
Environment=LOG_LEVEL=info
ExecStart=/opt/wujie-cloud/backend/standalone/wujie-backend
Restart=always
RestartSec=5
KillMode=mixed
KillSignal=SIGINT
TimeoutStopSec=30

NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/opt/wujie-cloud/backend /var/log/wujie_cloud

[Install]
WantedBy=multi-user.target
```

`WorkingDirectory` 必须指向包含 `.env.prod` 的后端目录。standalone 入口直接运行 Uvicorn，不使用传统方案中的 Gunicorn 多 Worker 参数。

启动并检查：

```bash
sudo bash deploy/standalone.sh check
sudo bash deploy/standalone.sh health
sudo bash deploy/standalone.sh status
sudo bash deploy/standalone.sh logs
```

也可直接操作系统服务：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now wujie-cloud-standalone
sudo systemctl status wujie-cloud-standalone --no-pager
sudo journalctl -u wujie-cloud-standalone -n 100 --no-pager
```

如果生产配置关闭了 OpenAPI，需要将下面的健康检查地址替换为实际可用的只读接口；如果启用，可执行：

```bash
curl -f http://127.0.0.1:8000/openapi.json > /dev/null
```

## 9. 发布前端

先在构建前正确设置 `frontend/.env.prod` 中的 `VITE_SERVICE_BASE_URL` 等生产配置。前端环境变量会在构建时固化，修改后必须重新构建。

服务器使用带版本号的目录保存前端历史版本：

推荐使用统一发布脚本，它会校验前端包、解压到带版本号的 release 目录并切换 `current` 软链接：

```bash
sudo bash deploy/frontend.sh publish \
  /path/to/frontend-<UTC时间戳>-<Git版本>.tar.gz
```

脚本会创建 `/var/www/wujie-cloud/releases/web-<UTC时间戳>-<短commit>`（目录内直接包含 `index.html` 与 `assets/`），并把 `/var/www/wujie-cloud/current` 指向该目录。手工发布等价步骤：

```bash
VERSION="web-<UTC时间戳>-<Git版本>"

sudo install -d -o www-data -g www-data \
  "/var/www/wujie-cloud/releases/${VERSION}"

sudo tar -xzf frontend-<UTC时间戳>-<Git版本>.tar.gz \
  -C "/var/www/wujie-cloud/releases/${VERSION}" --strip-components=1

sudo ln -sfn \
  "/var/www/wujie-cloud/releases/${VERSION}" \
  /var/www/wujie-cloud/current
```

前端 Nginx 站点的核心配置：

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
}
```

后端 API 反向代理可沿用 `deploy/nginx.conf`，将 `server_name`、上传目录和域名替换为实际值。生产环境应配置 HTTPS，并确保前端 API 地址、后端 Host 白名单及 CORS 来源一致。

应用 Nginx 配置：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## 10. 日常升级

推荐按以下顺序执行：

1. 确认主仓库和子模块版本，检查前后端变更范围。
2. 备份数据库，核对迁移目标，确认待执行迁移向前兼容。
3. 在与生产兼容的构建环境运行 `./build.sh`，并保留同一批次的前后端压缩包。
4. 将新后端包解压到临时目录，在后端配置目录执行 `--check`，再使用 `--migrate-current` 和 `--migrate-heads` 核对版本，确认后用新包执行 `--migrate`。
5. 停止旧服务，备份旧 `standalone/` 后解压新后端包，启动服务并检查健康状态。
6. 解压新前端版本并切换 `current` 软链接。
7. 验证登录、前端静态资源、数据库、Redis、文件上传、WebSocket、gRPC 和定时任务。
8. 保留上一个可用后端目录、前端 release 和数据库回滚方案。

后端替换直接使用部署脚本：

```bash
sudo bash deploy/standalone.sh deploy /path/to/backend-<新版本>.tar.gz
```

脚本保留当前版本为 `standalone.previous`，上一份回滚版本转为 `standalone.retired`。健康检查通过后，脚本会调用 `deploy/frontend.sh publish` 发布前端：优先使用与后端包同目录、同批次的 `frontend-<相同后缀>.tar.gz`；找不到同批次包时，若 `frontend/` 源码与 `node`、`pnpm` 可用则从源码构建；两者都不存在会输出告警，需先用 `./build.sh --frontend-only` 构建并上传前端包，再执行 `sudo bash deploy/frontend.sh publish <前端包>`。迁移或健康检查失败时，脚本不会自动执行数据库回滚；应根据错误日志和数据库状态处理。

## 11. 回滚

### 11.1 后端

```bash
sudo bash deploy/standalone.sh rollback
```

脚本将当前版本保存为 `standalone.failed`，再把 `standalone.previous` 恢复为当前版本并启动健康检查。数据库迁移不会因程序目录回滚而自动撤销。涉及不兼容结构或数据变更时，需要使用事先准备的数据库恢复或 downgrade 方案。

### 11.2 前端

```bash
sudo ln -sfn \
  /var/www/wujie-cloud/releases/<上一个可用版本> \
  /var/www/wujie-cloud/current
sudo nginx -t
sudo systemctl reload nginx
```

旧版本 release 若仍为 `<版本>/dist` 分层目录，则将软链接指向对应 `dist` 目录即可，只要 `current` 指向包含 `index.html` 的目录。

## 12. 验收清单

### 构建验收

- [ ] 前端包包含 `dist/index.html` 和 `dist/assets/`。
- [ ] 前端包不包含 `.map` 文件。
- [ ] 后端包包含 `standalone/wujie-backend`。
- [ ] 后端包包含 `standalone/config/`、`standalone/static/captcha/`、`standalone/grpc/generated/` 和 `standalone/database/seed_assets/`。
- [ ] 编译后的后端程序执行 `--check` 和 `--migrate-heads` 成功。
- [ ] 两个压缩包均不包含 `.env.prod`、`alembic.ini`、外部迁移源码、上传文件、运行日志、`graphify-out/` 或 `.graphify_*` 文件。

### 运行验收

- [ ] systemd 服务状态正常，进程重启后仍能运行。
- [ ] 健康检查通过。
- [ ] 前端首页、静态资源和子页面刷新正常。
- [ ] 登录、退出、令牌刷新和验证码正常。
- [ ] 数据库读写和 Redis 会话正常。
- [ ] 文件上传、下载、音频处理和导出正常。
- [ ] WebSocket、gRPC、定时任务和插件功能正常。
- [ ] Nginx、应用和 journald 中没有新增错误。

## 13. 常见问题

| 现象 | 检查位置 |
| --- | --- |
| Nuitka 提示找不到动态模块 | 在 `build.sh` 的 Nuitka 参数中补充对应 `--include-module` 或 `--include-package` |
| Nuitka 对 `ffmpeg-linux-*` 报 `ldd` 失败 | 在仓库根目录运行 `bash build.sh --backend-only`，脚本会同步 `backend/uv.lock` 锁定的 Nuitka 4.3.5。Nuitka 4.4 会把静态 FFmpeg 的 `ldd` 非零退出码视为致命错误 |
| 新增迁移后 `--migrate-heads` 未变化 | 将新模块路径加入 `backend/migration_runner.py` 的 `MIGRATION_MODULES`，重新构建后端包 |
| 启动后提示缺少配置或图片 | 检查 `standalone/config/`、`standalone/static/` 以及对应 `--include-data-dir` |
| gRPC 生成模块加载失败 | 检查 `standalone/grpc/generated/` 和 `backend/app/grpc/generated/` 路径桥接 |
| `.env.prod` 未生效 | 检查 systemd 的 `WorkingDirectory`、`EnvironmentFile` 和文件权限 |
| 验证码图片加载失败 | 检查 `standalone/static/captcha/mask.png` 和背景图目录 |
| 音频处理失败 | 检查 standalone 中的 imageio-ffmpeg 二进制及其执行权限 |
| 服务健康检查返回 404 | 检查 `SERVICE__OPENAPI_ENABLE_IN_PROD`，或改用实际只读健康检查接口 |
| 浏览器请求跨域或被 Host 校验拒绝 | 检查 `SECURITY__ALLOWED_ORIGINS`、`SECURITY__ALLOWED_HOSTS` 和前端生产 API 地址 |
| 前端刷新子页面返回 404 | 检查 Nginx 是否配置 `try_files $uri $uri/ /index.html` |
| 升级后服务无法启动 | 查看 journald 和应用日志，确认数据库迁移版本，再按后端回滚步骤恢复 |

## 14. 相关文件

- `build.sh`：前后端构建与压缩入口。
- `backend/standalone_main.py`：Nuitka 编译入口、Uvicorn 启动和包内迁移命令入口。
- `backend/migration_runner.py`：编译后的 Alembic 版本注册与迁移执行。
- `backend/pyproject.toml`：Nuitka 所在的 `build` 依赖组。
- `backend/uv.lock`：后端及构建依赖锁定文件。
- `deploy/standalone.sh`：standalone 安装、升级、迁移、回滚和运维入口。
- `deploy/wujie-cloud-standalone.service`：部署脚本使用的 systemd 模板。
- `deploy/nginx.conf`：后端反向代理参考。
- `docs/deployment.md`：传统源码、Gunicorn 和完整配置说明。
