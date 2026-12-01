<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { resolveFileCandidates } from '@/utils/meeting';

interface Props {
  /** 后端返回的音频地址 */
  src?: string | null;
  /** 紧凑模式（表格内使用） */
  compact?: boolean;
}

const props = withDefaults(defineProps<Props>(), { src: null, compact: true });

/** 依次尝试的地址：同源路径 → https 地址 → 原始地址 */
const candidates = computed(() => resolveFileCandidates(props.src));

const index = ref(0);
const failed = ref(false);

const currentSrc = computed(() => candidates.value[index.value] || '');

watch(candidates, () => {
  index.value = 0;
  failed.value = false;
});

function handleError() {
  if (index.value < candidates.value.length - 1) {
    index.value += 1;
    return;
  }
  failed.value = true;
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
  ></audio>
  <span v-else-if="failed" class="text-12px text-gray-400">音频不可用</span>
  <span v-else>-</span>
</template>
