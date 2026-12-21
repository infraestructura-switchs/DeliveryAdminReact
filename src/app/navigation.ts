import data from './php-navigation.json'

export type NavItem = { label: string; labelEn: string; href: string; icon: string }
export type NavGroup = { id: string; label: string; labelEn: string; open: boolean; items: NavItem[] }
type RoleNavigation = { quick: NavItem[]; groups: NavGroup[] }
const navigation = data as unknown as Record<string, RoleNavigation | Record<string, string>>

export const roleNavigation = (role: number) => navigation[String(role)] as RoleNavigation | undefined
export const uiTranslations = navigation.ui as Record<string, string>

// PHP names identify reference screens; the SPA owns every destination.
export function screenPath(php: string) {
  if (php === 'dashboard.php') return '/'
  return '/pantallas/'+php.replace(/\.php$/, '')
}

export function screenLabel(path: string, english: boolean) {
  const item = [1, 2, 3, 4, 5].flatMap(role => {
    const nav = roleNavigation(role)
    return nav ? [...nav.quick, ...nav.groups.flatMap(group => group.items)] : []
  }).find(entry => screenPath(entry.href) === path)
  return item ? (english ? item.labelEn : item.label) : undefined
}
