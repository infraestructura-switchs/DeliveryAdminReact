import type { AdminRole } from '../services/admin-api'

export function canManageCatalog(role: AdminRole | undefined, kind: string) {
  if (kind === 'categories' || kind === 'subcategories') return role === 1 || role === 2
  return (kind === 'products' || kind === 'timeslots') && role === 1
}
