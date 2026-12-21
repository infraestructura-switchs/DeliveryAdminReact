import { describe, expect, it } from 'vitest';
import { coordinates, mapBounds, type GeoPoint } from './geo';

describe('coordenadas del mapa local',()=>{
  it('rechaza ubicaciones ausentes, inválidas y coordenadas cero',()=>{
    for(const pair of [[null,1],['',1],['x',1],[91,2],[1,181],[0,2],[1,0]]){
      expect(coordinates(pair[0],pair[1])).toBeNull();
    }
  });
  it('conserva coordenadas válidas y encuadra todos los puntos',()=>{
    expect(coordinates('4.08','-76.2')).toEqual({lat:4.08,lng:-76.2});
    const points:GeoPoint[]=[{id:'1',lat:4,lng:-76,label:'Uno',tone:'#000',details:[]},
      {id:'2',lat:4.1,lng:-76.1,label:'Dos',tone:'#000',details:[]}];
    const b=mapBounds(points);
    for(const p of points){
      expect(Math.abs(p.lng-b.lng)*b.cos).toBeLessThan(b.span/2);
      expect(Math.abs(p.lat-b.lat)).toBeLessThan(b.span*3/10);
    }
  });
  it('admite cero o un punto sin divisiones por cero',()=>{
    expect(mapBounds([]).span).toBeGreaterThan(0);
    expect(mapBounds([{id:'1',lat:4,lng:-76,label:'Uno',tone:'#000',details:[]}]).span).toBeGreaterThan(0);
  });
});
