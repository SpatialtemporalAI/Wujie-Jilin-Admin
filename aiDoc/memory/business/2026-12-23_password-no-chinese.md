# 密码输入禁止中文

## 需求描述

登录密码、修改密码、用户管理设置密码等所有密码输入框与接口不允许输入/提交中文字符。

## 状态

已完成

## 涉及范围

### 后端

- 新增 `backend/modules/admin/schemas/validators.py`：`validate_password_no_chinese()`，命中 `[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]` 抛「密码不能包含中文」
- `LoginPwdModel.password`、`SysUserCreate.password`、`SysUserPasswordUpdate.new_password` 增加 `field_validator` 校验（`old_password` 不校验，避免历史中文密码用户被锁）

### 前端

- `frontend/src/constants/reg.ts`：新增 `REG_CHINESE` 与 `allowPasswordInput()`，用于 `NInput :allow-input` 拦截中文输入
- `frontend/src/hooks/common/form.ts`：新增 `createPasswordNoChineseRule()` 表单校验规则
- `frontend/src/typings/app.d.ts`、`zh-cn.ts`、`en-us.ts`：新增 `page.manage.user.form.passwordNoChinese` 文案与类型
- 覆盖入口：登录页 `pwd-login.vue`、头像下拉修改密码 `change-password-modal.vue`、用户管理重置密码 `user-password-drawer.vue`、用户管理新增/编辑 `user-operate-drawer.vue`

## 约束与备注

- 注册/找回密码页原 `REG_PWD = /^\w{6,18}$/` 本已排除中文
- 前端输入拦截与规则校验 + 后端 Pydantic 校验双重保障

## 相关文件

- `backend/modules/admin/schemas/validators.py`
- `backend/modules/admin/schemas/auth.py`
- `backend/modules/admin/schemas/sys/user.py`
- `frontend/src/constants/reg.ts`
- `frontend/src/hooks/common/form.ts`
- `frontend/src/views/_builtin/login/modules/pwd-login.vue`
- `frontend/src/layouts/modules/global-header/components/change-password-modal.vue`
- `frontend/src/views/manage/user/modules/user-password-drawer.vue`
- `frontend/src/views/manage/user/modules/user-operate-drawer.vue`

## 记录日期

2026-12-23
