# 2026-12-29 部署时自动发布前端静态产物

## 背景

12-23 的任务筛选修复（地图/机器人下拉独立）与后续前端改动在多次部署后仍不生效。排查线上 `https://192.168.112.198:9730/` 发现 `index.html` 的 `buildTime` 仍为 `2026-12-22 15:28:56`、asset hash 与 `Last-Modified` 均未变化，但同次部署后端已是新代码（中文密码校验返回 422、数据库已切换 `wujie_jinlin_2_0`）。根因是 `deploy/deploy.sh` 与 `deploy/standalone.sh` 只更新后端，从未构建或发布前端 `dist/`，也没有切换 `/var/www/wujie-cloud/current` 软链接。

## 变更

- 新增 `deploy/frontend.sh publish [前端压缩包路径]`：
  - 产物优先级：指定/`FRONTEND_PACKAGE` 前端包 → `BACKEND_PACKAGE` 同批次同目录 `frontend-<相同后缀>.tar.gz` → `frontend/` 源码且存在 `node/pnpm` 时自动 `pnpm install --frozen-lockfile && pnpm build`
  - 源码构建默认注入 `VITE_SERVICE_BASE_URL=""`（与页面同源，匹配线上现有 JS），可用 `FRONTEND_BASE_URL` 覆盖
  - 发布到 `${WEB_ROOT:-/var/www/wujie-cloud}/releases/web-<UTC时间戳>-<短commit>`（目录内直接放 `index.html`/`assets`），原子切换 `current` 软链接，并打印发布后的 `buildTime` 便于核对
- `deploy/deploy.sh deploy`：后端健康检查通过后调用 `deploy/frontend.sh publish`
- `deploy/standalone.sh deploy`：后端健康检查通过后调用 `publish_frontend`，传入后端包路径以自动匹配同批次前端包；前端发布失败只告警不回滚后端
- 更新 `docs/deployment.md`、`docs/standalone-deployment.md` 的前端发布与回滚说明

## 说明

部署机若既没有前端包，也没有前端源码或 `node/pnpm`，脚本会输出错误/告警；需在构建机执行 `./build.sh --frontend-only` 后把 `frontend-*.tar.gz` 上传并执行 `bash deploy/frontend.sh publish <包路径>`。
