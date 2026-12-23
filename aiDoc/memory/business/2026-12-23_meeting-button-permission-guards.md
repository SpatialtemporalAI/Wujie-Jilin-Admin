# 会议模块按钮级权限显隐优化

## 需求描述

声纹注册页无 `meeting:voiceprint:add` 权限时仍展示注册表单，点击提交才弹「没有操作权限:meeting:voiceprint:add」；会议纪要无 `meeting:minutes:detail` 权限时仍展示「详情」按钮，点击才报权限错误。改为按权限控制入口显隐，避免“先操作再报错”。

## 状态

已完成（dev3.0 含声纹注册与会议纪要；main 仅会议纪要）

## 涉及范围

### 前端

- `frontend/src/views/meeting/voiceprint/index.vue`（仅 dev3.0）：
  - 新增 `canRegister = computed(() => hasAuth('meeting:voiceprint:add'))`
  - 无权限时隐藏左侧声纹注册表单卡片，右侧「会议模式」卡片占满整行
  - 无权限时展示 warning 提示：仅支持查看声纹记录与会议模式状态
  - 页面本身的进入仍由菜单/列表权限（`meeting:voiceprint:list`）控制，删除与会议模式开关保持原有权限控制
- `frontend/src/views/meeting/minutes/index.vue`（dev3.0 与 main）：
  - 「详情」按钮包裹 `hasAuth('meeting:minutes:detail')`，无权限不渲染，不再调用详情接口触发报错

### 后端

- 无改动（后端接口权限校验保持不变）

## 约束与备注

- 约定：入口类操作按权限隐藏，而不是展示后点击再报 403
- 声纹注册页为只读用户保留列表与会议模式查看能力，不直接整页拦截

## 相关文件

- `frontend/src/views/meeting/voiceprint/index.vue`
- `frontend/src/views/meeting/minutes/index.vue`

## 记录日期

2026-12-23
