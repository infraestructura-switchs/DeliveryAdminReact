import { describe, expect, it } from 'vitest'
import { displayCells, formatAmount, matchesRate } from './format'
import type { CityRate } from '../../services/admin-api'

const row: CityRate = { serial: 1, baseValue: '12345.678900', additional: null, startDate: '2025-01-01', endDate: null, city: 'Ciudad sintética', published: true }
describe('tarifas', () => {
  it('redondea decimales sin pérdida de precisión', () => {
    expect(formatAmount('12345.678900')).toBe('12.345,68')
    expect(formatAmount('9999999999999999.995')).toBe('10.000.000.000.000.000,00')
    expect(formatAmount('-0.005')).toBe('-0,01')
    expect(formatAmount(null)).toBe('0,00')
  })
  it('presenta y busca únicamente los campos del listado', () => {
    expect(displayCells(row)).toEqual(['1', '12.345,68', '0,00', '2025-01-01', '', 'Ciudad sintética', 'Publicado', ''])
    expect(matchesRate(row, 'ciudad publicado')).toBe(true)
    expect(matchesRate(row, 'sin coincidencia')).toBe(false)
  })
})
