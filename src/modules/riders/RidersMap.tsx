import { useState } from 'react';
import { Link } from 'react-router';
import { GeoMap } from '../../shared/maps/GeoMap';
import { coordinates, type GeoPoint } from '../../shared/maps/geo';
import type { RiderRow } from '../../services/riders-api';

const value=(r:RiderRow,k:string)=>String(r[k]??'');
const presence:Record<string,string>={active:'En línea',stale:'Sin señal reciente',offline:'Fuera de línea'};
const tones:Record<string,string>={active:'#16814d',stale:'#b66a0a',offline:'#697681'};

export function RidersMap({rows}:{rows:RiderRow[]}) {
  const [selected,setSelected]=useState<string|null>(null);
  const points:GeoPoint[]=rows.flatMap(r=>{
    const coord=coordinates(r.latitude,r.longitude);
    if(!coord)return [];
    return [{id:value(r,'id'),...coord,label:value(r,'name'),tone:tones[value(r,'presence')]??'#697681',
      details:[value(r,'neighborhood')||'Sin barrio',value(r,'active_orders')+' pedidos activos',presence[value(r,'presence')]??'Sin información']}];
  });
  return <div className="geo-layout">
    <div className="panel rates-panel"><GeoMap points={points} selected={selected} onSelect={setSelected}/></div>
    <aside className="panel rates-panel geo-side"><h2>Repartidores</h2>
      <Link className="button" to="/pantallas/riderlist">Lista de repartidores</Link>
      {!rows.length?<p role="status">No hay repartidores disponibles.</p>:<ul>{rows.map(r=>{
        const id=value(r,'id'),state=value(r,'presence'),available=!!coordinates(r.latitude,r.longitude);
        return <li key={id}><button className="button small" type="button" disabled={!available} aria-pressed={selected===id} onClick={()=>setSelected(id)}>{value(r,'name')}</button>
          <small>{value(r,'neighborhood')||'Sin barrio'} · {value(r,'active_orders')} pedidos activos</small>
          <span className={'geo-presence '+state}>{presence[state]??'Sin información'}{state==='stale'&&r.age_minutes!=null?' · '+value(r,'age_minutes')+' min':''}</span>
          {!available&&<small>Ubicación ausente</small>}
        </li>;
      })}</ul>}
    </aside>
  </div>;
}
