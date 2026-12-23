# 登录密码校验与修改密码校验规则统一

## 需求描述

登录页密码校验规则比修改密码更严格，导致按修改密码规则设置成功的密码（如包含特殊字符或 19-20 位）无法登录。将登录的密码校验改成与修改密码一致。

## 状态

已完成（2.0 main 与 3.0 dev3.0 同步修改）

## 涉及范围

### 后端

- 无改动（登录接口本就不限制密码字符集与长度，仅校验凭据）

### 前端

- `frontend/src/views/_builtin/login/modules/pwd-login.vue`：密码规则不再复用 `formRules.pwd`（`REG_PWD = /^\w{6,18}$/`），改为与 [user-password-drawer.vue](../../../frontend/src/views/manage/user/modules/user-password-drawer.vue) 一致的 `defaultRequiredRule` + 长度 `6-20`（无字符集限制），错误文案复用 `page.manage.user.form.passwordLength`

## 约束与备注

- 修改密码/新增用户后端 schema 为 `min_length=6, max_length=20`，前端登录规则与之对齐
- `formRules.pwd` / `REG_PWD` 仍被注册、重置密码页复用，本次未改动

## 相关文件

- `frontend/src/views/_builtin/login/modules/pwd-login.vue`
- `frontend/src/views/manage/user/modules/user-password-drawer.vue`

## 记录日期

2026-12-23
