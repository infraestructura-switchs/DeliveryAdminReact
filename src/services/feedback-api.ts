import { request } from './admin-api';

export type FeedbackRow = { id: number; user_name: string | null; user_mobile: string | null; rate: number | string; msg: string | null };
export const feedbackApi = { list: () => request<FeedbackRow[]>('/feedback') };
