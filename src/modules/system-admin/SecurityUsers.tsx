import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { request } from '../../services/admin-api';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { FormField, Notice } from '../../shared/forms/FormControls';
import '../rates/rates.css';
import { reviewReadOnly } from '../../shared/review-mode';

type Account={id:string;name:string;email:string;phone_code:string;phone_number:string;rol_id:number;status:number;account_type:string;
  identification_document_id?:string|null;identification_number?:string|null;rider?:{id:number;name:string}|null;client?:{id:number;name:string}|null;
  documents?:{id:string;code:string;name:string}[]};
const labels:Record<string,string>={staff:'Personal',rider:'Repartidor',client:'Cliente',unlinked:'Sin vínculo'};
function AccountEditor({account,refresh}:{account:Account;refresh:()=>Promise<void>}){
  const {session}=useAuth();
  const [form,setForm]=useState({name:account.name,email:account.email,phone_code:account.phone_code??'',
    phone_number:account.phone_number??'',status:Number(account.status),document_id:String(account.identification_document_id??''),
    document_number:account.identification_number??''});
  const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false);
  const [message,setMessage]=useState(''),[error,setError]=useState('');
  const field=(key:keyof typeof form,value:string|number)=>setForm(f=>({...f,[key]:value}));
  async function save(path:string,body:unknown){
    if(!session||busy||reviewReadOnly)return;
    setBusy(true);setError('');setMessage('');
    try{await request('/system-admin/security-users/'+encodeURIComponent(account.id)+path,{method:'PUT',
      headers:{'X-CSRF-Token':session.csrf},body:JSON.stringify(body)});
      setPassword('');setConfirm('');setMessage('Cambios guardados.');await refresh();
    }catch{setError('No fue posible guardar los cambios.');}finally{setBusy(false);}
  }
  return <div>{error&&<Notice error>{error}</Notice>}{message&&<Notice>{message}</Notice>}
    <form className="form-grid" onSubmit={e=>{e.preventDefault();void save('',form);}}>
      {([['name','Nombre'],['email','Correo'],['phone_code','Código de país'],['phone_number','Móvil'],['document_number','Número de documento']] as const)
        .map(([k,label])=><FormField key={k} label={label}><input required={k==='name'||k==='email'||k==='document_number'}
          type={k==='email'?'email':'text'} value={form[k]} onChange={e=>field(k,e.target.value)}/></FormField>)}
      <FormField label="Documento"><select required value={form.document_id} onChange={e=>field('document_id',e.target.value)}>
        <option value="">Seleccione</option>{account.documents?.map(d=><option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
      </select></FormField>
      <FormField label="Estado"><select value={form.status} onChange={e=>field('status',Number(e.target.value))}>
        <option value={1}>Activo</option><option value={0}>Inactivo</option></select></FormField>
      <button className="button primary" disabled={busy||reviewReadOnly}>Guardar identidad</button>
    </form>
    <form className="form-grid" onSubmit={e=>{e.preventDefault();void save('/password',{password,confirm});}}>
      <FormField label="Nueva contraseña"><input required minLength={4} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></FormField>
      <FormField label="Confirmar contraseña"><input required minLength={4} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></FormField>
      <button className="button primary" disabled={busy||reviewReadOnly}>Cambiar contraseña</button>
    </form>
  </div>;
}
export function SecurityUsers({detail=false}:{detail?:boolean}){
  const [params]=useSearchParams();
  const uid=params.get('uid')??'';
  const [rows,setRows]=useState<Account[]>([]),[account,setAccount]=useState<Account|null>(null);
  const [q,setQ]=useState(''),[type,setType]=useState('all'),[status,setStatus]=useState('all');
  const [filter,setFilter]=useState(''),[error,setError]=useState('');
  useEffect(()=>{
    let live=true;setError('');setAccount(null);setRows([]);
    const call=detail?request<Account>('/system-admin/security-users/'+encodeURIComponent(uid)):
      request<Account[]>('/system-admin/security-users'+(filter?'?'+filter:''));
    call.then(result=>{if(live){if(Array.isArray(result))setRows(result);else setAccount(result);}})
      .catch(()=>{if(live)setError('No fue posible cargar las cuentas.');});
    return()=>{live=false;};
  },[detail,uid,filter]);
  const columns:TableColumn<Account>[]=[
    {key:'name',label:'Nombre',render:r=>r.name},{key:'email',label:'Correo',render:r=>r.email},
    {key:'phone',label:'Móvil',render:r=>[r.phone_code,r.phone_number].filter(Boolean).join(' ')},
    {key:'type',label:'Tipo',render:r=>labels[r.account_type]??r.account_type},
    {key:'status',label:'Estado',render:r=>Number(r.status)===1?'Activo':'Inactivo'},
    {key:'actions',label:'Acciones',render:r=><Link className="button small" to={'/pantallas/security_user?uid='+encodeURIComponent(r.id)}>Credenciales</Link>}
  ];
  return <section className="rates-page"><div className="dashboard-head"><h1>{detail?'Seguridad de cuenta':'Usuarios y seguridad'}</h1></div>
    {error&&<Notice error>{error}</Notice>}
    {detail ? <div className="panel rates-panel"><Link className="button" to="/pantallas/security_users">Volver a cuentas</Link>
      {account&&<><h2>{account.name}</h2><dl>{[
        ['Correo',account.email],['Móvil',[account.phone_code,account.phone_number].filter(Boolean).join(' ')],
        ['Tipo',labels[account.account_type]??account.account_type],['Estado',Number(account.status)===1?'Activo':'Inactivo'],
        ['Documento',account.identification_number??'—']
      ].map(([label,val])=><div key={label}><dt>{label}</dt><dd>{val}</dd></div>)}</dl>
      <h3>Perfiles vinculados</h3><ul>
        {Number(account.rol_id)>0&&<li><Link to="/pantallas/admin_list">Personal del panel</Link></li>}
        {account.rider&&<li><Link to="/pantallas/riderlist">Repartidor · {account.rider.name}</Link></li>}
        {account.client&&<li><Link to="/pantallas/user">Cliente · {account.client.name}</Link></li>}
        {!Number(account.rol_id)&&!account.rider&&!account.client&&<li>Sin perfiles vinculados</li>}
      </ul>{<AccountEditor key={account.id} account={account} refresh={async()=>setAccount(await request<Account>('/system-admin/security-users/'+encodeURIComponent(uid)))}/>}</>}
    </div>:<>
      <form className="panel rates-panel filter-bar" onSubmit={e=>{e.preventDefault();setFilter(new URLSearchParams({q,type,status}).toString());}}>
        <FormField label="Buscar"><input value={q} onChange={e=>setQ(e.target.value)}/></FormField>
        <FormField label="Tipo"><select value={type} onChange={e=>setType(e.target.value)}><option value="all">Todos</option>
          {Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></FormField>
        <FormField label="Estado"><select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Todos</option><option value="1">Activo</option><option value="0">Inactivo</option></select></FormField>
        <button className="button primary">Buscar</button>
      </form>
      <div className="panel rates-panel"><AdminTable label="Cuentas" rows={rows} columns={columns} rowKey={r=>r.id} sort={null} onSort={()=>{}} empty="Sin cuentas."/></div>
    </>}
  </section>;
}
