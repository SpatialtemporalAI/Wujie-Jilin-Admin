# 2026-12-29 上传文件持久化目录与历史目录兼容

## 背景

线上人脸配置接口返回的三条人像中，只有 12-29 新上传的能渲染；排查发现 12-28 18:17 之前上传的 630 个文件（约 124MB）全部在 preview 时返回 404「文件不存在」，之后的文件正常。数据库 `sys_file` 记录完整，原因是上传目录位于代码部署目录内，部署/重启时被替换清空。

## 变更

- `core/storage/factory.py`：生产环境（`LOG__DIR` 为绝对路径）将本地存储主目录固定到 `${LOG__DIR}/uploads`（部署目录外，且已在 systemd ReadWritePaths 放行）；开发或相对配置锚定 `backend/uploads`，不再依赖进程 cwd。
- `core/storage/local.py`：`LocalStorageBackend` 支持主目录 + 历史兼容目录（`backend/uploads`、项目根 `uploads`、当前 cwd `uploads`）：
  - 写入优先主目录，主目录不可写时自动落兼容目录
  - 读取时主目录找不到会查历史目录，并尽力回写一份到主目录
- `deploy/deploy.sh`、`deploy/standalone.sh`：初始化目录时一并创建 `${LOG_DIR}/uploads` 并授权。

## 说明

历史已丢失的物理文件无法从数据库恢复，需要重新上传；本次改动保证后续部署不再清掉上传文件。
