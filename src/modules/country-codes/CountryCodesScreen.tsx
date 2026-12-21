import { useEffect,useMemo,useState } from 'react';
import { useLocation,useNavigate } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable,type TableColumn } from '../../shared/ui/AdminTable';
import { ConfirmAction,FormField,Notice } from '../../shared/forms/FormControls';
import { countryCodesApi,type CountryCodeForm,type CountryCodeRow } from '../../services/country-codes-api';
import '../../shared/forms/forms.css';
import '../rates/rates.css';

const blank=():CountryCodeForm=>({ccode:'',status:''});
const active=(value:number|string)=>String(value)==='1';
export default function CountryCodesScreen(){
  const {session}=useAuth(),location=useLocation(),navigate=useNavigate();
  const editing=location.pathname==='/pantallas/code',editId=new URLSearchParams(location.search).get('edit');
  const [rows,setRows]=useState<CountryCodeRow[]>([]),[form,setForm]=useState<CountryCodeForm>(blank);
  const [search,setSearch]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [sort,setSort]=useState<{column:number;ascending:boolean}|null>(null);
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  const [confirm,setConfirm]=useState<CountryCodeRow|null>(null);
  const current=rows.find(row=>String(row.id)===editId);
  async function load(){const result=await countryCodesApi.list();setRows(result.map((row,index)=>({...row,serial:index+1})));}
  useEffect(()=>{let live=true;countryCodesApi.list().then(result=>{if(live)setRows(result.map((row,index)=>({...row,serial:index+1})));})
    .catch(()=>{if(live)setError('No se pudieron cargar los códigos de país.');}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};},[]);
  useEffect(()=>{if(!editing)return;setForm(current?{ccode:current.ccode,status:String(current.status)}:blank());},[editing,editId,current]);
  function close(){setError('');setNotice('');navigate('/pantallas/clist');}
  async function save(event:React.FormEvent){event.preventDefault();if(!session||busy||editId&&!current)return;
    setBusy(true);setError('');setNotice('');try{
      if(editId)await countryCodesApi.update(Number(editId),form,session.csrf);else await countryCodesApi.create(form,session.csrf);
      await load();if(editId)navigate('/pantallas/clist');else setNotice('Código de país guardado.');
    }catch{setError('No se pudo guardar el código de país. Revisa los campos.');}finally{setBusy(false);}}
  async function remove(){if(!confirm||!session)return;setBusy(true);setError('');setNotice('');
    try{await countryCodesApi.remove(confirm.id,session.csrf);setConfirm(null);await load();}
    catch{setError('No se pudo eliminar el código de país.');setConfirm(null);}finally{setBusy(false);}}
  const filtered=useMemo(()=>{const query=search.trim().toLocaleLowerCase('es');const result=rows.filter(row=>!query||
    [row.serial,row.ccode,active(row.status)?'activo':'inactivo'].some(value=>String(value).toLocaleLowerCase('es').includes(query)));
    if(sort){const key=(['serial','ccode','status'] as const)[sort.column];if(key)result.sort((a,b)=>String(a[key]).localeCompare(String(b[key]),'es',{numeric:true})*(sort.ascending?1:-1));}
    return result;},[rows,search,sort]);
  const columns:TableColumn<CountryCodeRow>[]=[
    {key:'serial',label:'#',sortable:true,render:row=>row.serial},
    {key:'ccode',label:'Código de país',sortable:true,render:row=>row.ccode},
    {key:'status',label:'Estado',sortable:true,render:row=><span className="admin-table-status">{active(row.status)?'Activo':'Inactivo'}</span>},
    {key:'actions',label:'Acciones',render:row=><div className="rate-actions">
      <button className="button small" onClick={()=>{setError('');setNotice('');navigate('/pantallas/code?edit='+encodeURIComponent(String(row.id)));}}>Editar</button>
      <button className="button small danger" disabled={busy} onClick={()=>setConfirm(row)}>Eliminar</button>
    </div>},
  ];
  return <section className="rates-page"><div className="dashboard-head"><div><span className="eyebrow">Configuración</span><h1>{editing?(editId?'Editar código de país':'Nuevo código de país'):'Códigos de país'}</h1></div>
    {!editing&&<button className="button primary" onClick={()=>{setError('');setNotice('');navigate('/pantallas/code');}}>Nuevo</button>}</div>
    {error&&<Notice error>{error}</Notice>}{notice&&<Notice>{notice}</Notice>}
    {editing?<form className="panel rates-panel" onSubmit={event=>void save(event)}>
      {editId&&!loading&&!current&&<Notice error>Código de país no encontrado.</Notice>}
      <div className="form-grid"><FormField label="Código de país"><input type="text" required value={form.ccode} onChange={event=>setForm(value=>({...value,ccode:event.target.value}))}/></FormField>
        <FormField label="Estado"><select required value={form.status} onChange={event=>setForm(value=>({...value,status:event.target.value}))}>
          <option value="">Seleccione</option><option value="1">Activo</option><option value="0">Inactivo</option></select></FormField></div>
      <div className="form-actions"><button className="button primary" disabled={busy||loading||!!editId&&!current}>Guardar</button>
        <button className="button" type="button" onClick={close}>Cancelar</button></div>
    </form>:<div className="panel rates-panel"><div className="rates-controls"><label>Buscar <input value={search} onChange={event=>setSearch(event.target.value)}/></label></div>
      <AdminTable label="Códigos de país" rows={filtered} columns={columns} rowKey={row=>row.id} sort={sort}
        onSort={column=>setSort(state=>({column,ascending:state?.column===column?!state.ascending:true}))}
        empty={loading?'Cargando…':'No hay registros.'}/></div>}
    {confirm&&<ConfirmAction busy={busy} onCancel={()=>setConfirm(null)} onConfirm={()=>void remove()}>¿Eliminar el código {confirm.ccode}?</ConfirmAction>}
  </section>;
}
