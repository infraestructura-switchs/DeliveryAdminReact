import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CoordinateMap } from './CoordinateMap';
import type { GeoPoint } from './geo';
import './geo-map.css';

// Same-origin tiles are served by the isolated local cartographic service.
const tileUrl = '/maps/tiles/{z}/{x}/{y}.png';

export function GeoMap(props:{points:GeoPoint[];selected:string|null;onSelect:(id:string|null)=>void}) {
  return <StreetMap {...props}/>;
}

function StreetMap({points,selected,onSelect}:{points:GeoPoint[];selected:string|null;onSelect:(id:string|null)=>void}) {
  const element=useRef<HTMLDivElement>(null);
  const map=useRef<L.Map|null>(null);
  const layer=useRef<L.LayerGroup|null>(null);
  const select=useRef(onSelect);
  const [failed,setFailed]=useState(false);
  const [fallback,setFallback]=useState(false);
  const signature=JSON.stringify(points);
  useEffect(()=>{select.current=onSelect;},[onSelect]);
  useEffect(()=>{
    if(!element.current||fallback)return;
    const instance=L.map(element.current,{scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false}).setView([4.08466,-76.19536],12);
    map.current=instance;
    const tiles=L.tileLayer(tileUrl,{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});
    let errors=0,loaded=0;
    tiles.on('loading',()=>{errors=0;loaded=0;});
    tiles.on('tileerror',()=>{errors++;setFailed(true);});
    tiles.on('tileload',()=>{loaded++;});
    tiles.on('load',()=>{setFailed(errors>0);if(errors>0&&loaded===0)setFallback(true);});
    tiles.addTo(instance);
    layer.current=L.layerGroup().addTo(instance);
    const observer=new ResizeObserver(()=>instance.invalidateSize());
    observer.observe(element.current);
    return ()=>{observer.disconnect();instance.stop();instance.remove();map.current=null;layer.current=null;};
  },[fallback]);
  useEffect(()=>{
    const instance=map.current, markers=layer.current;
    if(!instance||!markers)return;
    markers.clearLayers();
    const locations=JSON.parse(signature) as GeoPoint[];
    for(const p of locations){
      const pin=document.createElement('span');
      pin.className='geo-map-pin'+(p.id===selected?' selected':'');pin.style.backgroundColor=p.tone;
      const dot=L.marker([p.lat,p.lng],{title:p.label,keyboard:true,icon:L.divIcon({html:pin,className:'geo-map-marker',iconSize:[22,22],iconAnchor:[11,11]})});
      const label=document.createElement('span');label.textContent=p.label;
      dot.bindTooltip(label);dot.on('click',()=>select.current(p.id));dot.addTo(markers);
    }
  },[signature,selected,fallback]);
  const boundsSignature=JSON.stringify(points.map(p=>[p.lat,p.lng]));
  useEffect(()=>{
    const instance=map.current;
    const locations=JSON.parse(boundsSignature) as [number,number][];
    if(instance&&locations.length)instance.fitBounds(locations,{padding:[30,30],maxZoom:15});
  },[boundsSignature,fallback]);
  useEffect(()=>{
    const instance=map.current;
    const p=(JSON.parse(signature) as GeoPoint[]).find(x=>x.id===selected);
    if(instance&&p)instance.setView([p.lat,p.lng],Math.max(instance.getZoom(),15));
  },[selected,signature,fallback]);
  const active=points.find(p=>p.id===selected);
  if(fallback)return <><p role="status">La cartografía no está disponible. Se muestra la vista de coordenadas.</p><CoordinateMap points={points} selected={selected} onSelect={onSelect}/></>;
  return <div className="geo-map">
    <div ref={element} className="geo-street-map" aria-label="Mapa cartográfico"/>
    <button type="button" className="button small geo-map-reset" onClick={()=>{onSelect(null);if(points.length)map.current?.fitBounds(points.map(p=>[p.lat,p.lng]),{padding:[30,30],maxZoom:15});}}>Restablecer vista</button>
    {failed&&<p role="status">No se pudo cargar parte de la cartografía.</p>}
    {!points.length&&<p role="status">No hay coordenadas disponibles para mostrar.</p>}
    {active&&<div className="geo-map-detail" role="status"><strong>{active.label}</strong>{active.details.map((d,i)=><div key={i}>{d}</div>)}</div>}
  </div>;
}
