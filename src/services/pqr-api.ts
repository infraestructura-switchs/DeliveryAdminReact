import { request } from './admin-api'
export type PqrType = { id:number; code:string; title_en:string; title_es:string; is_enabled:number; sort_order:number }
export type PqrCase = { id:number; code:string; order_id:number; uid:number; type_id:number; description:string; status:string;
  assigned_admin_id:number|null; sla_due_at:string|null; resolution_summary:string|null; created_at:string; updated_at:string;
  closed_at:string|null; type_code:string; title_en:string; title_es:string; oid:string; order_status:number; rid:number|null;
  customer_name:string|null; customer_mobile:string|null; rider_name:string|null; rider_mobile:string|null; overdue:number }
export type PqrMessage = { id:number; author_type:string; author_id:number; visibility:string; body:string; created_at:string }
const write = <T>(path:string, method:string, csrf:string, body?:unknown) =>
  request<T>(path,{method,headers:{'X-CSRF-Token':csrf},...(body===undefined?{}:{body:JSON.stringify(body)})})
export const pqrApi = {
  count:() => request<{count:number}>('/pqr/open-count'),
  cases:(filters:URLSearchParams) => request<PqrCase[]>('/pqr/cases?'+filters),
  detail:(id:string) => request<{case:PqrCase;messages:PqrMessage[]}>('/pqr/cases/'+encodeURIComponent(id)),
  types:() => request<PqrType[]>('/pqr/types'),
  action:(id:string, action:string, body:string, csrf:string) => write('/pqr/cases/'+encodeURIComponent(id)+'/actions','POST',csrf,{action,body}),
  saveType:(id:string|null, data:Omit<PqrType,'id'>, csrf:string) => write('/pqr/types'+(id?'/'+encodeURIComponent(id):''),id?'PATCH':'POST',csrf,data),
  toggle:(id:number,csrf:string) => write('/pqr/types/'+id+'/toggle','POST',csrf),
}
