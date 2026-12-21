import { request } from './admin-api';

export type DistanceOrderOption = { id: number; oid: string; address: string; status: string; latitude: string; longitude: string };
export type NearbyRider = { id: number; name: string; mobile: string; neighborhood: string | null; active_orders: number; distance_km: number };
export type RiderDistanceResult = {
  status: 'ready' | 'coordinates-required' | 'geocoding-pending' | 'order-no-gps' | 'order-not-found' | 'no-online-gps-riders';
  warning?: 'order-no-gps' | 'order-not-found';
  info: string;
  ranked: NearbyRider[];
};
export type RiderDistanceInput = { oid: string; address: string; city: string; latitudDestino: string; longitudDestino: string; search_riders: true };

export const riderDistanceApi = {
  options: () => request<DistanceOrderOption[]>('/orders/distance-options'),
  search: (value: RiderDistanceInput) => request<RiderDistanceResult>('/orders/rider-distances', { method: 'POST', body: JSON.stringify(value) }),
};
