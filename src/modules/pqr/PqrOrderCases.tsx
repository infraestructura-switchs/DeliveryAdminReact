import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Eye } from 'lucide-react'
import { useAuth } from '../../shared/auth'
import { useLanguage } from '../../shared/language'
import { pqrStatusLabel } from './pqr-labels'
import './pqr.css'
import { ApiError } from '../../services/admin-api'
import { pqrApi, type PqrCase } from '../../services/pqr-api'

export function PqrOrderCases({id}:{id:string}) {
  const {session}=useAuth()
  const {language}=useLanguage()
  const [rows,setRows]=useState<PqrCase[]>([])
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    if(session?.role!==1&&session?.role!==4&&session?.role!==5)return
    let active=true
    pqrApi.cases(new URLSearchParams({order:id})).then(r=>{if(active)setRows(r)})
      .catch(e=>{if(active&&!(e instanceof ApiError&&e.status===503))setFailed(true)})
    return ()=>{active=false}
  },[id,session?.role])
  if(session?.role!==1&&session?.role!==4&&session?.role!==5)return null
  if(!rows.length&&!failed)return null
  const english=language==='en'
  return <section className="panel order-card order-detail-wide pqr-page"><h2>{english?'PQR cases':'Casos PQR'}</h2>
    {failed?<p className="form-error" role="alert">{english?'Could not load cases.':'No se pudieron consultar los casos.'}</p>:<ul className="pqr-order-list">{rows.map(r=><li key={r.id}>
      <Link className="button small" to={'/pantallas/pqr_case?id='+r.id}><Eye aria-hidden="true"/>{r.code}</Link>
      <span>{english?r.title_en:r.title_es}</span><span className="pqr-status">{pqrStatusLabel(r.status,english)}</span>
    </li>)}</ul>}
  </section>
}
