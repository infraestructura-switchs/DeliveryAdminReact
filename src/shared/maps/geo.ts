export type GeoPoint = { id:string; lat:number; lng:number; label:string; tone:string; details:string[] };

export function coordinates(lat:unknown,lng:unknown):{lat:number;lng:number}|null {
  if(lat==null||lng==null||String(lat).trim()===''||String(lng).trim()==='')return null;
  const a=Number(lat),b=Number(lng);
  return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180&&a!==0&&b!==0?{lat:a,lng:b}:null;
}

export function mapBounds(points:GeoPoint[]) {
  if(!points.length)return {lat:0,lng:0,span:0.01,cos:1};
  const lat=(Math.min(...points.map(p=>p.lat))+Math.max(...points.map(p=>p.lat)))/2;
  const lng=(Math.min(...points.map(p=>p.lng))+Math.max(...points.map(p=>p.lng)))/2;
  const cos=Math.max(0.01,Math.cos(lat*Math.PI/180));
  const span=Math.max(0.002, ...points.map(p=>Math.max(Math.abs(p.lat-lat)*2*5/3,Math.abs(p.lng-lng)*2*cos))) * 1.3;
  return {lat,lng,span,cos};
}
