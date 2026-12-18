# 参数配置·语音合成新增「音量控制」（背包音量 / BGM 音量）

## 需求描述

参数配置 → 语音合成设置新增「音量控制」区块：

- 分别调节「背包音量」与「BGM 音量」，滑至 0 即为静音（0-100，步长 1）
- 默认值：背包音量 70%、BGM 音量 30%
- 右侧实时展示当前百分比，随「保存设置」一起提交

## 状态

已完成

## 涉及范围

### 后端

- `robot_voice_config` 表新增 `backpack_volume`（默认 70）、`bgm_volume`（默认 30），非空 Integer + server_default 兜底存量行，迁移 `0023`
- `RobotVoiceConfigSchema` / `RobotVoiceConfigResponse` 增加两字段：`ge=0, le=100`，null/空字符串兜底为 70 / 30
- `save_voice_config` 将两字段纳入 "tts" 变更组，随 TTS 配置一起推送；重试 payload 增加 `backpack_volume` / `bgm_volume`
- `voice.proto` 的 `TTSConfigChangedRequest` 新增 `backpack_volume = 5`、`bgm_volume = 6`（proto3 新增字段向后兼容），pb2 已重新生成
- `VoiceConfigClient.notify_tts` / 重试包装 `_wrap_voice_tts` 增加两参数（默认 70 / 30 兼容旧格式 payload）

### 前端

- `Api.RobotConfig.VoiceConfig` 增加 `backpack_volume?` / `bgm_volume?`
- `voice-synthesis-tab.vue` 语音合成设置卡片内新增「音量控制」区块（标题 + 说明「分别调节背包音量与背景音乐音量，滑至 0 即为静音。」+ 两行滑块：背包音量 / BGM 音量，右侧蓝色百分比）
- 模型默认值与加载兜底：旧数据返回 null/undefined 时回填 70 / 30

## 约束与备注

- proto 位于 git 子模块 `backend/grpc`（Wujie-Jilin-Grpc），改动需在子模块仓库提交推送，并在主仓库更新子模块指针
- 生成 pb2：`cd backend/grpc && uv run python main.py`（Windows GBK 控制台需 `PYTHONUTF8=1`）
- 音量控制与原有 TTS「音量」（`tts_volume`）相互独立，测试语音仍只使用 `tts_volume`
