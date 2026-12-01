import { request } from '../request';

/** ==================== 会议纪要 ==================== */

/** 会议纪要列表 */
export function fetchGetMinuteList(params: Api.Meeting.MinuteSearchParams) {
  return request<Api.Meeting.MinuteList>({
    url: '/admin/meeting/minutes/list',
    method: 'get',
    params
  });
}

/** 回收站列表 */
export function fetchGetMinuteTrash(params: Api.Meeting.MinuteSearchParams) {
  return request<Api.Meeting.MinuteList>({
    url: '/admin/meeting/minutes/trash',
    method: 'get',
    params
  });
}

/** 会议纪要详情 */
export function fetchGetMinuteDetail(minuteId: number) {
  return request<Api.Meeting.MinuteDetail>({
    url: `/admin/meeting/minutes/${minuteId}`,
    method: 'get'
  });
}

/** 导出会议纪要 */
export function fetchExportMinute(minuteId: number, format: 'md' | 'txt' = 'md') {
  return request<Api.Meeting.MinuteExportData>({
    url: `/admin/meeting/minutes/${minuteId}/export`,
    method: 'get',
    params: { format }
  });
}

/** 删除会议纪要（移入回收站） */
export function fetchDeleteMinute(minuteId: number) {
  return request<void>({
    url: `/admin/meeting/minutes/${minuteId}`,
    method: 'delete'
  });
}

/** 恢复会议纪要 */
export function fetchRestoreMinute(minuteId: number) {
  return request<void>({
    url: `/admin/meeting/minutes/${minuteId}/restore`,
    method: 'post'
  });
}

/** 彻底删除会议纪要 */
export function fetchPurgeMinute(minuteId: number) {
  return request<void>({
    url: `/admin/meeting/minutes/${minuteId}/purge`,
    method: 'delete'
  });
}

/** 清空回收站 */
export function fetchClearMinuteTrash() {
  return request<{ purged_count: number }>({
    url: '/admin/meeting/minutes/trash/clear',
    method: 'delete'
  });
}
