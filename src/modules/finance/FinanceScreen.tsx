import { useEffect, useState } from 'react';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { Notice } from '../../shared/forms/FormControls';
import { financeApi, type Recharge, type Report } from '../../services/finance-api';
import '../rates/rates.css';
import { ReportsOverview } from './ReportsOverview';

export default function FinanceScreen({kind}:{kind:'recharges'|'reports'}) {
  const {session}=useAuth();
  const [rows,setRows]=useState<Recharge[]>([]);
  const [report,setReport]=useState<Report|null>(null);
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const [confirm,setConfirm]=useState<{row:Recharge;status:'Validado'|'Rechazado'}|null>(null);
  useEffect(()=>{
    let active=true;setError('');setReport(null);setRows([]);
    (kind==='recharges'?financeApi.recharges().then(r=>{if(active)setRows(r);}):financeApi.reports().then(r=>{if(active)setReport(r);}))
      .catch(()=>{if(active)setError('No fue posible cargar la información.');});
    return()=>{active=false;};
  },[kind]);
  async function decide(){
    if(!confirm||!session)return;
    setBusy(true);setError('');setNotice('');
    try {await financeApi.decide(confirm.row.id,confirm.row.rider_id,confirm.status,session.csrf);
      setRows(await financeApi.recharges());setNotice('Recarga procesada.');}
    catch {setError('No fue posible procesar la recarga.');}
    finally {setBusy(false);setConfirm(null);}
  }
  const columns:TableColumn<Recharge>[]=[
    {key:'rider_name',label:'Repartidor',render:r=>r.rider_name},
    {key:'reload_date',label:'Fecha',render:r=>r.reload_date},
    {key:'amount',label:'Importe',render:r=>r.amount},
    {key:'image',label:'Comprobante',render:r=>Number(r.has_image)?'Registrado · vista pendiente':'Sin imagen'},
    {key:'actions',label:'Acciones',render:r=><div className="rate-actions">
      <button className="button small" disabled={!r.can_validate} title={r.can_validate?'Validar recarga':'Integración contable pendiente'} onClick={()=>setConfirm({row:r,status:'Validado'})}>Validar</button>
      <button className="button small" onClick={()=>setConfirm({row:r,status:'Rechazado'})}>Rechazar</button>
    </div>}
  ];
  return <section className="rates-page"><div className="dashboard-head"><div><span className="eyebrow">Operaciones</span>
    <h1>{kind==='recharges'?'Recargas de repartidores':'Reportes'}</h1></div></div>
    {error&&<Notice error>{error}</Notice>}{notice&&<Notice>{notice}</Notice>}
    {kind==='recharges'&&<div className="panel rates-panel">{rows.some(r=>!r.can_validate)&&<Notice>La validación está pendiente de integración contable.</Notice>}<AdminTable<Recharge> label="Recargas" rows={rows} columns={columns} rowKey={r=>r.id} sort={null} onSort={()=>{}} empty="Sin recargas pendientes."/></div>}
    {confirm&&<div className="panel rates-panel" role="alertdialog" aria-label="Confirmar recarga">
      <p>¿Confirmar {confirm.status.toLowerCase()} para esta recarga?</p><div className="rate-actions">
      <button className="button primary" disabled={busy} onClick={()=>void decide()}>Confirmar</button>
      <button className="button" disabled={busy} onClick={()=>setConfirm(null)}>Cancelar</button></div></div>}
    {kind==='reports'&&(report?<ReportsOverview report={report}/>:!error&&<p role="status">Cargando reportes…</p>)}
  </section>;
}
