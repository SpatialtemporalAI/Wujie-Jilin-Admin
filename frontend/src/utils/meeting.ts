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
