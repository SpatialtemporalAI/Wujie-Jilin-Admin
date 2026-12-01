declare namespace Api {
  /**
   * Namespace Api.Meeting
   *
   * 会议管理：会议纪要
   */
  namespace Meeting {
    type CommonSearchParams = Pick<Common.PaginatingCommonParams, 'page' | 'page_size'>;

    /** ==================== 会议纪要 ==================== */

    type MinuteListItem = {
      id: number;
      meeting_no: string;
      title: string;
      robot_id: number;
      robot_name: string | null;
      robot_model_name: string | null;
      started_at: string;
      duration_seconds: number;
      overview: string | null;
      conclusions: string[] | null;
      risks: string[] | null;
      summary_generated_at: string | null;
      audio_url: string | null;
      deleted_at: string | null;
      created_at: string;
    };

    type MinuteDetail = MinuteListItem;

    type MinuteSearchParams = CommonType.RecordNullable<
      Pick<MinuteListItem, 'robot_id'> & {
        keyword?: string;
        time_range?: 'all' | 'today' | '7' | '30';
        sort?: 'asc' | 'desc';
      } & CommonSearchParams
    >;

    type MinuteList = Common.PaginatingQueryRecord<MinuteListItem>;

    type MinuteExportData = {
      filename: string;
      content: string;
      mime_type: string;
    };
  }
}
