# 参数配置·语音合成新增「音量控制」（语音交互音量 / BGM 音量）

## 需求描述

参数配置 → 语音合成设置新增「音量控制」卡片：

- 分别调节「语音交互音量」（字段 `backpack_volume`，文案由「背包音量」改名）与「BGM 音量」，滑至 0 即为静音（0-100，步长 1）
- 默认值：语音交互音量 70%、BGM 音量 30%
- 右侧实时展示当前百分比，随「保存设置」一起提交
- 独立一张「音量控制」卡片，位于语音合成设置卡片正下方（同一列上下排列），不放在语音合成设置卡片内
- 原语音合成设置里的 TTS「音量」滑块移除（已被音量控制覆盖；`tts_volume` 字段保留，测试语音继续使用）

## 状态

已完成（3.0 于 dev3.0 开发，2.0 从 3.0 移植到 main）

## 涉及范围

### 后端

- `robot_voice_config` 表新增 `backpack_volume`（默认 70）、`bgm_volume`（默认 30），非空 Integer + server_default 兜底存量行；3.0 迁移 `0023`，2.0 迁移 `0024`
- `RobotVoiceConfigSchema` / `RobotVoiceConfigResponse` 增加两字段：`ge=0, le=100`，null/空字符串兜底为 70 / 30
- `save_voice_config` 将两字段纳入 "tts" 变更组，随 TTS 配置一起推送；重试 payload 增加 `backpack_volume` / `bgm_volume`
- `voice.proto` 的 `TTSConfigChangedRequest` 新增 `backpack_volume = 5`、`bgm_volume = 6`（proto3 新增字段向后兼容），pb2 已重新生成
- `VoiceConfigClient.notify_tts` / 重试包装 `_wrap_voice_tts` 增加两参数（默认 70 / 30 兼容旧格式 payload）

### 前端

- `Api.RobotConfig.VoiceConfig` 增加 `backpack_volume?` / `bgm_volume?`
- `voice-synthesis-tab.vue` 新增独立「音量控制」卡片（说明「分别调节语音交互音量与背景音乐音量，滑至 0 即为静音。」+ 两行滑块：语音交互音量 / BGM 音量，右侧蓝色百分比）；语音合成设置卡片移除 TTS「音量」滑块
- 模型默认值与加载兜底：旧数据返回 null/undefined 时回填 70 / 30

## 约束与备注

- proto 位于 git 子模块 `backend/grpc`（Wujie-Jilin-Grpc），改动需在子模块仓库提交推送，并在主仓库更新子模块指针
- 生成 pb2：`cd backend/grpc && uv run python main.py`（Windows GBK 控制台需 `PYTHONUTF8=1`）
- 音量控制与原有 TTS「音量」（`tts_volume`）相互独立，测试语音仍只使用 `tts_volume`
- 2.0 移植差异：2.0 的迁移链最新为 `0023_remove_meeting_voiceprint_bluetooth_menu`，故音量迁移编号为 `0024`；2.0 的 grpc 子模块基线不含 voiceprint（`f93b270`），只移植 voice.proto/generated 两文件，不引入声纹 proto
