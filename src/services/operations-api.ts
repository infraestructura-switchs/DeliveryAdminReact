import { request } from './admin-api';

export type Rate = {
  id: string; serial: number; baseValue: string | null; additional: string | null;
  startDate: string | null; endDate: string | null; cityId: string | null;
  city: string | null; status: string | null; published: boolean;
};
export type RateForm = {
  baseValue: string; additional: string; startDate: string; endDate: string;
  cityId: string; status: 'Activo' | 'Inactivo';
};
export type City = { id: string; city_name: string };
export type DashboardData = {
  pending: number; assigned: number; processing: number; completed: number; cancelled: number;
  sales: string; ridersOnline: number; ridersTotal: number; rechargePending: number;
  queue: { id: number; oid: string; status: string; ddate: string; order_date: string; rider_name: string | null }[];
  onlineRiders: { id: number; name: string; neighborhood: string | null; active_orders: number }[];
};
function mutation(method: string, csrf: string, body?: RateForm): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    ...(body ? { body: JSON.stringify(body) } : {}) };
}
export const operationsApi = {
  rates: () => request<Rate[]>('/rates/cities'),
  cities: () => request<City[]>('/rates/cities/options'),
  create: (body: RateForm, csrf: string) => request<{ ok: boolean }>('/rates/cities', mutation('POST', csrf, body)),
  update: (id: string, body: RateForm, csrf: string) => request<{ ok: boolean }>('/rates/cities/' + encodeURIComponent(id), mutation('PUT', csrf, body)),
  remove: (id: string, csrf: string) => request<{ ok: boolean }>('/rates/cities/' + encodeURIComponent(id), mutation('DELETE', csrf)),
  dashboard: () => request<DashboardData>('/dashboard'),
};
