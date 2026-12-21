import { request } from './admin-api';
export type CouponForm={ccode:string;ctitle:string;cdate:string;cdesc:string;cvalue:string;minamt:string;cstatus:string};
export type CouponRow={id:number;serial:number;ccode:string|null;ctitle:string|null;cdate:string|null;cdesc:string|null;
  cvalue:string|null;minamt:number|null;cstatus:number;hasImage:boolean;imageUrl?:string|null};
const path='/system/coupons';
const write=(method:'POST'|'PUT',body:CouponForm,csrf:string,image?:File|null):RequestInit=>{
  const data=new FormData();
  data.append('payload',JSON.stringify(body));
  if(image)data.append('image',image);
  return {method,headers:{'X-CSRF-Token':csrf},body:data};
};
export const systemCouponsApi={
  list:()=>request<CouponRow[]>(path),
  create:(body:CouponForm,csrf:string,image:File)=>request<{ok:boolean}>(path,write('POST',body,csrf,image)),
  update:(id:number,body:CouponForm,csrf:string,image?:File|null)=>request<{ok:boolean}>(path+'/'+encodeURIComponent(String(id)),write('PUT',body,csrf,image)),
};
