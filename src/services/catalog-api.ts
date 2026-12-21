import { request } from './admin-api';
export type CatalogKind='categories'|'subcategories'|'products'|'timeslots';
export type CatalogRow=Record<string,string|number|null> & {id:string|number;serial:number};
export type CatalogOptions={categories:{id:number;name:string}[];subcategories:{id:number;cat_id:number;name:string}[];allies:{id:number;name:string}[]};
export type CatalogForm=Record<string,string>;
export type CatalogImportPreview={rows:{line:number;seller:string;matches:number;errors:string[]}[];blocked:boolean};
const endpoint=(kind:CatalogKind)=>kind==='timeslots'?'/timeslots':'/catalog/'+kind;
function headers(csrf:string) {return {'X-CSRF-Token':csrf};}
function upload(body:CatalogForm,files:Record<string,File[]>) {
  const data=new FormData();data.append('payload',JSON.stringify(body));
  for(const [key,values] of Object.entries(files))for(const file of values)data.append(key,file);
  return data;
}
export const catalogApi={
  list:(kind:CatalogKind)=>request<CatalogRow[]>(endpoint(kind)),
  options:()=>request<CatalogOptions>('/catalog/options'),
  save:(kind:CatalogKind,id:string|number|undefined,body:CatalogForm,files:Record<string,File[]>,csrf:string)=>
    request(endpoint(kind)+(id===undefined?'':'/'+encodeURIComponent(String(id))),{
      method:id===undefined?'POST':'PUT',headers:headers(csrf),
      body:kind==='timeslots'?JSON.stringify(body):upload(body,files),
    }),
  remove:(kind:CatalogKind,id:string|number,csrf:string)=>request(endpoint(kind)+'/'+encodeURIComponent(String(id)),{method:'DELETE',headers:headers(csrf)}),
  previewImport:(file:File,csrf:string)=>{
    const body=new FormData();body.append('csv',file);
    return request<CatalogImportPreview>('/catalog/import',{method:'POST',headers:headers(csrf),body});
  },
  commitImport:(file:File,csrf:string)=>{
    const body=new FormData();body.append('csv',file);
    return request<{imported:number}>('/catalog/import/commit',{method:'POST',headers:headers(csrf),body});
  },
};
export function catalogImage(ref:unknown):string|null {
  if(typeof ref!=='string'||!/^(cat|product)\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,180}\.(?:jpe?g|png|gif)$/i.test(ref)||ref.includes('..'))return null;
  return '/api/catalog/images/'+ref;
}
