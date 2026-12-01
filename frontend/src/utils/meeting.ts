/**
 * 会议管理相关的展示辅助
 */

/**
 * 将后端返回的文件 URL 转成同源地址
 *
 * 后端按 `SERVICE.BASE_URL` 生成绝对地址（可能是 http），在 https 页面里播放音频会被
 * 浏览器的混合内容策略拦截。凡是签名文件地址（`/admin/sys/file/...`），统一改走当前页面
 * 同源路径，由页面所在域名转发到后端；http 页面（本地开发）保持原样。
 *
 * @param url 后端返回的文件地址
 */
export function resolveFileUrl(url?: string | null) {
  if (!url) {
    return '';
  }

  try {
    const parsed = new URL(url, window.location.origin);

    if (parsed.host === window.location.host) {
      return `${parsed.pathname}${parsed.search}`;
    }

    const isHttpsPage = window.location.protocol === 'https:';

    if (isHttpsPage && parsed.protocol === 'http:' && parsed.pathname.startsWith('/admin/sys/file/')) {
      return `${parsed.pathname}${parsed.search}`;
    }
  } catch {
    return url;
  }

  return url;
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
