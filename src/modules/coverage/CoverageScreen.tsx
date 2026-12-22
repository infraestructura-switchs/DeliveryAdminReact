import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable } from '../../shared/ui/AdminTable';
import { ConfirmAction, FormField, Notice } from '../../shared/forms/FormControls';
import { coverageApi, type CoverageForm, type CoverageKind, type CoverageOption, type CoverageRow } from '../../services/coverage-api';
import { formatAmount } from '../rates/format';
import '../../shared/forms/forms.css';
import '../rates/rates.css';

const names = {
  areas: { title: 'Áreas', target: 'Ciudad' },
  neighborhoods: { title: 'Tarifas por barrio', target: 'Barrio' },
  destinations: { title: 'Tarifas por destino', target: 'Destino' },
};
function blank(kind: CoverageKind): CoverageForm {
  return kind === 'areas'
    ? { name: '', dcharge: '', cityId: '', status: '1' }
    : { baseValue: '', additional: '', startDate: '', endDate: '', targetId: '', status: 'Activo' };
}
function fromRow(kind: CoverageKind, row: CoverageRow): CoverageForm {
  return kind === 'areas'
    ? { name: row.name ?? '', dcharge: row.dcharge ?? '', cityId: row.cityId ?? '', status: row.status ?? '1' }
    : { baseValue: row.baseValue ?? '', additional: row.additional ?? '', startDate: row.startDate ?? '',
        endDate: row.endDate ?? '', targetId: row.targetId ?? '', status: row.status ?? 'Activo' };
}
export default function CoverageScreen({ kind }: { kind: CoverageKind }) {
  const { session } = useAuth();
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState<CoverageRow[]>([]);
  const [options, setOptions] = useState<CoverageOption[]>([]);
  const [form, setForm] = useState<CoverageForm>(() => blank(kind));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleting, setDeleting] = useState<CoverageRow | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState({ column: 0, ascending: true });
  const [page, setPage] = useState(0);
  const editId = params.get('editar');
  const isNew = params.get('nuevo') === '1';
  const editing = isNew || !!editId;
  const isArea = kind === 'areas';
  const canDelete = session?.role === 1;
  const canListActions = session?.role === 1;

  async function refresh() {
    const [r, o] = await Promise.all([coverageApi.list(kind), coverageApi.options(kind)]);
    setRows(r); setOptions(o);
  }
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setNotice(''); setSearch(''); setPage(0);
    Promise.all([coverageApi.list(kind), coverageApi.options(kind)])
      .then(([r, o]) => { if (active) { setRows(r); setOptions(o); } })
      .catch(() => { if (active) setError('No fue posible cargar los registros.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind]);
  useEffect(() => {
    if (isNew) setForm(blank(kind));
    else if (editId) {
      const row = rows.find(r => r.id === editId);
      if (row) setForm(fromRow(kind, row));
    }
  }, [kind, isNew, editId, rows]);
  function change(key: string, value: string) { setForm(f => ({ ...f, [key]: value })); }
  function close() { setParams({}); setError(''); }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (editId) await coverageApi.update(kind, editId, form, session.csrf);
      else await coverageApi.create(kind, form, session.csrf);
      await refresh(); close(); setNotice('Registro guardado.');
    } catch { setError('No fue posible guardar. Revisa los datos y sus relaciones.'); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!session || !deleting) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await coverageApi.remove(kind, deleting.id, session.csrf);
      await refresh(); setDeleting(null); setNotice('Registro eliminado.');
    } catch { setError('No fue posible eliminar. El registro puede tener dependencias.'); setDeleting(null); }
    finally { setBusy(false); }
  }
  function cell(row: CoverageRow, col: number): string {
    const cells = isArea
      ? [String(row.serial), row.name ?? '', row.dcharge ?? '', row.cityName ?? '', row.status === '1' ? 'Publicado' : 'No publicado']
      : [String(row.serial), formatAmount(row.baseValue ?? null), formatAmount(row.additional ?? null), row.startDate ?? '', row.endDate ?? '', row.targetName ?? '', row.status ?? ''];
    return cells[col] ?? '';
  }
  const filtered = useMemo(() => {
    const needle = search.toLocaleLowerCase();
    return rows.filter(r => !needle || Object.values(r).some(v => String(v ?? '').toLocaleLowerCase().includes(needle)))
      .sort((a, b) => cell(a, sort.column).localeCompare(cell(b, sort.column), 'es', { numeric: true }) * (sort.ascending ? 1 : -1));
  // The displayed columns depend on the selected coverage group.
  }, [rows, search, sort, kind]);
  const headers = isArea ? ['Número de serie', 'Nombre del área', 'Costo de envío', 'Ciudad', 'Estado'] :
    ['Número de serie', 'Valor base', 'Adicional', 'Fecha de inicio', 'Fecha de fin', names[kind].target, 'Estado'];
  const columns = headers.map((label, index) => ({ key: String(index), label, sortable: true,
    render: (r: CoverageRow) => index === headers.length - 1
      ? <span className="admin-table-status">{cell(r, index)}</span> : cell(r, index) }));
  if (canListActions) columns.push({ key: 'actions', label: 'Acciones', sortable: false,
    render: (r: CoverageRow) => <div className="rate-actions">
      <button className="button small" onClick={() => setParams({ editar: r.id })}>Editar</button>
      {canDelete && <button className="button small" onClick={() => setDeleting(r)}>Eliminar</button>}
    </div> });
  const input = (key: string, type = 'text', required = true) =>
    <input type={type} step={key === 'baseValue' ? '0.01' : key === 'additional' ? '0.000001' : type === 'number' ? 'any' : undefined}
      min={key === 'endDate' ? form.startDate || undefined : ['baseValue', 'additional'].includes(key) ? '0' : undefined}
      max={key === 'baseValue' ? '99999999.99' : key === 'additional' ? '99999999999999.999999' : undefined}
      required={required}
      value={form[key] ?? ''} onChange={e => change(key, e.target.value)} />;
  const selector = (key: string) => <select required value={form[key] ?? ''} onChange={e => change(key, e.target.value)}>
    <option value="">Seleccione</option>{options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
  </select>;
  return <section className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Cobertura</span><h1>{names[kind].title}</h1></div>
      {!editing && <button className="button primary" onClick={() => setParams({ nuevo: '1' })}>Nuevo</button>}
    </div>
    {error && <Notice error>{error}</Notice>}{notice && <Notice>{notice}</Notice>}
    {editing ? <form className="panel rates-panel" onSubmit={save}>
      <h2>{editId ? 'Editar' : 'Nuevo'} {names[kind].title.toLowerCase()}</h2>
      <div className="form-grid">
        {isArea ? <>
          <FormField label="Nombre del área">{input('name')}</FormField>
          <FormField label="Costo de envío">{input('dcharge', 'number')}</FormField>
          <FormField label="Ciudad">{selector('cityId')}</FormField>
        </> : <>
          <FormField label="Valor base">{input('baseValue', 'number')}</FormField>
          <FormField label="Adicional">{input('additional', 'number', false)}</FormField>
          <FormField label="Fecha de inicio">{input('startDate', 'date')}</FormField>
          <FormField label="Fecha de fin">{input('endDate', 'date')}</FormField>
          <FormField label={names[kind].target}>{selector('targetId')}</FormField>
        </>}
        <FormField label="Estado"><select value={form.status ?? ''} onChange={e => change('status', e.target.value)}>
          {isArea ? <><option value="1">Publicado</option><option value="0">No publicado</option></> :
            <><option value="Activo">Activo</option><option value="Inactivo">Inactivo</option></>}
        </select></FormField>
      </div>
      <div className="form-actions"><button className="button primary" disabled={busy || loading || (!!editId && !rows.some(r => r.id === editId))}>Guardar</button>
        <button className="button" type="button" onClick={close}>Cancelar</button></div>
    </form> : <div className="panel rates-panel">
      <div className="rates-controls"><label>Buscar <input value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} /></label></div>
      <AdminTable label={names[kind].title} rows={filtered.slice(page * 10, page * 10 + 10)} columns={columns} rowKey={r => r.id}
        sort={sort} onSort={column => setSort(s => ({ column, ascending: s.column === column ? !s.ascending : true }))}
        empty={loading ? 'Cargando…' : 'No hay registros.'} />
      <div className="rates-pagination">
        <button className="button" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Anterior</button>
        <span>{page + 1}</span><button className="button" disabled={(page + 1) * 10 >= filtered.length} onClick={() => setPage(p => p + 1)}>Siguiente</button>
      </div>
    </div>}
    {deleting && <ConfirmAction busy={busy} onConfirm={remove} onCancel={() => setDeleting(null)}>¿Eliminar este registro?</ConfirmAction>}
  </section>;
}
