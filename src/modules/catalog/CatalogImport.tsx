import { useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { Link } from 'react-router';
import { catalogApi, type CatalogImportPreview } from '../../services/catalog-api';
import { useAuth } from '../../shared/auth';
import { Notice } from '../../shared/forms/FormControls';
import { reviewReadOnly } from '../../shared/review-mode';
import { catalogCsvTemplate } from './csv-template';
import '../rates/rates.css';
import './catalog-import.css';

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([catalogCsvTemplate()], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'import.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export default function CatalogImport() {
  const { session } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<CatalogImportPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [imported,setImported]=useState<number|null>(null);

  async function validate() {
    if (!file || !session || busy) return;
    setBusy(true);
    setError('');
    setPreview(null);
    setImported(null);
    try {
      setPreview(await catalogApi.previewImport(file, session.csrf));
    } catch {
      setError('No fue posible validar el archivo. Compruebe el formato e inténtelo de nuevo.');
    } finally {
      setBusy(false);
    }
  }
  async function commit() {
    if(!file||!session||!preview||preview.blocked||busy||reviewReadOnly)return;
    setBusy(true);setError('');
    try {const result=await catalogApi.commitImport(file,session.csrf);setImported(result.imported);setPreview(null);}
    catch {setError('No se pudo importar. Valide el archivo de nuevo antes de reintentar.');setPreview(null);}
    finally {setBusy(false);}
  }

  return <section className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Catálogo</span><h1>Importar productos</h1></div>
      <Link className="button" to="/pantallas/productlist">Volver</Link></div>
    <div className="panel catalog-import-panel">
      <h2><FileSpreadsheet aria-hidden="true"/> Archivo CSV</h2>
      <p>Descargue la plantilla con ejemplos y conserve sus encabezados. Use <code>$;</code> para separar las presentaciones y sus precios.</p>
      <button className="button" type="button" onClick={downloadTemplate}><Download aria-hidden="true"/> Descargar plantilla</button>
      <div className="catalog-import-upload">
        <label>Seleccionar archivo CSV
          <input aria-label="Seleccionar archivo CSV" type="file" accept=".csv,text/csv" disabled={busy} onChange={event => {
            const selected = event.target.files?.[0] ?? null;
            setPreview(null);
            setImported(null);
            setError('');
            if (selected && !/\.csv$/i.test(selected.name)) {
              setFile(null);
              setError('Seleccione un archivo con extensión .csv.');
              event.target.value = '';
              return;
            }
            setFile(selected);
          }}/><span className="catalog-file-control" aria-hidden="true"><span>Elegir archivo</span><span>{file?.name??'Ningún archivo seleccionado'}</span></span>
        </label>
        <button className="button primary" type="button" disabled={!file || busy}
          onClick={() => void validate()}><Upload aria-hidden="true"/> {busy ? 'Validando…' : 'Validar archivo'}</button>
      </div>
      {reviewReadOnly && <Notice>El entorno de revisión está en solo lectura. Puede validar un archivo sin guardar productos.</Notice>}
      {error && <Notice error>{error}</Notice>}
      {!reviewReadOnly&&preview&&!preview.blocked&&<button className="button primary" disabled={busy} type="button" onClick={()=>void commit()}>Importar productos</button>}
      {imported!==null&&<Notice>Productos importados · {imported}</Notice>}
    </div>
    {preview && <div className="panel catalog-import-panel" aria-live="polite">
      <h2>Resultado de la validación</h2>
      {preview.rows.length ? <div className="catalog-import-results" tabIndex={0} role="region" aria-label="Filas del CSV">
        <table><thead><tr><th>Fila</th><th>Vendedor</th><th>Resultado</th></tr></thead><tbody>
          {preview.rows.map(row => <tr key={row.line}><td>{row.line}</td><td>{row.seller || 'Sin indicar'}</td>
            <td>{row.errors.length ? row.errors.join(' · ') : row.matches === 1 ? 'Aliado identificado' :
              row.matches > 1 ? 'Hay varios aliados con este nombre.' : 'No se encontró el aliado.'}</td></tr>)}
        </tbody></table>
      </div> : <Notice>No se encontraron filas para validar.</Notice>}
    </div>}
  </section>;
}
