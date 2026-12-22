import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { ConfirmAction, FormField, Notice } from '../../shared/forms/FormControls';
import { operationsApi, type City, type Rate, type RateForm } from '../../services/operations-api';
import '../../shared/forms/forms.css';
import './rates.css';
import { displayCells, formatAmount } from './format';

const blank: RateForm = { baseValue: '', additional: '', startDate: '', endDate: '', cityId: '', status: 'Activo' };
function fromRate(r: Rate): RateForm {
  return { baseValue: r.baseValue ?? '', additional: r.additional ?? '', startDate: r.startDate ?? '',
    endDate: r.endDate ?? '', cityId: r.cityId ?? '', status: r.status === 'Inactivo' ? 'Inactivo' : 'Activo' };
}
function money(value: string | null) { return formatAmount(value); }

export default function CityRates() {
  const { session } = useAuth();
  const [params, setParams] = useSearchParams();
  const editing = params.get('editar');
  const creating = params.get('nuevo') === '1';
  const formOpen = creating || editing !== null;
  const [rows, setRows] = useState<Rate[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState<RateForm>(blank);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Rate | null>(null);
  const [search, setSearch] = useState('');
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ column: number; ascending: boolean } | null>(null);
  useEffect(() => {
    let live = true;
    setState('loading'); setError('');
    operationsApi.rates().then(rates => {
      if (live) { setRows(rates); setState('ready'); }
    }).catch(() => { if (live) setState('error'); });
    return () => { live = false; };
  }, [attempt]);
  useEffect(() => {
    if (!formOpen) return;
    let live = true;
    operationsApi.cities().then(options => { if (live) setCities(options); })
      .catch(() => { if (live) setError('No se pudieron cargar las ciudades.'); });
    return () => { live = false; };
  }, [formOpen, attempt]);
  useEffect(() => {
    setError(''); setDeleting(null);
    if (creating) setForm(blank);
    else if (editing && state === 'ready') {
      const row = rows.find(r => r.id === editing);
      if (row) setForm(fromRate(row));
      else setError('Tarifa no encontrada.');
    }
  }, [creating, editing, rows, state]);
  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase('es');
    const result = rows.filter(r => !needle || [r.serial, r.baseValue, r.additional, r.startDate, r.endDate, r.city, r.status]
      .some(v => String(v ?? '').toLocaleLowerCase('es').includes(needle)));
    if (sort) {
      const keys: (keyof Rate)[] = ['serial', 'baseValue', 'additional', 'startDate', 'endDate', 'city', 'status'];
      const key = keys[sort.column];
      if (key) result.sort((a, b) => String(a[key] ?? '').localeCompare(String(b[key] ?? ''), 'es', { numeric: true }) * (sort.ascending ? 1 : -1));
    }
    return result;
  }, [rows, search, sort]);
  const lastPage = Math.max(0, Math.ceil(filtered.length / size) - 1);
  const current = Math.min(page, lastPage);
  const columns: TableColumn<Rate>[] = [
    { key: 'serial', label: '#', render: r => r.serial, sortable: true },
    { key: 'base', label: 'Valor base', render: r => money(r.baseValue), sortable: true },
    { key: 'additional', label: 'Adicional', render: r => money(r.additional), sortable: true },
    { key: 'start', label: 'Fecha inicio', render: r => r.startDate ?? '', sortable: true },
    { key: 'end', label: 'Fecha fin', render: r => r.endDate ?? '', sortable: true },
    { key: 'city', label: 'Ciudad', render: r => r.city ?? '', sortable: true },
    { key: 'status', label: 'Estado', render: r => <span className="admin-table-status" data-state={r.published ? 'published' : 'unpublished'}>{displayCells(r)[6]}</span>, sortable: true },
  ];
  if (session?.role === 1) columns.push({ key: 'actions', label: 'Acciones', render: r => <div className="rate-actions">
    <button className="button small" onClick={() => setParams({ editar: r.id })}>Editar</button>
    <button className="button small" onClick={() => { setError(''); setDeleting(r); }}>Eliminar</button>
  </div> });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!session || busy) return;
    if (editing && !rows.some(r => r.id === editing)) { setError('Tarifa no encontrada.'); return; }
    setBusy(true); setError('');
    try {
      if (editing) await operationsApi.update(editing, form, session.csrf);
      else await operationsApi.create(form, session.csrf);
      setParams({}); setAttempt(n => n + 1);
    } catch { setError('No se pudo guardar. Revisa los datos e inténtalo de nuevo.'); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!session || !deleting || busy) return;
    setBusy(true); setError('');
    try { await operationsApi.remove(deleting.id, session.csrf); setDeleting(null); setAttempt(n => n + 1); }
    catch { setError('No se pudo eliminar la tarifa.'); }
    finally { setBusy(false); }
  }
  const change = (key: keyof RateForm, value: string) => setForm(old => ({ ...old, [key]: value }));
  return <section className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Administración</span><h1>Tarifas por ciudad</h1></div>
      {!formOpen && (session?.role === 1 || session?.role === 3) && <button className="button primary" onClick={() => setParams({ nuevo: '1' })}>Nueva tarifa</button>}
    </div>
    {state === 'loading' && <Notice>Cargando tarifas…</Notice>}
    {state === 'error' && <><Notice error>No se pudieron cargar las tarifas.</Notice><button className="button" onClick={() => setAttempt(n => n + 1)}>Reintentar</button></>}
    {state === 'ready' && formOpen && <form className="panel rates-panel" onSubmit={save}>
      <h2>{editing ? 'Editar tarifa por ciudad' : 'Nueva tarifa por ciudad'}</h2>
      <div className="form-grid">
        <FormField label="Valor base"><input type="number" min="0" max="99999999.99" step="0.01" required value={form.baseValue} onChange={e => change('baseValue', e.target.value)} /></FormField>
        <FormField label="Adicional"><input type="number" min="0" max="99999999999999.999999" step="0.000001" value={form.additional} onChange={e => change('additional', e.target.value)} /></FormField>
        <FormField label="Fecha inicio"><input type="date" required value={form.startDate} onChange={e => change('startDate', e.target.value)} /></FormField>
        <FormField label="Fecha fin"><input type="date" min={form.startDate || undefined} required value={form.endDate} onChange={e => change('endDate', e.target.value)} /></FormField>
        <FormField label="Ciudad"><select required value={form.cityId} onChange={e => change('cityId', e.target.value)}>
          <option value="">Seleccionar ciudad</option>{cities.map(c => <option key={c.id} value={c.id}>{c.city_name}</option>)}
        </select></FormField>
        <FormField label="Estado"><select value={form.status} onChange={e => change('status', e.target.value)}>
          <option>Activo</option><option>Inactivo</option></select></FormField>
      </div>
      {error && <Notice error>{error}</Notice>}
      <div className="form-actions"><button className="button primary" disabled={busy}>Guardar</button>
        <button type="button" className="button" onClick={() => setParams({})} disabled={busy}>Cancelar</button></div>
    </form>}
    {state === 'ready' && !formOpen && <div className="panel rates-panel">
      <div className="rates-controls"><label>Buscar <input type="search" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} /></label>
        <label>Filas <select aria-label="Cantidad de filas" value={size} onChange={e => { setSize(Number(e.target.value)); setPage(0); }}><option>10</option><option>25</option><option>50</option></select></label></div>
      <AdminTable label="Tarifas por ciudad" rows={filtered.slice(current * size, (current + 1) * size)}
        columns={columns} rowKey={r => r.id} sort={sort} onSort={column => setSort(old => ({ column, ascending: old?.column === column ? !old.ascending : true }))} empty="No hay registros disponibles." />
      <div className="rates-pagination"><button className="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Anterior</button>
        <span>{current + 1} / {lastPage + 1}</span><button className="button" disabled={current >= lastPage} onClick={() => setPage(current + 1)}>Siguiente</button></div>
      {deleting && <ConfirmAction busy={busy} onCancel={() => setDeleting(null)} onConfirm={() => void remove()}>¿Eliminar esta tarifa por ciudad?</ConfirmAction>}
      {error && <Notice error>{error}</Notice>}
    </div>}
  </section>;
}
