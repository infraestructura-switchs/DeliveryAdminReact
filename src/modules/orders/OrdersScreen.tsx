import { useEffect, useState } from 'react';
import { Activity, ArrowLeft, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Eye, Inbox, ListFilter, Search, Send, Trash2, Truck, UserRound, UsersRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { Notice } from '../../shared/forms/FormControls';
import { ordersApi, type OrderRow } from '../../services/orders-api';
import { OrderDetail } from './OrderDetail';
import { OrdersMap } from './OrdersMap';
import { matchesOrder, orderCode, orderDisplayDate } from './order-display';
import '../../shared/forms/forms.css';
import '../rates/rates.css';
import './orders.css';
export { OrderCreateForm as OrderPendingForm } from './OrderCreateForm';

type Kind='queue'|'completed'|'board'|'map'|'detail'|'assign'|'ratings';
const titles:Record<Kind,string>={queue:'Cola de pedidos',completed:'Pedidos completados',board:'Tablero de pedidos',
  map:'Mapa de pedidos',detail:'Detalle del pedido',assign:'Asignar repartidor',ratings:'Calificaciones de clientes'};
const ratingLabels:Record<string,string>={'1':'Muy Bueno','2':'Bueno','3':'No tan Bueno'};
const val=(r:OrderRow,k:string)=>String(r[k]??'');
const id=(r:OrderRow)=>val(r,'id');
const states=['pending','asignado','processing','completed','cancelled'];
const labels:Record<string,string>={active:'Activos',all:'Todos',pending:'Pendientes',asignado:'Asignados',processing:'En proceso',completed:'Completados',cancelled:'Cancelados'};
const status=(r:OrderRow)=>val(r,'status').toLowerCase();
const label=(s:string)=>labels[s]??s;
const assignable=(r:OrderRow)=>val(r,'button_status')!=='1'&&!['completed','cancelled'].includes(status(r));
const stateIcons:Record<string,typeof Activity>={pending:Inbox,asignado:UserRound,processing:Activity,completed:CheckCircle2,cancelled:Trash2};
function StateBadge({value}:{value:string}) {
  const Icon=stateIcons[value]??ClipboardList;
  return <span className={'order-state order-state-'+(states.includes(value)?value:'other')}><Icon size={14} aria-hidden="true"/>{label(value)}</span>;
}
function DisplayDate({row}:{row:OrderRow}) {
  const date=orderDisplayDate(row);
  return <span className="order-date"><span><CalendarDays size={14} aria-hidden="true"/>{date.label}</span><strong>{date.value}</strong></span>;
}
function Code({row}:{row:OrderRow}) {
  return <span className="order-code">{orderCode(row.oid,row.id)}</span>;
}
export default function OrdersScreen({kind}:{kind:Kind}) {
  const {session}=useAuth(),[params,setParams]=useSearchParams();
  const oid=params.get('oid')??'';
  const [rows,setRows]=useState<OrderRow[]>([]),[detail,setDetail]=useState<OrderRow|null>(null);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[search,setSearch]=useState('');
  const [sort,setSort]=useState<{column:number;ascending:boolean}|null>(null),[page,setPage]=useState(0);
  const [confirm,setConfirm]=useState<{label:string;run:()=>Promise<unknown>}|null>(null);
  const filter=params.get('filter')??'active';
  const validId=/^\d+$/.test(oid);
  async function load(){
    if(kind==='detail'||kind==='assign'){
      if(!validId)throw Error('id');
      const d=await ordersApi.detail(oid);setDetail(d);
      return kind==='assign'?ordersApi.candidates(oid):[];
    }
    return kind==='map'?ordersApi.map():kind==='ratings'?ordersApi.ratings():ordersApi.list();
  }
  useEffect(()=>{
    let active=true;setLoading(true);setError('');setNotice('');setSearch('');setPage(0);setDetail(null);
    if((kind==='detail'||kind==='assign')&&!validId){setLoading(false);return()=>{active=false;};}
    load().then(r=>{if(active)setRows(r);}).catch(()=>{if(active)setError('No fue posible cargar el pedido.');})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  // A change of order selects a different record.
  },[kind,oid,validId]);
  async function perform(fn:()=>Promise<unknown>){
    setBusy(true);setError('');setNotice('');
    try{await fn();setRows(await load());setConfirm(null);setNotice(kind==='assign'?'Asignación completada correctamente.':'Actualización completada correctamente.');}
    catch{setError('No fue posible completar la operación.');setConfirm(null);}
    finally{setBusy(false);}
  }
  const visible=rows.filter(r=>{
    if(kind==='completed'&&status(r)!=='completed')return false;
    if(kind==='queue'||kind==='map'){
      if(filter==='active'&&['completed','cancelled'].includes(status(r)))return false;
      if(filter!=='active'&&filter!=='all'&&states.includes(filter)&&status(r)!==filter)return false;
    }
    return matchesOrder(r,search);
  });
  const columnsByKind:Partial<Record<Kind,[string,string][]>>={
    queue:[['ddate','Fecha'],['oid','Pedido'],['rider_name','Repartidor'],['status','Estado']],
    completed:[['order_date','Fecha'],['oid','Pedido'],['status','Estado']],
    map:[['oid','Pedido'],['address','Dirección'],['rider_name','Repartidor'],['status','Estado']],
    assign:[['name','Repartidor'],['mobile','Móvil'],['neighborhood','Barrio'],['active_orders','Pedidos activos']],
    ratings:[['order_id','Pedido'],['client_name','Cliente'],['client_mobile','Móvil'],['rate','Valoración'],['msg','Comentario']],
  };
  const fields=columnsByKind[kind]??[];
  if(sort){const key=fields[sort.column]?.[0]??'id';
    visible.sort((a,b)=>val(a,key).localeCompare(val(b,key),'es',{numeric:true})*(sort.ascending?1:-1));}
  const columns:TableColumn<OrderRow>[]=fields.map(([k,labelText])=>({key:k,label:labelText,sortable:true,
    render:r=>k==='oid'?<Code row={r}/>:k==='status'?<StateBadge value={status(r)}/>:k==='ddate'?<DisplayDate row={r}/>:
      k==='order_date'&&kind==='completed'?<span className="order-date"><span>Fecha de creación</span><strong>{orderDisplayDate({...r,ddate:null}).value}</strong></span>:
      kind==='ratings'&&k==='rate'?<span className={'rating-badge rating-'+val(r,k)}>{ratingLabels[val(r,k)]??val(r,k)}</span>:val(r,k)}));
  if(kind==='queue'||kind==='completed')columns.push({key:'actions',label:'Acciones',render:r=><div className="rate-actions">
    <Link className="button small" to={'/pantallas/view_order?oid='+id(r)}><Eye size={15}/>Ver</Link>
    {kind==='queue'&&assignable(r)&&<Link className="button small order-action-primary" to={'/pantallas/assign_delivery_boy?oid='+id(r)}><Truck size={15}/>{val(r,'rid')==='0'||!r.rid||status(r)==='pending'?'Asignar':'Reasignar'}</Link>}
    {kind==='queue'&&<button className="button small" disabled title="Borrado pendiente de revisión de dependencias"><Trash2 size={15}/>Eliminar</button>}
  </div>});
  const assignAction=(r:OrderRow)=><div className="order-row-actions">
    {String(detail?.rid)===id(r)&&<span className="order-current">Asignado actualmente</span>}
    <button className="button primary small" onClick={()=>setConfirm({
    label:'Asignar repartidor',run:()=>ordersApi.assign(oid,id(r),session!.csrf)})}><Send size={15}/>Asignar</button></div>;
  if(kind==='assign')columns.push({key:'actions',label:'Acción',render:assignAction});
  return <section className="rates-page orders-page"><div className="dashboard-head"><div><span className="eyebrow">{kind==='ratings'?'Clientes':'Pedidos'}</span><h1>{titles[kind]}</h1></div>
    {kind==='queue'&&<div className="rate-actions"><Link className="button" to="/pantallas/order_board">Tablero</Link>
      <Link className="button primary" to="/pantallas/add_orders">Nuevo pedido</Link></div>}
    {kind==='board'&&<Link className="button" to="/pantallas/order">Lista</Link>}
    {kind==='map'&&<div className="rate-actions"><Link className="button" to="/pantallas/order_board">Tablero</Link><Link className="button" to="/pantallas/order">Ver cola</Link></div>}
    {(kind==='detail'||kind==='assign')&&<Link className="button" to={session?.role===5?'/pantallas/pqr_list':'/pantallas/order'}><ArrowLeft size={16}/>Volver</Link>}
    </div>
    {(kind==='detail'||kind==='assign')&&!validId&&<p role="status">Selecciona un pedido desde la lista para continuar.</p>}
    {error&&<Notice error>{error}</Notice>}{notice&&<Notice>{notice}</Notice>}
    {kind==='ratings'&&<div className="rating-legend" aria-label="Escala de calificaciones">
      {Object.entries(ratingLabels).map(([value,name])=><span key={value} className={'rating-badge rating-'+value}>{value} · {name}</span>)}
    </div>}
    {kind==='queue'&&<Notice>La eliminación queda pendiente de revisión de dependencias financieras.</Notice>}
    {(kind==='queue'||kind==='map')&&<div className="order-filter-panel"><span className="order-filter-label"><ListFilter size={17}/>Estado</span><div className="order-filter-list">{(kind==='map'?['active','pending','asignado','processing','all']:['active',...states,'all']).map(f=><button key={f} aria-pressed={filter===f} className={'order-filter '+(filter===f?'selected':'')}
      onClick={()=>{setParams({filter:f});setPage(0);}}>{label(f)} <span>{rows.filter(r=>f==='all'||f==='active'&&!['completed','cancelled'].includes(status(r))||status(r)===f).length}</span></button>)}</div></div>}
    {loading?<p role="status">Cargando…</p>:kind==='map'?!error&&<OrdersMap rows={visible}/>:kind==='detail'?detail&&<OrderDetail order={detail} id={oid}/>:kind==='board'?<div className="order-board">{states.slice(0,4).map(s=>{
      const items=rows.filter(r=>status(r)===s),Icon=stateIcons[s]??ClipboardList;
      return <section className={'order-board-column order-column-'+s} key={s}>
      <header><span className="order-column-icon"><Icon size={19}/></span><h2>{label(s)}</h2><span className="order-count">{items.length}</span></header>
      <div className="order-board-cards">{items.slice(0,40).map(r=><article className="order-board-card" key={id(r)}>
        <Code row={r}/><DisplayDate row={r}/>
        <p className="order-rider"><UserRound size={16} aria-hidden="true"/>{val(r,'rider_name')||'Sin repartidor'}</p>
        <div className="order-card-actions"><Link className="button small" to={'/pantallas/view_order?oid='+id(r)}><Eye size={15}/>Ver</Link>
        {(s==='pending'||!r.rid)&&<Link className="button small order-action-primary" to={'/pantallas/assign_delivery_boy?oid='+id(r)}><Truck size={15}/>Asignar</Link>}
        {(s==='completed'?[]:s==='pending'?['asignado','completed']:s==='asignado'?['processing','completed']:['asignado','completed']).map(t=><button className="button small" key={t}
          onClick={()=>setConfirm({label:'Cambiar estado a '+label(t),run:()=>ordersApi.status(id(r),t,session!.csrf)})}>{label(t)}</button>)}</div>
      </article>)}
      {!items.length&&<div className="order-column-empty"><Inbox size={22} aria-hidden="true"/><span>Sin pedidos en este estado</span></div>}</div>
      </section>})}</div>:<div className="panel rates-panel order-list-panel">
      {kind==='assign'&&detail&&<div className="order-assign-summary">
        <div><span className="eyebrow">Resumen del pedido</span><h2><Code row={detail}/></h2><StateBadge value={status(detail)}/></div>
        <div><DisplayDate row={detail}/><p className="order-rider"><UserRound size={16}/>{val(detail,'rider_name')||'Sin repartidor'}</p></div>
        {val(detail,'address')&&<p className="order-assign-address">{val(detail,'address')}</p>}
      </div>}
      {kind==='assign'&&<h2 className="order-section-title"><UsersRound size={20}/>Repartidores disponibles</h2>}
      <label className="order-search"><span><Search size={18} aria-hidden="true"/>Buscar {kind==='assign'?'repartidor':'pedido'}</span>
        <input value={search} placeholder={kind==='assign'?'Nombre, móvil o barrio':'Código público o ID interno'} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label>
      {kind==='assign'&&<div className="order-candidate-cards">{visible.slice(page*20,(page+1)*20).map(r=><article key={id(r)}>
        <h3><UserRound size={17}/>{val(r,'name')}</h3>
        <p>Móvil · {val(r,'mobile')||'—'}</p><p>Barrio · {val(r,'neighborhood')||'—'}</p>
        <p>Pedidos activos · <strong>{val(r,'active_orders')||'0'}</strong></p>{assignAction(r)}
      </article>)}{!visible.length&&<p>{search?'No hay resultados para esta búsqueda.':'Sin registros disponibles.'}</p>}</div>}
      <div className={kind==='assign'?'order-candidate-table':''}>
      <AdminTable label={titles[kind]} rows={visible.slice(page*20,(page+1)*20)} columns={columns} rowKey={id} sort={sort}
        onSort={column=>{setSort(s=>({column,ascending:s?.column===column?!s.ascending:true}));setPage(0);}} empty={search?'No hay resultados para esta búsqueda.':'Sin registros disponibles.'}/></div>
      <div className="order-pagination"><span>{visible.length} registros · Página {page+1} de {Math.max(1,Math.ceil(visible.length/20))}</span>
        <div className="form-actions"><button className="button" disabled={!page} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={16}/>Anterior</button>
        <button className="button" disabled={(page+1)*20>=visible.length} onClick={()=>setPage(p=>p+1)}>Siguiente<ChevronRight size={16}/></button></div></div>
    </div>}
    {confirm&&<div className="confirm-box" role="alertdialog" aria-label="Confirmar acción"><p>{confirm.label}</p><div className="form-actions">
      <button className="button" onClick={()=>setConfirm(null)}>Cancelar</button>
      <button className="button primary" disabled={busy} onClick={()=>void perform(confirm.run)}>Confirmar</button></div></div>}
  </section>;
}
