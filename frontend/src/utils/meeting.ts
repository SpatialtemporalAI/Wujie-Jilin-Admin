/**
 * 会议管理相关的展示辅助
 */

/**
 * 将后端返回的文件 URL 转成同源地址
 *
 * 后端按 `SERVICE.BASE_URL` 生成绝对地址（可能是 http），在 https 页面里播放音频
 * 浏览器会按混合内容拦截。若 URL 与当前页面同主机，则去掉协议和主机，走同源请求。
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
  } catch {
    return url;
  }

  return url;
}
