import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { request } from '../../services/admin-api';
import type { RiderRow } from '../../services/riders-api';
import { useAuth } from '../../shared/auth';
import { Notice } from '../../shared/forms/FormControls';
import '../rates/rates.css';
import '../../shared/forms/forms.css';
import './rider-profile.css';

type Options={cities:RiderRow[];areas:RiderRow[];documents:RiderRow[]};
const empty={name:'',mobile:'',email:'',password:'',city_id:'',aid:'',address:'',have_uniform:'0',status:'1',identification_document_id:'',identification_number:''};
export default function RiderProfileScreen(){
  const {session}=useAuth(),[params]=useSearchParams(),navigate=useNavigate();
  const id=params.get('id')??'';
  const [form,setForm]=useState(empty),[options,setOptions]=useState<Options>({cities:[],areas:[],documents:[]});
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{let active=true;setLoading(true);setError('');
    if(id&&!/^[1-9]\d*$/.test(id)){setError('Repartidor inválido.');setLoading(false);return;}
    Promise.all([request<Options>('/riders/profile/options'),id?request<RiderRow>('/riders/profile/'+id):Promise.resolve(null)])
      .then(([o,r])=>{if(!active)return;setOptions(o);const f={...empty};if(r){for(const key of Object.keys(f) as (keyof typeof f)[]){if(key!=='password')f[key]=String(r[key]??'');}
        if(!f.city_id)f.city_id=String(o.areas.find(a=>String(a.id)===f.aid)?.city_id??'');}setForm(f);})
      .catch(()=>{if(active)setError('No fue posible cargar el formulario.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[id]);
  const change=(key:keyof typeof empty,value:string)=>setForm(f=>({...f,[key]:value,...(key==='city_id'?{aid:''}:{})}));
  async function submit(e:React.FormEvent){e.preventDefault();if(!session)return;setBusy(true);setError('');
    try{await request('/riders/profile'+(id?'/'+id:''),{method:id?'PUT':'POST',headers:{'X-CSRF-Token':session.csrf},body:JSON.stringify(form)});
      navigate('/pantallas/riderlist');}catch{setError('No fue posible guardar el repartidor. Revise los datos y las referencias.');}finally{setBusy(false);}}
  return <section className="rates-page rider-profile-page">
    <div className="dashboard-head"><div><span className="eyebrow">Repartidores</span><h1>{id?'Editar repartidor':'Nuevo repartidor'}</h1></div>
      <Link className="button" to="/pantallas/riderlist">Volver</Link></div>
    {error&&<Notice error>{error}</Notice>}
    {loading?<p role="status">Cargando…</p>:<form className="rider-profile-form" onSubmit={e=>void submit(e)}>
      <fieldset className="profile-card"><legend>Información personal</legend><div className="form-grid">
        {([['name','Nombre','text'],['mobile','Móvil','text'],['email','Correo electrónico','email']] as const).map(([key,label,type])=>
          <label key={key}>{label}<input type={type} value={form[key]} required
            pattern={key==='mobile'?'[0-9]+':undefined} onChange={e=>change(key,e.target.value)}/></label>)}
      </div></fieldset>
      <fieldset className="profile-card"><legend>Identificación</legend><div className="form-grid">
        <label>Tipo de identificación<select aria-label="Tipo de identificación" required value={form.identification_document_id} onChange={e=>change('identification_document_id',e.target.value)}><option value="">Seleccione</option>
          {options.documents.map(d=><option key={String(d.id)} value={String(d.id)}>{String(d.code)} — {String(d.name)}</option>)}</select></label>
        <label>Número de identificación<input value={form.identification_number} required maxLength={64} onChange={e=>change('identification_number',e.target.value)}/></label>
      </div></fieldset>
      <fieldset className="profile-card"><legend>Acceso</legend><div className="form-grid">
        <label>Contraseña<input type="password" value={form.password} required={!id} maxLength={72} autoComplete="new-password" onChange={e=>change('password',e.target.value)}/>
          {id&&<small>Deje vacío para conservar la contraseña.</small>}</label>
      </div></fieldset>
      <fieldset className="profile-card"><legend>Ubicación</legend><div className="form-grid">
        <label>Ciudad<select aria-label="Ciudad" required value={form.city_id} onChange={e=>change('city_id',e.target.value)}><option value="">Seleccione</option>
          {options.cities.map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select></label>
        <label>Área<select aria-label="Área" required value={form.aid} onChange={e=>change('aid',e.target.value)}><option value="">Seleccione</option>
          {options.areas.filter(a=>String(a.city_id)===form.city_id).map(a=><option key={String(a.id)} value={String(a.id)}>{String(a.name)}</option>)}</select></label>
        <label className="profile-wide">Dirección<textarea value={form.address} onChange={e=>change('address',e.target.value)}/></label>
      </div></fieldset>
      <fieldset className="profile-card"><legend>Información operativa</legend><div className="form-grid">
        <label>Uniforme<select value={form.have_uniform} onChange={e=>change('have_uniform',e.target.value)}><option value="1">Sí</option><option value="0">No</option></select></label>
        <label>Estado<select value={form.status} onChange={e=>change('status',e.target.value)}><option value="1">Activo</option><option value="0">Inactivo</option></select></label>
      </div></fieldset>
      <div className="form-actions"><Link className="button" to="/pantallas/riderlist">Cancelar</Link>
        <button className="button primary" disabled={busy||loading||!options.cities.length}>{busy?'Guardando…':'Guardar'}</button></div>
    </form>}
  </section>;
}
