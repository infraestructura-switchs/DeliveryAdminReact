import { useEffect, useState, type FormEvent } from 'react';
import { request } from '../../services/admin-api';
import { DateField, FilterBar } from '../../shared/forms/FormControls';

type CommissionItem = { createdAt: string; orderId: string | null; orderCode: string | null; riderName: string | null; paymentMethod: string; amount: number };
type CommissionReport = { items: CommissionItem[]; total: number; byMethod: { method: string; amount: number }[] };
const money = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function initialRange() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  const to = `${part('year')}-${part('month')}-${part('day')}`;
  const from = new Date(Date.parse(to) - 14 * 86400000).toISOString().slice(0, 10);
  return { from, to };
}

export function CommissionReportScreen() {
  const [range, setRange] = useState(initialRange);
  const [submitted, setSubmitted] = useState(range);
  const [data, setData] = useState<CommissionReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    const query = new URLSearchParams(submitted);
    request<CommissionReport>(`/finance/commission-report?${query}`)
      .then(result => { if (active) setData(result); })
      .catch(() => { if (active) { setData(null); setError('No se pudo cargar el informe.'); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [submitted]);
  function search(event: FormEvent) {
    event.preventDefault();
    if (range.from > range.to) { setError('La fecha inicial debe preceder a la final.'); return; }
    setSubmitted({ ...range });
  }
  return <main className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Finanzas</span><h1>Informe de comisiones</h1></div></div>
    <FilterBar onSubmit={search}>
      <DateField label="Desde" required value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} />
      <DateField label="Hasta" required value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} />
      <button className="button primary" type="submit">Consultar</button>
    </FilterBar>
    {error && <p role="alert">{error}</p>}
    {loading && <p role="status">Cargando informe…</p>}
    {data && !loading && <>
      <section className="panel rates-panel"><h2>Comisión administrativa</h2><p>{money.format(data.total)}</p>
        <ul>{data.byMethod.map(row => <li key={row.method}>{row.method || 'Sin método'} · {money.format(row.amount)}</li>)}</ul>
      </section>
      <div className="admin-table-scroll panel"><table className="admin-table"><thead><tr>
        <th>Fecha</th><th>Pedido</th><th>Repartidor</th><th>Método de cobro</th><th>Comisión administrativa</th>
      </tr></thead><tbody>{data.items.length === 0
        ? <tr><td colSpan={5}>No hay movimientos en este intervalo.</td></tr>
        : data.items.map((row, i) => <tr key={`${row.orderId ?? 'order'}-${row.createdAt}-${i}`}>
          <td>{row.createdAt.replace('T', ' ').slice(0, 19)}</td><td>{row.orderCode || row.orderId || '—'}</td>
          <td>{row.riderName || '—'}</td><td>{row.paymentMethod || '—'}</td><td>{money.format(row.amount)}</td>
        </tr>)}</tbody></table></div>
    </>}
  </main>;
}
