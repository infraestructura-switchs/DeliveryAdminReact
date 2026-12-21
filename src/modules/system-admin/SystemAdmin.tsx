import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { ConfirmAction, FormField, Notice } from '../../shared/forms/FormControls';
import { systemAdminApi, type AdminInput, type SystemAdmin } from '../../services/system-admin-api';
import '../../shared/forms/forms.css';
import '../rates/rates.css';
import { reviewReadOnly } from '../../shared/review-mode';

const roles:Record<number,string>={1:'Administrador completo',2:'Aliado (catálogo)',3:'Tarifas y cobertura',4:'Operaciones (pedidos y repartidores)',5:'Administrador de PQR'};
const blank=():AdminInput=>({username:'',password:'',password_confirm:'',rol_id:1,status:1});
function PasswordFields({password,confirm,change,required=false}:{password:string;confirm:string;change:(key:string,value:string)=>void;required?:boolean}) {
  return <>
    <FormField label="Contraseña"><input type="password" autoComplete="new-password" minLength={4} required={required}
      value={password} onChange={e=>change('password',e.target.value)}/></FormField>
    <FormField label="Confirmar contraseña"><input type="password" autoComplete="new-password" minLength={4} required={required}
      value={confirm} onChange={e=>change('password_confirm',e.target.value)}/></FormField>
  </>;
}
export function SystemProfile() {
  const {session}=useAuth();
  const [username,setUsername]=useState(''),[password,setPassword]=useState('');
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  useEffect(()=>{let live=true;systemAdminApi.profile().then(p=>{if(live)setUsername(p.username);})
    .catch(()=>{if(live)setError('No se pudo cargar el perfil.');}).finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};},[]);
  async function submit(e:React.FormEvent) {
    e.preventDefault();if(!session||busy||reviewReadOnly)return;
    setError('');setNotice('');
    setBusy(true);
    try{await systemAdminApi.updateProfile({username,password,password_confirm:password},session.csrf);
      setPassword('');setNotice('Perfil actualizado. Si cambiaste la contraseña, vuelve a iniciar sesión cuando se solicite.');
    }catch{setError('No se pudo actualizar el perfil.');}
    finally{setBusy(false);}
  }
  return <section className="rates-page"><div className="dashboard-head"><div><span className="eyebrow">Sistema</span><h1>Perfil</h1></div></div>
    {error&&<Notice error>{error}</Notice>}{notice&&<Notice>{notice}</Notice>}
    {loading?<Notice>Cargando perfil…</Notice>:<form className="panel rates-panel" onSubmit={e=>void submit(e)}>
      <div className="form-grid"><FormField label="Usuario"><input required autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)}/></FormField>
        <FormField label="Contraseña"><input type="password" autoComplete="new-password" minLength={4} value={password} onChange={e=>setPassword(e.target.value)}/></FormField></div>
      <div className="form-actions"><button className="button primary" disabled={busy||reviewReadOnly}>Guardar</button></div>
    </form>}
  </section>;
}
export function SystemAdmins() {
  const {session}=useAuth(),[params,setParams]=useSearchParams();
  const [rows,setRows]=useState<SystemAdmin[]>([]),[form,setForm]=useState<AdminInput>(blank);
  const [availableRoles,setAvailableRoles]=useState<number[]>([]);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  const [deleting,setDeleting]=useState<SystemAdmin|null>(null),[search,setSearch]=useState(''),[page,setPage]=useState(0);
  const [sort,setSort]=useState<{column:number;ascending:boolean}|null>(null);
  const edit=params.get('editar'),creating=params.get('nuevo')==='1',editing=creating||!!edit;
  const current=rows.find(r=>String(r.id)===edit);
  async function refresh(){setRows(await systemAdminApi.list());}
  useEffect(()=>{let live=true;systemAdminApi.list().then(r=>{if(live)setRows(r);})
    .catch(()=>{if(live)setError('No se pudieron cargar los administradores.');}).finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};},[]);
  useEffect(()=>{let live=true;systemAdminApi.roles().then(r=>{if(live)setAvailableRoles(r);})
    .catch(()=>{if(live)setError('No se pudieron cargar los roles disponibles.');});return()=>{live=false;};},[]);
  useEffect(()=>{
    if(creating)setForm(blank());
    else if(current)setForm({...blank(),username:current.username,rol_id:Number(current.rol_id),status:Number(current.status)});
  },[creating,current]);
  const change=(key:string,value:string)=>setForm(f=>({...f,[key]:key==='rol_id'||key==='status'?Number(value):value}));
  function close(){setParams({});setForm(blank());setError('');}
  async function save(e:React.FormEvent) {
    e.preventDefault();if(!session||busy||reviewReadOnly||(edit&&!current))return;
    setError('');setNotice('');
    if(form.password!==form.password_confirm){setError('Las contraseñas no coinciden.');return;}
    setBusy(true);
    try{if(edit)await systemAdminApi.update(Number(edit),form,session.csrf);else await systemAdminApi.create(form,session.csrf);
      await refresh();close();setNotice('Administrador guardado.');
    }catch{setError('No se pudo guardar. Revisa los permisos y los datos.');}
    finally{setBusy(false);}
  }
  async function action(row:SystemAdmin,remove:boolean) {
    if(!session||busy||reviewReadOnly)return;
    setBusy(true);setError('');setNotice('');
    try{if(remove)await systemAdminApi.remove(row.id,session.csrf);else await systemAdminApi.status(row.id,Number(row.status)===1?0:1,session.csrf);
      await refresh();if(remove)setDeleting(null);setNotice('Administrador actualizado.');
    }catch{if(remove)setDeleting(null);setError('No se pudo completar la acción. Revisa los permisos de la cuenta.');}
    finally{setBusy(false);}
  }
  const columns:TableColumn<SystemAdmin>[]=[
    {key:'id',label:'#',sortable:true,render:r=>r.id},
    {key:'username',label:'Usuario',sortable:true,render:r=>r.username},
    {key:'role',label:'Rol',sortable:true,render:r=>roles[r.rol_id]??String(r.rol_id)},
    {key:'status',label:'Estado',sortable:true,render:r=><span className="admin-table-status" data-state={Number(r.status)===1?'published':'unpublished'}>{Number(r.status)===1?'Activo':'Inactivo'}</span>},
    {key:'actions',label:'Acciones',render:r=><div className="rate-actions">
      <button className="button small" disabled={busy} onClick={()=>{setError('');setNotice('');setParams({editar:String(r.id)});}}>Editar</button>
      <button className="button small" disabled={busy||reviewReadOnly} onClick={()=>void action(r,false)}>{Number(r.status)===1?'Desactivar':'Activar'}</button>
      <button className="button small" disabled={busy||reviewReadOnly} onClick={()=>setDeleting(r)}>Eliminar</button></div>},
  ];
  const filtered=rows.filter(r=>[r.id,r.username,roles[r.rol_id],Number(r.status)===1?'Activo':'Inactivo'].some(v=>String(v??'').toLowerCase().includes(search.toLowerCase())));
  if(sort){const keys:(keyof SystemAdmin)[]=['id','username','rol_id','status'];const key=keys[sort.column];
    if(key)filtered.sort((a,b)=>String(a[key]).localeCompare(String(b[key]),'es',{numeric:true})*(sort.ascending?1:-1));}
  const currentPage=Math.min(page,Math.max(0,Math.ceil(filtered.length/10)-1));
  return <section className="rates-page"><div className="dashboard-head"><div><span className="eyebrow">Sistema</span><h1>Usuarios del panel</h1></div>
    {!editing&&<button className="button primary" onClick={()=>{setError('');setNotice('');setParams({nuevo:'1'});}}>Nuevo</button>}</div>
    {error&&<Notice error>{error}</Notice>}{notice&&<Notice>{notice}</Notice>}
    {editing?<form className="panel rates-panel" onSubmit={e=>void save(e)}>
      <h2>{edit?'Editar':'Nuevo'} administrador</h2>
      <div className="form-grid"><FormField label="Usuario"><input required autoComplete="off" value={form.username} onChange={e=>change('username',e.target.value)}/></FormField>
        <PasswordFields password={form.password??''} confirm={form.password_confirm??''} change={change} required={creating}/>
        <FormField label="Rol"><select required value={form.rol_id} onChange={e=>change('rol_id',e.target.value)}>{availableRoles.map(id=><option key={id} value={id}>{roles[id]}</option>)}</select></FormField>
        <FormField label="Estado"><select value={form.status} onChange={e=>change('status',e.target.value)}><option value={1}>Activo</option><option value={0}>Inactivo</option></select></FormField>
      </div><div className="form-actions"><button className="button primary" disabled={busy||loading||!availableRoles.length||reviewReadOnly||!!edit&&!current}>Guardar</button>
        <button className="button" type="button" onClick={close}>Cancelar</button></div>
    </form>:<div className="panel rates-panel"><div className="rates-controls"><label>Buscar <input value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label></div>
      <AdminTable label="Administradores" rows={filtered.slice(currentPage*10,currentPage*10+10)} columns={columns} rowKey={r=>r.id} sort={sort}
        onSort={column=>setSort(s=>({column,ascending:s?.column===column?!s.ascending:true}))} empty={loading?'Cargando…':'No hay registros.'}/>
      <div className="rates-pagination"><button className="button" disabled={!currentPage} onClick={()=>setPage(p=>p-1)}>Anterior</button>
        <span>{currentPage+1}</span><button className="button" disabled={(currentPage+1)*10>=filtered.length} onClick={()=>setPage(p=>p+1)}>Siguiente</button></div>
    </div>}
    {deleting&&<ConfirmAction busy={busy} onConfirm={()=>void action(deleting,true)} onCancel={()=>setDeleting(null)}>¿Eliminar este administrador?</ConfirmAction>}
  </section>;
}
