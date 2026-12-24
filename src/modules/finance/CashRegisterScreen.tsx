import { useEffect, useState, type FormEvent } from 'react';
import { Banknote, Clock, ClipboardCheck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { request } from '../../services/admin-api';
import { useAuth } from '../../shared/auth';
import { DateField, FilterBar } from '../../shared/forms/FormControls';
import { ApiDiagnostic } from '../../shared/forms/ApiDiagnostic';
import './cash-register.css';

type CashSession = { id: string | null; riderId: string | null; riderName: string | null; status: string | null; openedAt: string | null; closedAt: string | null; openingFloat: number | null; expectedCash: number | null; countedCash: number | null; discrepancy: number | null; closingNote: string | null };
type CashList = { openCount: number; pendingCount: number; heldTotal: number; sessions: CashSession[]; riders: { id: string | null; name: string | null }[] };
type CashDetail = { session: CashSession; summary: { held: number | null; delivered: number | null; otherSale: number | null; salesCount: number | null }; transactions: { id: string | null; happenedAt: string | null; type: string | null; reason: string | null; orderId: string | null; orderCode: string | null; amount: number | null; handoverStatus: string | null; collectedAmount: number | null; changeAmount: number | null }[] };
const number = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (v: number | null) => v == null ? '—' : number.format(v);
const date = (v: string | null) => v ? v.replace('T', ' ').slice(0, 19) : '—';
const stateLabel = (v: string | null) => v === 'open' ? 'Abierta' : v === 'closed' ? 'Cerrada' : v === 'pending_approval' ? 'Pendiente de aprobación' : v || '—';
const typeLabel = (v: string | null) => ({ cash_sale: 'Venta en efectivo', other_sale: 'Otra venta', cash_in: 'Entrada', cash_out: 'Salida', opening_float: 'Fondo inicial' }[v ?? ''] || v || '—');
const handoverLabel = (v: string | null) => v === 'held' ? 'En poder del repartidor' : v === 'delivered' ? 'Entregado' : v === 'n_a' ? 'No aplica' : v || '—';
function initialFilters() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const get = (k: string) => p.find(x => x.type === k)?.value ?? '';
  const to = `${get('year')}-${get('month')}-${get('day')}`;
  return { from: new Date(Date.parse(to) - 14 * 86400000).toISOString().slice(0, 10), to, rider: '', status: '' };
}

export function CashRegisterScreen({ detail = false }: { detail?: boolean }) {
  const { session } = useAuth();
  const [params] = useSearchParams();
  const id = params.get('id') ?? '';
  const [filters, setFilters] = useState(initialFilters);
  const [submitted, setSubmitted] = useState(filters);
  const [list, setList] = useState<CashList | null>(null);
  const [record, setRecord] = useState<CashDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [operationError, setOperationError] = useState<{ sessionId: string; cause: unknown } | null>(null);
  const [capabilities, setCapabilities] = useState({ canApprove: false, canHandover: false });
  const [note, setNote] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!detail || import.meta.env.VITE_REVIEW_READONLY === 'true') return;
    let active = true;
    request<{ canApprove: boolean; canHandover: boolean }>('/finance/cash-operations/capabilities')
      .then(value => { if (active) setCapabilities(value); }).catch(() => {});
    return () => { active = false; };
  }, [detail]);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    const url = detail ? `/finance/cash-sessions/${encodeURIComponent(id)}` : `/finance/cash-sessions?${new URLSearchParams(submitted)}`;
    if (detail && !/^\d+$/.test(id)) { setLoading(false); return; }
    request<CashList | CashDetail>(url).then(data => {
      if (active) { if (detail) setRecord(data as CashDetail); else setList(data as CashList); }
    }).catch(() => { if (active) setError('No se pudo consultar la caja.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [detail, id, submitted, revision]);
  async function operate(path: string, body: Record<string, string>) {
    if (!session?.csrf || busy) return;
    setBusy(true); setError(''); setOperationError(null);
    try {
      await request(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf }, body: JSON.stringify(body) });
      setNote(''); setRevision(n => n + 1);
    } catch (cause) {
      setOperationError({ sessionId: id, cause });
      setRevision(n => n + 1);
    } finally { setBusy(false); }
  }
  function search(e: FormEvent) {
    e.preventDefault();
    if (filters.from > filters.to) { setError('Seleccione un intervalo válido.'); return; }
    setSubmitted({ ...filters });
  }
  return <main className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Repartidores</span><h1>{detail ? 'Detalle de caja'+(/^\d+$/.test(id)?' #'+id:'') : 'Caja de repartidores'}</h1></div>
      {detail && <Link className="button" to="/pantallas/cash_register_sessions">Volver a caja de repartidores</Link>}</div>
    {detail&&!/^\d+$/.test(id)&&<p role="status">Selecciona una caja desde el listado para continuar.</p>}
    {!detail && list && <section className="metrics cash-metrics" aria-label="Resumen de cajas">
      {[
        { label: 'Turnos abiertos', value: list.openCount, color: 'green', icon: Clock },
        { label: 'Pendientes de aprobar', value: list.pendingCount, color: 'orange', icon: ClipboardCheck },
        { label: 'Dinero en poder del repartidor', value: money(list.heldTotal), color: 'purple', icon: Banknote },
      ].map(({ label, value, color, icon: Icon }) => <div key={label} className={`metric ${color}`}>
        <span className="metric-icon"><Icon aria-hidden="true" /></span>
        <div className="metric-copy"><strong className="metric-value">{value}</strong><p>{label}</p></div>
      </div>)}
    </section>}
    {!detail && <FilterBar onSubmit={search}>
      <label>Repartidor <select value={filters.rider} onChange={e => setFilters({ ...filters, rider: e.target.value })}><option value="">Todos</option>
        {list?.riders.map(r => <option key={r.id} value={r.id ?? ''}>{r.name}</option>)}</select></label>
      <label>Estado <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}><option value="">Todos</option><option value="open">Abierta</option><option value="closed">Cerrada</option><option value="pending_approval">Pendiente de aprobación</option></select></label>
      <DateField label="Fecha desde" required value={filters.from} onChange={e => setFilters({ ...filters, from: e.target.value })} />
      <DateField label="Fecha hasta" required value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })} />
      <button className="button primary" type="submit">Consultar</button>
    </FilterBar>}
    {error && <p role="alert">{error}</p>}
    {detail && operationError?.sessionId === id && <p role="alert">No se pudo confirmar la operación. Consulte el estado antes de repetirla.<ApiDiagnostic cause={operationError.cause} /></p>}
    {loading && <p role="status">Cargando cajas…</p>}
    {!loading && !detail && list && <div className="admin-table-scroll panel" role="region" aria-label="Turnos de caja" tabIndex={0}><table className="admin-table"><thead><tr>
      <th>Identificador</th><th>Repartidor</th><th>Estado</th><th>Apertura</th><th>Fondo inicial</th><th>Efectivo esperado</th><th>Efectivo contado</th><th>Diferencia</th><th>Acción</th>
    </tr></thead><tbody>{list.sessions.length === 0 ? <tr><td colSpan={9}>No hay cajas en este intervalo.</td></tr> : list.sessions.map(s => <tr key={s.id}>
      <td>{s.id}</td><td>{s.riderName || (s.riderId ? `#${s.riderId}` : '—')}</td><td><span className={`status ${s.status === 'open' ? 'green' : s.status === 'pending_approval' ? 'orange' : 'purple'}`}>{stateLabel(s.status)}</span></td><td>{date(s.openedAt)}</td><td>{money(s.openingFloat)}</td>
      <td>{money(s.expectedCash)}</td><td>{money(s.countedCash)}</td><td>{money(s.discrepancy)}</td>
      <td><Link className="button small" to={`/pantallas/cash_register_session?id=${encodeURIComponent(s.id ?? '')}`}>Ver detalle</Link></td>
    </tr>)}</tbody></table></div>}
    {!loading && detail && record && <>
      <section className="metrics cash-detail-metrics" aria-label="Resumen de caja">
        {[
          ['Fondo inicial', record.session.openingFloat, 'purple'],
          ['Efectivo esperado', record.session.expectedCash, 'blue'],
          ['Dinero en poder del repartidor', record.summary.held, 'orange'],
          ['Entregado', record.summary.delivered, 'green'],
        ].map(([label, value, color]) => <div className={`metric ${color}`} key={String(label)}>
          <div className="metric-copy"><strong className="metric-value">{money(value as number | null)}</strong><p>{label}</p></div>
        </div>)}
      </section>
      <section className="panel rates-panel"><h2>{record.session.riderName || (record.session.riderId ? `#${record.session.riderId}` : 'Repartidor')}</h2>
        <p>{stateLabel(record.session.status)} · {date(record.session.openedAt)} — {date(record.session.closedAt)}</p>
        <p>Fondo inicial {money(record.session.openingFloat)} · Esperado {money(record.session.expectedCash)} · Contado {money(record.session.countedCash)} · Diferencia {money(record.session.discrepancy)}</p>
        <p>Efectivo retenido {money(record.summary.held)} · Entregado {money(record.summary.delivered)} · Otras ventas {money(record.summary.otherSale)} · Ventas {record.summary.salesCount ?? '—'}</p>
        {record.session.closingNote && <p>{record.session.closingNote}</p>}
        {capabilities.canApprove && record.session.status === 'pending_approval' && <form onSubmit={e => { e.preventDefault(); void operate(`/finance/cash-operations/${id}/approve`, { note }); }}>
          <label>Nota de aprobación <input value={note} onChange={e => setNote(e.target.value)} /></label>
          <button className="button primary" disabled={busy} type="submit">Aprobar caja</button>
        </form>}
      </section>
      <h2>Movimientos</h2>
      <div className="admin-table-scroll panel" role="region" aria-label="Movimientos de caja" tabIndex={0}><table className="admin-table"><thead><tr><th>Fecha</th><th>Tipo</th><th>Pedido</th><th>Importe</th><th>Entrega</th><th>Acción</th></tr></thead><tbody>
        {record.transactions.length === 0 ? <tr><td colSpan={6}>Sin movimientos.</td></tr> : record.transactions.map(t => <tr key={t.id}>
          <td>{date(t.happenedAt)}</td><td>{typeLabel(t.type)}{t.reason && <small> · {t.reason}</small>}</td><td>{t.orderCode || t.orderId || '—'}</td>
          <td>{money(t.amount)}{t.type === 'cash_sale' && <small> · Cobrado {money(t.collectedAmount)} · Cambio {money(t.changeAmount)}</small>}</td>
          <td>{handoverLabel(t.handoverStatus)}</td>
          <td>{capabilities.canHandover && t.type === 'cash_sale' &&
            <button className="button small" disabled={busy} onClick={() => {
              const status = t.handoverStatus === 'delivered' ? 'held' : 'delivered';
              if (window.confirm(status === 'delivered' ? '¿Marcar como entregado?' : '¿Marcar como retenido?')) {
                void operate(`/finance/cash-operations/${id}/transactions/${encodeURIComponent(t.id ?? '')}/handover`, { status });
              }
            }}>{t.handoverStatus === 'delivered' ? 'Marcar retenido' : 'Marcar entregado'}</button>}</td>
        </tr>)}</tbody></table></div>
    </>}
  </main>;
}
