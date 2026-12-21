import '../rates/rates.css';
import { ImageOff } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../shared/auth';
import { systemTemplatesApi, type SystemTemplate, type TemplateInput } from './system-templates-api';

const empty: TemplateInput = { title: '', message: '' };
const localImageUrl = (url?: string | null) =>
  url && /^\/api\/system-media\/template\/[0-9a-f-]{36}\.(?:png|jpg|gif)$/.test(url) ? url : null;
function TemplateImage({url}:{url:string}){
  const [failed,setFailed]=useState(false);
  return failed?<span className="template-image-empty"><ImageOff size={22}/> Archivo no disponible</span>:<img className="template-thumbnail" src={url} alt="Imagen adjunta"
    onError={()=>setFailed(true)}/>;
}

export default function SystemTemplatesScreen() {
  const { session } = useAuth();
  const [rows, setRows] = useState<SystemTemplate[]>([]);
  const [form, setForm] = useState<TemplateInput>(empty);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search,setSearch]=useState('');
  const [size,setSize]=useState(10);
  const [page,setPage]=useState(0);
  const readOnly=import.meta.env.VITE_REVIEW_READONLY==='true';
  const filtered=rows.filter(row=>(row.title+' '+row.message).toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es')));
  const currentPage=Math.min(page,Math.max(0,Math.ceil(filtered.length/size)-1));
  const existingImage = typeof editing === 'number' ? localImageUrl(rows.find(row => row.id === editing)?.imageUrl) : null;

  const reload = useCallback(async () => {
    setLoading(true);
    try { setRows(await systemTemplatesApi.list()); }
    catch { setError('No se pudieron cargar las plantillas.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function selectImage(file: File | null) {
    setImage(file);
    setPreview(file ? URL.createObjectURL(file) : null);
  }

  function open(id: number | 'new', row?: SystemTemplate) {
    setError('');
    selectImage(null);
    setFileInputKey(key => key + 1);
    setForm(row ? { title: row.title, message: row.message } : empty);
    setEditing(id);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session?.csrf || editing === null || busy || readOnly) return;
    setBusy(true);
    setError('');
    try {
      if (editing === 'new') await systemTemplatesApi.create(form, session.csrf, image);
      else await systemTemplatesApi.update(editing, form, session.csrf, image);
      selectImage(null);
      setEditing(null);
      await reload();
    } catch { setError('No se pudo guardar la plantilla.'); }
    finally { setBusy(false); }
  }

  async function remove(id: number) {
    if (!session?.csrf || busy || readOnly || !window.confirm('¿Eliminar esta plantilla?')) return;
    setBusy(true);
    setError('');
    try {
      await systemTemplatesApi.remove(id, session.csrf);
      if (editing === id) setEditing(null);
      await reload();
    } catch { setError('No se pudo eliminar la plantilla.'); }
    finally { setBusy(false); }
  }

  async function simulate(id:number){
    if(!session?.csrf||busy||readOnly||!window.confirm('¿Simular el envío de esta plantilla?'))return;
    setBusy(true);setError('');
    try{await systemTemplatesApi.simulateSend(id,session.csrf);setError('Simulación registrada en el laboratorio. No se realizó ningún envío externo.');}
    catch{setError('No fue posible simular el envío.');}
    finally{setBusy(false);}
  }

  return <section className="rates-page templates-page">
    <header className="dashboard-head">
      <h1>Plantillas</h1>
      <button className="button primary" disabled={busy} onClick={() => open('new')}>Agregar plantilla</button>
    </header>
    {error && <p role="alert">{error}</p>}
    {editing !== null && <section className="panel rates-panel">
      <h2>{editing === 'new' ? 'Agregar plantilla' : 'Editar plantilla'}</h2>
      <form onSubmit={save}>
        <div className="form-grid">
          <label>Título<input required maxLength={255} value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })} /></label>
          <label>Mensaje<textarea required maxLength={65535} value={form.message}
            onChange={e => setForm({ ...form, message: e.target.value })} /></label>
        </div>
        <label>Imagen adjunta<input key={fileInputKey} type="file" accept="image/png,image/jpeg,image/gif"
          onChange={e => selectImage(e.target.files?.[0] ?? null)} /></label>
        {(preview || existingImage) && <img src={(preview || existingImage)!} alt={preview ? 'Vista previa de la imagen seleccionada' : 'Imagen actual de la plantilla'}
          style={{ maxWidth: '100%', maxHeight: 180, objectFit: 'contain' }} />}
        <div className="form-actions">
          <button className="button primary" disabled={busy||readOnly} type="submit">Guardar</button>
          <button className="button" disabled={busy} type="button" onClick={() => { selectImage(null); setEditing(null); }}>Cancelar</button>
        </div>
      </form>
    </section>}
    <section className="panel rates-panel templates-list">
      <div className="form-grid">
        <label>Buscar plantillas<input value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label>
        <label>Registros por página<select value={size} onChange={e=>{setSize(Number(e.target.value));setPage(0);}}>
          {[10,20,50].map(n=><option key={n} value={n}>{n}</option>)}
        </select></label>
      </div>
      {loading ? <p role="status">Cargando plantillas…</p> : filtered.length === 0 ? <p>No hay plantillas.</p> :
        <div><p className="admin-table-hint">Desliza la tabla para ver todas las columnas.</p>
          <div className="templates-table-scroll" role="region" aria-label="Plantillas" tabIndex={0}><table>
          <thead><tr><th>Número de serie</th><th>Título</th><th>Mensaje</th><th>Imagen</th><th>Acciones</th></tr></thead>
          <tbody>{filtered.slice(currentPage*size,(currentPage+1)*size).map((row,index) => <tr key={row.id}>
            <td>{currentPage*size+index+1}</td><td>{row.title}</td><td>{row.message}</td><td>{row.imageUrl&&localImageUrl(row.imageUrl)?<TemplateImage key={row.imageUrl} url={row.imageUrl}/>:<span className="template-image-empty"><ImageOff size={22}/> {row.url === 'no_url' ? 'Sin imagen' : 'Archivo no disponible'}</span>}</td>
            <td><div className="rate-actions"><button className="button small" disabled={busy} onClick={() => open(row.id, row)}>Editar</button>
              <button className="button small" disabled={busy||readOnly} onClick={() => void remove(row.id)}>Eliminar</button>
              <button className="button small" disabled={busy||readOnly} onClick={()=>void simulate(row.id)}>Simular envío</button></div></td>
          </tr>)}</tbody>
        </table></div></div>}
      <div className="form-actions">
        <button className="button" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Anterior</button>
        <button className="button" disabled={(currentPage+1)*size>=filtered.length} onClick={()=>setPage(currentPage+1)}>Siguiente</button>
      </div>
    </section>
  </section>;
}
