import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Minus, Plus, LocateFixed } from 'lucide-react';
import { mapBounds, type GeoPoint } from './geo';
import './geo-map.css';

export function CoordinateMap({points,selected,onSelect}:{points:GeoPoint[];selected:string|null;onSelect:(id:string|null)=>void}) {
  const [zoom,setZoom]=useState(1);
  const [pan,setPan]=useState<{id:string|null;x:number;y:number}>({id:null,x:0,y:0});
  const offset=pan.id===selected?pan:{x:0,y:0};
  const canvas=useRef<HTMLDivElement>(null);
  const [size,setSize]=useState({width:800,height:480});
  const patternId=useId().replace(/:/g,'');
  useLayoutEffect(()=>{
    const el=canvas.current;
    if(!el)return;
    const observer=new ResizeObserver(([entry])=>{
      if(entry){const {width,height}=entry.contentRect;if(width>0&&height>0)setSize({width,height});}
    });
    observer.observe(el);return()=>observer.disconnect();
  },[]);
  const drag=useRef<{x:number;y:number;ox:number;oy:number}|null>(null);
  const bounds=mapBounds(points);
  const span=bounds.span/zoom,dy=span*size.height/size.width;
  const target=points.find(p=>p.id===selected);
  const centerLng=(target?.lng??bounds.lng)+offset.x*span/bounds.cos;
  const centerLat=(target?.lat??bounds.lat)-offset.y*dy;
  const project=(lat:number,lng:number)=>({
    x:size.width/2+(lng-centerLng)*bounds.cos/span*size.width,
    y:size.height/2-(lat-centerLat)/dy*size.height
  });
  function focus(id:string) {
    const p=points.find(p=>p.id===id);
    if(!p)return;
    onSelect(id);setZoom(2);
    setPan({id,x:0,y:0});
  }
  const active=points.find(p=>p.id===selected);
  return <div className="geo-map">
    <div className="geo-map-canvas" ref={canvas}>
      <svg viewBox={`0 0 ${size.width} ${size.height}`} aria-label="Mapa de coordenadas registradas" role="group"
        onPointerDown={e=>{if((e.target as Element).closest('[data-marker]'))return;drag.current={x:e.clientX,y:e.clientY,ox:offset.x,oy:offset.y};e.currentTarget.setPointerCapture(e.pointerId);}}
        onPointerMove={e=>{if(!drag.current)return;const r=e.currentTarget.getBoundingClientRect();setPan({id:selected,x:drag.current.ox-(e.clientX-drag.current.x)/r.width,y:drag.current.oy-(e.clientY-drag.current.y)/r.height});}}
        onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}>
        <defs><pattern id={patternId} width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0V80" fill="none" stroke="#cbdad8" strokeWidth="1"/></pattern></defs>
        <rect width="100%" height="100%" fill="#e9f1ef"/><rect width="100%" height="100%" fill={`url(#${patternId})`}/>
        {Array.from({length:4},(_,i)=><g key={i} fill="#536b69" fontSize="11">
          <text x={12+i*(size.width-24)/4} y={size.height-12}>{(centerLng+((12+i*(size.width-24)/4)/size.width-.5)*span/bounds.cos).toFixed(4)}°</text>
          <text x="8" y={24+i*(size.height-48)/4}>{(centerLat-(24+i*(size.height-48)/4-size.height/2)/size.height*dy).toFixed(4)}°</text>
        </g>)}
        {points.map(p=>{const {x,y}=project(p.lat,p.lng);if(x< -20||x>size.width+20||y< -20||y>size.height+20)return null;
          return <g key={p.id} data-marker="true" role="button" tabIndex={0} aria-label={p.label} onClick={()=>focus(p.id)}
            onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();focus(p.id);}}} style={{cursor:'pointer'}}>
            {selected===p.id&&<circle cx={x} cy={y} r="15" fill={p.tone} opacity=".25"/>}
            <circle cx={x} cy={y} r="9" fill={p.tone} stroke="white" strokeWidth="3"/><title>{p.label}</title>
          </g>;
        })}
      </svg>
      <div className="geo-map-controls">
        <button type="button" aria-label="Acercar mapa" disabled={zoom>=16} onClick={()=>{setZoom(z=>Math.min(16,z*2));setPan({id:selected,x:offset.x*2,y:offset.y*2});}}><Plus size={17}/></button>
        <button type="button" aria-label="Alejar mapa" disabled={zoom<=0.5} onClick={()=>{setZoom(z=>Math.max(.5,z/2));setPan({id:selected,x:offset.x/2,y:offset.y/2});}}><Minus size={17}/></button>
        <button type="button" aria-label="Restablecer vista" onClick={()=>{setZoom(1);setPan({id:null,x:0,y:0});onSelect(null);}}><LocateFixed size={17}/></button>
      </div>
    </div>
    <div className="geo-map-caption">Vista local de coordenadas · sin cartografía externa</div>
    {active&&<div className="geo-map-detail" role="status"><strong>{active.label}</strong>{active.details.map((d,i)=><div key={i}>{d}</div>)}<small>{active.lat}, {active.lng}</small></div>}
    {!points.length&&<p role="status">No hay coordenadas disponibles para mostrar.</p>}
  </div>;
}
