import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { request } from '../../services/admin-api';
import type { RiderRow } from '../../services/riders-api';
import { useAuth } from '../../shared/auth';
import { DateField, Notice } from '../../shared/forms/FormControls';
import '../rates/rates.css';
type Caps={base:number;active:RiderRow[];riders:RiderRow[]};
function localTime(date:Date){const d=new Date(date.getTime()-date.getTimezoneOffset()*60000);return d.toISOString().slice(0,16);}
export default function RiderCapsScreen(){
  const {session}=useAuth();const [data,setData]=useState<Caps|null>(null),[revision,setRevision]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [rider,setRider]=useState(''),[max,setMax]=useState(''),[reason,setReason]=useState(''),[expiry,setExpiry]=useState(()=>localTime(new Date(Date.now()+4*3600000)));
  const [revoke,setRevoke]=useState('');
  useEffect(()=>{let live=true;request<Caps>('/riders/caps').then(r=>{if(live){setData(r);setMax(String(r.base+1));}})
    .catch(()=>{if(live)setError('No fue posible cargar las excepciones.');});return()=>{live=false;};},[revision]);
  const readOnly=import.meta.env.VITE_REVIEW_READONLY==='true';
  async function write(path:string,method:string,body?:unknown){if(!session||readOnly)return;setBusy(true);setError('');
    try{await request('/riders/caps'+path,{method,headers:{'X-CSRF-Token':session.csrf},...(body?{body:JSON.stringify(body)}:{})});
      setRider('');setReason('');setRevoke('');setRevision(n=>n+1);}catch{setError('No fue posible completar la operación.');}finally{setBusy(false);}}
  return <section className="rates-page"><div className="dashboard-head"><div><span className="eyebrow">Repartidores</span><h1>Excepciones de tope</h1></div>
    <Link className="button" to="/pantallas/riderlist">Volver</Link></div>{error&&<Notice error>{error}</Notice>}
    {data&&<><div className="financial-summary"><div>Límite base<strong>{data.base}</strong></div></div>{session?.role===1&&<form className="panel rates-panel form" onSubmit={e=>{e.preventDefault();const d=new Date(expiry);
      if(!Number.isFinite(d.getTime())){setError('Fecha inválida.');return;}void write('','POST',{rider_id:rider,allowed_max:max,reason,expires_at:d.toISOString()});}}>
      <h2>Nueva excepción</h2><div className="form-grid"><label>Repartidor<select required value={rider} onChange={e=>setRider(e.target.value)}><option value="">Seleccione</option>
        {data.riders.map(r=><option key={String(r.id)} value={String(r.id)}>{String(r.name)}</option>)}</select></label>
      <label>Límite permitido<input type="number" required min={data.base+1} value={max} onChange={e=>setMax(e.target.value)}/></label>
      <DateField label="Vence" type="datetime-local" required value={expiry} onChange={e=>setExpiry(e.target.value)}/>
      <label>Motivo<input required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label></div>
      <div className="form-actions"><button className="button primary" disabled={busy||readOnly}>Crear excepción</button></div></form>}
      <div className="panel admin-table-scroll" role="region" aria-label="Excepciones activas" tabIndex={0}><table className="admin-table"><thead><tr>
        {['Repartidor','Límite','Motivo','Aprobado por','Vence','Acción'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>
        {data.active.map(r=><tr key={String(r.id)}><td>{String(r.rider_name??r.rider_id)}</td><td>{String(r.allowed_max)}</td><td>{String(r.reason)}</td>
          <td>{String(r.admin_name??r.approved_by)}</td><td>{String(r.expires_at)}</td><td>{session?.role===1?<button className="button small" disabled={readOnly} onClick={()=>setRevoke(String(r.id))}>Revocar</button>:'—'}</td></tr>)}
        {!data.active.length&&<tr><td colSpan={6}>Sin excepciones activas.</td></tr>}</tbody></table></div></>}
    {revoke&&<div className="confirm-box" role="alertdialog" aria-label="Confirmar revocación"><p>¿Revocar esta excepción?</p>
      <button className="button" disabled={busy} onClick={()=>setRevoke('')}>Cancelar</button> <button className="button primary" disabled={busy} onClick={()=>void write('/'+revoke+'/revoke','PATCH')}>Confirmar</button></div>}
  </section>;
}
