# 任务筛选：地图与机器人筛选项解除关联

## 需求描述

任务管理列表筛选项与任务执行/历史记录筛选项中，地图（场景地图）与机器人两个下拉框解除联动，改为互相独立：

- 地图下拉始终展示全部场景地图，不再按所选地图过滤机器人选项
- 切换地图不再清空已选机器人
- 两个筛选项各自触发查询，后端仍按传入的 `map_id`/`scene_id` 与 `robot_id` 组合筛选

## 状态

已完成（2.0 main 与 3.0 dev3.0 同步修改）

## 涉及范围

### 后端

- 无改动（列表查询本就分别接收地图与机器人参数，独立生效）

### 前端

- `frontend/src/views/task/modules/task-search.vue`：移除 `filteredRobotOptions` 计算属性与 `handleMapChange` 清空机器人逻辑；机器人下拉直接使用全量 `robotOptions`；地图下拉 `@update:value` 改为 `handleSearch`
- `frontend/src/views/task/modules/task-history-search.vue`：同上，移除按 `scene_id` 过滤机器人及切换地图清空 `robot_id` 的逻辑

## 约束与备注

- 任务新增/编辑抽屉（`task-operate-drawer.vue`）中巡逻任务「先选地图再选机器人」的表单校验属于业务约束，不在本次筛选解耦范围内

## 相关文件

- `frontend/src/views/task/modules/task-search.vue`
- `frontend/src/views/task/modules/task-history-search.vue`

## 记录日期

2026-12-23
