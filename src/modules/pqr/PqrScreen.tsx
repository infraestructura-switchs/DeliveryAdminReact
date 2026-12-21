import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft, Check, Eye, Pencil, Plus, Power, Save, X } from 'lucide-react'
import { AdminTable } from '../../shared/ui/AdminTable'
import { ConfirmAction, FormField, Notice } from '../../shared/forms/FormControls'
import { useAuth } from '../../shared/auth'
import { useLanguage } from '../../shared/language'
import { ApiError } from '../../services/admin-api'
import { pqrApi, type PqrCase, type PqrType, type PqrMessage } from '../../services/pqr-api'
import { pqrStatuses as statuses, pqrStatusesEn as statusesEn, pqrStatusLabel } from './pqr-labels'
import './pqr.css'

const labels:Record<string,string> = {take:'Tomar caso',note:'Nota interna',reply:'Responder',ask_customer:'Solicitar al cliente',
  ask_rider:'Solicitar al repartidor',resolve:'Resolver',close:'Cerrar'}
const labelsEn:Record<string,string> = {take:'Take case',note:'Internal note',reply:'Reply',ask_customer:'Ask customer',
  ask_rider:'Ask rider',resolve:'Resolve',close:'Close'}
const actions:Record<string,string[]> = {abierta:['take','note'],en_atencion:['take','note','reply','ask_customer','ask_rider','resolve'],
  espera_cliente:['note','reply','ask_customer','ask_rider','resolve'],espera_repartidor:['note','reply','ask_customer','ask_rider','resolve'],
  resuelta:['note','close'],cerrada:[]}
const readOnly=import.meta.env.VITE_REVIEW_READONLY==='true'
const errText=(e:unknown)=>e instanceof ApiError && e.status===403?'No tienes permiso para esta acción.':
  e instanceof ApiError && e.status===503?'PQR aún no está disponible en este entorno.':'No se pudo completar la solicitud. Revisa los datos e inténtalo de nuevo.'
const path=(page:string,id?:number)=>'/pantallas/'+page+(id?'?id='+id:'')
const status=(s:string,english:boolean)=> <span className={'pqr-status pqr-'+s}>{pqrStatusLabel(s,english)}</span>

export default function PqrScreen({page}:{page:'cases'|'case'|'types'|'type'}) {
  const {session}=useAuth(), [params,setParams]=useSearchParams(), navigate=useNavigate()
  const location=useLocation()
  const {language}=useLanguage(), english=language==='en'
  const tr=(es:string,en:string)=>english?en:es
  const id=params.get('id'), [cases,setCases]=useState<PqrCase[]>([]), [types,setTypes]=useState<PqrType[]>([])
  const [detail,setDetail]=useState<PqrCase|null>(null), [messages,setMessages]=useState<PqrMessage[]>([])
  const [error,setError]=useState(''), [notice,setNotice]=useState((location.state as {pqrSaved?:boolean}|null)?.pqrSaved?'Cambios guardados.':'')
  const [feedbackError,setFeedbackError]=useState(''), [loading,setLoading]=useState(true), [unavailable,setUnavailable]=useState(false)
  const [toggleTarget,setToggleTarget]=useState<PqrType|null>(null)
  const [version,setVersion]=useState(0), [busy,setBusy]=useState(false), [action,setAction]=useState(''), [body,setBody]=useState('')
  const [form,setForm]=useState({code:'',title_en:'',title_es:'',is_enabled:1,sort_order:0})
  const csrf=session?.csrf??'', canWrite=!readOnly && !unavailable && !!csrf
  useEffect(()=>{
    let active=true
    setLoading(true);setError('');setUnavailable(false)
    const load=async()=>{
      const allTypes=await pqrApi.types()
      if (!active) return
      setTypes(allTypes)
      if(page==='cases') {
        const filters=new URLSearchParams()
        for(const key of ['status','type','overdue','order']) {const v=params.get(key);if(v) filters.set(key,v)}
        const rows=await pqrApi.cases(filters);if(active)setCases(rows)
      } else if(page==='case' && id) {
        const result=await pqrApi.detail(id);if(active){setDetail(result.case);setMessages(result.messages)}
      } else if(page==='type') {
        const row=id?allTypes.find(t=>String(t.id)===id):undefined
        if(id&&!row) throw new Error('missing')
        if(active)setForm(row?{code:row.code,title_en:row.title_en,title_es:row.title_es,is_enabled:Number(row.is_enabled),sort_order:Number(row.sort_order)}:
          {code:'',title_en:'',title_es:'',is_enabled:1,sort_order:0})
      }
    }
    load().catch(e=>{
      if(!active)return
      if(e instanceof ApiError&&e.status===503) {
        setUnavailable(true);setTypes([]);setCases([]);setDetail(null);setMessages([])
        setForm({code:'',title_en:'',title_es:'',is_enabled:1,sort_order:0})
      } else setError(errText(e))
    }).finally(()=>{if(active)setLoading(false)})
    return ()=>{active=false}
  },[page,id,params,version])
  async function mutate(operation:()=>Promise<unknown>,after?:()=>void) {
    if(!canWrite)return
    setBusy(true);setFeedbackError('');setNotice('')
    try {await operation();setNotice('Cambios guardados.');setVersion(v=>v+1);after?.()}
    catch(e){setFeedbackError(errText(e))} finally{setBusy(false)}
  }
  function filter(key:string,value:string) {
    const next=new URLSearchParams(params);if(value)next.set(key,value);else next.delete(key);setParams(next)
  }
  const typeName=(t:PqrType|PqrCase)=>english?t.title_en:t.title_es
  return <main className="rates-page pqr-page">
    <header className="dashboard-head"><div><p className="eyebrow">{tr('Atención','Support')}</p><h1>{page==='cases'?'PQR':page==='case'?tr('Detalle PQR','PQR details'):page==='types'?tr('Tipos de PQR','PQR types'):id?tr('Editar tipo de PQR','Edit PQR type'):tr('Nuevo tipo de PQR','New PQR type')}</h1></div></header>
    <div className="pqr-feedback" aria-live="polite">
      {(error||feedbackError)&&<Notice error>{english?'Could not complete the request. Check your permissions and input.':error||feedbackError}</Notice>}
      {unavailable&&<Notice>{tr('PQR aún no está disponible en este entorno.','PQR is not available in this environment yet.')}</Notice>}
      {notice&&<Notice><span className="pqr-notice-content"><Check aria-hidden="true" size={18}/>{tr(notice,'Changes saved.')}</span></Notice>}
    </div>
    {loading&&<p role="status">{tr('Cargando…','Loading…')}</p>}
    {!loading&&!error&&page==='cases'&&<section className="panel rates-panel">
      <div className="pqr-filters">
        <label>{tr('Estado','Status')}<select value={params.get('status')??''} onChange={e=>filter('status',e.target.value)}><option value="">{tr('Todos','All')}</option>{Object.entries(english?statusesEn:statuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label>{tr('Tipo','Type')}<select value={params.get('type')??''} onChange={e=>filter('type',e.target.value)}><option value="">{tr('Todos','All')}</option>{types.map(t=><option key={t.id} value={t.id}>{typeName(t)}</option>)}</select></label>
        <label><input type="checkbox" checked={params.get('overdue')==='1'} onChange={e=>filter('overdue',e.target.checked?'1':'')}/> {tr('Solo vencidas','Overdue only')}</label>
      </div>
      <AdminTable label={tr('Casos PQR','PQR cases')} rows={cases} rowKey={r=>r.id} sort={null} onSort={()=>{}} empty={unavailable?tr('Sin datos disponibles.','Data unavailable.'):tr('No hay casos.','No cases.')}
        columns={[{key:'code',label:tr('Número','Number'),render:r=><Link to={path('pqr_case',r.id)}>{r.code}</Link>},
          {key:'type',label:tr('Tipo','Type'),render:r=>typeName(r)},{key:'order',label:tr('Pedido','Order'),render:r=>r.oid},
          {key:'customer',label:tr('Cliente','Customer'),render:r=>r.customer_name??'—'},{key:'status',label:tr('Estado','Status'),render:r=>status(r.status,english)},
          {key:'due',label:tr('Vencimiento','Due date'),render:r=>r.sla_due_at??'—'},{key:'open',label:tr('Acciones','Actions'),render:r=>
            <Link className="button small" to={path('pqr_case',r.id)}><Eye aria-hidden="true"/>{tr('Ver caso','View case')}</Link>}]} />
    </section>}
    {!loading&&!error&&page==='case'&&detail&&<section className="panel rates-panel pqr-detail">
      <Link className="button" to={path('pqr_list')}><ArrowLeft aria-hidden="true"/>{tr('Volver al listado','Back to list')}</Link>
      <div className="pqr-detail-heading"><h2>{detail.code}</h2>{status(detail.status,english)}</div>
      <dl><dt>{tr('Tipo','Type')}</dt><dd>{typeName(detail)}</dd><dt>{tr('Pedido','Order')}</dt><dd><Link to={path('view_order',detail.order_id)}>{detail.oid}</Link></dd>
        <dt>{tr('Cliente','Customer')}</dt><dd>{[detail.customer_name,detail.customer_mobile].filter(Boolean).join(' · ')||'—'}</dd>
        <dt>{tr('Repartidor','Rider')}</dt><dd>{[detail.rider_name,detail.rider_mobile].filter(Boolean).join(' · ')||'—'}</dd>
        <dt>{tr('Creación','Created')}</dt><dd>{detail.created_at}</dd><dt>{tr('Vencimiento','Due date')}</dt><dd>{detail.sla_due_at??'—'}</dd></dl>
      <p>{detail.description}</p>{detail.resolution_summary&&<p>{detail.resolution_summary}</p>}
      <h3>{tr('Mensajes','Messages')}</h3>{messages.map(m=><article className="pqr-message" key={m.id}><small>{m.author_type} · {m.visibility} · {m.created_at}</small><p>{m.body}</p></article>)}
      {canWrite&&(actions[detail.status]??[]).filter(a=>a!=='ask_rider'||Number(detail.rid)>0).length>0&&
        <form onSubmit={e=>{e.preventDefault();if(action&&id)void mutate(()=>pqrApi.action(id,action,body,csrf),()=>{setAction('');setBody('')})}}>
          <label>{tr('Acción','Action')}<select required value={action} onChange={e=>setAction(e.target.value)}><option value="">{tr('Seleccionar','Select')}</option>
            {(actions[detail.status]??[]).filter(a=>a!=='ask_rider'||Number(detail.rid)>0).map(a=><option key={a} value={a}>{(english?labelsEn:labels)[a]}</option>)}</select></label>
          {action&&action!=='take'&&action!=='close'&&<label>{tr('Mensaje','Message')}<textarea required maxLength={4000} value={body} onChange={e=>setBody(e.target.value)}/></label>}
          <div className="form-actions"><button className="button primary" disabled={busy||!action}><Check aria-hidden="true"/>{tr('Aplicar acción','Apply action')}</button></div>
        </form>}
    </section>}
    {!loading&&!error&&page==='types'&&<section className="panel rates-panel">
      <div className="pqr-toolbar"><Link className="button primary" to={path('pqr_type')}><Plus aria-hidden="true"/>{tr('Nuevo tipo','New type')}</Link></div>
      {toggleTarget&&<ConfirmAction title={tr('Confirmar cambio de estado','Confirm status change')} confirmLabel={tr('Confirmar','Confirm')}
        cancelLabel={tr('Cancelar','Cancel')} busy={busy} focusOnOpen onCancel={()=>setToggleTarget(null)}
        onConfirm={()=>void mutate(()=>pqrApi.toggle(toggleTarget.id,csrf),()=>setToggleTarget(null))}>
        {Number(toggleTarget.is_enabled)===1?tr('¿Desactivar este tipo de PQR?','Deactivate this PQR type?'):tr('¿Activar este tipo de PQR?','Activate this PQR type?')}
      </ConfirmAction>}
      <AdminTable label={tr('Tipos de PQR','PQR types')} rows={types} rowKey={r=>r.id} sort={null} onSort={()=>{}} empty={unavailable?tr('Sin datos disponibles.','Data unavailable.'):tr('No hay tipos.','No types.')}
        columns={[{key:'code',label:tr('Código','Code'),render:r=>r.code},{key:'es',label:tr('Nombre en español','Spanish name'),render:r=>r.title_es},
          {key:'en',label:tr('Nombre en inglés','English name'),render:r=>r.title_en},{key:'sort',label:tr('Orden','Order'),render:r=>r.sort_order},
          {key:'state',label:tr('Estado','Status'),render:r=><span className={'pqr-state '+(Number(r.is_enabled)===1?'is-active':'is-inactive')}>
            <span aria-hidden="true"/>{Number(r.is_enabled)===1?tr('Activo','Active'):tr('Inactivo','Inactive')}</span>},
          {key:'actions',label:tr('Acciones','Actions'),render:r=><div className="pqr-row-actions">
            <Link className="button small" to={path('pqr_type',r.id)}><Pencil aria-hidden="true"/>{tr('Editar','Edit')}</Link>
            {canWrite&&<button className="button small" disabled={busy} onClick={()=>{setFeedbackError('');setNotice('');setToggleTarget(r)}}>
              <Power aria-hidden="true"/>{Number(r.is_enabled)===1?tr('Desactivar','Deactivate'):tr('Activar','Activate')}</button>}</div>}]} />
    </section>}
    {!loading&&!error&&page==='type'&&(!unavailable||!id)&&<section className="panel rates-panel">
      <form className="pqr-form" onSubmit={e=>{e.preventDefault();if(canWrite)void mutate(()=>pqrApi.saveType(id,form,csrf),()=>navigate(path('pqr_type_list'),{state:{pqrSaved:true}}))}} >
        <div className="form-grid pqr-form-grid">
          {(['code','title_es','title_en'] as const).map(k=><FormField key={k} label={{code:tr('Código','Code'),title_es:tr('Nombre en español','Spanish name'),title_en:tr('Nombre en inglés','English name')}[k]}>
            <input required maxLength={k==='code'?64:191} value={form[k]} disabled={!canWrite} onChange={e=>setForm({...form,[k]:e.target.value})}/>
          </FormField>)}
          <FormField label={tr('Orden','Order')}><input type="number" value={form.sort_order} disabled={!canWrite} onChange={e=>setForm({...form,sort_order:Number(e.target.value)})}/></FormField>
        </div>
        <label className="pqr-checkbox"><input type="checkbox" checked={form.is_enabled===1} disabled={!canWrite} onChange={e=>setForm({...form,is_enabled:e.target.checked?1:0})}/> {tr('Activo','Active')}</label>
        <div className="form-actions">{canWrite&&<button className="button primary" disabled={busy}><Save aria-hidden="true"/>{tr('Guardar','Save')}</button>}
          <Link className="button" to={path('pqr_type_list')}><X aria-hidden="true"/>{tr('Cancelar','Cancel')}</Link></div>
      </form>
    </section>}
  </main>
}
