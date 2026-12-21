import {useState} from 'react';
import {AdminTable,type TableColumn} from '../../shared/ui/AdminTable';
import {FormField,Notice} from '../../shared/forms/FormControls';
import {request} from '../../services/admin-api';
import '../rates/rates.css';

const labels=[['serial','#'],['order_date','Fecha'],['id','Pedido'],['customer_name','Cliente'],
 ['customer_address','Dirección del cliente'],['customer_email','Correo del cliente'],['customer_mobile','Móvil del cliente'],
 ['product_name','Producto'],['total','Total'],['delivery_charge','Cargo de entrega'],['coupon_discount','Descuento de cupón'],
 ['rider_name','Repartidor'],['rider_mobile','Móvil del repartidor'],['rider_email','Correo del repartidor'],
 ['rider_address','Dirección del repartidor'],['status','Estado']] as const;
type ExportRow=Record<typeof labels[number][0],string|number>;
const columns:TableColumn<ExportRow>[]=labels.map(([key,label])=>({key,label,render:r=>String(r[key]??'')}));
export function excelHtml(rows:ExportRow[]){
 const cell=(v:unknown)=>{
  let s=String(v??'');
  let first=0;
  while(first<s.length&&(s.charCodeAt(first)<=32||/\s/.test(s[first]!)))first++;
  if('=+-@'.includes(s[first]??'\u0000')||[9,10,13].includes(s.charCodeAt(0)))s="'"+s;
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 };
 return '\ufeff<html><head><meta charset="utf-8"><style>td{mso-number-format:"\\@";}</style></head><body><table><thead><tr>'+
  labels.map(([,label])=>'<th>'+cell(label)+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(r=>'<tr>'+labels.map(([key])=>'<td>'+cell(r[key])+'</td>').join('')+'</tr>').join('')+'</tbody></table></body></html>';
}
export default function OrderExportScreen(){
 const [start,setStart]=useState(''),[end,setEnd]=useState(''),[status,setStatus]=useState('');
 const [rows,setRows]=useState<ExportRow[]|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function search(e:React.FormEvent){
  e.preventDefault();setError('');setRows(null);
  if(start>end){setError('La fecha final debe ser igual o posterior a la inicial.');return;}
  setBusy(true);
  try{const q=new URLSearchParams({start,end,status});setRows(await request<ExportRow[]>('/order-export?'+q));}
  catch{setError('No fue posible consultar los pedidos.');}finally{setBusy(false);}
 }
 function download(){
  if(!rows)return;
  const url=URL.createObjectURL(new Blob([excelHtml(rows)],{type:'application/vnd.ms-excel;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='pedidos.xls';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section className="rates-page"><div className="dashboard-head"><div><span className="eyebrow">Reportes</span><h1>Exportar pedidos</h1></div></div>
  <form className="panel rates-panel" onSubmit={e=>void search(e)}><div className="form-grid">
   <FormField label="Fecha inicial"><input type="date" required value={start} onChange={e=>{setStart(e.target.value);setRows(null);}}/></FormField>
   <FormField label="Fecha final"><input type="date" required value={end} onChange={e=>{setEnd(e.target.value);setRows(null);}}/></FormField>
   <FormField label="Estado"><select required value={status} onChange={e=>{setStatus(e.target.value);setRows(null);}}><option value="">Seleccione</option>
    <option value="pending">Pendiente</option><option value="completed">Completado</option></select></FormField>
  </div><div className="form-actions"><button className="button primary" disabled={busy}>Consultar pedidos</button></div></form>
  {error&&<Notice error>{error}</Notice>}
  {rows&&<div className="panel rates-panel"><button type="button" className="button" disabled={!rows.length} onClick={download}>Exportar a Excel</button>
   <AdminTable<ExportRow> label="Exportación de pedidos" rows={rows} columns={columns} rowKey={r=>String(r.id)} sort={null} onSort={()=>{}} empty="Sin pedidos para este filtro."/></div>}
 </section>;
}
