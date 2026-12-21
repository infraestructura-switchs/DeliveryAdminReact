import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { FormField, Notice } from '../../shared/forms/FormControls';
import { partnersApi, type PartnerForm, type PartnerKind, type PartnerOptions, type PartnerRow } from '../../services/partners-api';
import '../../shared/forms/forms.css';
import '../rates/rates.css';

const titles: Record<PartnerKind, string> = {
  clients: 'Clientes', clientAddresses: 'Direcciones del cliente', allies: 'Aliados',
  allyAddresses: 'Direcciones de aliados', boxes: 'Cajas por aliado', boxMaster: 'Aliados y cajas', boxDetails: 'Detalle de cajas por aliado',
};
const fields: Record<PartnerKind, [string, string][]> = {
  clients: [['name','Nombre'],['email','Correo'],['ccode','Código de país'],['mobile','Móvil'],['id_doc_label','Documento de identificación'],['identification_number','Número de identificación'],['status','Estado'],['wallet','Saldo']],
  clientAddresses: [['name','Nombre'],['hno','Número'],['society','Sociedad'],['area','Área'],['pincode','Código postal'],['landmark','Referencia'],['type','Tipo'], ['city_name', 'Ciudad']],
  allies: [['name_','Nombre'],['nit','NIT'],['email','Correo'],['phone','Teléfono'],['whatapp_number','WhatsApp'],['full_address','Dirección'],['have_uniform','Uniforme'],['agreement_rate','Tarifa acordada'],['status','Estado']],
  allyAddresses: [['name','Nombre'],['hno','Número'],['society','Sociedad'],['area','Área'],['landmark','Referencia'],['pincode','Código postal'],['latitude','Latitud'],['longitude','Longitud']],
  boxes: [['ally_name','Aliado'],['box_name','Tipo de caja'],['status','Estado']],
  boxMaster: [['name_','Aliado'],['nit','NIT'],['email','Correo'],['phone','Teléfono'],['whatapp_number','WhatsApp'],['full_address','Dirección'],['have_uniform','Uniforme'],['status','Estado']],
  boxDetails: [['box_name','Tipo de caja'],['status','Estado']],
};
const value = (r: PartnerRow, key: string) => String(r[key] ?? '');
const idOf = (r: PartnerRow) => value(r, 'id');
const blank = (ally: boolean): PartnerForm => ally
  ? {name_:'',nit:'',email:'',phone:'',whatapp_number:'',address_id:'',have_uniform:'0',box_types:[],status:'Activo',agreement_rate:'',agreement_start:'',agreement_end:''}
  : {name:'',hno:'',society:'',area:'',landmark:'',pincode:'',latitude:'',longitude:''};
const formFrom = (r: PartnerRow, ally: boolean): PartnerForm => ally
  ? {name_:value(r,'name_'),nit:value(r,'nit'),email:value(r,'email'),phone:value(r,'phone'),whatapp_number:value(r,'whatapp_number'),
     address_id:value(r,'address_id'),have_uniform:value(r,'have_uniform') || '0',box_types:value(r,'box_ids').split(',').filter(Boolean),
     status:value(r,'status') || 'Activo',agreement_rate:value(r,'agreement_rate'),agreement_start:value(r,'agreement_start'),agreement_end:value(r,'agreement_end')}
  : Object.fromEntries(fields.allyAddresses.map(([k]) => [k,value(r,k)]));

export default function PartnersScreen({ kind, initialCreate = false }: { kind: PartnerKind; initialCreate?: boolean }) {
  const navigate = useNavigate();
  const readOnly = import.meta.env.VITE_REVIEW_READONLY === 'true';
  const { session } = useAuth();
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState<PartnerRow[]>([]);
  const [cities, setCities] = useState<PartnerRow[]>([]);
  const [options, setOptions] = useState<PartnerOptions>({addresses:[],boxes:[]});
  const [form, setForm] = useState<PartnerForm>(() => blank(kind === 'allies'));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<{label:string; run:() => Promise<unknown>} | null>(null);
  const [credit, setCredit] = useState<{id:string;name:string}|null>(null);
  const [amount, setAmount] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState({column:0,ascending:true});
  const [page, setPage] = useState(0);
  const editId = params.get('editar') ?? undefined;
  const editing = initialCreate || params.get('nuevo') === '1' || !!editId;
  const clientId = params.get('uid') ?? '';
  const allyId = params.get('ally_id') ?? '';
  const missingSelection=(kind==='clientAddresses'&&!/^\d+$/.test(clientId))||(kind==='boxDetails'&&!/^\d+$/.test(allyId));
  const role = session?.role;
  const canEdit = role === 1 && (kind === 'allies' || kind === 'allyAddresses') || (role === 1 || role === 4) && kind === 'clientAddresses' && !!clientId;
  const canAction = (role === 1 || role === 4) && kind === 'clients' || role === 1 && ['allies','allyAddresses','boxes','boxDetails'].includes(kind);

  async function load() {
    if (kind === 'clientAddresses') {
      if (!/^\d+$/.test(clientId)) throw new Error('id');
      return partnersApi.addresses(clientId);
    }
    if (kind === 'boxDetails') {
      if (!/^\d+$/.test(allyId)) throw new Error('id');
      return partnersApi.boxes(allyId);
    }
    return partnersApi.list(kind === 'boxMaster' ? 'allies' : kind);
  }
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setNotice(''); setSearch(''); setPage(0); setConfirm(null);
    if(missingSelection){setRows([]);setLoading(false);return ()=>{active=false;};}
    Promise.all([load(), role === 1 && kind === 'allies' ? partnersApi.options() : Promise.resolve({addresses:[],boxes:[]})])
      .then(([r,o]) => { if(active) {setRows(r);setOptions(o);} })
      .catch(() => {if(active) {setRows([]);setError('No fue posible cargar los registros.');}})
      .finally(() => {if(active)setLoading(false);});
    return () => {active = false;};
    // The two identifiers select the corresponding PHP detail route.
  }, [kind, clientId, allyId, role, missingSelection]);
  useEffect(() => {
    if (kind !== 'clientAddresses' || !editing || !canEdit) return;
    let active = true;
    partnersApi.cities().then(c => { if (active) setCities(c); })
      .catch(() => { if (active) setError('No fue posible cargar las ciudades.'); });
    return () => { active = false; };
  }, [kind, editing, canEdit]);
  useEffect(() => {
    if (editing && canEdit && !editId) setForm(kind === 'clientAddresses' ? {city_id:'',type:'Casa'} : blank(kind === 'allies'));
  }, [editing, editId, kind, canEdit]);
  useEffect(() => {
    if (!editing || !canEdit || !editId) return;
    if (kind === 'clientAddresses') {
      const row = rows.find(r => idOf(r) === editId);
      setForm(Object.fromEntries(['city_id','type','name','hno','society','area','landmark','pincode','latitude','longitude'].map(k => [k,row ? value(row,k) : k === 'type' ? 'Casa' : ''])));
    } else {const row = rows.find(r => idOf(r) === editId); if(row) setForm(formFrom(row,kind === 'allies'));}
  }, [editing, editId, rows, kind, canEdit]);
  function change(key: string, v: string | string[]) {setForm(f => ({...f,[key]:v}));}
  async function perform(run: () => Promise<unknown>, message: string) {
    setBusy(true);setError('');setNotice('');
    try {await run();setRows(await load());setConfirm(null);setNotice(message);}
    catch {setError('No fue posible completar la operación. Revisa los datos y sus dependencias.');setConfirm(null);}
    finally {setBusy(false);}
  }
  const display = (r: PartnerRow, key: string) => {
    if (key === 'have_uniform') return value(r,key) === '1' ? 'Sí' : 'No';
    if (key === 'agreement_rate') return r[key] == null || r[key] === '' ? '—' : [value(r,key),value(r,'agreement_start'),value(r,'agreement_end')].filter(Boolean).join(' · ');
    if (key === 'status' && kind === 'clients') return value(r,key) === '1' ? 'Activo' : 'Inactivo';
    return value(r,key);
  };
  const filtered = useMemo(() => {
    const key = fields[kind][sort.column]?.[0] ?? 'id';
    return rows.filter(r => !search || fields[kind].some(([k]) => value(r,k).toLocaleLowerCase().includes(search.toLocaleLowerCase())))
      .sort((a,b) => value(a,key).localeCompare(value(b,key),'es',{numeric:true}) * (sort.ascending ? 1 : -1));
  }, [rows,search,sort,kind]);
  const columns: TableColumn<PartnerRow>[] = fields[kind].map(([key,label]) => ({key,label,sortable:true,
    render:r => key === 'status' ? <span className="admin-table-status">{display(r,key)}</span> : display(r,key)}));
  function ask(label: string, run: () => Promise<unknown>) {setConfirm({label,run});}
  if (canAction || kind === 'clientAddresses' && canEdit || kind === 'boxMaster' && role === 1) columns.push({key:'actions',label:'Acciones',render:r => {
    const id = idOf(r), csrf = session?.csrf ?? '';
    return <div className="rate-actions">
      {kind === 'clients' && <>
        <Link className="button small" to={'/pantallas/address?uid='+id}>Direcciones</Link>
        {role === 1 && Number(r.user_id)>0 && <Link className="button small" to={'/pantallas/security_user?uid='+encodeURIComponent(value(r,'user_id'))}>Credenciales</Link>}
        <button className="button small" onClick={() => ask('Cambiar estado del cliente',() => partnersApi.status(id,value(r,'status') === '1' ? 0 : 1,csrf))}>Cambiar estado</button>
        <button className="button small" onClick={() => {setCredit({id,name:value(r,'name')});setAmount('');setError('');setNotice('');}}>Abonar saldo</button>
        <button className="button small" onClick={() => ask('Eliminar cliente sin vínculos ni saldo',() => partnersApi.removeClient(id,csrf))}>Eliminar</button>
      </>}
      {kind === 'clientAddresses' && canEdit && <button className="button small" onClick={() => setParams({uid:clientId,editar:id})}>Editar</button>}
      {canEdit && kind !== 'clientAddresses' && <>
        <button className="button small" onClick={() => setParams({editar:id})}>Editar</button>
        {(kind !== 'allies' || value(r,'status') === 'Activo') && <button className="button small" onClick={() => kind === 'allies'
          ? ask('Desactivar aliado',() => partnersApi.deactivate('allies',id,csrf))
          : ask('Eliminar dirección',() => partnersApi.removeAddress(id,csrf))}>{kind === 'allies' ? 'Desactivar' : 'Eliminar'}</button>}
      </>}
      {(kind === 'allies' || kind === 'boxMaster') && role === 1 && <Link className="button small" to={'/pantallas/master_detail_ally_box?ally_id='+id}>Cajas</Link>}
      {(kind === 'boxes' || kind === 'boxDetails') && <button className="button small" onClick={() => ask('Desactivar caja',() => partnersApi.deactivate('ally-boxes',id,csrf))}>Desactivar</button>}
    </div>;
  }});
  function input(key: string, type = 'text', required = false) {
    return <input type={type} step={type === 'number' ? 'any' : undefined} required={required} value={String(form[key] ?? '')} onChange={e => change(key,e.target.value)} />;
  }
  if(missingSelection)return <section className="rates-page"><h1>{titles[kind]}</h1>
    <p role="status">Selecciona {kind==='clientAddresses'?'un cliente':'un aliado'} desde el listado para continuar.</p>
    <Link className="button" to={'/pantallas/'+(kind==='clientAddresses'?'user':'ally_list')}>Volver al listado</Link>
  </section>;
  return <section className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Clientes y aliados</span><h1>{titles[kind]}</h1></div>
      {canEdit && !editing && <button className="button primary" onClick={() => setParams(kind === 'clientAddresses' ? {uid:clientId,nuevo:'1'} : {nuevo:'1'})}>Nuevo</button>}
    </div>
    {error && <Notice error>{error}</Notice>}{notice && <Notice>{notice}</Notice>}
    {editing && canEdit ? <form className="panel rates-panel" onSubmit={async e => {
      e.preventDefault(); if(!session || readOnly || busy) return;
      setBusy(true);setError('');setNotice('');
      try {
        const payload = {...form};
        if (kind === 'allies') payload.box_types = (form.box_types as string[]).map(Number);
        if(kind === 'allies') await partnersApi.ally(payload,session.csrf,editId);
        else if(kind === 'clientAddresses') await partnersApi.clientAddress(clientId,payload,session.csrf,editId);
        else await partnersApi.address(payload,session.csrf,editId);
        setRows(await load());if(initialCreate) navigate('/pantallas/ally_list'); else setParams(kind === 'clientAddresses' ? {uid:clientId} : {});setNotice('Registro guardado.');
      } catch {setError('No fue posible guardar. Revisa los datos y sus relaciones.');}
      finally {setBusy(false);}
    }}>
      <h2>{editId ? 'Editar' : 'Nuevo registro'}</h2>
      <div className="form-grid">
        {kind === 'allies' ? <>
          {([['name_','Nombre'],['nit','NIT'],['email','Correo'],['phone','Teléfono'],['whatapp_number','WhatsApp']] as const).map(([k,l]) =>
            <FormField key={k} label={l}>{input(k,k === 'email' ? 'email' : 'text',true)}</FormField>)}
          <FormField label="Dirección"><select required value={String(form.address_id ?? '')} onChange={e => change('address_id',e.target.value)}>
            <option value="">Seleccione</option>{options.addresses.map(r => <option key={idOf(r)} value={idOf(r)}>{[r.name,r.hno,r.society].filter(Boolean).join(' · ')}</option>)}
          </select></FormField>
          <FormField label="Uniforme"><select value={String(form.have_uniform ?? '0')} onChange={e => change('have_uniform',e.target.value)}><option value="1">Sí</option><option value="0">No</option></select></FormField>
          <FormField label="Estado"><select value={String(form.status ?? 'Activo')} onChange={e => change('status',e.target.value)}><option>Activo</option><option>Inactivo</option></select></FormField>
          <FormField label="Tarifa acordada">{input('agreement_rate','number')}</FormField>
          <FormField label="Inicio del acuerdo">{input('agreement_start','date')}</FormField>
          <FormField label="Fin del acuerdo">{input('agreement_end','date')}</FormField>
          <FormField label="Tipos de caja"><select multiple value={form.box_types as string[]} onChange={e => change('box_types',Array.from(e.target.selectedOptions,o => o.value))}>
            {options.boxes.map(r => <option key={idOf(r)} value={idOf(r)}>{value(r,'name')}</option>)}
          </select></FormField>
        </> : kind === 'clientAddresses' ? <>
          <FormField label="Ciudad"><select required value={String(form.city_id ?? '')} onChange={e => change('city_id',e.target.value)}>
            <option value="">Seleccione</option>{cities.map(r => <option key={idOf(r)} value={idOf(r)}>{value(r,'name')}</option>)}
          </select></FormField>
          <FormField label="Tipo"><select value={String(form.type ?? 'Casa')} onChange={e => change('type',e.target.value)}>
            {['Casa','Trabajo','Otro'].map(t => <option key={t}>{t}</option>)}
          </select></FormField>
          {fields.clientAddresses.filter(([k]) => !['type','city_name'].includes(k)).concat([['latitude','Latitud'],['longitude','Longitud']]).map(([k,l]) =>
            <FormField key={k} label={l}>{input(k,['latitude','longitude','pincode'].includes(k) ? 'number' : 'text',k === 'name' || k === 'society')}</FormField>)}
        </> : fields.allyAddresses.map(([k,l],i) => <FormField key={k} label={l}>{input(k,['latitude','longitude','pincode'].includes(k) ? 'number' : 'text',i < 3)}</FormField>)}
      </div>
      <div className="form-actions"><button type="button" className="button" onClick={() => initialCreate ? navigate('/pantallas/ally_list') : setParams(kind === 'clientAddresses' ? {uid:clientId} : {})}>Cancelar</button><button className="button primary" disabled={busy || readOnly || !!editId && !rows.some(r => idOf(r) === editId)}>Guardar</button></div>
    </form> : <div className="panel rates-panel">
      {kind === 'boxDetails' && <Link className="button" to="/pantallas/master_detail_ally_box">Volver a aliados</Link>}
      <label className="table-search">Buscar <input value={search} onChange={e => {setSearch(e.target.value);setPage(0);}} /></label>
      {loading ? <p role="status">Cargando registros…</p> : <AdminTable label={titles[kind]} rows={filtered.slice(page*20,(page+1)*20)} columns={columns} rowKey={idOf} sort={sort}
        onSort={column => {setSort(s => ({column,ascending:s.column === column ? !s.ascending : true}));setPage(0);}} empty="Sin registros." />}
      <div className="form-actions"><button className="button" disabled={page === 0} onClick={() => setPage(p => p-1)}>Anterior</button>
        <button className="button" disabled={(page+1)*20 >= filtered.length} onClick={() => setPage(p => p+1)}>Siguiente</button></div>
    </div>}
    {credit && <div className="confirm-box" role="dialog" aria-label="Abonar saldo">
      <form onSubmit={async e=>{
        e.preventDefault();if(!session||busy)return;
        setBusy(true);setError('');setNotice('');
        try {await partnersApi.credit(credit.id,amount,session.csrf);setCredit(null);setNotice('Abono registrado.');setRows(await load());}
        catch {setError('No fue posible confirmar el abono. Consulta el saldo antes de reintentar.');}
        finally {setBusy(false);}
      }}>
        <p>Abonar saldo a {credit.name}</p>
        <FormField label="Importe"><input required type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></FormField>
        <div className="form-actions"><button className="button primary" disabled={busy}>Confirmar abono</button>
          <button type="button" className="button" disabled={busy} onClick={()=>setCredit(null)}>Cancelar</button></div>
      </form>
    </div>}
    {confirm && <div className="confirm-box" role="alertdialog" aria-label="Confirmar acción"><p>{confirm.label}</p><div className="form-actions">
      <button className="button" disabled={busy} onClick={() => setConfirm(null)}>Cancelar</button>
      <button className="button primary" disabled={busy} onClick={() => void perform(confirm.run,'Operación completada.')}>Confirmar</button>
    </div></div>}
  </section>;
}
