import { useState } from 'react';
import { GeoMap } from '../../shared/maps/GeoMap';
import { coordinates, type GeoPoint } from '../../shared/maps/geo';
import type { OrderRow } from '../../services/orders-api';

const value=(r:OrderRow,k:string)=>String(r[k]??'');
const orderLabel=(id:string)=>'#'+id.replace(/^#+\s*/,'');
const labels:Record<string,string>={pending:'Pendiente',asignado:'Asignado',processing:'En proceso',completed:'Completado',cancelled:'Cancelado'};
const tones:Record<string,string>={pending:'#b66a0a',asignado:'#4269aa',processing:'#7451a3',completed:'#16814d',cancelled:'#697681'};
export function OrdersMap({rows}:{rows:OrderRow[]}) {
  const [selected,setSelected]=useState<string|null>(null);
  const points:GeoPoint[]=rows.flatMap(r=>{
    const coord=coordinates(r.latitude,r.longitude);
    if(!coord)return [];
    const status=value(r,'status').toLowerCase();
    return [{id:value(r,'id'),...coord,label:orderLabel(value(r,'oid')||value(r,'id')),tone:tones[status]??'#7451a3',
      details:[value(r,'address')||value(r,'destination_address')||'Sin dirección',value(r,'rider_name')||'Sin repartidor',labels[status]??status]}];
  });
  return <div className="geo-layout">
    <div className="panel rates-panel"><GeoMap points={points} selected={selected} onSelect={setSelected}/></div>
    <aside className="panel rates-panel geo-side"><h2>Pedidos ({rows.length})</h2>
      {!rows.length?<p role="status">No hay pedidos para este filtro.</p>:<ul>{rows.map(r=>{
        const id=value(r,'id'),status=value(r,'status').toLowerCase(),available=!!coordinates(r.latitude,r.longitude);
        return <li key={id}><strong>{orderLabel(value(r,'oid')||id)}</strong>
          <small>{value(r,'address')||value(r,'destination_address')||'Sin dirección'} · {value(r,'rider_name')||'Sin repartidor'}</small>
          <span className="geo-presence">{labels[status]??status}</span>
          <button className="button small" type="button" disabled={!available} aria-pressed={selected===id} onClick={()=>setSelected(id)}>GPS</button>
        </li>;
      })}</ul>}
    </aside>
  </div>;
}
