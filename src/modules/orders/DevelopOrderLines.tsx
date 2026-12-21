import { orderLinePrice, orderMoney } from './order-presentation';
import {useEffect,useRef,useState} from 'react';
import {ordersApi,type OrderOptions} from '../../services/orders-api';
import {FormField,Notice} from '../../shared/forms/FormControls';

type Line={product:string;variant:string;qty:number};
export function DevelopOrderLines({options,onChange,onProductChange}:{options:OrderOptions;onChange:(lines:Line[])=>void;onProductChange:(id:string)=>void}) {
  const [product, setProduct] = useState('');
  const [variant, setVariant] = useState('');
  const [qty, setQty] = useState(1);
  const [search, setSearch] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const selected = options.products.find(p => String(p.id) === product);
  const variants = options.variants.filter(v => String(v.product_id) === product);
  const chosen = variants.find(v => v.label === variant) ?? variants[0];
  const selectedVariant = chosen?.label ?? '';
  const price = orderLinePrice(options, { product, variant: selectedVariant, qty });
  const needle = search.trim().toLocaleLowerCase('es');
  function update(next: Line[]) { setLines(next); onChange(next); }
  function add() {
    if (!product || !Number.isInteger(qty) || qty < 1) return;
    const found = lines.findIndex(l => l.product === product && l.variant === selectedVariant);
    update(found < 0
      ? [...lines, { product, variant: selectedVariant, qty }]
      : lines.map((l, i) => i === found ? { ...l, qty: l.qty + qty } : l));
    setQty(1);
  }
  return <div className="order-line-editor">
    <div className="order-fields">
      <FormField label="Buscar producto"><input type="search" value={search}
        placeholder="Nombre del producto" onChange={e => setSearch(e.target.value)} /></FormField>
      <FormField label="Producto"><select value={product} onChange={e => { setProduct(e.target.value); onProductChange(e.target.value); setVariant(''); }}>
        <option value="">Seleccionar producto</option>
        {options.products.filter(p => String(p.id) === product || p.pname.toLocaleLowerCase('es').includes(needle))
          .map(p => <option key={p.id} value={p.id}>{p.pname}</option>)}
      </select></FormField>
      <FormField label="Presentación"><select value={selectedVariant} disabled={!variants.length}
        onChange={e => setVariant(e.target.value)}>
        <option value="">{variants.length ? 'Seleccionar presentación' : 'Sin presentación registrada'}</option>
        {variants.map(v => <option key={v.id} value={v.label}>{v.label}</option>)}
      </select></FormField>
      <FormField label="Precio unitario"><input readOnly value={product ? orderMoney(price) : ''} /></FormField>
      <FormField label="Cantidad"><input type="number" min="1" step="1" value={qty}
        onChange={e => setQty(Number(e.target.value))} /></FormField>
    </div>
    <div className="order-origin" aria-live="polite">
      <strong>Aliado de origen</strong>
      <span>{selected?.ally_name || 'Selecciona un producto para consultar su origen.'}</span>
      {selected?.ally_address && <span>{selected.ally_address}</span>}
    </div>
    <button type="button" className="button" disabled={!product || !Number.isInteger(qty) || qty < 1} onClick={add}>Agregar producto</button>
    {lines.length > 0 ? <div className="order-lines-table-wrap"><table className="order-lines-table">
      <thead><tr><th>Producto</th><th>Presentación</th><th>Cantidad</th><th>Precio unitario</th><th>Subtotal</th><th>Acción</th></tr></thead>
      <tbody>{lines.map((l, i) => {
        const p = options.products.find(x => String(x.id) === l.product);
        const unit = orderLinePrice(options, l);
        return <tr key={l.product + ':' + l.variant}>
          <td data-label="Producto">{p?.pname ?? 'Producto'}</td>
          <td data-label="Presentación">{l.variant || '—'}</td>
          <td data-label="Cantidad"><input type="number" min="1" step="1" aria-label={'Cantidad de ' + (p?.pname ?? 'producto') + ' ' + l.variant}
            value={l.qty} onChange={e => { const q = Number(e.target.value);
              if (Number.isInteger(q) && q > 0) update(lines.map((x, j) => j === i ? { ...x, qty: q } : x)); }} /></td>
          <td data-label="Precio unitario">{orderMoney(unit)}</td>
          <td data-label="Subtotal">{orderMoney(unit * l.qty)}</td>
          <td data-label="Acción"><button type="button" className="button" onClick={() => update(lines.filter((_, j) => j !== i))}>Quitar</button></td>
        </tr>;
      })}</tbody>
    </table></div> : <p className="order-hint">Todavía no hay productos incorporados.</p>}
  </div>;
}
export function SavedOrderAddress({client,city,selected,canCreate,csrf,onSelect}:{client:string;city:string;selected:string;canCreate:boolean;csrf?:string;onSelect:(id:string,city:string,line:string,latitude:string|number|null,longitude:string|number|null)=>void}) {
 const [rows,setRows]=useState<Awaited<ReturnType<typeof ordersApi.addresses>>>([]),[error,setError]=useState(false);
 const [open,setOpen]=useState(false),[type,setType]=useState('Casa'),[name,setName]=useState(''),[address,setAddress]=useState(''),[landmark,setLandmark]=useState('');
 const [saveState,setSaveState]=useState<'idle'|'saving'|'uncertain'>('idle');
 const currentClient=useRef(client);currentClient.current=client;
 useEffect(()=>{let active=true;setRows([]);setError(false);
 setOpen(false);setSaveState('idle');setType('Casa');setName('');setAddress('');setLandmark('');
 if(client)ordersApi.addresses(client).then(r=>{if(active)setRows(r);}).catch(()=>{if(active)setError(true);});
 return()=>{active=false;};},[client]);
 async function saveAddress(){
  if(!client||!city||!csrf||!canCreate||address.trim().length<3||saveState!=='idle')return;
  setSaveState('saving');
  try {
   const row=await ordersApi.saveAddress(client,{cityId:city,type,name,address,landmark},csrf);
   if(currentClient.current!==client)return;
   setRows(prev=>[row,...prev.filter(r=>String(r.id)!==String(row.id))]);
   onSelect(String(row.id),String(row.city_id),row.line,row.latitude,row.longitude);
   setOpen(false);setName('');setAddress('');setLandmark('');setType('Casa');setSaveState('idle');
  } catch {
   if(currentClient.current!==client)return;
   setSaveState('uncertain');
   ordersApi.addresses(client).then(r=>{if(currentClient.current===client)setRows(r);}).catch(()=>{});
  }
 }
 return <div className="order-address-editor"><FormField label="Dirección guardada"><select required value={selected} onChange={e=>{const a=rows.find(r=>String(r.id)===e.target.value);onSelect(e.target.value,String(a?.city_id??''),a?.line??'',a?.latitude??null,a?.longitude??null);}}>
 <option value="">Seleccionar dirección</option>{rows.map(a=><option key={a.id} value={a.id}>{[a.name,a.line].filter(Boolean).join(' · ')}</option>)}</select></FormField>
 <button type="button" className="button" disabled={!client||!canCreate||!csrf||saveState==='saving'} onClick={()=>setOpen(v=>!v)}>{open?'Cerrar':'Nueva dirección'}</button>
 {open&&<div className="order-fields order-address-fields">
 <FormField label="Tipo"><select value={type} onChange={e=>setType(e.target.value)}><option>Casa</option><option>Trabajo</option><option>Otro</option></select></FormField>
 <FormField label="Etiqueta"><input value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></FormField>
 <FormField label="Dirección"><input value={address} maxLength={500} onChange={e=>setAddress(e.target.value)}/></FormField>
 <FormField label="Punto de referencia"><input value={landmark} maxLength={120} onChange={e=>setLandmark(e.target.value)}/></FormField>
 <button type="button" className="button primary" disabled={!city||address.trim().length<3||saveState!=='idle'} onClick={()=>void saveAddress()}>Guardar dirección</button>
 {saveState==='uncertain'&&<Notice error>No se pudo confirmar el guardado. Revisa las direcciones antes de volver a intentarlo.</Notice>}
 </div>}
 {error&&<Notice error>No se pudieron cargar las direcciones.</Notice>}</div>;
}
