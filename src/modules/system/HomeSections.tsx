import { useEffect, useState } from 'react';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { FormField, Notice } from '../../shared/forms/FormControls';
import { request } from '../../services/admin-api';
import '../rates/rates.css';
type Home={id:number;title:string;cid:number;sid:number;status:number;catname:string;subcat_name:string};
type Category={id:number;name:string;cat_id?:number};
type Values={title:string;cid:string;sid:string;status:string};
const empty:Values={title:'',cid:'',sid:'',status:''};
export default function HomeSections(){
  const {session}=useAuth();
  const [rows,setRows]=useState<Home[]>([]),[options,setOptions]=useState<{categories:Category[];subcategories:Category[]}>({categories:[],subcategories:[]});
  const [form,setForm]=useState<Values>(empty),[editing,setEditing]=useState<number|null>(null);
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [remove,setRemove]=useState<number|null>(null);
  const base='/system/home-sections';
  async function load(){setRows(await request<Home[]>(base));}
  useEffect(()=>{let active=true;Promise.all([request<Home[]>(base),request<{categories:Category[];subcategories:Category[]}>(base+'/options')])
    .then(([r,o])=>{if(active){setRows(r);setOptions(o);}}).catch(()=>{if(active)setError('No fue posible cargar las secciones.');});
    return()=>{active=false;};},[]);
  function edit(r?:Home){setEditing(r?.id??null);setForm(r?{title:r.title,cid:String(r.cid),sid:String(r.sid),status:String(r.status)}:empty);setOpen(true);setNotice('');}
  async function write(id?:number,del=false){
    if(!session)return;setBusy(true);setError('');setNotice('');
    try{await request(base+(id?'/'+id:''),{method:del?'DELETE':id?'PUT':'POST',headers:{'X-CSRF-Token':session.csrf},
      ...(del?{}:{body:JSON.stringify(form)})});await load();setOpen(false);setRemove(null);setNotice('Operación completada.');}
    catch{setError('No fue posible completar la operación.');}finally{setBusy(false);}
  }
  const columns:TableColumn<Home>[]=[
    {key:'title',label:'Título',render:r=>r.title},{key:'category',label:'Categoría',render:r=>r.catname},
    {key:'subcategory',label:'Subcategoría',render:r=>r.subcat_name},{key:'status',label:'Estado',render:r=>Number(r.status)===1?'Activo':'Inactivo'},
    {key:'actions',label:'Acciones',render:r=><div className="rate-actions"><button className="button small" onClick={()=>edit(r)}>Editar</button>
      <button className="button small" onClick={()=>setRemove(r.id)}>Eliminar</button></div>}];
  return <section className="rates-page"><div className="dashboard-head"><h1>Secciones de inicio</h1>
    <button className="button primary" onClick={()=>edit()}>Nuevo</button></div>
    {error&&<Notice error>{error}</Notice>}{notice&&<Notice>{notice}</Notice>}
    {open&&<form className="panel rates-panel" onSubmit={e=>{e.preventDefault();void write(editing??undefined);}}>
      <div className="form-grid"><FormField label="Título"><input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></FormField>
      <FormField label="Categoría"><select required value={form.cid} onChange={e=>setForm({...form,cid:e.target.value,sid:''})}>
        <option value="">Seleccione</option>{options.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></FormField>
      <FormField label="Subcategoría"><select required value={form.sid} onChange={e=>setForm({...form,sid:e.target.value})}>
        <option value="">Seleccione</option>{options.subcategories.filter(c=>String(c.cat_id)===form.cid).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></FormField>
      <FormField label="Estado"><select required value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>
        <option value="">Seleccione</option><option value="1">Activo</option><option value="0">Inactivo</option></select></FormField></div>
      <div className="rate-actions"><button className="button primary" disabled={busy}>Guardar</button><button type="button" className="button" onClick={()=>setOpen(false)}>Cancelar</button></div>
    </form>}
    {remove!==null&&<div role="alertdialog" aria-label="Confirmar eliminación" className="panel rates-panel"><p>¿Eliminar esta sección?</p>
      <button className="button" disabled={busy} onClick={()=>void write(remove,true)}>Confirmar</button>
      <button className="button" onClick={()=>setRemove(null)}>Cancelar</button></div>}
    <div className="panel rates-panel"><AdminTable<Home> label="Secciones" rows={rows} columns={columns} rowKey={r=>r.id} sort={null} onSort={()=>{}} empty="Sin secciones."/></div>
  </section>;
}
