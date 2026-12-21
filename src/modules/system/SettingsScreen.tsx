import { useEffect, useState } from 'react';
import { useAuth } from '../../shared/auth';
import { request } from '../../services/admin-api';
import { FormField, Notice } from '../../shared/forms/FormControls';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import '../rates/rates.css';
import { InstitutionalEditor } from './InstitutionalEditor';
type Operational={rider_max_open_orders:number;sla_pending_min:number;sla_asignado_min:number;sla_processing_min:number;rider_presence_stale_min:number};
type Settings={id:number;currency:string;currency_id?:number;timezone:string;o_min:number;tax:number;title:string;maintaince:number;operational:Operational|null;
  commission?:{rider:number;admin:number;note:string}|null;
  privacy_policy:string;about_us:string;contact_us:string;terms:string;default_city_id:number;order_city_ids:string;logoUrl:string|null;faviconUrl:string|null};
type Currency={id:number;currency_code:string;currency_name:string;currency_symbol:string};
type City={city_id:number;city_name:string};type Payment={id:number;title:string;status:number;imageUrl:string|null};
function ImageField({label,file,setFile,url}:{label:string;file:File|null;setFile:(f:File|null)=>void;url?:string|null}){
  const [preview,setPreview]=useState<string|null>(null);
  useEffect(()=>{if(!file){setPreview(null);return;}const u=URL.createObjectURL(file);setPreview(u);return()=>URL.revokeObjectURL(u);},[file]);
  const safe=url&&/^\/api\/system-media\/(settings|payment)\/[0-9a-f-]+\.(jpg|png|gif)$/.test(url)?url:null;
  return <div><FormField label={label}><input type="file" accept="image/jpeg,image/png,image/gif" onChange={e=>setFile(e.target.files?.[0]??null)}/></FormField>
    {(preview||safe)&&<img src={preview||safe!} alt={label} style={{maxWidth:120,maxHeight:80}}/>}</div>;
}
function payload(value:unknown,files:Record<string,File|null>){
  if(!Object.values(files).some(Boolean))return JSON.stringify(value);
  const data=new FormData();data.append('payload',JSON.stringify(value));
  for(const [key,file] of Object.entries(files))if(file)data.append(key,file);
  return data;
}
export default function SettingsScreen({kind}:{kind:'settings'|'payments'}){
  const {session}=useAuth();
  const readOnly=import.meta.env.VITE_REVIEW_READONLY==='true';
  const [currencies,setCurrencies]=useState<Currency[]>([]);
  const [form,setForm]=useState<Settings|null>(null),[cities,setCities]=useState<City[]>([]),[payments,setPayments]=useState<Payment[]>([]);
  const [selected,setSelected]=useState<number|null>(null),[ct,setCt]=useState(''),[cv,setCv]=useState(''),[status,setStatus]=useState('1');
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const [logo,setLogo]=useState<File|null>(null),[favicon,setFavicon]=useState<File|null>(null),[image,setImage]=useState<File|null>(null);
  const [secrets,setSecrets]=useState<Record<string,string>>({});
  const base='/system-settings';
  async function load(){
    if(kind==='settings'){const [s,c,cur]=await Promise.all([request<Settings|null>(base),request<City[]>(base+'/cities'),request<Currency[]>(base+'/currencies')]);setForm(s);setCities(c);setCurrencies(cur);if(!s)setNotice('No hay configuración registrada.');}
    else setPayments(await request<Payment[]>(base+'/payments'));
  }
  useEffect(()=>{void load().catch(()=>setError('No fue posible cargar la configuración. Intente nuevamente.'));},[kind]);
  function field(k:keyof Settings,v:string|number){setForm(old=>old?{...old,[k]:v}:old);}
  async function save(e:React.FormEvent){
    e.preventDefault();if(!session)return;setBusy(true);setError('');setNotice('');
    try{
      const headers={'X-CSRF-Token':session.csrf};
      if(kind==='settings'&&form){
        const {id:_,order_city_ids,logoUrl:lu,faviconUrl:fu,operational,currency_id,commission,...fields}=form;void _;void lu;void fu;
        await request(base,{method:'PUT',headers,body:payload({...fields,...(commission?{commission}:{}),...(currencies.length && currency_id ? {currency_id}:{}),...(operational?{operational}:{}),secrets,order_city_ids:String(order_city_ids??'').split(',').filter(Boolean).map(Number)},{logo,favicon})});
      }else if(selected!==null){
        await request(base+'/payments/'+selected,{method:'PUT',headers,body:payload({credentialTitle:ct,credentialValue:cv,status:Number(status)},{image})});
      }
      setSelected(null);setCt('');setCv('');setLogo(null);setFavicon(null);setImage(null);setSecrets({});await load();window.dispatchEvent(new Event('chasqui:branding'));setNotice('Configuración guardada.');
    }catch{setError('No fue posible guardar la configuración.');}finally{setBusy(false);}
  }
  const columns:TableColumn<Payment>[]=[{key:'title',label:'Método',render:r=>r.title},
    {key:'status',label:'Estado',render:r=>r.status===1?'Activo':'Inactivo'},
    {key:'actions',label:'Acciones',render:r=><button className="button small" onClick={()=>{setSelected(r.id);setStatus(String(r.status));setCt('');setCv('');}}>Editar</button>}];
  return <section className="rates-page"><div className="dashboard-head"><h1>{kind==='settings'?'Configuraciones':'Métodos de pago'}</h1></div>
    {error&&<Notice error>{error}</Notice>}{notice&&<Notice>{notice}</Notice>}
    {kind==='settings'&&form&&<form className="settings-form" onSubmit={e=>void save(e)}><section className="panel rates-panel"><h2>Configuración general</h2><div className="form-grid">
      {([['title','Título'],['timezone','Zona horaria'],['o_min','Pedido mínimo'],['tax','Impuesto']] as const)
        .map(([k,label])=><FormField key={k} label={label}><input required type={k==='o_min'||k==='tax'?'number':'text'} min={0} value={form[k]} onChange={e=>field(k,e.target.value)}/></FormField>)}
      {currencies.length ? <FormField label="Moneda"><select required value={form.currency_id??''} onChange={e=>field('currency_id',Number(e.target.value))}>
        <option value="">Seleccione</option>{currencies.map(c=><option key={c.id} value={c.id}>{c.currency_code} — {c.currency_name} ({c.currency_symbol})</option>)}
      </select></FormField> : <FormField label="Moneda"><input required value={form.currency} onChange={e=>field('currency',e.target.value)}/></FormField>}
      <FormField label="Mantenimiento"><select value={form.maintaince} onChange={e=>field('maintaince',Number(e.target.value))}><option value={0}>No</option><option value={1}>Sí</option></select></FormField>
      </div></section><section className="panel rates-panel"><h2>Comisiones</h2><div className="form-grid">
      {form.commission&&<>
        {(['rider','admin'] as const).map((k,i)=><FormField key={k} label={i===0?'Comisión repartidor (%)':'Comisión administración (%)'}>
          <input required type="number" min={0} max={100} step="0.01" value={form.commission![k]}
            onChange={e=>setForm(old=>old?.commission?{...old,commission:{...old.commission,[k]:Number(e.target.value)}}:old)}/></FormField>)}
        <FormField label="Motivo del cambio"><input maxLength={191} value={form.commission.note} onChange={e=>setForm(old=>old?.commission?{...old,commission:{...old.commission,note:e.target.value}}:old)}/></FormField>
        {Math.abs(form.commission.rider+form.commission.admin-100)>0.0001&&<Notice error>Los porcentajes deben sumar 100 %.</Notice>}
      </>}
      {!form.commission&&<Notice>La configuración de comisiones no está disponible en esta base.</Notice>}
      </div></section><section className="panel rates-panel"><h2>Central operativa</h2><div className="form-grid">
      {form.operational&&([['rider_max_open_orders','Pedidos abiertos por repartidor'],['sla_pending_min','Minutos pendiente'],['sla_asignado_min','Minutos asignado'],['sla_processing_min','Minutos en proceso'],['rider_presence_stale_min','Minutos de presencia del repartidor']] as const).map(([k,label])=><FormField key={k} label={label}>
        <input required type="number" min={1} value={form.operational![k]} onChange={e=>setForm(old=>old?.operational?{...old,operational:{...old.operational,[k]:Number(e.target.value)}}:old)}/></FormField>)}
      {!form.operational&&<Notice>La configuración operativa no está disponible en esta base.</Notice>}
      </div></section><section className="panel rates-panel"><h2>Ciudades de pedidos</h2><div className="form-grid">
      <FormField label="Ciudad predeterminada"><select value={form.default_city_id} onChange={e=>field('default_city_id',Number(e.target.value))}><option value={0}>—</option>
        {cities.map(c=><option key={c.city_id} value={c.city_id}>{c.city_name}</option>)}</select></FormField>
      </div>
      <fieldset><legend>Ciudades habilitadas</legend>{cities.map(c=>{const ids=String(form.order_city_ids??'').split(',').filter(Boolean);
        return <label key={c.city_id}><input type="checkbox" checked={ids.includes(String(c.city_id))} onChange={e=>field('order_city_ids',
          (e.target.checked?[...ids,String(c.city_id)]:ids.filter(id=>id!==String(c.city_id))).join(','))}/> {c.city_name} </label>;})}</fieldset>
      </section><section className="panel rates-panel"><h2>Identidad y mantenimiento</h2><div className="form-grid">
        <ImageField label="Logo" file={logo} setFile={setLogo} url={form.logoUrl}/>
        <ImageField label="Icono" file={favicon} setFile={setFavicon} url={form.faviconUrl}/>
      </div></section><section className="panel rates-panel"><h2>Contenido institucional</h2>
      {(['privacy_policy','about_us','contact_us','terms'] as const).map((k,i)=><InstitutionalEditor key={k} label={['Política de privacidad','Acerca de nosotros','Contáctenos','Términos y condiciones'][i]!} value={form[k]??''} onChange={v=>field(k,v)}/>)}
      </section><section className="panel rates-panel"><h2>Integraciones OneSignal</h2><div className="form-grid">
        {(['one_key','one_hash','r_key','r_hash'] as const).map((key,i)=><FormField key={key} label={['ID de aplicación de clientes','Clave privada de clientes','ID de aplicación de repartidores','Clave privada de repartidores'][i]!}>
          <input type="password" autoComplete="new-password" placeholder="Conservar valor existente" value={secrets[key]??''}
            onChange={e=>setSecrets({...secrets,[key]:e.target.value})}/></FormField>)}
      </div></section>
      <button className="button primary" disabled={busy||readOnly||!!form.commission&&Math.abs(form.commission.rider+form.commission.admin-100)>0.0001}>Guardar</button></form>}
    {kind==='payments'&&<><div className="panel rates-panel"><AdminTable<Payment> label="Métodos de pago" rows={payments} columns={columns} rowKey={r=>r.id} sort={null} onSort={()=>{}} empty="Sin métodos."/></div>
      {selected!==null&&<form className="panel rates-panel" onSubmit={e=>void save(e)}><h2>Editar método de pago</h2>
        <Notice>Los valores de credenciales existentes se mantienen ocultos. Guardar reemplaza ambos valores.</Notice>
        <ImageField label="Imagen del metodo" file={image} setFile={setImage} url={payments.find(p=>p.id===selected)?.imageUrl}/>
        <FormField label="Título de credenciales"><input required autoComplete="off" value={ct} onChange={e=>setCt(e.target.value)}/></FormField>
        <FormField label="Valor de credenciales"><input required type="password" autoComplete="new-password" value={cv} onChange={e=>setCv(e.target.value)}/></FormField>
        <FormField label="Estado"><select value={status} onChange={e=>setStatus(e.target.value)}><option value="1">Activo</option><option value="0">Inactivo</option></select></FormField>
        <div className="rate-actions"><button className="button primary" disabled={busy||readOnly}>Guardar</button>
          <button type="button" className="button" onClick={()=>{setSelected(null);setCt('');setCv('');setImage(null);}}>Cancelar</button></div></form>}</>}
  </section>;
}
