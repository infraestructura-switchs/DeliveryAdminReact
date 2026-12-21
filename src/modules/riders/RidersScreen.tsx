import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { FormField, Notice } from '../../shared/forms/FormControls';
import { ridersApi, type RiderRow, type RiderBox } from '../../services/riders-api';
import { request } from '../../services/admin-api';
import { RidersMap } from './RidersMap';
import '../../shared/forms/forms.css';
import '../rates/rates.css';

type Kind = 'list'|'map'|'boxes';
const val=(r:RiderRow,k:string)=>String(r[k]??'');
const id=(r:RiderRow)=>val(r,'id');
const titles={list:'Repartidores',map:'Mapa de repartidores',boxes:'Cajas por repartidor'};
const cols:Record<Kind,[string,string][]> = {
  list:[['name','Nombre y correo'],['mobile','Móvil'],['area_name','Área'],['a_status','App'],['status','Cuenta'],['counts','Rech / Acep / Comp']],
  map:[['name','Nombre'],['neighborhood','Barrio'],['active_orders','Pedidos activos'],['presence','Presencia']],
  boxes:[['rider_name','Repartidor'],['box','Caja'],['status','Estado']],
};
const filters=['all','online','offline','inactive'] as const;
const filterNames=['Todos','En línea','Fuera de línea','Inactivos'];
const presenceLabels:Record<string,string>={active:'Activo',stale:'Ubicación desactualizada',offline:'Fuera de línea'};
function display(r:RiderRow,k:string) {
  if(k==='a_status')return val(r,k)==='1'?'En línea':'Fuera de línea';
  if(k==='presence')return (presenceLabels[val(r,k)]??'Sin información')+
    (val(r,k)!=='offline'&&r.age_minutes!=null?' · '+val(r,'age_minutes')+' min':'');
  if(k==='status')return val(r,k)==='1'?'Activo':val(r,k)==='0'?'Inactivo':val(r,k);
  if(k==='counts')return [r.reject,r.accept,r.complete].map(v=>v??0).join(' / ');
  if(k==='box')return [r.length,r.height].join(' x ')+' ('+val(r,'cold_load')+')';
  return val(r,k);
}
export default function RidersScreen({kind}:{kind:Kind}) {
  const {session}=useAuth();
  const [params,setParams]=useSearchParams();
  const [rows,setRows]=useState<RiderRow[]>([]);
  const [options,setOptions]=useState<{riders:RiderRow[];boxes:RiderRow[]}>({riders:[],boxes:[]});
  const [form,setForm]=useState<RiderBox>({rider_id:'',delivery_box_id:''});
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  const [confirm,setConfirm]=useState<{label:string;run:()=>Promise<unknown>}|null>(null);
  const [passwordRider,setPasswordRider]=useState(''),[password,setPassword]=useState(''),[passwordConfirm,setPasswordConfirm]=useState('');
  const [search,setSearch]=useState(''),[sort,setSort]=useState({column:0,ascending:true}),[page,setPage]=useState(0);
  const filter=params.get('filter')??'all',edit=params.get('editar')??undefined,editing=kind==='boxes'&&(params.get('nuevo')==='1'||!!edit);
  const load=()=>kind==='list'?ridersApi.list():kind==='map'?ridersApi.map():ridersApi.boxes();
  useEffect(()=>{
    let active=true;setLoading(true);setError('');setNotice('');setSearch('');setPage(0);
    Promise.all([load(),kind==='boxes'?ridersApi.options():Promise.resolve({riders:[],boxes:[]})])
      .then(([r,o])=>{if(active){setRows(r);setOptions(o);}})
      .catch(()=>{if(active)setError('No fue posible cargar los registros.');})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[kind]);
  useEffect(()=>{
    if(!editing)return;
    const r=rows.find(x=>id(x)===edit);
    setForm(r?{rider_id:val(r,'rider_id'),delivery_box_id:val(r,'delivery_box_id')}:{rider_id:'',delivery_box_id:''});
  },[editing,edit,rows]);
  async function perform(fn:()=>Promise<unknown>,message:string) {
    setBusy(true);setError('');setNotice('');
    try {await fn();setRows(await load());setConfirm(null);setParams({});setNotice(message);}
    catch {setError('No fue posible completar la operación.');setConfirm(null);}
    finally {setBusy(false);}
  }
  const filtered=rows.filter(r=>{
    if(kind==='list'){
      const status=val(r,'status'),online=val(r,'a_status')==='1';
      if(filter==='online'&&!(status==='1'&&online)||filter==='offline'&&!(status==='1'&&!online)||filter==='inactive'&&status!=='0')return false;
    }
    return cols[kind].some(([k])=>display(r,k).toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  }).sort((a,b)=>display(a,cols[kind][sort.column]?.[0]??'name').localeCompare(display(b,cols[kind][sort.column]?.[0]??'name'),'es',{numeric:true})*(sort.ascending?1:-1));
  const columns:TableColumn<RiderRow>[]=cols[kind].map(([k,label])=>({key:k,label,sortable:true,render:r=>
    k==='name'&&kind==='list'?<><strong>{val(r,k)}</strong><br/><small>{val(r,'email')}</small></>:
      k==='status'||k==='a_status'||k==='presence'?<span className="admin-table-status">{display(r,k)}</span>:display(r,k)}));
  if(kind!=='map')columns.push({key:'actions',label:'Acciones',render:r=><div className="rate-actions">
    {kind==='list'?<>
      <Link className="button small" to={'/pantallas/add_rider?id='+encodeURIComponent(id(r))}>Editar</Link>
      <button className="button small" onClick={()=>{setPasswordRider(id(r));setPassword('');setPasswordConfirm('');}}>Cambiar contraseña</button>
      <button className="button small" disabled={session?.role!==1&&session?.role!==4} onClick={()=>setConfirm({label:'Cambiar estado de cuenta',run:()=>ridersApi.status(id(r),val(r,'status')==='1'?0:1,session!.csrf)})}>
        {val(r,'status')==='1'?'Desactivar':'Activar'}</button>
    </>:<>
      <button className="button small" onClick={()=>setParams({editar:id(r)})}>Editar</button>
      <button className="button small" onClick={()=>setConfirm({label:'Desactivar asociación',run:()=>ridersApi.removeBox(id(r),session!.csrf)})}>Eliminar</button>
    </>}
  </div>});
  return <section className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Repartidores</span><h1>{titles[kind]}</h1></div>
    {kind==='list'&&<div className="rate-actions"><Link className="button" to="/pantallas/riders_map">Mapa</Link><Link className="button" to="/pantallas/rider_ledger">Libro</Link><Link className="button" to="/pantallas/rider_order_cap_exceptions">Excepciones</Link><Link className="button primary" to="/pantallas/add_rider">Nuevo repartidor</Link></div>}
      {kind==='boxes'&&!editing&&<button className="button primary" onClick={()=>setParams({nuevo:'1'})}>Nuevo</button>}
    </div>
    {error&&<Notice error>{error}</Notice>}{notice&&<Notice>{notice}</Notice>}
    {kind==='list'&&<Notice>Para cambiar la contraseña, edita la cuenta vinculada en Seguridad de usuarios.</Notice>}
    {kind==='map'&&(loading?<p role="status">Cargando…</p>:!error&&<RidersMap rows={rows}/>)}
    {kind==='list'&&<div className="rate-actions">{filters.map((f,i)=><button key={f} className={'button '+(filter===f?'primary':'')} onClick={()=>{setParams({filter:f});setPage(0);}}>{filterNames[i]} {rows.filter(r=>f==='all'||f==='online'&&val(r,'status')==='1'&&val(r,'a_status')==='1'||f==='offline'&&val(r,'status')==='1'&&val(r,'a_status')!=='1'||f==='inactive'&&val(r,'status')==='0').length}</button>)}</div>}
    {editing?<form className="panel rates-panel" onSubmit={e=>{e.preventDefault();void perform(()=>ridersApi.saveBox(form,session!.csrf,edit),'Registro guardado.');}}>
      <h2>{edit?'Editar':'Nueva asociación'}</h2><div className="form-grid">
        <FormField label="Repartidor"><select required value={form.rider_id} onChange={e=>setForm({...form,rider_id:e.target.value})}><option value="">Seleccione</option>
          {options.riders.map(r=><option key={id(r)} value={id(r)}>{val(r,'name')}</option>)}</select></FormField>
        <FormField label="Caja"><select required value={form.delivery_box_id} onChange={e=>setForm({...form,delivery_box_id:e.target.value})}><option value="">Seleccione</option>
          {options.boxes.map(r=><option key={id(r)} value={id(r)}>{val(r,'label')}</option>)}</select></FormField>
      </div><div className="form-actions"><button type="button" className="button" onClick={()=>setParams({})}>Cancelar</button>
        <button className="button primary" disabled={busy}>Guardar</button></div>
    </form>:kind==='map'?null:<div className="panel rates-panel"><label className="table-search">Buscar <input value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}} /></label>
      {loading?<p role="status">Cargando…</p>:<AdminTable label={titles[kind]} rows={filtered.slice(page*20,(page+1)*20)} columns={columns} rowKey={id} sort={sort}
        onSort={column=>{setSort(s=>({column,ascending:s.column===column?!s.ascending:true}));setPage(0);}} empty="Sin registros."/>}
      <div className="form-actions"><button className="button" disabled={!page} onClick={()=>setPage(p=>p-1)}>Anterior</button>
        <button className="button" disabled={(page+1)*20>=filtered.length} onClick={()=>setPage(p=>p+1)}>Siguiente</button></div>
    </div>}
    {confirm&&<div className="confirm-box" role="alertdialog" aria-label="Confirmar acción"><p>{confirm.label}</p><div className="form-actions">
      <button className="button" onClick={()=>setConfirm(null)} disabled={busy}>Cancelar</button>
      <button className="button primary" onClick={()=>void perform(confirm.run,'Operación completada.')} disabled={busy}>Confirmar</button></div></div>}
    {passwordRider&&<div className="confirm-box" role="dialog" aria-label="Cambiar contraseña"><form onSubmit={e=>{e.preventDefault();
      if(password!==passwordConfirm){setError('Las contraseñas no coinciden.');return;}
      const rider=passwordRider,body={password,confirm:passwordConfirm};setPasswordRider('');setPassword('');setPasswordConfirm('');
      void perform(()=>request('/riders/profile/'+rider+'/password',{method:'PATCH',headers:{'X-CSRF-Token':session!.csrf},body:JSON.stringify(body)}),'Contraseña actualizada.');}}>
      <h2>Cambiar contraseña</h2><label>Nueva contraseña<input type="password" autoComplete="new-password" required minLength={4} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <label>Confirmar contraseña<input type="password" autoComplete="new-password" required minLength={4} maxLength={72} value={passwordConfirm} onChange={e=>setPasswordConfirm(e.target.value)}/></label>
      <div className="form-actions"><button type="button" className="button" onClick={()=>{setPasswordRider('');setPassword('');setPasswordConfirm('');setError('');}}>Cancelar</button>
      <button className="button primary" disabled={busy}>Guardar</button></div></form></div>}
  </section>;
}
