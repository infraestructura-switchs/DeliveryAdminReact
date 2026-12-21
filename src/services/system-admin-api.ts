import { request } from './admin-api';
export type SystemAdmin = {id:number;username:string;rol_id:number;status:number};
export type AdminInput = {username:string;password?:string;password_confirm?:string;rol_id:number;status:number};
export type ProfileInput = Pick<AdminInput,'username'|'password'|'password_confirm'>;
const write=(method:string,body:unknown,csrf:string)=>({method,body:JSON.stringify(body),headers:{'X-CSRF-Token':csrf}});
export const systemAdminApi={
  profile:()=>request<SystemAdmin>('/system-admin/profile'),
  updateProfile:(body:ProfileInput,csrf:string)=>request('/system-admin/profile',write('PUT',body,csrf)),
  list:()=>request<SystemAdmin[]>('/system-admin/admins'),
  roles:()=>request<number[]>('/system-admin/admin-roles'),
  create:(body:AdminInput,csrf:string)=>request('/system-admin/admins',write('POST',body,csrf)),
  update:(id:number,body:AdminInput,csrf:string)=>request('/system-admin/admins/'+id,write('PUT',body,csrf)),
  status:(id:number,status:number,csrf:string)=>request('/system-admin/admins/'+id+'/status',write('PATCH',{status},csrf)),
  remove:(id:number,csrf:string)=>request('/system-admin/admins/'+id,{method:'DELETE',headers:{'X-CSRF-Token':csrf}}),
};
