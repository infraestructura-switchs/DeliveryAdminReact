import { request } from '../../services/admin-api';

export type SystemTemplate = { id: number; title: string; message: string; url: string; imageUrl?: string | null };
export type TemplateInput = Pick<SystemTemplate, 'title' | 'message'>;

const path = '/system-templates';
const mutation = (method: string, csrf: string, body?: TemplateInput, image?: File | null): RequestInit => {
  if (body && image) {
    const data = new FormData();
    data.append('payload', JSON.stringify(body));
    data.append('image', image);
    return { method, headers: { 'X-CSRF-Token': csrf }, body: data };
  }
  return {
    method,
    headers: { 'X-CSRF-Token': csrf },
    ...(body ? { body: JSON.stringify(body) } : {}),
  };
};

export const systemTemplatesApi = {
  list: () => request<SystemTemplate[]>(path),
  create: (body: TemplateInput, csrf: string, image?: File | null) =>
    request<{ id: number }>(path, mutation('POST', csrf, body, image)),
  update: (id: number, body: TemplateInput, csrf: string, image?: File | null) =>
    request<{ ok: boolean }>(path + '/' + id, mutation('PUT', csrf, body, image)),
  remove: (id: number, csrf: string) => request<void>(path + '/' + id, mutation('DELETE', csrf)),
  simulateSend: (id:number,csrf:string) =>
    request<{mode:'simulated';ok:boolean}>(path+'/'+id+'/send-simulation',mutation('POST',csrf)),
};
