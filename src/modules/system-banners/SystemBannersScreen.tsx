import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../shared/auth';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { ConfirmAction, FormField, Notice } from '../../shared/forms/FormControls';
import { systemBannersApi, type SystemBanner, type BannerCategory } from '../../services/system-banners-api';
import { ImageUploadField } from '../system-coupons/ImageUploadField';
import '../../shared/forms/forms.css';
import '../rates/rates.css';

export default function SystemBannersScreen() {
  const {session}=useAuth();
  const location=useLocation();
  const navigate=useNavigate();
  const formOpen=location.pathname.replace(/\/$/,'')==='/pantallas/banner';
  const editId=new URLSearchParams(location.search).get('edit');
  const [rows,setRows]=useState<SystemBanner[]>([]);
  const [categories,setCategories]=useState<BannerCategory[]>([]);
  const [cid,setCid]=useState('');
  const [image,setImage]=useState<File|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [deleting,setDeleting]=useState<SystemBanner|null>(null);
  const [search,setSearch]=useState('');
  const [page,setPage]=useState(0);
  const [sort,setSort]=useState<{column:number;ascending:boolean}|null>(null);
  const current=rows.find(r=>String(r.id)===editId);
  async function refresh() {
    const [r,c]=await Promise.all([systemBannersApi.list(),systemBannersApi.categories()]);
    setRows(r);setCategories(c);
  }
  useEffect(()=>{
    let live=true;
    Promise.all([systemBannersApi.list(),systemBannersApi.categories()]).then(([r,c])=>{
      if(live){setRows(r);setCategories(c);}
    }).catch(()=>{if(live)setError('No se pudieron cargar los banners.');})
      .finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};
  },[]);
  useEffect(()=>{
    if(formOpen){setCid(current?String(current.cid):'');setImage(null);}
  },[formOpen,current]);
  function close(){setError('');navigate('/pantallas/bannerlist');}
  async function save(e:React.FormEvent) {
    e.preventDefault();if(!session||!cid||busy||editId&&!current||!editId&&!image)return;
    setBusy(true);setError('');setNotice('');
    try {
      if(editId&&current)await systemBannersApi.update(current.id,Number(cid),session.csrf,image);
      else if(image)await systemBannersApi.create(Number(cid),session.csrf,image);
      await refresh();setNotice('Banner guardado.');navigate('/pantallas/bannerlist');
    }catch{setError('No se pudo guardar el banner.');}
    finally{setBusy(false);}
  }
  async function remove() {
    if(!session||!deleting||busy)return;
    setBusy(true);setError('');setNotice('');
    try{await systemBannersApi.remove(deleting.id,session.csrf);await refresh();setDeleting(null);setNotice('Banner eliminado.');}
    catch{setDeleting(null);setError('No se pudo eliminar el banner.');}
    finally{setBusy(false);}
  }
  const categoryName=(id:number)=>categories.find(c=>c.id===id)?.catname??'—';
  const columns:TableColumn<SystemBanner>[]=[
    {key:'id',label:'#',sortable:true,render:r=>r.id},
    {key:'bimg',label:'Imagen',render:r=>r.imageUrl?'Cargada':r.bimg?'No disponible':'—'},
    {key:'cid',label:'Categoría',sortable:true,render:r=>categoryName(r.cid)},
    {key:'actions',label:'Acciones',render:r=><div className="rate-actions">
      <button className="button small" onClick={()=>{setError('');setNotice('');navigate('/pantallas/banner?edit='+encodeURIComponent(String(r.id)));}}>Editar</button>
      <button className="button small" onClick={()=>{setError('');setNotice('');setDeleting(r);}}>Eliminar</button></div>},
  ];
  const filtered=useMemo(()=>{
    const q=search.trim().toLocaleLowerCase('es');
    const name=(id:number)=>categories.find(c=>c.id===id)?.catname??'';
    const result=rows.filter(r=>!q||[r.id,name(r.cid)].some(v=>String(v).toLocaleLowerCase('es').includes(q)));
    if(sort)result.sort((a,b)=>{
      const x=sort.column===2?name(a.cid):String(a.id),y=sort.column===2?name(b.cid):String(b.id);
      return x.localeCompare(y,'es',{numeric:true})*(sort.ascending?1:-1);
    });
    return result;
  },[rows,categories,search,sort]);
  const pageIndex=Math.min(page,Math.max(0,Math.ceil(filtered.length/10)-1));
  return <section className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Sistema</span><h1>Banners</h1></div>
      {!formOpen&&<button className="button primary" onClick={()=>{setError('');setNotice('');navigate('/pantallas/banner');}}>Nuevo</button>}
    </div>
    {error&&<Notice error>{error}</Notice>}{notice&&!formOpen&&<Notice>{notice}</Notice>}
    {formOpen?<form className="panel rates-panel" onSubmit={e=>void save(e)}>
      <h2>{editId?'Editar banner':'Nuevo banner'}</h2>
      {editId&&!loading&&!current&&<Notice error>Banner no encontrado.</Notice>}
      <div className="form-grid"><FormField label="Categoría"><select required value={cid} onChange={e=>setCid(e.target.value)}>
        <option value="">Seleccione</option>{categories.map(c=><option key={c.id} value={c.id}>{c.catname}</option>)}</select></FormField>
        <ImageUploadField image={image} onChange={setImage} required={!editId} existingUrl={current?.imageUrl}/></div>
      {editId&&<Notice>Si no seleccionas una imagen, se conserva la existente.</Notice>}
      <div className="form-actions"><button className="button primary" disabled={busy||loading||!!editId&&!current}>Guardar</button>
        <button className="button" type="button" onClick={close}>Volver</button></div>
    </form>:<div className="panel rates-panel">
      <div className="rates-controls"><label>Buscar <input value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label></div>
      <AdminTable label="Banners" rows={filtered.slice(pageIndex*10,pageIndex*10+10)} columns={columns} rowKey={r=>r.id}
        sort={sort} onSort={column=>setSort(s=>({column,ascending:s?.column===column?!s.ascending:true}))}
        empty={loading?'Cargando…':'No hay registros.'}/>
      <div className="rates-pagination"><button className="button" disabled={!pageIndex} onClick={()=>setPage(p=>p-1)}>Anterior</button>
        <span>{pageIndex+1}</span><button className="button" disabled={(pageIndex+1)*10>=filtered.length} onClick={()=>setPage(p=>p+1)}>Siguiente</button></div>
    </div>}
    {deleting&&<ConfirmAction busy={busy} onConfirm={()=>void remove()} onCancel={()=>setDeleting(null)}>¿Eliminar este banner?</ConfirmAction>}
  </section>;
}
