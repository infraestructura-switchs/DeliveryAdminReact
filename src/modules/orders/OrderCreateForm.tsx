import { reviewReadOnly } from '../../shared/review-mode';
import { orderSubtotal, orderMoney } from './order-presentation';
import {DevelopOrderLines,SavedOrderAddress} from './DevelopOrderLines';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ClipboardList, CreditCard, Package, UserRound } from 'lucide-react';
import { FormField, Notice } from '../../shared/forms/FormControls';
import { ApiDiagnostic } from '../../shared/forms/ApiDiagnostic';
import { Panel } from '../../shared/ui/Panel';
import { useAuth } from '../../shared/auth';
import { ordersApi, type OrderOptions } from '../../services/orders-api';
import '../../shared/forms/forms.css';
import './order-create.css';

const money=(value:number)=>new Intl.NumberFormat('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
type NewClient={id:string;name:string;email:string;mobile:string;password:string};
function ClientDialog({onClose,onCreated,documents,canCreate,csrf}:{onClose:()=>void;onCreated:(client:NewClient)=>void;
  documents:NonNullable<OrderOptions['documents']>;canCreate:boolean;csrf?:string}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [result,setResult]=useState<NewClient|null>(null),[saving,setSaving]=useState(false),[error,setError]=useState('');
  useEffect(()=>{
    const dialog=ref.current;
    dialog?.showModal();
    return()=>{if(dialog?.open)dialog.close();};
  },[]);
  return <dialog ref={ref} className="panel order-dialog" aria-labelledby="new-client-title"
    onCancel={e=>{e.preventDefault();onClose();}}>
    <h2 id="new-client-title">Nuevo cliente</h2>
    {result?<><p>Cliente registrado.</p><p>Contraseña generada para el laboratorio <strong>{result.password}</strong></p>
      <button type="button" className="button primary" onClick={onClose}>Cerrar</button></>:
    <form onSubmit={async e=>{
      e.preventDefault();if(!canCreate||!csrf||saving)return;
      const f=new FormData(e.currentTarget),v=(k:string)=>String(f.get(k)??'');
      setSaving(true);setError('');
      try {const client=await ordersApi.createClient({name:v('name'),mobile:v('mobile'),email:v('email'),ccode:v('ccode'),
        documentId:v('documentId'),documentNumber:v('documentNumber')},csrf);setResult(client);onCreated(client);}
      catch {setError('No se pudo confirmar el registro. Revisa la lista antes de intentar de nuevo.');}
      finally {setSaving(false);}
    }}>
      <div className="order-fields">
        <FormField label="Nombre"><input autoFocus name="name" required maxLength={120} /></FormField>
        <FormField label="Móvil"><input name="mobile" type="tel" required maxLength={20} /></FormField>
        <FormField label="Correo electrónico"><input name="email" type="email" maxLength={120} /></FormField>
        <FormField label="Documento"><select name="documentId" required defaultValue=""><option value="">Seleccionar documento</option>
          {documents.map(d=><option key={d.id} value={d.id}>{d.code} · {d.name}</option>)}</select></FormField>
        <FormField label="Número de identificación"><input name="documentNumber" required maxLength={64}/></FormField>
        <FormField label="Código de país"><input name="ccode" defaultValue="+57" maxLength={8} /></FormField>
      </div>
      {!canCreate&&<p className="order-hint">El registro no está disponible en este entorno.</p>}
      {error&&<Notice error>{error}</Notice>}
      <div className="form-actions"><button type="button" className="button" onClick={onClose}>Cerrar</button>
        <button type="submit" className="button primary" disabled={!canCreate||saving||!csrf}>Guardar cliente</button></div>
    </form>}
  </dialog>;
}
export function OrderCreateForm() {
  const [clientSearch, setClientSearch] = useState('');
  const {session}=useAuth();
  const [options,setOptions]=useState<OrderOptions|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
  const [city,setCity]=useState(''),[area,setArea]=useState(''),[category,setCategory]=useState('');
  const [tax,setTax]=useState('0'),[fee,setFee]=useState('0'),[clientModal,setClientModal]=useState(false);
  const [client,setClient]=useState('');
  const [addressId,setAddressId]=useState(''),[paymentId,setPaymentId]=useState('');
  const [date,setDate]=useState(''),[time,setTime]=useState(''),[timing,setTiming]=useState('on_delivery');
  const [saveState,setSaveState]=useState<'idle'|'saving'|'uncertain'|'saved'>('idle');
  const [saveError,setSaveError]=useState<unknown>();
  const [lines,setLines]=useState<{product:string;variant:string;qty:number}[]>([]);
  const [selectedProduct,setSelectedProduct]=useState('');
  const [quoteSource,setQuoteSource]=useState(''),[quotePending,setQuotePending]=useState(false);
  const clientTrigger=useRef<HTMLButtonElement>(null);
  const quoteSequence=useRef(0),areaRef=useRef('');
  const [quoteAddress,setQuoteAddress]=useState(''),[quoteRefresh,setQuoteRefresh]=useState(0);
  const [coordinates,setCoordinates]=useState<{latitude:string|number|null;longitude:string|number|null}>({latitude:null,longitude:null});
  const [quoteStatus,setQuoteStatus]=useState('');
  const closeClient=()=>{setClientModal(false);requestAnimationFrame(()=>clientTrigger.current?.focus());};
  useEffect(()=>{
    let active=true;
    setError(false);
    ordersApi.formOptions().then(o=>{if(active){setOptions(o);setCity(o.cities.some(c=>String(c.city_id)===String(o.defaultCityId))?String(o.defaultCityId):'');}})
      .catch(()=>{if(active)setError(true);});
    return()=>{active=false;};
  },[attempt]);
  useEffect(()=>{
    if(!city||!session?.csrf){setQuoteSource('');setQuotePending(false);return;}
    const sequence=++quoteSequence.current;
    setQuotePending(true);setQuoteSource('');
    ordersApi.deliveryQuote({cityId:city,productId:lines[0]?.product??selectedProduct,areaId:areaRef.current,address:quoteAddress,...coordinates},session.csrf)
      .then(result=>{
        if(sequence!==quoteSequence.current)return;
        if(result.fee!==null){setFee(result.fee);setQuoteStatus('');setQuoteSource(result.source);}
        else {setFee('');setQuoteStatus('No hay tarifa disponible para esta entrega.');}
      }).catch(()=>{if(sequence===quoteSequence.current){setFee('');setQuoteStatus('No se pudo consultar la tarifa.');}})
      .finally(()=>{if(sequence===quoteSequence.current)setQuotePending(false);});
    return()=>{if(sequence===quoteSequence.current)quoteSequence.current++;};
  },[city,lines,selectedProduct,quoteAddress,quoteRefresh,coordinates,session?.csrf]);

  const total=(options ? orderSubtotal(options, lines) : 0) + (Number(tax) || 0) + (Number(fee) || 0);
  async function save(e:React.FormEvent<HTMLFormElement>) {
    if (reviewReadOnly) return;
    e.preventDefault();
    if(!options?.canCreate||!session?.csrf||!lines.length||!addressId||saveState!=='idle')return;
    setSaveState('saving');
    try {
      await ordersApi.create({clientId:client,addressId,paymentId,areaId:area,date,time,timing,tax:Number(tax),delivery:Number(fee),
        lines:lines.map(l=>({productId:l.product,variant:l.variant,quantity:l.qty}))},session.csrf);
      setSaveState('saved');
    } catch (cause) {setSaveError(cause);setSaveState('uncertain');}
  }
  return <section className="order-create">
    <div className="dashboard-head"><div><span className="eyebrow">Pedidos</span><h1>Nuevo pedido</h1></div>
      <Link className="button" to="/pantallas/order">Ver cola</Link></div>
    {error&&<Notice error>No se pudieron cargar las opciones. <button className="button" onClick={()=>setAttempt(a=>a+1)}>Reintentar</button></Notice>}
    {!options&&!error&&<Notice>Cargando opciones…</Notice>}
    {options&&<form onSubmit={save} className="order-create-grid">
      <Panel title="Cliente y dirección" icon={UserRound} className="order-card">
        <div className="order-fields">
          <><FormField label="Buscar cliente"><input type="search" placeholder="Nombre, correo o móvil" value={clientSearch} onChange={e => setClientSearch(e.target.value)} /></FormField><FormField label="Cliente"><select required value={client} onChange={e=>{setClient(e.target.value);setAddressId('');setQuoteAddress('');setCoordinates({latitude:null,longitude:null});}}><option value="">Seleccionar cliente</option>
            {options.clients.filter(c => String(c.id) === client || [c.name, c.email, c.mobile].some(v => String(v ?? '').toLocaleLowerCase('es').includes(clientSearch.trim().toLocaleLowerCase('es')))).map(c=><option key={c.id} value={c.id}>{[c.name,c.email,c.mobile].filter(Boolean).join(' · ')}</option>)}</select></FormField></>
          <button ref={clientTrigger} type="button" className="button order-inline" onClick={()=>setClientModal(true)}>Nuevo cliente</button>
          <FormField label="Ciudad"><select required value={city} onChange={e=>{areaRef.current='';setCity(e.target.value);setArea('');setFee('0');
            setAddressId('');setQuoteAddress('');setCoordinates({latitude:null,longitude:null});}}>
            <option value="">Seleccionar ciudad</option>{options.cities.map(c=><option key={c.city_id} value={c.city_id}>{c.city_name}</option>)}</select></FormField>
          <FormField label="Área o zona (opcional)"><select value={area} onChange={e=>{
            areaRef.current=e.target.value;quoteSequence.current++;setArea(e.target.value);
            setQuoteRefresh(n=>n+1);
          }}>
            <option value="">Seleccionar área</option>{options.areas.filter(a=>!city||String(a.city_id)===city).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></FormField>
          <SavedOrderAddress client={client} city={city} selected={addressId} canCreate={options.canCreate} csrf={session?.csrf} onSelect={(id,c,line,latitude,longitude)=>{setAddressId(id);setCity(c);setQuoteAddress(line);setCoordinates({latitude,longitude});
            if(c!==city){areaRef.current='';setArea('');}}}/>
          <FormField label="Coordenadas"><input readOnly value={coordinates.latitude&&coordinates.longitude?`${coordinates.latitude}, ${coordinates.longitude}`:''} placeholder="Sin GPS"/></FormField>
          <button className="button order-inline" type="button" disabled>Obtener GPS</button>
          <small className="order-hint">La ubicación GPS no está disponible en este entorno.</small>
        </div>
      </Panel>
      <Panel title="Información del producto" icon={Package} className="order-card">
        <div className="order-fields">
          <FormField label="Categoría"><select value={category} onChange={e=>setCategory(e.target.value)}>
            <option value="">Todas las categorías</option>{options.categories.map(c=><option key={c.id} value={c.id}>{c.catname}</option>)}</select></FormField>
          <DevelopOrderLines options={{...options,products:options.products.filter(p=>!category||String(p.cid)===category)}} onChange={setLines} onProductChange={setSelectedProduct}/>
        </div>
      </Panel>
      <Panel title="Entrega y pago" icon={CreditCard} className="order-card">
        <div className="order-fields">
          <FormField label="Momento del pago"><select value={timing} onChange={e=>setTiming(e.target.value)}><option value="on_delivery">Al entregar</option><option value="immediate">Inmediato</option></select></FormField>
          <FormField label="Fecha de entrega"><input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></FormField>
          <FormField label="Hora de entrega"><input type="time" required value={time} onChange={e=>setTime(e.target.value)}/></FormField>
          <FormField label="Método de pago"><select required value={paymentId} onChange={e=>setPaymentId(e.target.value)}><option value="">Seleccionar método</option>
            {options.payments.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></FormField>
          <FormField label="Impuesto"><input type="number" step=".01" required value={tax} onChange={e=>setTax(e.target.value)} /></FormField>
          <FormField label="Domicilio"><input type="number" step=".01" required readOnly={!!quoteSource||quotePending} value={fee} onChange={e=>{quoteSequence.current++;setFee(e.target.value);setQuoteStatus('');setQuotePending(false);}} /></FormField>
          {quoteSource&&<small className="order-hint" role="status">{({rate_destination_gps:'Tarifa por destino y GPS',rate_destination:'Tarifa por destino',ally_gps:'Tarifa desde el aliado y GPS',rate_city_gps:'Tarifa de ciudad y GPS',ally_rate:'Acuerdo del aliado',rate_city_base:'Tarifa base de ciudad',area:'Tarifa del área'} as Record<string,string>)[quoteSource]}</small>}
          {quoteStatus&&<small className="order-hint" role="status">{quoteStatus}</small>}
        </div>
      </Panel>
      <Panel title="Resumen del pedido" icon={ClipboardList} className="order-card order-summary"><dl className="order-breakdown"><div><dt>Productos</dt><dd>{orderMoney(orderSubtotal(options, lines))}</dd></div><div><dt>Impuesto</dt><dd>{orderMoney(Number(tax) || 0)}</dd></div><div><dt>Domicilio</dt><dd>{orderMoney(Number(fee) || 0)}</dd></div></dl>
        <div className="order-field"><span>Total</span><output className="order-total" aria-label="Total del pedido">{total===null?'—':money(total)}</output></div>
        {!options.canCreate&&<p className="order-hint">El guardado no está disponible en este entorno.</p>}
        {saveState==='saved'&&<Notice>Pedido guardado. <Link to="/pantallas/order">Ver cola</Link></Notice>}
        {saveState==='uncertain'&&<Notice error>No se pudo confirmar el resultado. Revisa la cola antes de intentar de nuevo.<ApiDiagnostic cause={saveError} /></Notice>}
        <button className="button primary" type="submit" disabled={reviewReadOnly || (!options.canCreate||!lines.length||saveState!=='idle'||quotePending)}>Guardar pedido</button>
      </Panel>
    </form>}
    {clientModal&&<ClientDialog onClose={closeClient} documents={options?.documents??[]} canCreate={!!options?.canCreate&&!reviewReadOnly}
      csrf={session?.csrf} onCreated={c=>{setOptions(o=>o?{...o,clients:[...o.clients,c]}:o);setClient(c.id);setClientSearch('');
        setAddressId('');setQuoteAddress('');setCoordinates({latitude:null,longitude:null});}} />}
  </section>;
}
