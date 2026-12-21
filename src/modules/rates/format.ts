import type { CityRate } from '../../services/admin-api'

export function formatAmount(value: string | null) {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value ?? '0')
  if (!match) return '—'
  const fraction = (match[3] ?? '').padEnd(3, '0')
  let cents = BigInt(match[2]!) * 100n + BigInt(fraction.slice(0, 2))
  if (Number(fraction[2]) >= 5) cents++
  const sign = match[1] && cents !== 0n ? '-' : ''
  return sign + (cents / 100n).toLocaleString('es-CO') + ',' + (cents % 100n).toString().padStart(2, '0')
}

export const rateHeaders = ['Número de Serie', 'Valor Base', 'Adicional', 'Fecha de Inicio', 'Fecha de Fin', 'Ciudad', 'Estado', 'Acción']
export function displayCells(row: CityRate) {
  return [String(row.serial), formatAmount(row.baseValue), formatAmount(row.additional), row.startDate ?? '',
    row.endDate ?? '', row.city ?? '', row.published ? 'Publicado' : 'No Publicado', '']
}

export function matchesRate(row: CityRate, query: string) {
  const text = displayCells(row).join(' ').toLocaleLowerCase('es-CO')
  return query.trim().toLocaleLowerCase('es-CO').split(/\s+/).every(word => text.includes(word))
}
