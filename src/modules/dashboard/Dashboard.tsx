import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Bike, CheckCircle2, ClipboardCheck, Clock3, CreditCard, Layers3, ListOrdered, Plus, Radio, Send, TrendingUp, XCircle } from 'lucide-react';
import { useAuth } from '../../shared/auth';
import { canNavigate } from '../../app/access-policy';
import { operationsApi, type DashboardData } from '../../services/operations-api';
import { Notice } from '../../shared/forms/FormControls';
import './dashboard.css';

const actions = [
  { label: 'Nuevo pedido', path: '/pantallas/add_orders', icon: Plus, primary: true },
  { label: 'Tablero visual', path: '/pantallas/order_board', icon: Layers3, primary: false },
  { label: 'Ver cola', path: '/pantallas/order', icon: ListOrdered, primary: false },
];
function sales(value: string) {
  const amount = Number(value);
  return Number.isFinite(amount) ? '$ ' + new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(amount) : value;
}
export default function Dashboard() {
  const { session } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError(false);
    operationsApi.dashboard().then(d => { if (active) setData(d); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [attempt]);
  const metrics = data ? [
    { label: 'Pendientes', value: data.pending, color: 'orange', icon: Clock3, path: '/pantallas/order' },
    { label: 'Asignados', value: data.assigned, color: 'blue', icon: ClipboardCheck, path: '/pantallas/order' },
    { label: 'En proceso', value: data.processing, color: 'purple', icon: Send, path: '/pantallas/order' },
    { label: 'Repartidores en línea', value: data.ridersOnline + ' / ' + data.ridersTotal, color: 'green', icon: Radio, path: '/pantallas/riderlist' },
    { label: 'Recargas por validar', value: data.rechargePending, color: 'yellow', icon: CreditCard, path: '/pantallas/recharge_deliveryboy' },
    { label: 'Completados', value: data.completed, color: 'green', icon: CheckCircle2, path: '/pantallas/orders' },
    { label: 'Cancelados', value: data.cancelled, color: 'red', icon: XCircle, path: '/pantallas/order' },
    { label: 'Ventas totales', value: sales(data.sales), color: 'purple', icon: TrendingUp, path: '' },
  ] : [];
  const allowed = (path: string) => !!session && !!path && canNavigate(session.role, path);
  return <section className="dashboard-page">
    <div className="dashboard-head">
      <div><span className="eyebrow">Inicio</span><h1>Panel operativo</h1>
        <p>Pedidos, repartidores y recargas en un vistazo</p></div>
      <div className="dashboard-actions">
        {actions.filter(a => allowed(a.path)).map(({ label, path, icon: Icon, primary }) =>
          <Link key={path} className={'button' + (primary ? ' primary' : '')} to={path}><Icon aria-hidden="true" />{label}</Link>)}
      </div>
    </div>
    {error && <Notice error>No fue posible cargar el panel. <button className="button small" onClick={() => setAttempt(n => n + 1)}>Reintentar</button></Notice>}
    {!data && !error && <Notice>Cargando panel operativo…</Notice>}
    {data && <>
      <div className="metrics" aria-label="Resumen operativo">
        {metrics.map(({ label, value, color, icon: Icon, path }) => {
          const content = <><span className="metric-icon"><Icon aria-hidden="true" /></span>
            <div className="metric-copy"><strong className="metric-value">{value}</strong><p>{label}</p></div></>;
          return allowed(path) ? <Link key={label} className={'metric ' + color} to={path}>{content}</Link>
            : <div key={label} className={'metric ' + color}>{content}</div>;
        })}
      </div>
      <div className="operation-grid">
        <section className="panel queue-anchor" id="cola-activa">
          <div className="panel-head"><h2><Layers3 aria-hidden="true" /> Cola activa</h2>
            {allowed('/pantallas/order') && <Link className="button small" to="/pantallas/order">Ver todas</Link>}</div>
          {!data.queue.length ? <p className="empty">No hay pedidos activos.</p> :
            <div className="queue">{data.queue.map(row => <div key={row.id} className="queue-row">
              <strong>#{row.oid}</strong>
              <span className={'queue-status ' + (row.status === 'pending' ? 'orange' : row.status === 'asignado' ? 'blue' : 'purple')}>
                {{pending:'Pendiente',asignado:'Asignado',processing:'En proceso'}[row.status] ?? row.status}
              </span><span>{row.rider_name ?? 'Sin asignar'}</span><span>{row.ddate || row.order_date}</span>
            </div>)}</div>}
        </section>
        <section className="panel riders-panel">
          <div className="panel-head"><h2><Bike aria-hidden="true" /> Repartidores en línea</h2>
            {allowed('/pantallas/riderlist') && <Link className="button small" to="/pantallas/riderlist">Lista</Link>}</div>
          {!data.onlineRiders.length ? <p className="empty">No hay repartidores en línea.</p> :
            <div className="rider-list">{data.onlineRiders.map(rider => <div className="rider-line" key={rider.id}>
              <span className="rider-avatar" aria-hidden="true"><Bike /></span>
              <div className="rider-details"><strong>{rider.name}</strong>
                <span>{rider.neighborhood ?? '—'} · {rider.active_orders} pedidos activos</span></div>
              <span className="rider-online">En línea</span>
            </div>)}</div>}
          <div className="rider-summary"><span>{data.ridersOnline} de {data.ridersTotal} repartidores en línea</span>
            <div className="rider-progress" aria-hidden="true"><i style={{ width: (data.ridersTotal ? Math.min(100, data.ridersOnline / data.ridersTotal * 100) : 0) + '%' }} /></div>
          </div>
        </section>
      </div>
    </>}
  </section>;
}
