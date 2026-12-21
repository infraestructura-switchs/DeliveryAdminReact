import { request } from './admin-api';

export type CountryCodeRow={id:number;ccode:string;status:number|string;serial:number};
export type CountryCodeForm={ccode:string;status:string};
const path='/country-codes';
const write=(method:'POST'|'PUT',body:CountryCodeForm,csrf:string):RequestInit=>({
  method,headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body),
});
export const countryCodesApi={
  list:()=>request<CountryCodeRow[]>(path),
  create:(body:CountryCodeForm,csrf:string)=>request<{ok:boolean}>(path,write('POST',body,csrf)),
  update:(id:number,body:CountryCodeForm,csrf:string)=>request<{ok:boolean}>(path+'/'+encodeURIComponent(String(id)),write('PUT',body,csrf)),
  remove:(id:number,csrf:string)=>request<{ok:boolean}>(path+'/'+encodeURIComponent(String(id)),{method:'DELETE',headers:{'X-CSRF-Token':csrf}}),
};
