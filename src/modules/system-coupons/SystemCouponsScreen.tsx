import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { FormField, Notice } from '../../shared/forms/FormControls';
import { systemCouponsApi, type CouponForm, type CouponRow } from '../../services/system-coupons-api';
import { ImageUploadField } from './ImageUploadField';
import '../../shared/forms/forms.css';
import '../rates/rates.css';

const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function couponCode() {
  const bytes=new Uint8Array(8);
  let code='';
  while(code.length<8) {
    crypto.getRandomValues(bytes);
    for(const b of bytes)if(b<252&&code.length<8)code+=alphabet[b%alphabet.length];
  }
  return code;
}
function blank():CouponForm {
  return {ccode:couponCode(),ctitle:'',cdate:'',cdesc:'',cvalue:'',minamt:'',cstatus:'1'};
}
function fromRow(r:CouponRow):CouponForm {
  return {ccode:r.ccode??'',ctitle:r.ctitle??'',cdate:r.cdate??'',cdesc:r.cdesc??'',
    cvalue:r.cvalue??'',minamt:String(r.minamt??''),cstatus:String(r.cstatus??'1')};
}
export default function SystemCouponsScreen() {
  const {session}=useAuth();
  const location=useLocation();
  const navigate=useNavigate();
  const formOpen=location.pathname.replace(/\/$/,'')==='/pantallas/coupon';
  const editId=new URLSearchParams(location.search).get('edit');
  const [rows,setRows]=useState<CouponRow[]>([]);
  const [form,setForm]=useState<CouponForm>(blank);
  const [image,setImage]=useState<File|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [search,setSearch]=useState('');
  const [page,setPage]=useState(0);
  const [sort,setSort]=useState<{column:number;ascending:boolean}|null>(null);
  const current=rows.find(r=>String(r.id)===editId);
  useEffect(()=>{
    let live=true;
    systemCouponsApi.list().then(r=>{if(live)setRows(r);}).catch(()=>{
      if(live)setError('No se pudieron cargar los cupones.');
    }).finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};
  },[]);
  useEffect(()=>{
    if(formOpen) {
      setImage(null);
      if(editId&&current)setForm(fromRow(current));
      else if(!editId)setForm(blank());
    }
  },[formOpen,editId,current]);
  function change(key:keyof CouponForm,value:string){setForm(f=>({...f,[key]:value}));}
  function close(){setError('');navigate('/pantallas/couponlist');}
  async function save(e:React.FormEvent) {
    e.preventDefault();
    if(!session||busy||editId&&!current||!editId&&!image)return;
    setBusy(true);setError('');setNotice('');
    try {
      if(editId)await systemCouponsApi.update(Number(editId),form,session.csrf,image);
      else if(image)await systemCouponsApi.create(form,session.csrf,image);
      setRows(await systemCouponsApi.list());
      setNotice('Cupón guardado.');
      navigate('/pantallas/couponlist');
    } catch {setError('No se pudo guardar el cupón. Revisa los datos.');}
    finally{setBusy(false);}
  }
  const columns:TableColumn<CouponRow>[]=[
    {key:'serial',label:'#',sortable:true,render:r=>r.serial},
    {key:'hasImage',label:'Imagen',render:r=>r.imageUrl?'Cargada':r.hasImage?'No disponible':'—'},
    {key:'ccode',label:'Código',sortable:true,render:r=>r.ccode??''},
    {key:'cvalue',label:'Valor',sortable:true,render:r=>r.cvalue??''},
    {key:'cdate',label:'Fecha',sortable:true,render:r=>r.cdate??''},
    {key:'minamt',label:'Monto mínimo',sortable:true,render:r=>r.minamt??''},
    {key:'actions',label:'Acciones',render:r=><button className="button small"
      onClick={()=>{setError('');setNotice('');navigate('/pantallas/coupon?edit='+encodeURIComponent(String(r.id)));}}>Editar</button>},
  ];
  const filtered=useMemo(()=>{
    const q=search.trim().toLocaleLowerCase('es');
    const result=rows.filter(r=>!q||[r.ccode,r.ctitle,r.cvalue,r.cdate,r.minamt].some(v=>String(v??'').toLocaleLowerCase('es').includes(q)));
    const keys:(keyof CouponRow)[]=['serial','hasImage','ccode','cvalue','cdate','minamt'];
    const key=sort?keys[sort.column]:undefined;
    if(key&&sort)result.sort((a,b)=>String(a[key]??'').localeCompare(String(b[key]??''),'es',{numeric:true})*(sort.ascending?1:-1));
    return result;
  },[rows,search,sort]);
  const pageIndex=Math.min(page,Math.max(0,Math.ceil(filtered.length/10)-1));
  const input=(key:keyof CouponForm,type='text',required=false)=><input type={type} required={required}
    step={type==='number'?'any':undefined} value={form[key]} onChange={e=>change(key,e.target.value)}/>;
  return <section className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Sistema</span><h1>Cupones</h1></div>
      {!formOpen&&<button className="button primary" onClick={()=>{setError('');setNotice('');navigate('/pantallas/coupon');}}>Nuevo</button>}
    </div>
    {error&&<Notice error>{error}</Notice>}{notice&&!formOpen&&<Notice>{notice}</Notice>}
    {formOpen?<form className="panel rates-panel" onSubmit={e=>void save(e)}>
      <h2>{editId?'Editar cupón':'Nuevo cupón'}</h2>
      {editId&&!loading&&!current&&<Notice error>Cupón no encontrado.</Notice>}
      <div className="form-grid">
        <FormField label="Título">{input('ctitle','text',true)}</FormField>
        <FormField label="Código">{input('ccode')}</FormField>
        {!editId&&<button className="button" type="button" onClick={()=>change('ccode',couponCode())}>Generar código</button>}
        <FormField label="Fecha">{input('cdate','date',true)}</FormField>
        <FormField label="Valor del cupón">{input('cvalue','number',true)}</FormField>
        <FormField label="Monto mínimo">{input('minamt','number',true)}</FormField>
        <FormField label="Estado"><select value={form.cstatus} onChange={e=>change('cstatus',e.target.value)}>
          <option value="1">Activo</option><option value="0">Inactivo</option></select></FormField>
        <FormField label="Descripción"><textarea value={form.cdesc} onChange={e=>change('cdesc',e.target.value)}/></FormField>
        <ImageUploadField image={image} onChange={setImage} required={!editId} existingUrl={current?.imageUrl}/>
      </div>
      {editId&&<Notice>Si no seleccionas una imagen, se conserva la existente.</Notice>}
      <div className="form-actions"><button className="button primary" disabled={busy||loading||!!editId&&!current}>Guardar</button>
        <button className="button" type="button" onClick={close}>Cancelar</button></div>
    </form>:<div className="panel rates-panel">
      <div className="rates-controls"><label>Buscar <input value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label></div>
      <AdminTable label="Cupones" rows={filtered.slice(pageIndex*10,pageIndex*10+10)} columns={columns} rowKey={r=>r.id}
        sort={sort} onSort={column=>setSort(s=>({column,ascending:s?.column===column?!s.ascending:true}))}
        empty={loading?'Cargando…':'No hay registros.'}/>
      <div className="rates-pagination"><button className="button" disabled={!pageIndex} onClick={()=>setPage(p=>p-1)}>Anterior</button>
        <span>{pageIndex+1}</span><button className="button" disabled={(pageIndex+1)*10>=filtered.length} onClick={()=>setPage(p=>p+1)}>Siguiente</button></div>
    </div>}
  </section>;
}
