import { request } from './admin-api';

export type CoverageKind = 'areas' | 'neighborhoods' | 'destinations';
export type CoverageOption = { id: string; name: string };
export type CoverageRow = {
  id: string; serial: number; status: string | null;
  name?: string; dcharge?: string; cityId?: string | null; cityName?: string | null;
  baseValue?: string | null; additional?: string | null; startDate?: string | null;
  endDate?: string | null; targetId?: string | null; targetName?: string | null;
};
export type CoverageForm = Record<string, string>;
const mutation = (method: string, csrf: string, body?: CoverageForm): RequestInit => ({
  method, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
  ...(body ? { body: JSON.stringify(body) } : {}),
});
export const coverageApi = {
  list: (kind: CoverageKind) => request<CoverageRow[]>('/coverage/' + kind),
  options: (kind: CoverageKind) => request<CoverageOption[]>('/coverage/' + kind + '/options'),
  create: (kind: CoverageKind, body: CoverageForm, csrf: string) =>
    request('/coverage/' + kind, mutation('POST', csrf, body)),
  update: (kind: CoverageKind, id: string, body: CoverageForm, csrf: string) =>
    request('/coverage/' + kind + '/' + encodeURIComponent(id), mutation('PUT', csrf, body)),
  remove: (kind: CoverageKind, id: string, csrf: string) =>
    request('/coverage/' + kind + '/' + encodeURIComponent(id), mutation('DELETE', csrf)),
};
