/**
 * 会议管理相关的展示辅助
 */

/**
 * 生成播放地址候选列表，按顺序尝试
 *
 * 后端按 `SERVICE.BASE_URL` 生成绝对地址（可能是 http），而 https 页面播放 http 音频会被
 * 浏览器拦截、http 请求打到纯 https 端口又会被 nginx 拒绝。因此对签名文件地址依次尝试：
 * 1. 同源路径（页面域名已把 `/admin` 反代到后端）
 * 2. 把 http 升级为 https 的绝对地址
 * 3. 原始地址
 *
 * @param url 后端返回的文件地址
 */
export function resolveFileCandidates(url?: string | null) {
  if (!url) {
    return [];
  }

  const list: string[] = [];
  const push = (candidate: string) => {
    if (candidate && !list.includes(candidate)) {
      list.push(candidate);
    }
  };

  try {
    const parsed = new URL(url, window.location.origin);

    if (parsed.pathname.startsWith('/admin/sys/file/')) {
      push(`${parsed.pathname}${parsed.search}`);
    }

    if (parsed.protocol === 'http:') {
      const secure = new URL(parsed.toString());
      secure.protocol = 'https:';
      push(`${secure.pathname}${secure.search}`);
      push(secure.toString());
    }
  } catch {
    // 非法地址直接使用原值
  }

  push(url);

  return list;
}

/** 将 16 位单声道 PCM 采样编码为 WAV */
function encodeWav(samples: Float32Array, sampleRate: number) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  return new Blob([view], { type: 'audio/wav' });
}

/**
 * 浏览器录音（webm/opus）转成 16kHz 单声道 WAV
 *
 * 云端声纹服务对 webm/opus 支持不稳定，统一转成标准 WAV 再上报。
 *
 * @param blob 原始录音数据
 * @param sampleRate 目标采样率，默认 16000
 */
export async function convertToWav(blob: Blob, sampleRate = 16000) {
  const arrayBuffer = await blob.arrayBuffer();
  const audioContext = new AudioContext();
  let decoded: AudioBuffer;

  try {
    decoded = await audioContext.decodeAudioData(arrayBuffer);
  } finally {
    audioContext.close();
  }

  const length = Math.max(1, Math.ceil(decoded.duration * sampleRate));
  const offlineContext = new OfflineAudioContext(1, length, sampleRate);
  const source = offlineContext.createBufferSource();
  source.buffer = decoded;
  source.connect(offlineContext.destination);
  source.start();

  const rendered = await offlineContext.startRendering();

  return encodeWav(rendered.getChannelData(0), sampleRate);
}
