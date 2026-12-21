import { request } from './admin-api';
export type SystemBanner={id:number;bimg:string|null;cid:number;imageUrl?:string|null};
export type BannerCategory={id:number;catname:string};
const path='/system-banners';
const headers=(csrf:string)=>({'X-CSRF-Token':csrf});
const write=(method:'POST'|'PUT',cid:number,csrf:string,image?:File|null):RequestInit=>{
  const data=new FormData();
  data.append('payload',JSON.stringify({cid}));
  if(image)data.append('image',image);
  return {method,headers:headers(csrf),body:data};
};
export const systemBannersApi={
  list:()=>request<SystemBanner[]>(path),
  categories:()=>request<BannerCategory[]>(path+'/categories'),
  create:(cid:number,csrf:string,image:File)=>request<{ok:boolean}>(path,write('POST',cid,csrf,image)),
  update:(id:number,cid:number,csrf:string,image?:File|null)=>request<{ok:boolean}>(path+'/'+encodeURIComponent(String(id)),write('PUT',cid,csrf,image)),
  remove:(id:number,csrf:string)=>request<void>(path+'/'+encodeURIComponent(String(id)),{
    method:'DELETE',headers:headers(csrf),
  }),
};
