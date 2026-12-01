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
