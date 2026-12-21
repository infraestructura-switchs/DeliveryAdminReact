import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { FormField, Notice } from '../../shared/forms/FormControls';
import { deliveryBoxesApi, type DeliveryBox, type DeliveryBoxInput, type DeliveryBoxOption, type DeliveryBoxType } from '../../services/delivery-boxes-api';
import {Package} from 'lucide-react';
import {reviewReadOnly} from '../../shared/review-mode';
import {ImageUploadField} from '../system-coupons/ImageUploadField';
import '../../shared/forms/forms.css';
import '../rates/rates.css';
import './delivery-box-types.css';

type Kind = 'types' | 'boxes';
const blankBox = (): DeliveryBoxInput => ({ length: '', height: '', cold_load: 'No', delivery_box_type: '' });
function TypeImage({url,name}:{url?:string|null;name:string}) {
  const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
  const [failed,setFailed]=useState(false);
  if(!url||failed)return <span className="box-type-placeholder" aria-label="Sin imagen"><Package size={22}/></span>;
  return <>
    <button ref={trigger} type="button" className="box-type-thumb" aria-label={'Ampliar imagen de '+name}
      onClick={()=>dialog.current?.showModal()}><img src={url} alt="" onError={()=>setFailed(true)}/></button>
    <dialog ref={dialog} className="panel box-type-dialog" onClose={()=>trigger.current?.focus()}>
      <h2>{name}</h2><img src={url} alt={'Imagen de '+name}/>
      <button type="button" className="button" onClick={()=>dialog.current?.close()}>Cerrar</button>
    </dialog>
  </>;
}

export default function DeliveryBoxesScreen({ kind, formRoute = false }: { kind: Kind; formRoute?: boolean }) {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [types, setTypes] = useState<DeliveryBoxType[]>([]);
  const [boxes, setBoxes] = useState<DeliveryBox[]>([]);
  const [options, setOptions] = useState<DeliveryBoxOption[]>([]);
  const [name, setName] = useState('');
  const [typeStatus,setTypeStatus]=useState<'Activo'|'Inactivo'>('Activo');
  const [removeImage,setRemoveImage]=useState(false);
  const [uploadKey,setUploadKey]=useState(0);
  const initialized=useRef<string|null>(null);
  const [ready,setReady]=useState(false);
  const [form, setForm] = useState<DeliveryBoxInput>(blankBox);
  const [file, setFile] = useState<File | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState({ column: 0, ascending: true });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<{ id: number; label: string } | null>(null);
  const editId = params.get('edit');
  const title = kind === 'types' ? 'Tipos de caja' : 'Cajas';
  const listPath = kind === 'types' ? '/pantallas/delivery_box_type_list' : '/pantallas/delivery_box_list';

  async function load() {
    if (kind === 'types') setTypes(await deliveryBoxesApi.types());
    else {
      const [rows, typeOptions] = await Promise.all([deliveryBoxesApi.boxes(), deliveryBoxesApi.typeOptions()]);
      setBoxes(rows); setOptions(typeOptions);
    }
  }
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setSearch(''); setConfirm(null);
    const request = kind === 'types' ? deliveryBoxesApi.types() : Promise.all([deliveryBoxesApi.boxes(), deliveryBoxesApi.typeOptions()]);
    request.then(result => {
      if (!active) return;
      if (kind === 'types') setTypes(result as DeliveryBoxType[]);
      else { const [rows, typeOptions] = result as [DeliveryBox[], DeliveryBoxOption[]]; setBoxes(rows); setOptions(typeOptions); }
    }).catch(() => { if (active) setError('No fue posible cargar los registros.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind, formRoute]);

  useEffect(() => {
    if (!formRoute) {initialized.current=null;setReady(false);return;}
    const key=kind+':'+(editId??'new');
    if(initialized.current===key)return;
    const record = kind === 'types' ? types.find(row => String(row.id) === editId) : boxes.find(row => String(row.id) === editId);
    if(editId&&!record){setReady(false);return;}
    initialized.current=key;setReady(true);
    setFile(null); setName(''); setTypeStatus('Activo');setRemoveImage(false);setUploadKey(k=>k+1);setForm(blankBox()); setError(''); setNotice('');
    if (!record) return;
    if (kind === 'types') {setName((record as DeliveryBoxType).name);setTypeStatus(record.status==='Inactivo'?'Inactivo':'Activo');}
    else {
      const row = record as DeliveryBox;
      setForm({ length: String(row.length), height: String(row.height), cold_load: row.cold_load === 'Sí' ? 'Sí' : 'No', delivery_box_type: String(row.delivery_box_type) });
    }
  }, [formRoute, editId, kind, types, boxes]);

  const typeRows = useMemo(() => types.filter(row => !search || row.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
    .sort((a, b) => String([a.id, '', a.name, a.status][sort.column] ?? a.id).localeCompare(String([b.id, '', b.name, b.status][sort.column] ?? b.id), 'es', { numeric: true }) * (sort.ascending ? 1 : -1)), [types, search, sort]);
  const boxRows = useMemo(() => boxes.filter(row => [row.length, row.height, row.cold_load, row.box_type_name ?? '']
    .some(value => String(value).toLocaleLowerCase().includes(search.toLocaleLowerCase())))
    .sort((a, b) => String([a.id, a.length, a.height, a.cold_load, a.box_type_name ?? '', a.status][sort.column] ?? a.id)
      .localeCompare(String([b.id, b.length, b.height, b.cold_load, b.box_type_name ?? '', b.status][sort.column] ?? b.id), 'es', { numeric: true }) * (sort.ascending ? 1 : -1)), [boxes, search, sort]);

  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!session||reviewReadOnly||!ready) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (kind === 'types') {
        await deliveryBoxesApi.saveType({name,status:typeStatus,removeImage},file,session.csrf,editId?Number(editId):undefined);
      } else await deliveryBoxesApi.saveBox(form, file, session.csrf, editId ? Number(editId) : undefined);
      navigate(listPath, { replace: true });
    } catch { setError('No fue posible guardar. Revisa los campos y sus relaciones.'); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!confirm || !session) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (kind === 'types') await deliveryBoxesApi.removeType(confirm.id, session.csrf);
      else await deliveryBoxesApi.removeBox(confirm.id, session.csrf);
      setConfirm(null); await load(); setNotice('Registro eliminado.');
    } catch { setConfirm(null); setError('No fue posible eliminar el registro.'); }
    finally { setBusy(false); }
  }

  const typeColumns: TableColumn<DeliveryBoxType>[] = [
    { key: 'id', label: 'N.º', render: row => row.id },
    { key: 'image', label: 'Imagen', render: row => <TypeImage url={row.imageUrl} name={row.name}/> },
    { key: 'name', label: 'Tipo de caja', sortable: true, render: row => row.name },
    { key: 'status', label: 'Estado', render: row => <span className="admin-table-status">{row.status}</span> },
    { key: 'actions', label: 'Acciones', render: row => <div className="rate-actions">
      <Link className="button small" to={'/pantallas/add_delivery_box_type?edit=' + row.id}>Editar</Link>
      {!reviewReadOnly&&<button className="button small" onClick={() => setConfirm({ id: row.id, label: `tipo de caja ${row.name}` })}>Eliminar</button>}
    </div> },
  ];
  const boxColumns: TableColumn<DeliveryBox>[] = [
    { key: 'id', label: 'N.º', render: row => row.id },
    { key: 'length', label: 'Largo', sortable: true, render: row => row.length },
    { key: 'height', label: 'Alto', sortable: true, render: row => row.height },
    { key: 'cold_load', label: 'Carga fría', render: row => row.cold_load },
    { key: 'box_type_name', label: 'Tipo de caja', render: row => row.box_type_name ?? '' },
    { key: 'imageUrl', label: 'Imagen', render: row => row.imageUrl ? <img src={row.imageUrl} alt="Imagen de caja" width="75" height="75" loading="lazy" /> : '' },
    { key: 'status', label: 'Estado', render: row => <span className="admin-table-status">{row.status}</span> },
    { key: 'actions', label: 'Acciones', render: row => <div className="rate-actions">
      <Link className="button small" to={'/pantallas/add_delivery_box?edit=' + row.id}>Editar</Link>
      <button className="button small" onClick={() => setConfirm({ id: row.id, label: `caja ${row.id}` })}>Eliminar</button>
    </div> },
  ];

  return <section className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Aliados y cajas</span><h1>{formRoute ? kind==='types'?(editId?'Editar tipo de caja':'Nuevo tipo de caja'):`${editId ? 'Editar' : 'Nuevo'} · ${title.toLocaleLowerCase()}` : title}</h1></div>
      {!formRoute && kind === 'types' && <Link className="button primary" to="/pantallas/add_delivery_box_type">Nuevo tipo</Link>}
    </div>
    {error && <Notice error>{error}</Notice>}{notice && <Notice>{notice}</Notice>}
    {formRoute ? <form className="panel rates-panel" onSubmit={event => void save(event)}>
      {kind === 'types' ? <div className="form-grid box-type-form-grid">
        <FormField label="Nombre del tipo"><input required maxLength={500} value={name} onChange={event => setName(event.target.value)} /></FormField>
        <FormField label="Estado"><select value={typeStatus} onChange={e=>setTypeStatus(e.target.value as 'Activo'|'Inactivo')}>
          <option>Activo</option><option>Inactivo</option></select></FormField>
        <div className="box-type-upload" key={uploadKey}>
          <ImageUploadField image={file} required={false} accept="image/png,image/jpeg,image/webp" label="Imagen principal (opcional)"
            existingUrl={removeImage?null:types.find(t=>String(t.id)===editId)?.imageUrl}
            onChange={f=>{if(f&&(!/\.(png|jpe?g|webp)$/i.test(f.name)||f.size>5*1024*1024)){
              setError('Selecciona una imagen PNG, JPG o WebP de hasta 5 MB.');setFile(null);setUploadKey(k=>k+1);return;
            }setError('');setFile(f);if(f)setRemoveImage(false);}}/>
          {editId&&types.find(t=>String(t.id)===editId)?.imageUrl&&!removeImage&&!file&&
            <button type="button" className="button" onClick={()=>{setRemoveImage(true);setFile(null);setUploadKey(k=>k+1);}}>Retirar imagen</button>}
          {(file||removeImage)&&<button type="button" className="button" onClick={()=>{setFile(null);setRemoveImage(false);setUploadKey(k=>k+1);}}>{editId?'Restaurar imagen anterior':'Quitar selección'}</button>}
        </div>
      </div> : <>
        <div className="form-grid">
          <FormField label="Largo"><input required type="number" step="1" value={form.length} onChange={event => setForm(old => ({ ...old, length: event.target.value }))} /></FormField>
          <FormField label="Alto"><input required type="number" step="1" value={form.height} onChange={event => setForm(old => ({ ...old, height: event.target.value }))} /></FormField>
          <FormField label="Carga fría"><select required value={form.cold_load} onChange={event => setForm(old => ({ ...old, cold_load: event.target.value as 'Sí' | 'No' }))}><option value="Sí">Sí</option><option value="No">No</option></select></FormField>
          <FormField label="Tipo de caja"><select required value={form.delivery_box_type} onChange={event => setForm(old => ({ ...old, delivery_box_type: event.target.value }))}>
            <option value="">Seleccione</option>{options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select></FormField>
          <FormField label="Imagen de caja"><input type="file" accept="image/jpeg,image/png,image/gif" required={!editId} onChange={event => setFile(event.target.files?.[0] ?? null)} /></FormField>
        </div>
        {editId && boxes.find(row => String(row.id) === editId)?.imageUrl && <img src={boxes.find(row => String(row.id) === editId)?.imageUrl ?? undefined} alt="Imagen de caja actual" width="100" height="100" />}
      </>}
      <div className="form-actions"><Link className="button" to={listPath}>Cancelar</Link><button className="button primary" disabled={busy||reviewReadOnly||!ready}>Guardar</button></div>
    </form> : <div className="panel rates-panel">
      {loading ? <p role="status">Cargando…</p> : <>
        <label className="table-search">Buscar <input value={search} onChange={event => setSearch(event.target.value)} /></label>
        {kind === 'types' ? <AdminTable<DeliveryBoxType> label={title} rows={typeRows} columns={typeColumns} rowKey={row => row.id}
          sort={{ column: sort.column, ascending: sort.ascending }} onSort={column => setSort(old => ({ column, ascending: old.column === column ? !old.ascending : true }))} empty="Sin registros." /> :
          <AdminTable<DeliveryBox> label={title} rows={boxRows} columns={boxColumns} rowKey={row => row.id}
            sort={{ column: sort.column, ascending: sort.ascending }} onSort={column => setSort(old => ({ column, ascending: old.column === column ? !old.ascending : true }))} empty="Sin registros." />}
      </>}
    </div>}
    {confirm && <div className="confirm-box" role="alertdialog" aria-label="Confirmar eliminación">
      <p>¿Eliminar {confirm.label}?</p><div className="form-actions"><button className="button" disabled={busy} onClick={() => setConfirm(null)}>Cancelar</button>
        <button className="button primary" disabled={busy} onClick={() => void remove()}>Confirmar</button></div>
    </div>}
  </section>;
}
