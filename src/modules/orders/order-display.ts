export const orderCode=(publicCode:unknown,internalId:unknown)=>
  '#'+String(publicCode||internalId||'').trim().replace(/^#+/,'')

const dateFormat=new Intl.DateTimeFormat('es-CO',{day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'})
export function orderDate(value:unknown) {
  const match=/^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/.exec(String(value??''))
  if(!match)return '—'
  const [,year,month,day]=match
  const date=new Date(Date.UTC(Number(year),Number(month)-1,Number(day)))
  if(date.getUTCFullYear()!==Number(year)||date.getUTCMonth()!==Number(month)-1||date.getUTCDate()!==Number(day))return '—'
  return dateFormat.format(date)
}
export function orderDisplayDate(row:Record<string,string|number|null>) {
  return row.ddate ? {label:'Entrega programada',value:orderDate(row.ddate)}
    : {label:'Fecha de creación',value:orderDate(row.order_date)}
}
export function matchesOrder(row:Record<string,string|number|null>,query:string) {
  const q=query.trim().toLocaleLowerCase('es-CO')
  if(!q)return true
  const normalize=(v:unknown)=>String(v??'').trim().replace(/^#+/,'').toLocaleLowerCase('es-CO')
  if(q.startsWith('id:'))return normalize(row.id)===normalize(q.slice(3))
  if(q.startsWith('código:')||q.startsWith('codigo:'))return normalize(row.oid)===normalize(q.slice(7))
  const needle=normalize(q)
  if(!needle)return true
  if(q.startsWith('#'))return normalize(row.oid||row.id)===needle
  if(/^\d+$/.test(needle))
    return normalize(row.id)===needle||normalize(row.oid)===needle
  return Object.values(row).some(v=>normalize(v).includes(needle))
}
