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

const currentSrc = computed(() => candidates.value[index.value] || '');

let timer: ReturnType<typeof setTimeout> | undefined;

/** 是否正在进行"推算时长"的临时 seek */
let fixingDuration = false;

function clearTimer() {
  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }
}

function armTimer() {
  clearTimer();
  if (!currentSrc.value) {
    return;
  }
  timer = setTimeout(handleError, LOAD_TIMEOUT);
}

watch(candidates, () => {
  index.value = 0;
});

watch(currentSrc, () => {
  armTimer();
});

onBeforeUnmount(clearTimer);

/** 加载失败或超时：换成下一个候选地址，全部失败则保持音频条原样 */
function handleError() {
  clearTimer();
  if (index.value < candidates.value.length - 1) {
    index.value += 1;
  }
}

/** 元数据就绪：停止超时计时 */
function handleLoadedMetadata(event: Event) {
  clearTimer();
  const audio = event.target as HTMLAudioElement;
  // MediaRecorder 录制的 webm 缺少时长信息，表现为 0:00，seek 到极大值可促使浏览器算出真实时长
  if (Number.isNaN(audio.duration) || audio.duration === Number.POSITIVE_INFINITY) {
    try {
      fixingDuration = true;
      audio.currentTime = 1e7;
    } catch {
      fixingDuration = false;
    }
  }
}

/** 时长被浏览器算出后回到开头 */
function handleDurationChange(event: Event) {
  const audio = event.target as HTMLAudioElement;
  if (fixingDuration && Number.isFinite(audio.duration)) {
    fixingDuration = false;
    audio.currentTime = 0;
  }
}

/** 推算时长的 seek 完成：若浏览器仍算不出时长也回到开头，避免显示超长进度 */
function handleSeeked(event: Event) {
  const audio = event.target as HTMLAudioElement;
  if (fixingDuration && audio.currentTime > 1e6) {
    fixingDuration = false;
    audio.currentTime = 0;
  }
}
</script>

<template>
  <audio
    v-if="currentSrc"
    :src="currentSrc"
    controls
    preload="metadata"
    class="w-full"
    :class="compact ? 'h-28px' : 'h-40px'"
    @error="handleError"
    @loadedmetadata="handleLoadedMetadata"
    @durationchange="handleDurationChange"
    @seeked="handleSeeked"
  ></audio>
  <span v-else>-</span>
</template>
