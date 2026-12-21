import { request } from './admin-api';

export type DeliveryBoxType = { id: number; name: string; status: string; imageUrl?:string|null };
export type DeliveryBoxTypeInput={name:string;status:'Activo'|'Inactivo';removeImage:boolean};
export type DeliveryBoxOption = { id: number; name: string };
export type DeliveryBox = {
  id: number; length: number | string; height: number | string; cold_load: string; delivery_box_type: number;
  box_type_name: string | null; status: string; imageUrl: string | null;
};
export type DeliveryBoxInput = { length: string; height: string; cold_load: 'Sí' | 'No'; delivery_box_type: string };

const headers = (csrf: string) => ({ 'X-CSRF-Token': csrf });
const base = '/delivery-boxes';
export const deliveryBoxesApi = {
  types: () => request<DeliveryBoxType[]>(base + '/types'),
  typeOptions: () => request<DeliveryBoxOption[]>(base + '/types/options'),
  boxes: () => request<DeliveryBox[]>(base),
  saveType: (value:DeliveryBoxTypeInput,file:File|null,csrf:string,id?:number)=>{
    const body=new FormData();body.append('payload',JSON.stringify(value));if(file)body.append('image',file);
    return request<{ok:true}>(base+'/types'+(id===undefined?'':'/'+id),{
      method:id===undefined?'POST':'PUT',headers:headers(csrf),body});
  },
  removeType: (id: number, csrf: string) => request<{ ok: true }>(base + '/types/' + id, { method: 'DELETE', headers: headers(csrf) }),
  saveBox: (value: DeliveryBoxInput, file: File | null, csrf: string, id?: number) => {
    const body = new FormData();
    body.append('payload', JSON.stringify(value));
    if (file) body.append('catimg', file);
    return request<{ ok: true }>(base + (id === undefined ? '' : '/' + id), {
      method: id === undefined ? 'POST' : 'PUT', headers: headers(csrf), body,
    });
  },
  removeBox: (id: number, csrf: string) => request<{ ok: true }>(base + '/' + id, { method: 'DELETE', headers: headers(csrf) }),
};
