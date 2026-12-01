<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { resolveFileCandidates } from '@/utils/meeting';

interface Props {
  /** 后端返回的音频地址 */
  src?: string | null;
  /** 紧凑模式（表格内使用） */
  compact?: boolean;
}

const props = withDefaults(defineProps<Props>(), { src: null, compact: true });

/** 单个地址的最长等待时间，超时直接换下一个候选，避免长时间卡住 */
const LOAD_TIMEOUT = 6000;

/** 依次尝试的地址：同源路径 → https 地址 → 原始地址 */
const candidates = computed(() => resolveFileCandidates(props.src));

const index = ref(0);
const failed = ref(false);

const currentSrc = computed(() => candidates.value[index.value] || '');

let timer: ReturnType<typeof setTimeout> | undefined;

function clearTimer() {
  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }
}

function armTimer() {
  clearTimer();
  if (!currentSrc.value || failed.value) {
    return;
  }
  timer = setTimeout(handleError, LOAD_TIMEOUT);
}

watch(candidates, () => {
  index.value = 0;
  failed.value = false;
});

watch(currentSrc, () => {
  armTimer();
});

onBeforeUnmount(clearTimer);

function handleError() {
  clearTimer();
  if (index.value < candidates.value.length - 1) {
    index.value += 1;
    return;
  }
  failed.value = true;
}

/** 元数据就绪：停止超时计时 */
function handleLoadedMetadata(event: Event) {
  clearTimer();
  const audio = event.target as HTMLAudioElement;
  // MediaRecorder 录制的 webm 缺少时长信息，表现为 0:00，seek 到极大值可促使浏览器算出真实时长
  if (Number.isNaN(audio.duration) || audio.duration === Number.POSITIVE_INFINITY) {
    try {
      audio.currentTime = 1e7;
    } catch {
      // 部分浏览器不支持该方式，忽略即可
    }
  }
}

/** 时长被浏览器算出后回到开头 */
function handleDurationChange(event: Event) {
  const audio = event.target as HTMLAudioElement;
  if (Number.isFinite(audio.duration) && audio.currentTime > 1e6) {
    audio.currentTime = 0;
  }
}
</script>

<template>
  <audio
    v-if="currentSrc && !failed"
    :src="currentSrc"
    controls
    preload="metadata"
    class="w-full"
    :class="compact ? 'h-28px' : 'h-40px'"
    @error="handleError"
    @loadedmetadata="handleLoadedMetadata"
    @durationchange="handleDurationChange"
  ></audio>
  <span v-else-if="failed" class="text-12px text-gray-400">音频不可用</span>
  <span v-else>-</span>
</template>
