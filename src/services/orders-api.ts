import { request } from './admin-api';
export type OrderRow=Record<string,string|number|null>;
type OrderId=string|number;
export type OrderAddress={id:OrderId;uid:OrderId;name:string;type:string;line:string;hno:string;society:string;area:string;landmark:string;city_id:OrderId;latitude:string|number|null;longitude:string|number|null};
export type OrderOptions={
  clients:{id:OrderId;name:string;email:string|null;mobile:string|null}[];
  cities:{city_id:OrderId;city_name:string}[];defaultCityId:string;
  areas:{id:OrderId;name:string;dcharge:string|number;city_id:OrderId}[];
  categories:{id:OrderId;catname:string}[];
  products:{id:OrderId;pname:string;pprice:string|number;cid:OrderId;allyid:OrderId|null;ally_name:string|null;ally_address:string|null;ally_lat:string|null;ally_lng:string|null}[];
  payments:{id:OrderId;title:string}[];
  documents?:{id:OrderId;code:string;name:string}[];
  variants:{id:OrderId;product_id:OrderId;label:string;price:string|number;qty_on_hand:string|number|null}[];
  canCreate:boolean;
};
const patch=(path:string,csrf:string,body:unknown)=>request<{ok:boolean}>('/orders/'+path,{
  method:'PATCH',headers:{'X-CSRF-Token':csrf},body:JSON.stringify(body)
});
export const ordersApi={
  create:(body:{clientId:string;addressId:string;paymentId:string;areaId?:string;date:string;time:string;timing:string;tax:number;delivery:number;lines:{productId:string;variant:string;quantity:number}[]},csrf:string)=>
    request<{id:number;oid:string;total:number}>('/orders',{method:'POST',headers:{'X-CSRF-Token':csrf},body:JSON.stringify(body)}),
  formOptions:()=>request<OrderOptions>('/orders/form-options'),
  createClient:(body:{name:string;mobile:string;email:string;ccode:string;documentId:string;documentNumber:string},csrf:string)=>
    request<{id:string;name:string;email:string;mobile:string;password:string}>('/orders/clients',{
      method:'POST',headers:{'X-CSRF-Token':csrf},body:JSON.stringify(body)}),
  addresses:(id:string)=>request<OrderAddress[]>('/orders/clients/'+encodeURIComponent(id)+'/addresses'),
  saveAddress:(id:string,body:{cityId:string;type:string;name:string;address:string;landmark:string},csrf:string)=>
    request<OrderAddress>('/orders/clients/'+encodeURIComponent(id)+'/addresses',{
      method:'POST',headers:{'X-CSRF-Token':csrf},body:JSON.stringify(body)
    }),
  deliveryQuote:(body:{cityId:string;productId:string;areaId:string;address:string;latitude?:string|number|null;longitude?:string|number|null},csrf:string)=>
  request<{fee:string|null;source:'rate_destination_gps'|'rate_destination'|'ally_gps'|'rate_city_gps'|'ally_rate'|'rate_city_base'|'area'|'unavailable';provenance?:{destinationRateId:string|null;cityRateId:string|null;allyRateId:string|null;areaId:string|null}}>('/orders/delivery-quote',{
      method:'POST',headers:{'X-CSRF-Token':csrf},body:JSON.stringify(body)}),
  list:()=>request<OrderRow[]>('/orders'),
  map:()=>request<OrderRow[]>('/orders/map'),
  ratings:()=>request<OrderRow[]>('/orders/ratings'),
  detail:(id:string)=>request<OrderRow>('/orders/'+encodeURIComponent(id)),
  detailProducts:(id:string)=>request<OrderRow[]>('/orders/'+encodeURIComponent(id)+'/products'),
  detailHistory:(id:string)=>request<OrderRow[]>('/orders/'+encodeURIComponent(id)+'/history'),
  candidates:(id:string)=>request<OrderRow[]>('/orders/'+encodeURIComponent(id)+'/candidates'),
  status:(id:string,status:string,csrf:string)=>patch(id+'/status',csrf,{status}),
  assign:(id:string,rider_id:string,csrf:string)=>patch(id+'/assign',csrf,{rider_id}),
};
