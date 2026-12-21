import { request } from './admin-api';

export type PartnerRow = Record<string, string | number | null>;
export type PartnerKind = 'clients' | 'clientAddresses' | 'allies' | 'allyAddresses' | 'boxes' | 'boxMaster' | 'boxDetails';
export type PartnerForm = Record<string, string | string[] | number[]>;
export type PartnerOptions = { addresses: PartnerRow[]; boxes: PartnerRow[] };
const paths = { clients: '/clients', allies: '/allies', allyAddresses: '/ally-addresses', boxes: '/ally-boxes' };
const write = (path: string, method: string, csrf: string, body?: unknown) => request<{ok: boolean}>(path, {
  method, headers: { 'X-CSRF-Token': csrf }, ...(body === undefined ? {} : { body: JSON.stringify(body) })
});
export const partnersApi = {
  list: (kind: keyof typeof paths) => request<PartnerRow[]>(paths[kind]),
  addresses: (id: string) => request<PartnerRow[]>('/clients/' + encodeURIComponent(id) + '/addresses'),
  cities: () => request<PartnerRow[]>('/client-address-cities'),
  clientAddress: (uid: string, form: PartnerForm, csrf: string, id?: string) => write('/clients/' + encodeURIComponent(uid) + '/addresses' + (id ? '/' + encodeURIComponent(id) : ''), id ? 'PUT' : 'POST', csrf, form),
  boxes: (id: string) => request<PartnerRow[]>('/allies/' + encodeURIComponent(id) + '/boxes'),
  options: () => request<PartnerOptions>('/allies/options'),
  status: (id: string, status: number, csrf: string) => write('/clients/' + id + '/status', 'PATCH', csrf, { status }),
  credit: (id: string, amount: string, csrf: string) => write('/clients/' + encodeURIComponent(id) + '/wallet-credit', 'POST', csrf, { amount }),
  removeClient: (id: string, csrf: string) => write('/clients/' + encodeURIComponent(id), 'DELETE', csrf),
  ally: (form: PartnerForm, csrf: string, id?: string) => write('/allies' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', csrf, form),
  address: (form: PartnerForm, csrf: string, id?: string) => write('/ally-addresses' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', csrf, form),
  removeAddress: (id: string, csrf: string) => write('/ally-addresses/' + id, 'DELETE', csrf),
  deactivate: (kind: 'allies' | 'ally-boxes', id: string, csrf: string) => write('/' + kind + '/' + id + '/deactivate', 'PATCH', csrf),
};
