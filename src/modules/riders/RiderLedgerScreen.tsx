import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { request } from '../../services/admin-api';
import type { RiderRow } from '../../services/riders-api';
import { useAuth } from '../../shared/auth';
import { Notice } from '../../shared/forms/FormControls';
import '../rates/rates.css';

type Currency={currency_symbol:string;currency_position:string;no_of_decimal:number|string;thousand_separator:string;decimal_separator:string};
type Ledger = { rider:RiderRow; summary:RiderRow; moves:RiderRow[]; currency:Currency };
const labels:Record<string,string>={recharge:'Recarga',delivery_rider_fee:'Tarifa del repartidor',delivery_admin_share:'Parte administrativa',collection:'Recaudo',reversal:'Reversión'};
const states:Record<string,string>={posted:'Publicado',pending:'Pendiente',reversed:'Revertido',cancelled:'Cancelado'};
function money(value:unknown,currency?:Currency){
  const decimals=Math.min(6,Math.max(0,Number(currency?.no_of_decimal??2)||0));
  const [whole,fraction]=Number(value??0).toFixed(decimals).split('.');
  const n=whole!.replace(/\B(?=(\d{3})+(?!\d))/g,()=>currency?.thousand_separator??',')+
    (fraction?(currency?.decimal_separator??'.')+fraction:'');
  const s=currency?.currency_symbol??'';
  switch(currency?.currency_position){case 'right':return n+s;case 'left_with_space':return s+' '+n;
    case 'right_with_space':return n+' '+s;default:return s+n;}
}
export default function RiderLedgerScreen() {
  const {session}=useAuth();
  const [params,setParams]=useSearchParams();
  const selected=params.get('rider_id')??'';
  const [riders,setRiders]=useState<RiderRow[]>([]),[ledger,setLedger]=useState<Ledger|null>(null);
  const [error,setError]=useState(''),[loading,setLoading]=useState(false);
  const [waive,setWaive]=useState(''),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false);
  useEffect(()=>{let active=true;request<RiderRow[]>('/riders/ledger/options').then(r=>{if(active)setRiders(r);})
    .catch(()=>{if(active)setError('No fue posible cargar los repartidores.');});return()=>{active=false;};},[]);
  useEffect(()=>{let active=true;setLedger(null);setError('');if(!selected){setLoading(false);return;}
    if(!/^[1-9]\d*$/.test(selected)){setError('Repartidor inválido.');setLoading(false);return;}
    setLoading(true);request<Ledger>('/riders/ledger/'+selected).then(r=>{if(active)setLedger(r);})
      .catch(()=>{if(active)setError('No fue posible cargar el libro.');}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};},[selected,revision]);
  async function confirmWaive(){if(!session||!waive)return;setBusy(true);setError('');
    try{await request('/riders/ledger/'+selected+'/'+waive+'/waive',{method:'PATCH',headers:{'X-CSRF-Token':session.csrf},body:JSON.stringify({note:''})});
      setWaive('');setRevision(n=>n+1);}catch{setError('No fue posible condonar el movimiento.');setWaive('');}finally{setBusy(false);}}
  return <section className="rates-page"><div className="dashboard-head"><div><span className="eyebrow">Repartidores</span><h1>Libro del repartidor</h1></div>
    <Link className="button" to="/pantallas/riderlist">Volver</Link></div>
    <div className="panel rates-panel"><div className="form-field"><label htmlFor="ledger-rider">Repartidor</label><select id="ledger-rider" value={selected} onChange={e=>setParams(e.target.value?{rider_id:e.target.value}:{})}>
      <option value="">Seleccione un repartidor</option>{riders.map(r=><option key={String(r.id)} value={String(r.id)}>{String(r.name)}</option>)}
    </select></div></div>
    {error&&<Notice error>{error}</Notice>}{loading&&<p role="status">Cargando…</p>}
    {ledger&&<><div className="financial-summary rates-panel"><div>Saldo publicado <strong>{money(ledger.summary.balance,ledger.currency)}</strong></div>
      <div>Tarifas pendientes <strong>{money(ledger.summary.pending,ledger.currency)}</strong></div></div>
      <div className="admin-table-scroll panel" role="region" aria-label="Movimientos" tabIndex={0}><table className="admin-table"><thead><tr>
        {['Fecha','Tipo','Pedido','Importe','Estado','Método','Acción'].map(x=><th key={x}>{x}</th>)}
      </tr></thead><tbody>{ledger.moves.map(m=><tr key={String(m.id)}><td>{String(m.created_at??'')}</td>
        <td>{labels[String(m.type)]??String(m.type)}{m.note&&<><br/><small>{String(m.note)}</small></>}</td>
        <td>{m.order_id?<Link to={'/pantallas/view_order?oid='+encodeURIComponent(String(m.order_id))}>#{String(m.order_code??m.order_id).replace(/^#+\s*/,'')}</Link>:'—'}</td>
        <td>{m.direction==='debit'?'−':'+'} {money(m.amount,ledger.currency)}</td><td><span className="geo-presence">{states[String(m.status)]??String(m.status)}</span></td><td>{String(m.payment_method??'—')}</td>
        <td>{session?.role===1&&m.status==='pending'?<button className="button small" onClick={()=>setWaive(String(m.id))}>Condonar</button>:'—'}</td>
      </tr>)}{!ledger.moves.length&&<tr><td colSpan={7}>Sin movimientos.</td></tr>}</tbody></table></div></>}
    {waive&&<div className="confirm-box" role="alertdialog" aria-label="Confirmar condonación"><p>¿Condonar este movimiento pendiente?</p>
      <button className="button" disabled={busy} onClick={()=>setWaive('')}>Cancelar</button> <button className="button primary" disabled={busy} onClick={()=>void confirmWaive()}>Confirmar</button></div>}
  </section>;
}
