import { request } from './admin-api';
export type RiderRow = Record<string,string|number|null>;
export type RiderBox = {rider_id:string;delivery_box_id:string};
const write = (path:string,method:string,csrf:string,body?:unknown) => request<{ok:boolean}>('/riders'+path,{
  method,headers:{'X-CSRF-Token':csrf},...(body===undefined?{}:{body:JSON.stringify(body)})
});
export const ridersApi = {
  list:()=>request<RiderRow[]>('/riders'),
  map:()=>request<RiderRow[]>('/riders/map'),
  boxes:()=>request<RiderRow[]>('/riders/boxes'),
  options:()=>request<{riders:RiderRow[];boxes:RiderRow[]}>('/riders/boxes/options'),
  status:(id:string,status:number,csrf:string)=>write('/'+id+'/status','PATCH',csrf,{status}),
  saveBox:(body:RiderBox,csrf:string,id?:string)=>write('/boxes'+(id?'/'+id:''),id?'PUT':'POST',csrf,body),
  removeBox:(id:string,csrf:string)=>write('/boxes/'+id,'DELETE',csrf),
};
