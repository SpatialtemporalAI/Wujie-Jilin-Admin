# 2.0 角色权限树/菜单树过滤残留声纹与蓝牙菜单

## 需求描述

2.0 环境角色编辑页的权限树仍显示 `route.meeting_voiceprint`、`route.meeting_voiceprint_list`、`route.meeting_bluetooth_list` 等原始 key。
此前 2.0 仅在 `RouteService` 过滤了侧边栏动态路由，未覆盖菜单/角色权限树接口，数据库若残留 3.0 的声纹/蓝牙菜单（或 0023 清理迁移未执行）仍会出现在权限树中。

## 状态

已完成（仅 main / 2.0；dev3.0 正常支持这两个页面，不做过滤）

## 涉及范围

### 后端

- `backend/modules/admin/services/sys/menu_service.py`：
  - 新增 `_UNSUPPORTED_MENU_PREFIXES`、`_UNSUPPORTED_MENU_COMPONENTS`、`_UNSUPPORTED_MENU_PATHS` 与 `_is_unsupported_menu`
  - `build_menu_query`（菜单分页列表）增加 name 前缀 SQL 过滤
  - `get_menu_tree`、`get_user_menu_tree`、`get_user_assign_menu_tree`、`build_menu_tree_list` 统一过滤未移植菜单及其按钮
  - 覆盖角色编辑抽屉、菜单授权弹窗调用的 `/admin/sys/menu/assign-tree` 等接口，不依赖 0023 迁移是否已执行

### 前端

- 无改动（main 无这两个页面的 i18n，过滤后不再渲染原始 key）

## 约束与备注

- 仅 main 分支修改；dev3.0 需要保留声纹注册、蓝牙设备连接菜单与权限按钮
- 仍保留 0023 迁移用于实际清理数据库记录，但展示层已不依赖它

## 相关文件

- `backend/modules/admin/services/sys/menu_service.py`
- `backend/modules/admin/services/sys/route_service.py`

## 记录日期

2026-12-23
