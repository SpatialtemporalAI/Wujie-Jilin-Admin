import { getServiceBaseURL } from '@/utils/service';

/**
 * 会议管理相关的展示辅助
 */

/** 与 axios 一致的后端入口：本地 dev 走 /proxy-default 代理，部署环境走配置地址 */
const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
const serviceBaseURL = getServiceBaseURL(import.meta.env, isHttpProxy).baseURL.replace(/\/$/, '');

/**
 * 生成播放地址候选列表，按顺序尝试
 *
 * 后端返回的签名地址依赖生成时的 SERVICE.BASE_URL，可能与当前访问入口不一致，
 * 因此对签名文件地址依次尝试：
 * 1. 与 axios 相同的后端入口（本地 dev 经 vite 代理可达，不受 URL 主机影响）
 * 2. 同源路径（部署环境 nginx 已把 `/admin` 反代到后端）
 * 3. 把 http 升级为 https 的地址
 * 4. 原始地址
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
    const path = `${parsed.pathname}${parsed.search}`;

    if (parsed.pathname.startsWith('/admin/sys/file/')) {
      if (serviceBaseURL) {
        push(`${serviceBaseURL}${path}`);
      }
      push(path);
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
