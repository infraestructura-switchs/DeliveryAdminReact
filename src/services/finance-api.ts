import { request } from './admin-api';
export type Recharge={id:number;rider_id:number;rider_name:string;reload_date:string;amount:string;has_image:number;can_validate?:boolean};
export type Report={createdToday:number;completedToday:number;cancelledToday:number;completedWeek:number;salesToday:string;salesWeek:string;
  statuses:{status:string;count:number}[];riders:{name:string;count:number}[];products:{name:string;count:number;revenue:string}[]};
export const financeApi={
  recharges:()=>request<Recharge[]>('/finance/recharges'),
  reports:()=>request<Report>('/finance/reports'),
  decide:(id:number,rider_id:number,status:'Validado'|'Rechazado',csrf:string)=>request<{ok:boolean}>('/finance/recharges/'+id,{
    method:'PATCH',headers:{'X-CSRF-Token':csrf},body:JSON.stringify({rider_id,status})})
};
