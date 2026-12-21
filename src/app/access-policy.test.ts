import { describe, expect, it } from 'vitest'
import { canNavigate, homePath, safeReturn } from './access-policy'

it('limita soporte PQR a las páginas autorizadas por PHP', () => {
  expect(homePath(5)).toBe('/pantallas/pqr_list')
  for (const page of ['pqr_list','pqr_case','view_order','profile']) expect(canNavigate(5,'/pantallas/'+page)).toBe(true)
  for (const page of ['pqr_type_list','orders','add_orders','admin_list']) expect(canNavigate(5,'/pantallas/'+page)).toBe(false)
})

describe('navegación autorizada', () => {
  it('limita libro y excepciones a los roles con acceso en el menú', () => {
    for (const path of ['/pantallas/rider_ledger', '/pantallas/rider_order_cap_exceptions']) {
      expect([1, 2, 3, 4].map(role => canNavigate(role as 1 | 2 | 3 | 4, path))).toEqual([true, false, false, true])
    }
  })
  it('respeta rutas y destinos iniciales de los cuatro roles', () => {
    expect([1, 2, 3, 4].map(role => canNavigate(role as 1 | 2 | 3 | 4, '/pantallas/rate_city_list'))).toEqual([true, false, true, false])
    expect([1, 2, 3, 4].map(role => homePath(role as 1 | 2 | 3 | 4))).toEqual(['/', '/pantallas/ally_list', '/pantallas/rate_city_list', '/'])
    expect(canNavigate(1, '/pantallas/add_delivery_box')).toBe(true)
    expect(canNavigate(2, '/pantallas/add_delivery_box')).toBe(false)
    expect([1,2,3,4].map(role=>canNavigate(role as 1|2|3|4,'/pantallas/clist'))).toEqual([true,false,false,false])
    expect([1,2,3,4].map(role=>canNavigate(role as 1|2|3|4,'/pantallas/code'))).toEqual([true,false,false,false])
  })
  it('rechaza destinos externos y rutas fuera del rol', () => {
    expect(safeReturn('https://example.invalid', 3)).toBe('/pantallas/rate_city_list')
    expect(safeReturn('/pantallas/admin_list', 3)).toBe('/pantallas/rate_city_list')
    expect(canNavigate(1, '/pantallas/desconocida')).toBe(false)
  })
})

it('RV-100 y plantillas respetan el acceso a las rutas', () => {
  expect(canNavigate(1, '/pantallas/add_ally')).toBe(true);
  expect(canNavigate(2, '/pantallas/ally_list')).toBe(true);
  for (const role of [2, 3, 4] as const) {
    expect(canNavigate(role, '/pantallas/add_ally')).toBe(false);
    expect(canNavigate(role, '/pantallas/templatelist')).toBe(false);
  }
});
