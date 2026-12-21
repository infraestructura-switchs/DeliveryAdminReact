import { PqrOrderCases } from '../pqr/PqrOrderCases'
import {useEffect,useState} from 'react';
import {createPortal,flushSync} from 'react-dom';
import {ClipboardList,History,Package,Wallet} from 'lucide-react';
import {AdminTable,type TableColumn} from '../../shared/ui/AdminTable';
import {Panel} from '../../shared/ui/Panel';
import {Notice} from '../../shared/forms/FormControls';
import {ordersApi,type OrderRow} from '../../services/orders-api';
import {orderCode,orderDisplayDate} from './order-display';
import './order-create.css';

const text=(r:OrderRow,k:string)=>String(r[k]??'');
const money=(n:unknown)=>new Intl.NumberFormat('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n)||0);
const states:Record<string,string>={pending:'Pendiente',asignado:'Asignado',processing:'En proceso',completed:'Completado',cancelled:'Cancelado',paid:'Pagado',on_delivery:'Al entregar',immediate:'Inmediato'};
const state=(v:string)=>states[v.toLowerCase()]??v;
const changeLabels:Record<string,string>={status:'Estado',rid:'Repartidor',payment_status:'Estado del pago',payment_timing:'Momento del pago',total:'Total',collected_amount:'Dinero recibido'};
function changes(row:OrderRow) {
 try {
  const data=JSON.parse(text(row,'changes_json')||'{}') as Record<string,{from?:unknown;to?:unknown}>;
  return Object.entries(data).filter(([key])=>key in changeLabels).map(([key,v])=>`${changeLabels[key]}: ${String(v?.from??'—')} → ${String(v?.to??'—')}`).join(' · ');
 }catch{return '';}
}
const productColumns:TableColumn<OrderRow>[]=[
 {key:'product_name',label:'Producto',render:r=>text(r,'product_name')},
 {key:'variant_label',label:'Presentación',render:r=>text(r,'variant_label')||'—'},
 {key:'quantity',label:'Cantidad',render:r=>text(r,'quantity')},
 {key:'unit_price',label:'Precio unitario',render:r=>money(r.unit_price)},
 {key:'amount',label:'Importe',render:r=>money(r.amount)}
];
export function OrderDetail({order,id}:{order:OrderRow;id:string}) {
 const [products,setProducts]=useState<OrderRow[]>([]),[history,setHistory]=useState<OrderRow[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(false);
 const [printing,setPrinting]=useState(false);
 useEffect(()=>{const done=()=>setPrinting(false);window.addEventListener('afterprint',done);return()=>window.removeEventListener('afterprint',done);},[]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);
  Promise.all([ordersApi.detailProducts(id),ordersApi.detailHistory(id)]).then(([p,h])=>{if(active){setProducts(p);setHistory(h);}})
   .catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[id]);
 const entries=(fields:[string,string][])=>fields.filter(([k])=>k==='ddate'?Boolean(order.ddate||order.order_date):text(order,k)!=='').map(([k,label])=><div className="order-detail-field" key={k}>
   <dt>{k==='ddate'?orderDisplayDate(order).label:label}</dt><dd>{k==='ddate'?orderDisplayDate(order).value:k==='oid'?orderCode(order.oid,order.id):state(text(order,k))}</dd></div>);
 return <><div className="order-print-actions"><button type="button" className="button" disabled={loading||error} onClick={()=>{flushSync(()=>setPrinting(true));window.print();}}>Imprimir recibo</button></div>
 {printing&&createPortal(<article className="order-print-receipt" aria-hidden="true">
  <h1>Pedido {orderCode(order.oid,order.id)}</h1>
  <dl>{([['ddate','Fecha de entrega'],['timesloat','Horario'],['client_name','Cliente'],['address','Dirección'],['address_name','Nombre de dirección'],['address_type','Tipo de dirección'],['rider_name','Repartidor'],['payment_timing','Momento del pago'],['payment_status','Estado del pago'],['collected_p_method','Método de cobro']] as const)
   .filter(([key])=>text(order,key)!=='').map(([key,label])=><div key={key}><dt>{label}</dt><dd>{state(text(order,key))}</dd></div>)}
   {order.collected_amount!=null&&<div><dt>Dinero recibido</dt><dd>{money(order.collected_amount)}</dd></div>}
   {Number(order.change_amount)>0&&<div><dt>Cambio</dt><dd>{money(order.change_amount)}</dd></div>}</dl>
  <h2>Productos</h2><table><thead><tr><th>Producto</th><th>Presentación</th><th>Cantidad</th><th>Precio unitario</th><th>Importe</th></tr></thead>
   <tbody>{products.map(p=><tr key={text(p,'id')}><td>{text(p,'product_name')}</td><td>{text(p,'variant_label')}</td><td>{text(p,'quantity')}</td><td>{money(p.unit_price)}</td><td>{money(p.amount)}</td></tr>)}</tbody></table>
  <p>Cantidad total · {products.reduce((n,p)=>n+Number(p.quantity||0),0)}</p>
  <p>Total · {money(order.total)}</p>
  {order.rider_pct!=null&&<><p>Domicilio · {money(order.delivery_fee)}</p><p>Repartidor ({text(order,'rider_pct')}%) · {money(order.rider_amount)}</p><p>Administración ({text(order,'admin_pct')}%) · {money(order.admin_amount)}</p></>}
 </article>,document.body)}
 <div className="order-detail-grid">
  <Panel title="Información del pedido" icon={ClipboardList} className="order-card">
   <dl className="order-detail-fields">{entries([['oid','Pedido'],['status','Estado'],['ddate','Fecha de entrega'],['timesloat','Horario'],['client_name','Cliente'],['address','Dirección'],['address_name','Nombre de dirección'],['address_type','Tipo de dirección'],['rider_name','Repartidor']])}</dl>
  </Panel>
  <Panel title="Pago y resumen" icon={Wallet} className="order-card order-summary">
   <dl className="order-detail-fields">{entries([['payment_timing','Momento del pago'],['payment_status','Estado del pago'],['collected_p_method','Método de cobro']])}
    {order.collected_amount!=null&&<div className="order-detail-field"><dt>Dinero recibido</dt><dd>{money(order.collected_amount)}</dd></div>}
    {Number(order.change_amount)>0&&<div className="order-detail-field"><dt>Cambio</dt><dd>{money(order.change_amount)}</dd></div>}
    {order.rider_pct!=null&&<><div className="order-detail-field"><dt>Domicilio</dt><dd>{money(order.delivery_fee)}</dd></div>
     <div className="order-detail-field"><dt>Repartidor ({text(order,'rider_pct')}%)</dt><dd>{money(order.rider_amount)}</dd></div>
     <div className="order-detail-field"><dt>Administración ({text(order,'admin_pct')}%)</dt><dd>{money(order.admin_amount)}</dd></div></>}
   </dl><div className="order-field"><span>Total</span><strong className="order-total">{money(order.total)}</strong></div>
  </Panel>
  <Panel title="Productos" icon={Package} className="order-card order-detail-wide">
   {loading?<p role="status">Cargando productos…</p>:error?<Notice error>No se pudo cargar el detalle.</Notice>:
    <><AdminTable label="Productos del pedido" rows={products} columns={productColumns} rowKey={r=>text(r,'id')} sort={null} onSort={()=>{}} empty="Sin productos."/>
     <p className="order-hint">Cantidad total · {products.reduce((n,r)=>n+Number(r.quantity||0),0)}</p></>}
  </Panel>
  {!loading&&!error&&history.length>0&&<Panel title="Historial" icon={History} className="order-card order-detail-wide">
   <ol className="order-history-list">{history.map(r=><li key={text(r,'id')}><strong>{({created:'Creación',status:'Estado',assigned:'Asignación',payment:'Pago'} as Record<string,string>)[text(r,'event')]??text(r,'event')}</strong>
    <span>{[text(r,'created_at'),text(r,'actor_name')].filter(Boolean).join(' · ')}</span>{changes(r)&&<span>{changes(r)}</span>}{text(r,'note')&&<span>{text(r,'note')}</span>}</li>)}</ol>
  </Panel>}
  <PqrOrderCases id={id}/>
 </div></>;
}
