# 八段锦上传音频超时时间延长

## 需求描述

八段锦表演任务上传背景音乐时经常报超时错误（前端 axios 默认 10s，叠加 20MB 音频上传与服务端 ffmpeg 探测/截取），要求尽可能延长上传超时。

## 状态

已完成

## 涉及范围

### 后端

- `backend/start_prod.sh`：gunicorn `TIMEOUT` 默认 120s → 180s
- `backend/README.md`：默认启动参数说明同步为 `--timeout 180`

### 前端

- `frontend/src/service/api/task.ts`：`fetchUploadPerformanceMusic` 单独设置 `timeout: 3 * 60 * 1000`（3 分钟，常量 `PERFORMANCE_MUSIC_UPLOAD_TIMEOUT_MS`），不再走默认 10s

### 部署配置

- `deploy/nginx.conf`：`client_body_timeout` / `proxy_send_timeout` / `proxy_read_timeout` / `send_timeout` 延长至 180s
- `deploy/deploy.sh`、`deploy/deploy.env`：`GUNICORN_TIMEOUT=180`
- `deploy/smilex-cloud.service`：`--timeout 180`（`deploy.sh` 中 sed 匹配同步调整）

## 约束与备注

- 仅延长八段锦背景音乐上传请求的前端超时，其余接口仍保持全局默认 10s
- 链路上前端、Nginx、Gunicorn 统一为 3 分钟（180s）；线上需同步应用新的 Nginx 配置并重启后端服务
- 后端未设置 ffmpeg 子进程超时，无需变更

## 相关文件

- `frontend/src/service/api/task.ts`
- `deploy/nginx.conf`
- `deploy/deploy.sh`
- `deploy/deploy.env`
- `deploy/smilex-cloud.service`
- `backend/start_prod.sh`
- `backend/README.md`

## 记录日期

2026-12-30
