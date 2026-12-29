# 2026-12-29 部署时自动发布前端静态产物

## 背景

12-23 的任务筛选修复（地图/机器人下拉独立）与后续前端改动在多次部署后仍不生效。排查线上 `https://192.168.112.198:9730/` 发现 `index.html` 的 `buildTime` 仍为 `2026-12-22 15:28:56`、asset hash 与 `Last-Modified` 均未变化，但同次部署后端已是新代码（中文密码校验返回 422、数据库已切换 `wujie_jinlin_2_0`）。

真实部署链路（Spug 外部 post-deploy 日志确认）：

- 部署目录：`/data/sdb/slf/test`，构建目录：`/data/repos/3_<时间戳>` → 前端在 `/data/sdb/slf/bak2/3_<时间戳>/frontend` 执行 `pnpm install` + `vite build --mode prod`（约 40s）
- 随后停掉 8901 端口旧后端，调用仓库内 `backend/start_prod.sh start` 启动 gunicorn（日志中的 `[INFO] 启动 smilex-cloud (0.0.0.0:8901, workers=4)`、`[WARN] 未检测到 logrotate ...`、`[SUCCESS] 启动成功 PID=` 均来自该脚本）
- 全程没有任何步骤把 `dist/` 发布到 Nginx 静态目录，因此线上页面一直停留在 12-22 旧构建；`deploy/deploy.sh`、`deploy/standalone.sh` 未被 Spug 调用

## 变更

- 新增 `deploy/frontend.sh`，支持 `publish [前端包路径]` 与 `publish-dist <dist目录>`：
  - 产物优先级：指定/`FRONTEND_PACKAGE` 前端包 → `BACKEND_PACKAGE` 同批次同目录 `frontend-<相同后缀>.tar.gz` → `frontend/` 源码且存在 `node/pnpm` 时自动 `pnpm install --frozen-lockfile && pnpm build`
  - 源码构建默认注入 `VITE_SERVICE_BASE_URL=""`（与页面同源，匹配线上现有 JS），可用 `FRONTEND_BASE_URL` 覆盖
  - 发布模式：`/var/www/wujie-cloud` 存在时用 `releases/web-<UTC时间戳>-<短commit>` + `current` 软链接；否则从 `nginx -T` 或 `/etc/nginx/**` 读取 `root|alias`，选中 `index.html` 含 `name="buildTime"` 的本项目站点目录直接覆盖（先同步资源保留旧 hash 文件，最后覆盖 `index.html`），失败再回退 `FALLBACK_TARGET`/`WEB_TARGET`
  - 发布前后打印 `buildTime` 便于核对；源与目标 `buildTime` 相同则跳过覆盖
- `backend/start_prod.sh`：`start()` 开头调用 `publish_frontend`，自动在部署目录 `frontend/dist` 与同级 `bak*/<构建号>/frontend/dist` 中按 `index.html` mtime 取最新产物并调用 `deploy/frontend.sh publish-dist` 发布到 Nginx 静态目录；找不到产物/脚本或发布失败只输出 `[WARN]`，不阻断后端启动
- `deploy/deploy.sh deploy`：后端健康检查通过后调用 `deploy/frontend.sh publish`
- `deploy/standalone.sh deploy`：后端健康检查通过后调用 `publish_frontend`，传入后端包路径以自动匹配同批次前端包；前端发布失败只告警不回滚后端
- 更新 `docs/deployment.md`、`docs/standalone-deployment.md` 的前端发布与回滚说明

## 说明

- dev3.0 分支不含 `deploy/standalone.sh`、`docs/deployment.md`、`docs/standalone-deployment.md`，cherry-pick 时需 `git rm -f` 这三个文件
- 若再次部署后线上仍为旧构建，查看部署日志中 `[INFO] 前端发布: 产物=...` / `[INFO] 前端发布完成` / `[WARN] 前端发布失败...` 判断是产物定位、Nginx root 识别还是目录写权限问题；也可用环境变量 `WEB_TARGET` 显式指定目标目录
