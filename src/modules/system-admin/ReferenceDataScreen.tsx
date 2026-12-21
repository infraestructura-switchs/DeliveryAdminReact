import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { request } from '../../services/admin-api'
import { useAuth } from '../../shared/auth'
import '../rates/rates.css'

type Kind = 'issues' | 'currencies' | 'denominations' | 'documents'
type Field = { key: string; label: string; required?: boolean; max?: number; type?: 'number' | 'textarea'; options?: Record<string,string>; initial?: string }
type Config = { title: string; singular: string; list: string; form: string; fields: Field[]; columns: string[]; toggle?: string; remove?: boolean }
const status: Field = { key:'is_enabled', label:'Estado', options:{'1':'Activo','0':'Inactivo'}, initial:'1' }
const configs: Record<Kind,Config> = {
  issues: { title:'Motivos de incidencias de pedidos', singular:'motivo', list:'order_issue_reason_list', form:'order_issue_reason', toggle:'is_enabled',
    fields:[{key:'code',label:'Código',required:true,max:64},{key:'title_en',label:'Título en inglés',required:true,max:191},{key:'title_es',label:'Título en español',required:true,max:191},{key:'sort_order',label:'Orden',type:'number',initial:'0'},status],
    columns:['code','title_es','title_en','is_enabled','sort_order'] },
  currencies: { title:'Monedas', singular:'moneda', list:'currency_list', form:'add_currency', remove:true,
    fields:[{key:'currency_name',label:'Nombre',required:true,max:191},{key:'currency_code',label:'Código',required:true,max:16},{key:'currency_symbol',label:'Símbolo',required:true,max:32},
      {key:'currency_position',label:'Posición del símbolo',options:{left:'Izquierda',right:'Derecha',left_with_space:'Izquierda con espacio',right_with_space:'Derecha con espacio'},initial:'left'},
      {key:'no_of_decimal',label:'Decimales',type:'number',required:true,initial:'2'},{key:'thousand_separator',label:'Separador de miles',max:8,initial:','},
      {key:'decimal_separator',label:'Separador decimal',max:8,initial:'.'},{key:'exchange_rate',label:'Tasa de cambio',max:64},{key:'usd_price',label:'Precio en USD',max:64},
      {key:'is_cryptocurrency',label:'Criptomoneda',options:{no:'No',yes:'Sí'},initial:'no'}],
    columns:['currency_name','currency_code','currency_symbol','preview','currency_position','no_of_decimal'] },
  denominations: { title:'Denominaciones', singular:'denominación', list:'denomination_list', form:'add_denomination', toggle:'is_active',remove:true,
    fields:[{key:'name',label:'Nombre',required:true,max:191},{key:'value',label:'Valor',type:'number',required:true},
      {key:'type',label:'Tipo',options:{coin:'Moneda',note:'Nota',bill:'Billete'},initial:'bill'},{key:'description',label:'Descripción',type:'textarea'},
      {key:'sort_order',label:'Orden',type:'number',initial:'0'},{...status,key:'is_active'}],
    columns:['name','value','type','is_active','sort_order'] },
  documents: { title:'Documentos de identificación', singular:'documento', list:'identification_document_list', form:'identification_document', toggle:'is_enabled',
    fields:[{key:'code',label:'Código',required:true,max:191},{key:'name',label:'Nombre',required:true,max:191},status],columns:['code','name','is_enabled'] },
}
type Row = Record<string,string|number|null>
const labels: Record<string,string> = { preview:'Vista previa' }
const currencyGroups: [string,string[]][] = [
  ['Información general',['currency_name','currency_code','currency_symbol']],
  ['Formato monetario',['currency_position','no_of_decimal','thousand_separator','decimal_separator']],
  ['Conversión',['exchange_rate','usd_price','is_cryptocurrency']]
]
function preview(row: Row) {
  const decimals=Math.min(6,Math.max(0,Number(row.no_of_decimal??2)))
  const [whole,fraction]=(1234.5).toFixed(decimals).split('.')
  const n=whole!.replace(/\B(?=(\d{3})+(?!\d))/g, String(row.thousand_separator??','))+(fraction?String(row.decimal_separator??'.')+fraction:'')
  const symbol=String(row.currency_symbol??''), pos=String(row.currency_position??'left')
  return pos==='right'?n+symbol:pos==='left_with_space'?symbol+' '+n:pos==='right_with_space'?n+' '+symbol:symbol+n
}
export default function ReferenceDataScreen({ kind, form = false }: { kind: Kind; form?: boolean }) {
  const config=configs[kind], {session}=useAuth(), navigate=useNavigate(), [params]=useSearchParams()
  const edit=params.get('edit'), [rows,setRows]=useState<Row[]>([]), [values,setValues]=useState<Record<string,string>>({})
  const [loading,setLoading]=useState(true), [error,setError]=useState(''), [busy,setBusy]=useState(false), [revision,setRevision]=useState(0)
  const readOnly=import.meta.env.VITE_REVIEW_READONLY==='true'
  useEffect(()=>{
    let active=true;setLoading(true);setError('')
    request<Row[]>('/system-admin/reference/'+kind).then(data=>{
      if(!active)return
      setRows(data)
      if(form){
        const row=edit?data.find(r=>String(r.id)===edit):undefined
        if(edit&&!row){setError('Registro no encontrado.');return}
        setValues(Object.fromEntries(config.fields.map(f=>[f.key,String(row?.[f.key]??f.initial??'')])))
      }
    }).catch(()=>{if(active)setError('No se pudo consultar la información.')}).finally(()=>{if(active)setLoading(false)})
    return()=>{active=false}
  },[kind,form,edit,config,revision])
  async function write(path:string,method:string,body?:Record<string,string>) {
    if(!session||busy||readOnly)return
    setBusy(true);setError('')
    try{
      await request('/system-admin/reference/'+kind+path,{method,headers:{'X-CSRF-Token':session.csrf},...(body?{body:JSON.stringify(body)}:{})})
      if(form)navigate('/pantallas/'+config.list)
      else setRevision(r=>r+1)
    }catch{setError('No fue posible completar la operación. Revise los datos y sus dependencias.')}
    finally{setBusy(false)}
  }
  function submit(e:FormEvent){e.preventDefault();void write(edit?'/'+edit:'',edit?'PUT':'POST',values)}
  const title=(key:string)=>config.fields.find(f=>f.key===key)?.label??labels[key]??key
  const display=(row:Row,key:string)=>{
    if(key==='preview')return preview(row)
    const f=config.fields.find(x=>x.key===key),v=String(row[key]??'—')
    return f?.options?.[v]??(key==='value'&&Number.isFinite(Number(v))?Number(v).toFixed(2):v)
  }
  return <main className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Administración</span><h1>{form?`${edit?'Editar':'Agregar'} ${config.singular}`:config.title}</h1></div>
      <Link className="button" to={'/pantallas/'+(form?config.list:config.form)}>{form?'Volver al listado':'Agregar '+config.singular}</Link></div>
    {error&&<p role="alert">{error}</p>}{loading&&<p role="status">Cargando…</p>}
    {!loading&&form&&(!edit||Object.keys(values).length>0)&&<form className="panel rates-panel form" onSubmit={submit}>
      {(kind==='currencies'?currencyGroups.map(([title,keys])=>({title,fields:keys.map(key=>config.fields.find(f=>f.key===key)!)})):
        [{title:'Información del registro',fields:config.fields}]).map(group=><section className="reference-section" key={group.title}>
      <h2>{group.title}</h2><div className="form-grid">{group.fields.map(f=><label key={f.key}>{f.label}
        {f.options?<select value={values[f.key]??''} onChange={e=>setValues({...values,[f.key]:e.target.value})}>{Object.entries(f.options).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
        :f.type==='textarea'?<textarea value={values[f.key]??''} onChange={e=>setValues({...values,[f.key]:e.target.value})}/>
        :<input type={f.type??'text'} step={f.type==='number'?(f.key==='value'?'0.01':'1'):undefined} required={f.required} maxLength={f.max} value={values[f.key]??''} onChange={e=>setValues({...values,[f.key]:e.target.value})}/>}</label>)}</div></section>)}
      <div className="form-actions"><Link className="button" to={'/pantallas/'+config.list}>Cancelar</Link><button className="button primary" disabled={busy||readOnly}>Guardar</button></div>
    </form>}
    {!loading&&!form&&<div className="panel admin-table-scroll" role="region" aria-label={config.title} tabIndex={0}><table className="admin-table"><thead><tr>
      <th>#</th>{config.columns.map(c=><th key={c}>{title(c)}</th>)}<th>Acción</th></tr></thead><tbody>
      {rows.map((row,i)=><tr key={String(row.id)}><td>{i+1}</td>{config.columns.map(c=><td key={c}>{display(row,c)}</td>)}
        <td><div className="rate-actions"><Link className="button small" to={`/pantallas/${config.form}?edit=${encodeURIComponent(String(row.id))}`}>Editar</Link>
          {config.toggle&&<button className="button small" disabled={busy||readOnly} onClick={()=>void write('/'+row.id+'/status','PATCH')}>Cambiar estado</button>}
          {config.remove&&<button className="button small" disabled={busy||readOnly} onClick={()=>{if(window.confirm('¿Eliminar este registro?'))void write('/'+row.id,'DELETE')}}>Eliminar</button>}</div></td></tr>)}
      {!rows.length&&<tr><td colSpan={config.columns.length+2}>Sin registros.</td></tr>}
    </tbody></table></div>}
  </main>
}
