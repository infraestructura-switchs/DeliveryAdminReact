import { describe, expect, it } from 'vitest'
import { canManageCatalog } from './catalog-permissions'
import { canNavigate } from './access-policy'

describe('permisos del catálogo', () => {
  it('conserva lectura y restringe las acciones y rutas por rol', () => {
    for (const role of [1, 2, 3, 4, 5] as const) {
      expect(canManageCatalog(role, 'products')).toBe(role === 1)
      expect(canManageCatalog(role, 'timeslots')).toBe(role === 1)
      for (const kind of ['categories', 'subcategories']) {
        expect(canManageCatalog(role, kind)).toBe(role === 1 || role === 2)
      }
      expect(canNavigate(role, '/pantallas/product')).toBe(role === 1)
      expect(canNavigate(role, '/pantallas/import')).toBe(role === 1)
    }
    for (const path of ['productlist', 'categorylist', 'subcategorylist', 'ally_list']) {
      expect(canNavigate(2, '/pantallas/' + path)).toBe(true)
    }
    expect(canNavigate(2, '/pantallas/tlist')).toBe(false)
  })
})
