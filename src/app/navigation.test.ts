import { describe, expect, it } from 'vitest'
import { roleNavigation, screenPath } from './navigation'

describe('navegación derivada de PHP', () => {
  it('conserva los conjuntos de navegación, incluido soporte PQR', () => {
    expect([1, 2, 3, 4, 5].map(r => roleNavigation(r)?.groups.length)).toEqual([9, 2, 1, 5, 1])
  })
  it('resuelve las rutas en React sin navegar a PHP', () => {
    expect(screenPath('dashboard.php')).toBe('/')
    expect(screenPath('add_orders.php')).toBe('/pantallas/add_orders')
    for (const role of [1, 2, 3, 4]) {
      for (const item of roleNavigation(role)?.groups.flatMap(g => g.items) ?? []) {
        expect(screenPath(item.href)).not.toMatch(/\.php$/)
      }
    }
  })
})
