import policy from './php-access-policy.json'
import { roleNavigation, screenPath } from './navigation'
import type { AdminRole } from '../services/admin-api'

const known = new Map<string, string>([['/', 'dashboard.php']])
known.set('/pantallas/rider_ledger', 'rider_ledger.php')
known.set('/pantallas/rider_order_cap_exceptions', 'rider_order_cap_exceptions.php')
for (const page of ['pqr_list','pqr_case','pqr_type_list','pqr_type']) {
  known.set('/pantallas/'+page,page+'.php')
}
for (const role of [1, 2, 3, 4, 5] as const) {
  const nav = roleNavigation(role)
  for (const item of [...(nav?.quick ?? []), ...(nav?.groups.flatMap(g => g.items) ?? [])]) {
    known.set(screenPath(item.href), item.href)
  }
}
for (const href of ['profile.php', 'admin_list.php', 'setting.php']) known.set(screenPath(href), href)
for (const href of ['security_users.php','security_user.php']) known.set(screenPath(href),href)
for (const page of ['order_issue_reason_list','order_issue_reason','currency_list','add_currency','denomination_list','add_denomination','identification_document_list','identification_document']) {
  known.set(screenPath(page+'.php'),page+'.php')
}

for (const page of ['area', 'add_rate_city', 'add_rate_neighborhood', 'add_rate_destination']) {
  known.set('/pantallas/' + page, page + '.php');
}
for (const page of ['delivery_box_list', 'add_delivery_box', 'delivery_box_type_list', 'add_delivery_box_type']) {
  known.set('/pantallas/' + page, page + '.php');
}
for (const page of ['recharge_deliveryboy','reports', 'commission_report', 'cash_register_sessions', 'cash_register_session','home_section_list','home_section','profile','admin_list','admin_user','couponlist','coupon','setting','payment_list','paymentgateway_list','templatelist','template','bannerlist','banner','order','orders','order_board','orders_map','view_order','assign_delivery_boy','orderrate','add_orders','riderlist','riders_map','add_rider','delivery_box_by_rider_list','add_delivery_box_by_rider','user','address','ally_list','add_ally','ally_address','box_ally_list','master_detail_ally_box','categorylist','category','subcategorylist','subcategory','productlist','product','import','tlist','timesloat','clist','code']) {
  known.set('/pantallas/' + page, page + '.php');
}
export function canNavigate(role: AdminRole, path: string) {
  if (role !== 1 && ['/pantallas/product', '/pantallas/import'].includes(path)) return false
  const href = known.get(path)
  const rule: { full: boolean; pages: string[]; home: string } | undefined = policy[String(role) as keyof typeof policy]
  return !!href && !!rule && (rule.full || rule.pages.includes(href))
}

export function homePath(role: AdminRole) {
  const home = policy[String(role) as keyof typeof policy].home
  return home === 'dashboard.php' ? '/' : screenPath(home)
}

export function safeReturn(value: string | null, role: AdminRole) {
  const path = value === 'tarifas' ? '/pantallas/rate_city_list' : value
  return path && canNavigate(role, path) ? path : homePath(role)
}
