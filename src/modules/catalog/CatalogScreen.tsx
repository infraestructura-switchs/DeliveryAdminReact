import { reviewReadOnly } from '../../shared/review-mode';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { ConfirmAction, FormField, Notice } from '../../shared/forms/FormControls';
import { canManageCatalog } from '../../app/catalog-permissions';
import { catalogApi, catalogImage, type CatalogForm, type CatalogKind, type CatalogOptions, type CatalogRow } from '../../services/catalog-api';
import '../../shared/forms/forms.css';
import '../rates/rates.css';
import './catalog.css';

type Variant={id:number;label:string;price:string;qty_on_hand:string};
type Discount={id:number;percent:string;starts_on:string;ends_on:string};
const newVariant=():Variant=>({id:0,label:'',price:'',qty_on_hand:''});
const newDiscount=():Discount=>({id:0,percent:'',starts_on:'',ends_on:''});
const titles:Record<CatalogKind,string>={categories:'Categorías',subcategories:'Subcategorías',products:'Productos',timeslots:'Horarios'};
const singular:Record<CatalogKind,string>={categories:'categoría',subcategories:'subcategoría',products:'producto',timeslots:'horario'};
const fields:Record<CatalogKind,[string,string][]>={
  categories:[['catname','Nombre de categoría'],['catimg','Imagen'],['subcategory_count','Subcategorías']],
  subcategories:[['catname','Categoría'],['name','Nombre de subcategoría'],['img','Imagen'],['product_count','Productos']],
  products:[['pname','Producto'],['pimg','Imagen'],['prel','Imágenes relacionadas'],['sname','Nombre corto'],['ally_name','Aliado'],
    ['catname','Categoría'],['subcategory_name','Subcategoría'],['psdesc','Descripción'],['pgms','Gramaje'],['pprice','Precio'],
    ['stock','Stock'],['status','Estado']],
  timeslots:[['mintime','Hora inicial'],['maxtime','Hora final']],
};
function blank(kind:CatalogKind):CatalogForm {
  if(kind==='categories')return {catname:''};
  if(kind==='subcategories')return {cat_id:'',name:''};
  if(kind==='timeslots')return {mintime:'',maxtime:''};
  return {pname:'',sname:'',allyid:'',cid:'',sid:'',stock:'1',snoti:'0',status:'1',popular:'0',psdesc:'',pgms:'',pprice:'',discount:'0'};
}
function fromRow(kind:CatalogKind,row:CatalogRow):CatalogForm {
  return Object.fromEntries(Object.keys(blank(kind)).map(k=>[k,k==='snoti'?'0':String(row[k]??'')]));
}
function CatalogThumbnail({src,index}:{src:string;index:number}) {
  const [unavailable,setUnavailable]=useState(false);
  return unavailable?<span>Imagen no disponible</span>:
    <img src={src} alt={'Imagen '+(index+1)} loading="lazy" onError={()=>setUnavailable(true)}/>;
}
function ImageCell({value,multiple=false}:{value:unknown;multiple?:boolean}) {
  const refs=typeof value==='string'?(multiple?value.split(','):[value]):[];
  const images=refs.map(catalogImage).filter((v):v is string=>!!v);
  return images.length?<span className="catalog-images">{images.map((src,i)=><CatalogThumbnail key={src+i} src={src} index={i}/>)}</span>:<>—</>;
}
export default function CatalogScreen({kind}:{kind:CatalogKind}) {
  const {session}=useAuth();
  const [params,setParams]=useSearchParams();
  const [rows,setRows]=useState<CatalogRow[]>([]);
  const [options,setOptions]=useState<CatalogOptions>({categories:[],subcategories:[],allies:[]});
  const [form,setForm]=useState<CatalogForm>(()=>blank(kind));
  const [variants,setVariants]=useState<Variant[]>([]);
  const [discounts,setDiscounts]=useState<Discount[]>([]);
  const [main,setMain]=useState<File[]>([]);
  const [related,setRelated]=useState<File[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [deleting,setDeleting]=useState<CatalogRow|null>(null);
  const [search,setSearch]=useState('');
  const [sort,setSort]=useState<{column:number;ascending:boolean}|null>(null);
  const [page,setPage]=useState(0);
  const edit=params.get('editar');
  const creating=params.get('nuevo')==='1';
  const mayManage=canManageCatalog(session?.role,kind);
  const editing=mayManage&&(creating||!!edit);
  const current=rows.find(r=>String(r.id)===edit);
  async function refresh() {
    const [r,o]=await Promise.all([catalogApi.list(kind),kind==='timeslots'?Promise.resolve(options):catalogApi.options()]);
    setRows(r);setOptions(o);
  }
  useEffect(()=>{
    let active=true;
    setLoading(true);setError('');
    Promise.all([catalogApi.list(kind),kind==='timeslots'?Promise.resolve({categories:[],subcategories:[],allies:[]}):catalogApi.options()])
      .then(([r,o])=>{if(active){setRows(r);setOptions(o);}})
      .catch(()=>{if(active)setError('No se pudieron cargar los registros.');})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[kind]);
  useEffect(()=>{
    setMain([]);setRelated([]);
    const data=current as unknown as {variants?:Variant[];discounts?:Discount[]}|undefined;
    setVariants(creating&&kind==='products'?[newVariant()]:!creating&&Array.isArray(data?.variants)?data.variants.map(v=>({...v,price:String(v.price??''),qty_on_hand:String(v.qty_on_hand??'')})):[]);
    setDiscounts(!creating&&Array.isArray(data?.discounts)?data.discounts.map(d=>({...d,percent:String(d.percent??''),ends_on:String(d.ends_on??'')})):[]);
    if(creating)setForm(blank(kind));
    else if(current)setForm(fromRow(kind,current));
  },[kind,creating,current]);
  function change(key:string,value:string) {
    setForm(f=>({...f,[key]:value,...(key==='cid'?{sid:''}:{})}));
  }
  function close(){setParams({});setError('');}
  async function save(e:React.FormEvent) {
    if (reviewReadOnly || !mayManage) return;
    e.preventDefault();if(!session||busy||(edit&&!current))return;
    setBusy(true);setError('');setNotice('');
    try {
      const files:Record<string,File[]>=kind==='timeslots'?{}:{[kind==='products'?'pimg':'f_up']:main,...(kind==='products'?{prel:related}:{})};
      const payload=kind==='products'?{...form,variants:JSON.stringify(variants),discounts:JSON.stringify(discounts),
        pgms:variants.map(v=>v.label).join('$;'),pprice:variants.map(v=>v.price).join('$;')}:form;
      await catalogApi.save(kind,edit??undefined,payload,files,session.csrf);
      await refresh();close();setNotice('Registro guardado.');
    }catch{setError('No se pudo guardar. Revisa los campos, las imágenes y sus relaciones.');}
    finally{setBusy(false);}
  }
  async function remove(){
    if(!session||!mayManage||!deleting||busy)return;
    setBusy(true);setError('');setNotice('');
    try{await catalogApi.remove(kind,deleting.id,session.csrf);await refresh();setDeleting(null);setNotice('Registro eliminado.');}
    catch{setDeleting(null);setError('No se pudo eliminar. El registro puede tener dependencias.');}
    finally{setBusy(false);}
  }
  const columns:TableColumn<CatalogRow>[]=[{key:'serial',label:'#',sortable:true,render:r=>r.serial},
    ...fields[kind].map(([key,label])=>({key,label,sortable:!['catimg','img','pimg','prel'].includes(key),render:(r:CatalogRow)=>{
      if(['catimg','img','pimg','prel'].includes(key))return <ImageCell value={r[key]} multiple={key==='prel'}/>;
      if(key==='status'||key==='stock')return <span className="admin-table-status" data-state={String(r[key])==='1'?'published':'unpublished'}>
        {key==='stock'?(String(r[key])==='1'?'Disponible':'Agotado'):(String(r[key])==='1'?'Activo':'Inactivo')}</span>;
      return String(r[key]??'');
    }}))];
  if(kind==='products')columns.push({key:'presentations',label:'Presentaciones y descuentos',render:r=><details>
    <summary>Ver detalle</summary>
    <strong>Presentaciones e inventario</strong>
    {Array.isArray(r.variants)&&r.variants.length?<ul>{(r.variants as Record<string,unknown>[]).map((v,i)=><li key={String(v.id)+":"+i}>
      {String(v.label??'')} · Precio {String(v.price??'')} · Existencias {String(v.qty_on_hand??'Sin control')} · {String(v.status)==='1'?'Activa':'Inactiva'}
    </li>)}</ul>:<p>Sin presentaciones registradas.</p>}
    <strong>Descuentos</strong>
    {Array.isArray(r.discounts)&&r.discounts.length?<ul>{(r.discounts as Record<string,unknown>[]).map(d=><li key={String(d.id)}>
      {String(d.percent??'')}% · {String(d.starts_on??'Sin inicio')} – {String(d.ends_on??'Sin fin')} · {String(d.status)==='1'?'Activo':'Inactivo'}
      {d.variant_id!=null?' · Presentación '+String(d.variant_id):''}
    </li>)}</ul>:<p>Sin descuentos registrados.</p>}
  </details>});
  if(mayManage)columns.push({key:'actions',label:'Acciones',render:r=><div className="rate-actions">
    <button className="button small" onClick={()=>{setNotice('');setError('');setParams({editar:String(r.id)});}}>Editar</button>
    <button className="button small" onClick={()=>{setNotice('');setError('');setDeleting(r);}}>Eliminar</button></div>});
  const filtered=useMemo(()=>{
    const needle=search.trim().toLocaleLowerCase('es');
    const result=rows.filter(r=>!needle||Object.values(r).some(v=>String(v??'').toLocaleLowerCase('es').includes(needle)));
    const key=sort?columns[sort.column]?.key:undefined;
    if(key&&sort)result.sort((a,b)=>String(a[key]??'').localeCompare(String(b[key]??''),'es',{numeric:true})*(sort.ascending?1:-1));
    return result;
  // Columns are derived from the selected kind and role.
  },[rows,search,sort,kind,session?.role]);
  const input=(key:string,type='text')=><input type={type} value={form[key]??''} required step={type==='number'?'any':undefined}
    onChange={e=>change(key,e.target.value)}/>;
  const select=(key:string,items:{id:number;name:string}[])=><select required value={form[key]??''} onChange={e=>change(key,e.target.value)}>
    <option value="">Seleccione</option>{items.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>;
  const bitSelect=(key:string,yes:string,no:string)=><select value={form[key]??'0'} onChange={e=>change(key,e.target.value)}>
    <option value="1">{yes}</option><option value="0">{no}</option></select>;
  const imageField=(label:string,multiple=false)=><FormField label={label}><input type="file" accept="image/jpeg,image/png,image/gif"
    multiple={multiple} required={!multiple&&creating} onChange={e=>{
      const files=Array.from(e.target.files??[]);
      if(multiple&&creating&&files.length>3){setError('Puedes agregar hasta tres imágenes relacionadas al crear.');e.target.value='';setRelated([]);return;}
      setError('');(multiple?setRelated:setMain)(files);
    }}/></FormField>;
  const lastPage=Math.max(0,Math.ceil(filtered.length/10)-1),pageIndex=Math.min(page,lastPage);
  return <section className="rates-page catalog-page">
    <div className="dashboard-head"><div><span className="eyebrow">Catálogo</span><h1>{titles[kind]}</h1></div>
      {!editing&&kind!=='timeslots'&&mayManage&&<button className="button primary" onClick={()=>{setNotice('');setError('');setParams({nuevo:'1'});}}>Nuevo</button>}
    </div>
    {!mayManage&&(creating||!!edit)&&<Notice error>No tienes permiso para modificar este registro.</Notice>}
    {error&&<Notice error>{error}</Notice>}{notice&&<Notice>{notice}</Notice>}
    {editing?<form className="panel rates-panel" onSubmit={save} key={kind+(edit??'new')}>{reviewReadOnly && <Notice>Entorno de revisión en solo lectura. Los cambios no se guardarán.</Notice>}
      <h2>{edit?'Editar':'Nuevo'} {singular[kind]}</h2>
      {edit&&!loading&&!current&&<Notice error>Registro no encontrado.</Notice>}
      <div className="form-grid catalog-main-fields">
        {kind==='products'&&<h3 className="catalog-section-title">Datos del producto</h3>}
        {kind==='categories'&&<FormField label="Nombre de categoría">{input('catname')}</FormField>}
        {kind==='subcategories'&&<><FormField label="Categoría">{select('cat_id',options.categories)}</FormField>
          <FormField label="Nombre de subcategoría">{input('name')}</FormField></>}
        {kind==='timeslots'&&<><FormField label="Hora inicial">{input('mintime','time')}</FormField><FormField label="Hora final">{input('maxtime','time')}</FormField></>}

        {kind==='products'&&<><section className="catalog-form-card"><h3>Información general</h3><div className="form-grid"><FormField label="Nombre del producto">{input('pname')}</FormField>
<FormField label="Nombre corto">{input('sname')}</FormField>
<FormField label="Aliado">{select('allyid',options.allies)}</FormField>
<FormField label="Categoría">{select('cid',options.categories)}</FormField>
<FormField label="Subcategoría">{select('sid',options.subcategories.filter(s=>String(s.cat_id)===form.cid))}</FormField>
<FormField label="Descripción"><textarea required value={form.psdesc??''} onChange={e=>change('psdesc',e.target.value)}/></FormField></div></section><section className="catalog-form-card"><h3>Publicación</h3><div className="form-grid"><FormField label="Agotado"><select value={form.stock??'1'} onChange={e=>change('stock',e.target.value)}>
            <option value="0">Sí</option><option value="1">No</option></select></FormField>
<FormField label="Estado">{bitSelect('status','Publicar','Despublicar')}</FormField>
<FormField label="Popular">{bitSelect('popular','Sí','No')}</FormField>
<FormField label="Enviar notificación">{bitSelect('snoti','Sí','No')}</FormField></div></section></>}
        <section className="catalog-form-card catalog-gallery">{kind==='products'&&<h3 className="catalog-section-title">Galería de imágenes</h3>}
        {kind!=='timeslots'&&imageField('Imagen')}
        {kind==='products'&&imageField('Imágenes relacionadas',true)}<small>La galería admite hasta tres imágenes relacionadas.</small></section>
      </div>
        {kind==='products'&&<section className="catalog-details"><section className="catalog-form-card">
          <h3>Presentaciones e inventario</h3>
          {variants.map((v,i)=><div className="form-grid" key={i}>
            <FormField label="Presentación"><input required value={v.label} onChange={e=>setVariants(a=>a.map((x,j)=>j===i?{...x,label:e.target.value}:x))}/></FormField>
            <FormField label="Precio"><input required type="number" min="0" step="0.01" value={v.price} onChange={e=>setVariants(a=>a.map((x,j)=>j===i?{...x,price:e.target.value}:x))}/></FormField>
            <FormField label="Existencias (vacío sin control)"><input type="number" min="0" step="1" value={v.qty_on_hand} onChange={e=>setVariants(a=>a.map((x,j)=>j===i?{...x,qty_on_hand:e.target.value}:x))}/></FormField>
            <button type="button" className="button" onClick={()=>setVariants(a=>a.filter((_,j)=>j!==i))}>Quitar presentación</button>
          </div>)}
          <button type="button" className="button" onClick={()=>setVariants(a=>[...a,newVariant()])}>Agregar presentación</button>
          <small>Cada presentación tiene su precio. Deja la cantidad vacía para no controlar inventario. Las unidades vendidas se descuentan y se restituyen al cancelar.</small></section><section className="catalog-form-card"><h3>Descuentos</h3>
          {discounts.map((d,i)=><div className="form-grid" key={i}>
            {(['percent','starts_on','ends_on'] as const).map((k)=><FormField key={k} label={k==='percent'?'Porcentaje':k==='starts_on'?'Desde':'Hasta'}>
              <input type={k==='percent'?'number':'date'} required={k!=='ends_on'} min={k==='percent'?'0':undefined} max={k==='percent'?'100':undefined}
                step={k==='percent'?'0.01':undefined} value={d[k]} onChange={e=>setDiscounts(a=>a.map((x,j)=>j===i?{...x,[k]:e.target.value}:x))}/>
            </FormField>)}
            <button type="button" className="button" onClick={()=>setDiscounts(a=>a.filter((_,j)=>j!==i))}>Quitar descuento</button>
          </div>)}
          <button type="button" className="button" onClick={()=>setDiscounts(a=>[...a,newDiscount()])}>Agregar descuento</button>
        <small>El porcentaje vigente se aplica a todas las presentaciones. Una fecha de fin vacía deja la campaña abierta.</small></section></section>}
      {current&&kind!=='timeslots'&&<div className="catalog-current-images"><ImageCell value={current.catimg??current.img??current.pimg}/>
        {kind==='products'&&<ImageCell value={current.prel} multiple/>}</div>}
      <div className="form-actions"><button className="button primary" disabled={reviewReadOnly || (busy||loading||!!edit&&!current)}>Guardar</button>
        <button className="button" type="button" onClick={close}>Cancelar</button></div>
    </form>:<div className="panel rates-panel">
      <div className="rates-controls"><label>Buscar <input value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label></div>
      <AdminTable label={titles[kind]} rows={filtered.slice(pageIndex*10,pageIndex*10+10)} columns={columns} rowKey={r=>r.id}
        sort={sort} onSort={column=>setSort(s=>({column,ascending:s?.column===column?!s.ascending:true}))} empty={loading?'Cargando…':'No hay registros.'}/>
      <div className="rates-pagination"><button className="button" disabled={!pageIndex} onClick={()=>setPage(p=>p-1)}>Anterior</button>
        <span>{pageIndex+1}</span><button className="button" disabled={(pageIndex+1)*10>=filtered.length} onClick={()=>setPage(p=>p+1)}>Siguiente</button></div>
    </div>}
    {deleting&&<ConfirmAction busy={busy} onConfirm={()=>void remove()} onCancel={()=>setDeleting(null)}>¿Eliminar este registro?</ConfirmAction>}
  </section>;
}
