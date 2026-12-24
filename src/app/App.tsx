import { CashRegisterScreen } from '../modules/finance/CashRegisterScreen';
import { CommissionReportScreen } from '../modules/finance/CommissionReportScreen';
import LegacyFormRoute from './LegacyFormRoute';
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router'
import { Bike, ChevronDown, ClipboardList, Handshake, House, Languages, MapPin, Menu, Package, Search, Settings, ShoppingBag, Tag, UserRound, Users } from 'lucide-react'
import { LanguageProvider, useLanguage } from '../shared/language'
import { AuthProvider, useAuth } from '../shared/auth'
import { ApiError } from '../services/admin-api'
import { ApiDiagnostic } from '../shared/forms/ApiDiagnostic'
import { pqrApi } from '../services/pqr-api'
import { canNavigate, homePath, safeReturn } from './access-policy'
import { roleNavigation, screenLabel, screenPath } from './navigation'
import type { NavGroup } from './navigation'

const SystemTemplates = lazy(() => import('../modules/system-templates/SystemTemplatesScreen'))
const PqrScreen = lazy(() => import('../modules/pqr/PqrScreen'))
const FeedbackScreen = lazy(() => import('../modules/feedback/FeedbackScreen'))
const CountryCodesScreen = lazy(() => import('../modules/country-codes/CountryCodesScreen'))
const DeliveryBoxesScreen = lazy(() => import('../modules/delivery-boxes/DeliveryBoxesScreen'))
const DistanceRidersScreen = lazy(() => import('../modules/orders/DistanceRidersScreen'))
const OrderExportScreen = lazy(() => import('../modules/orders/OrderExportScreen'))
const SystemBanners = lazy(() => import('../modules/system-banners/SystemBannersScreen'))
const SystemProfile = lazy(() => import('../modules/system-admin/SystemAdmin').then(m=>({default:m.SystemProfile})))
const SystemAdmins = lazy(() => import('../modules/system-admin/SystemAdmin').then(m=>({default:m.SystemAdmins})))
const ReferenceData = lazy(() => import('../modules/system-admin/ReferenceDataScreen'))
const SecurityUsers = lazy(() => import('../modules/system-admin/SecurityUsers').then(m=>({default:m.SecurityUsers})))
const SystemCoupons = lazy(() => import('../modules/system-coupons/SystemCouponsScreen'))
const SettingsScreen = lazy(() => import('../modules/system/SettingsScreen'))
const HomeSections = lazy(() => import('../modules/system/HomeSections'))
const FinanceScreen = lazy(() => import('../modules/finance/FinanceScreen'))
const Dashboard = lazy(() => import('../modules/dashboard/Dashboard'))
const CityRates = lazy(() => import('../modules/rates/CityRates'))
const CoverageScreen = lazy(() => import('../modules/coverage/CoverageScreen'))
const CatalogScreen = lazy(() => import('../modules/catalog/CatalogScreen'))
const OrdersScreen = lazy(() => import('../modules/orders/OrdersScreen'))
const OrderPendingForm = lazy(() => import('../modules/orders/OrdersScreen').then(m => ({default:m.OrderPendingForm})))
const RidersScreen = lazy(() => import('../modules/riders/RidersScreen'))
const RiderLedgerScreen = lazy(() => import('../modules/riders/RiderLedgerScreen'))
const RiderCapsScreen = lazy(() => import('../modules/riders/RiderCapsScreen'))
const RiderProfileScreen = lazy(() => import('../modules/riders/RiderProfileScreen'))
const PartnersScreen = lazy(() => import('../modules/clients-allies/PartnersScreen'))
const CatalogImport = lazy(() => import('../modules/catalog/CatalogImport'))
const icons = { home: House, orders: Package, riders: Bike, catalog: Tag, coverage: MapPin, partners: Handshake, customers: Users, system: Settings }
const account = [ ['Perfil', 'profile.php'], ['Usuarios del panel', 'admin_list.php'], ['Usuarios y seguridad', 'security_users.php'], ['Configuraciones', 'setting.php'] ] as const

function Sidebar({ close, expand, collapsed }: { close: () => void; expand: () => void; collapsed: boolean }) {
  const { pathname, search: locationSearch } = useLocation();
  const { language } = useLanguage()
  const { session } = useAuth()
  const role = session?.role ?? 1
  const [pqrCount,setPqrCount]=useState(0)
  useEffect(()=>{
    let active=true
    if(session&&[1,4,5].includes(session.role))void pqrApi.count().then(r=>{if(active)setPqrCount(r.count)}).catch(()=>{if(active)setPqrCount(0)})
    else setPqrCount(0)
    return ()=>{active=false}
  },[session,pathname])
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string[]>(['home'])
  const groups = roleNavigation(role)?.groups ?? []
  const label = (g: NavGroup) => language === 'en' ? g.labelEn : g.label
  const filtered = groups.map(g => ({ ...g, items: g.items.filter(i => !query.trim() || (language === 'en' ? i.labelEn : i.label).toLocaleLowerCase().includes(query.toLocaleLowerCase()) || label(g).toLocaleLowerCase().includes(query.toLocaleLowerCase())) })).filter(g => g.items.length)
  return <>
    <button className="drawer-scrim" type="button" aria-label="Cerrar menú" onClick={close} />
    <aside className="sidebar" aria-label="Barra lateral">
      <Link to="/" className="brand" aria-label="CHASQUI, ir al inicio" onClick={close}><img src="/chasqui-logo.png" alt="CHASQUI · Agremiación de Domiciliarios de Tuluá" /></Link>
      <nav className="side-nav" aria-label="Navegación principal">
        <label className="menu-search"><Search aria-hidden="true" /><span className="sr-only">Buscar en el menú</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder={language === 'en' ? 'Search menu' : 'Buscar menú'} /></label>
        {!query && <div className="quick-links">{roleNavigation(role)?.quick.filter(i => canNavigate(role, screenPath(i.href))).map(i => <Link key={i.href} to={screenPath(i.href)} onClick={close} className={((pathname === '/pantallas/product' || pathname === '/pantallas/productlist') && (new URLSearchParams(locationSearch).has('nuevo') || pathname === '/pantallas/product' ? i.href === 'product.php' : i.href === 'productlist.php')) ? 'active' : undefined} aria-current={((pathname === '/pantallas/product' || pathname === '/pantallas/productlist') && (new URLSearchParams(locationSearch).has('nuevo') || pathname === '/pantallas/product' ? i.href === 'product.php' : i.href === 'productlist.php')) ? 'page' : undefined}>{language === 'en' ? i.labelEn : i.label}</Link>)}</div>}
        {filtered.map(g => {
          const Icon = icons[g.id as keyof typeof icons] ?? ClipboardList
          const expanded = (!!query.trim() || open.includes(g.id)) || ((pathname === '/pantallas/product' || pathname === '/pantallas/productlist') && g.items.some(i => i.href === 'product.php'))
          return <div className="nav-group" key={g.id}>
            <button className="side-link group-toggle" type="button" aria-label={label(g)} aria-expanded={expanded && !collapsed} onClick={() => { if (collapsed) { expand(); setOpen([g.id]) } else setOpen(old => old.includes(g.id) ? old.filter(id => id !== g.id) : [...old, g.id]) }}>
              <Icon aria-hidden="true" /><span>{label(g)}</span><ChevronDown className="nav-chevron" aria-hidden="true" />
            </button>
            {expanded && <div className="sub-links">{g.items.filter(i => canNavigate(role, screenPath(i.href))).map(i => <NavLink key={i.href} to={i.href === 'product.php' && pathname === '/pantallas/productlist' ? '/pantallas/productlist?nuevo=1' : screenPath(i.href)} end onClick={close} className={({ isActive }) => { const params = new URLSearchParams(locationSearch); const productPage = pathname === '/pantallas/product' || pathname === '/pantallas/productlist'; if (productPage && (i.href === 'product.php' || i.href === 'productlist.php')) return (params.has('nuevo') || pathname === '/pantallas/product' ? i.href === 'product.php' : i.href === 'productlist.php') ? 'active' : ''; return isActive ? 'active' : ''; } } aria-current={((pathname === '/pantallas/product' || pathname === '/pantallas/productlist') && (i.href === 'product.php' || i.href === 'productlist.php')) ? ((new URLSearchParams(locationSearch).has('nuevo') || pathname === '/pantallas/product' ? i.href === 'product.php' : i.href === 'productlist.php') ? 'page' : false) : undefined}>{language === 'en' ? i.labelEn : i.label}{i.href==='pqr_list.php'&&pqrCount>0&&<span className="pqr-nav-badge" aria-label={pqrCount+' PQR abiertos'}>{pqrCount}</span>}</NavLink>)}</div>}
          </div>
        })}
        {!filtered.length && <p className="menu-empty">Sin resultados</p>}
      </nav>
      <div className="sidebar-bottom"><span className="environment-dot" /> {session ? `Sesión local · Rol ${session.role}` : 'Vista previa · Rol 1'}</div>
    </aside>
  </>
}

function Topbar({ toggle }: { toggle: () => void }) {
  const { language, setLanguage, t } = useLanguage()
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState<{ cause: unknown } | null>(null)
  const [accountOpen, setAccountOpen] = useState(false)
  const [languageOpen, setLanguageOpen] = useState(false)
  const [menuQuery,setMenuQuery] = useState('')
  const nav=session?roleNavigation(session.role):undefined
  const menuItems=nav?[...nav.quick,...nav.groups.flatMap(g=>g.items)]:[]
  const matches=menuItems.filter((item,index)=>menuItems.findIndex(i=>i.href===item.href)===index &&
    !!session && canNavigate(session.role,screenPath(item.href)) &&
    (language==='en'?item.labelEn:item.label).toLocaleLowerCase().includes(menuQuery.trim().toLocaleLowerCase()))
  return <header className="topbar">
    <button className="icon-button menu-toggle" type="button" aria-label="Alternar menú" onClick={toggle}><Menu /></button>
      <div className="top-search-wrap" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setMenuQuery('')}}>
        <label className="global-search"><Search aria-hidden="true" /><span className="sr-only">{language==='en'?'Search menu':'Buscar en el menú'}</span>
          <input type="search" value={menuQuery} placeholder={language==='en'?'Search menu':'Buscar en el menú…'}
            onChange={e=>setMenuQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setMenuQuery('')}} /></label>
        {menuQuery.trim()&&<div className="top-search-results" aria-label="Resultados del menú">
          {matches.length?matches.map(item=><Link key={item.href} to={screenPath(item.href)} onClick={()=>setMenuQuery('')}>
            {language==='en'?item.labelEn:item.label}</Link>):<span>Sin resultados</span>}
        </div>}
      </div>
    <div className="topbar-tools">
      {import.meta.env.VITE_SYNTHETIC_LAB==='true'&&session&&<span className="lab-write-indicator" role="status">Entorno de pruebas — Escritura habilitada</span>}
      <div className="account-wrap"><button className="language-button" type="button" aria-expanded={languageOpen} aria-label="Idioma" onClick={() => { setLanguageOpen(!languageOpen); setAccountOpen(false) }}><Languages /><span>{language.toUpperCase()}</span><ChevronDown /></button>
        {languageOpen && <div className="popover account-popover"><button onClick={() => { setLanguage('es'); setLanguageOpen(false) }}>Español</button><button onClick={() => { setLanguage('en'); setLanguageOpen(false) }}>Inglés</button></div>}
      </div>
      <span className="tool-divider" />
      <div className="account-wrap"><button className="account-button" type="button" aria-expanded={accountOpen} onClick={() => { setAccountOpen(!accountOpen); setLanguageOpen(false) }}><span className="account-avatar"><UserRound /></span><span>Perfil</span><ChevronDown /></button>
        {accountOpen && <div className="popover account-popover">{session ? <>{account.filter(([, href]) => canNavigate(session.role, screenPath(href))).map(([label, href]) => <Link key={href} to={screenPath(href)} onClick={() => setAccountOpen(false)}>{t(label)}</Link>)}<button onClick={() => { void logout().then(() => { setAccountOpen(false); setLogoutError(null); navigate('/acceso') }).catch((cause: unknown) => setLogoutError({ cause })) }}>{t('Cerrar sesión')}</button></> : <Link to="/acceso" onClick={() => setAccountOpen(false)}>{t('Iniciar sesión')}</Link>}</div>}
        {logoutError && <p role="alert">No se pudo cerrar la sesión.<ApiDiagnostic cause={logoutError.cause} /></p>}
      </div>
    </div>
  </header>
}

function LoginPage() {
  const { t } = useLanguage()
  const { login, unavailable } = useAuth()
  const { search } = useLocation()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ message: string; cause: unknown } | null>(null)
  return <main className="login-page"><section className="login-card" aria-labelledby="login-title">
    <img src="/chasqui-logo.png" alt="CHASQUI" /><h1 id="login-title">{t('Iniciar sesión')}</h1>
    {unavailable && <p role="alert">El servicio de acceso no está disponible.</p>}
    {error && <p role="alert">{error.message}<ApiDiagnostic cause={error.cause} /></p>}
    <form onSubmit={e => {
      e.preventDefault()
      const data = new FormData(e.currentTarget)
      setBusy(true); setError(null)
      void login(String(data.get('username')), String(data.get('password'))).then(result => {
        navigate(safeReturn(new URLSearchParams(search).get('volver'), result.role), { replace: true })
      }).catch((cause: unknown) => setError({
        message: cause instanceof ApiError && cause.status === 401 ? 'Credenciales inválidas.' : 'No se pudo iniciar sesión.',
        cause,
      }))
        .finally(() => setBusy(false))
    }}>
      <label>{t('Correo Electrónico')}<input name="username" type="text" autoComplete="username" required /></label>
      <label>{t('Contraseña')}<input name="password" type="password" autoComplete="current-password" required /></label>
      <button className="button primary login-submit" type="submit" disabled={busy}>{t('Iniciar sesión')}</button>
    </form>
    {import.meta.env.VITE_SYNTHETIC_LAB === 'true'
      ? <p className="back-link">Acceso del administrador del laboratorio local</p>
      : <Link to="/" className="back-link">Volver a la vista previa</Link>}
  </section></main>
}

function ActivationPage() {
  return <main className="login-page"><section className="login-card" aria-labelledby="activation-title">
    <img src="/chasqui-logo.png" alt="CHASQUI"/><h1 id="activation-title">Activar administrador</h1>
    <p role="status">La pantalla conserva el campo de activación del PHP. La validación requiere un servicio de licencias externo y permanece deshabilitada en el laboratorio.</p>
    <form onSubmit={event=>event.preventDefault()}>
      <label>Código de compra<input type="text" name="inputEmail" required autoComplete="off"/></label>
      <button className="button primary login-submit" type="submit" disabled>Activar</button>
    </form>
    <Link to="/acceso" className="back-link">Volver al acceso</Link>
  </section></main>
}

function PendingModule() {
  const { pathname } = useLocation()
  const { language } = useLanguage()
  const title = pathname === '/cerrar-sesion' ? 'Cerrar sesión' : screenLabel(pathname, language === 'en') ?? ({ '/pantallas/profile': 'Perfil', '/pantallas/admin_list': 'Usuarios del panel', '/pantallas/setting': 'Configuraciones', '/pantallas/security_users':'Usuarios y seguridad', '/pantallas/security_user':'Seguridad de cuenta' }[pathname]) ?? 'Vista pendiente'
  return <section className="pending-module"><span className="pending-icon"><ClipboardList /></span><span className="eyebrow">INTEGRACIÓN PENDIENTE</span><h1>{title}</h1>
    <p>Esta pantalla corresponde al administrador PHP. Su implementación React y su conexión al backend están pendientes.</p>
    <Link className="button primary" to={pathname === '/cerrar-sesion' ? '/acceso' : '/'}>{pathname === '/cerrar-sesion' ? 'Ver pantalla de acceso' : 'Volver al panel'}</Link>
  </section>
}

function Shell() {
  const [drawer, setDrawer] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const { pathname, search } = useLocation()
  const { session, loading } = useAuth()
  useEffect(() => { setDrawer(false) }, [pathname])
  if (loading) return <p role="status">Comprobando sesión…</p>
  if (pathname === '/activate') return <ActivationPage />
  if (pathname === '/acceso') return session ? <Navigate to={safeReturn(new URLSearchParams(search).get('volver'), session.role)} replace /> : <LoginPage />
  if (!session) {
    const volver = pathname === '/pantallas/rate_city_list' ? 'tarifas' : pathname
    return <Navigate to={'/acceso?volver=' + encodeURIComponent(volver)} replace />
  }
  if (pathname === '/' && !canNavigate(session.role, '/')) return <Navigate to={homePath(session.role)} replace />
  const denied = !canNavigate(session.role, pathname)
  const toggle = () => { if (window.matchMedia('(max-width: 850px)').matches) setDrawer(!drawer); else setCollapsed(!collapsed) }
  return <div className={'app-shell'+(collapsed ? ' is-collapsed' : '')}>
    <div className={'sidebar-shell'+(drawer ? ' drawer-open' : '')}><Sidebar close={() => setDrawer(false)} collapsed={collapsed} expand={() => setCollapsed(false)} /></div>
    <div className="main-shell"><Topbar toggle={toggle} />
      <main className="page-content">{import.meta.env.VITE_REVIEW_READONLY==='true'&&<p className="review-notice" role="status">Modo de solo lectura · Los cambios están deshabilitados.</p>}{denied ? <section role="alert"><h1>Acceso denegado</h1><Link to={homePath(session.role)}>Volver al inicio</Link></section> : <Suspense fallback={<p role="status">Cargando panel operativo…</p>}><Routes><Route path="/" element={<Dashboard />} /><Route path="/pantallas/rate_city_list" element={<CityRates />} /><Route path="/pantallas/area" element={<LegacyFormRoute list="alist" />} />
        <Route path="/pantallas/add_rate_city" element={<LegacyFormRoute list="rate_city_list" />} />
        <Route path="/pantallas/add_rate_neighborhood" element={<LegacyFormRoute list="rate_neighborhood_list" />} />
        <Route path="/pantallas/add_rate_destination" element={<LegacyFormRoute list="rate_destination_list" />} />
        <Route path="/pantallas/categorylist" element={<CatalogScreen key="categories" kind="categories" />} />
        <Route path="/pantallas/category" element={<LegacyFormRoute list="categorylist" />} />
        <Route path="/pantallas/subcategorylist" element={<CatalogScreen key="subcategories" kind="subcategories" />} />
        <Route path="/pantallas/subcategory" element={<LegacyFormRoute list="subcategorylist" />} />
        <Route path="/pantallas/productlist" element={<CatalogScreen key="products" kind="products" />} />
        <Route path="/pantallas/product" element={<LegacyFormRoute list="productlist" />} />
        <Route path="/pantallas/tlist" element={<CatalogScreen key="timeslots" kind="timeslots" />} />
        <Route path="/pantallas/timesloat" element={<LegacyFormRoute list="tlist" />} />
        <Route path="/pantallas/import" element={<CatalogImport />} />
        <Route path="/pantallas/alist" element={<CoverageScreen kind="areas" />} />
<Route path="/pantallas/rate_neighborhood_list" element={<CoverageScreen kind="neighborhoods" />} />
<Route path="/pantallas/rate_destination_list" element={<CoverageScreen kind="destinations" />} />
        <Route path="/pantallas/user" element={<PartnersScreen kind="clients" />} />
        <Route path="/pantallas/address" element={<PartnersScreen kind="clientAddresses" />} />
        <Route path="/pantallas/ally_list" element={<PartnersScreen kind="allies" />} />
        <Route path="/pantallas/add_ally" element={<PartnersScreen kind="allies" initialCreate />} />
        <Route path="/pantallas/ally_address" element={<PartnersScreen kind="allyAddresses" />} />
        <Route path="/pantallas/box_ally_list" element={<PartnersScreen kind="boxes" />} />
        <Route path="/pantallas/master_detail_ally_box" element={<PartnerBoxRoute />} />
        <Route path="/pantallas/riderlist" element={<RidersScreen kind="list" />} />
        <Route path="/pantallas/rider_ledger" element={<RiderLedgerScreen />} />
        <Route path="/pantallas/rider_order_cap_exceptions" element={<RiderCapsScreen />} />
        <Route path="/pantallas/riders_map" element={<RidersScreen kind="map" />} />
        <Route path="/pantallas/add_rider" element={<RiderProfileScreen />} />
        <Route path="/pantallas/delivery_box_by_rider_list" element={<RidersScreen kind="boxes" />} />
        <Route path="/pantallas/add_delivery_box_by_rider" element={<LegacyFormRoute list="delivery_box_by_rider_list" />} />
        <Route path="/pantallas/templatelist" element={<SystemTemplates />} />
<Route path="/pantallas/template" element={<SystemTemplates />} />
<Route path="/pantallas/bannerlist" element={<SystemBanners />} />
<Route path="/pantallas/banner" element={<SystemBanners />} />
<Route path="/pantallas/profile" element={<SystemProfile />} />
<Route path="/pantallas/admin_list" element={<SystemAdmins />} />
<Route path="/pantallas/security_users" element={<SecurityUsers />} />
        <Route path="/pantallas/order_issue_reason_list" element={<ReferenceData kind="issues" />} />
        <Route path="/pantallas/order_issue_reason" element={<ReferenceData kind="issues" form />} />
        <Route path="/pantallas/currency_list" element={<ReferenceData kind="currencies" />} />
        <Route path="/pantallas/add_currency" element={<ReferenceData kind="currencies" form />} />
        <Route path="/pantallas/denomination_list" element={<ReferenceData kind="denominations" />} />
        <Route path="/pantallas/add_denomination" element={<ReferenceData kind="denominations" form />} />
        <Route path="/pantallas/identification_document_list" element={<ReferenceData kind="documents" />} />
        <Route path="/pantallas/identification_document" element={<ReferenceData kind="documents" form />} />
<Route path="/pantallas/security_user" element={<SecurityUsers detail />} />
<Route path="/pantallas/admin_user" element={<SystemAdmins />} />
<Route path="/pantallas/couponlist" element={<SystemCoupons />} />
<Route path="/pantallas/coupon" element={<SystemCoupons />} />
<Route path="/pantallas/setting" element={<SettingsScreen kind="settings" />} />
<Route path="/pantallas/payment_list" element={<SettingsScreen kind="payments" />} />
<Route path="/pantallas/paymentgateway_list" element={<SettingsScreen kind="payments" />} />
<Route path="/pantallas/home_section_list" element={<HomeSections />} />
<Route path="/pantallas/home_section" element={<HomeSections />} />
<Route path="/pantallas/recharge_deliveryboy" element={<FinanceScreen kind="recharges" />} />
<Route path="/pantallas/cash_register_sessions" element={<CashRegisterScreen />} />
      <Route path="/pantallas/cash_register_session" element={<CashRegisterScreen detail />} />
      <Route path="/pantallas/commission_report" element={<CommissionReportScreen />} />
      <Route path="/pantallas/reports" element={<FinanceScreen kind="reports" />} />
        <Route path="/pantallas/pqr_list" element={<PqrScreen page="cases" />} />
        <Route path="/pantallas/pqr_case" element={<PqrScreen page="case" />} />
        <Route path="/pantallas/pqr_type_list" element={<PqrScreen page="types" />} />
        <Route path="/pantallas/pqr_type" element={<PqrScreen page="type" />} />
        <Route path="/pantallas/feed" element={<FeedbackScreen />} />
        <Route path="/pantallas/clist" element={<CountryCodesScreen />} />
        <Route path="/pantallas/code" element={<CountryCodesScreen />} />
        <Route path="/pantallas/delivery_box_list" element={<DeliveryBoxesScreen kind="boxes" />} />
        <Route path="/pantallas/add_delivery_box" element={<DeliveryBoxesScreen kind="boxes" formRoute />} />
        <Route path="/pantallas/delivery_box_type_list" element={<DeliveryBoxesScreen kind="types" />} />
        <Route path="/pantallas/add_delivery_box_type" element={<DeliveryBoxesScreen kind="types" formRoute />} />
        <Route path="/pantallas/distance_rider_order" element={<DistanceRidersScreen />} />
        <Route path="/pantallas/excel" element={<OrderExportScreen />} />
<Route path="/pantallas/order" element={<OrdersScreen kind="queue" />} />
        <Route path="/pantallas/orders" element={<OrdersScreen kind="completed" />} />
        <Route path="/pantallas/order_board" element={<OrdersScreen kind="board" />} />
        <Route path="/pantallas/orders_map" element={<OrdersScreen kind="map" />} />
        <Route path="/pantallas/view_order" element={<OrdersScreen kind="detail" />} />
        <Route path="/pantallas/assign_delivery_boy" element={<OrdersScreen kind="assign" />} />
        <Route path="/pantallas/orderrate" element={<OrdersScreen kind="ratings" />} />
        <Route path="/pantallas/add_orders" element={<OrderPendingForm />} />
        <Route path="/pantallas/*" element={<PendingModule />} /><Route path="/cerrar-sesion" element={<PendingModule />} /><Route path="*" element={<PendingModule />} /></Routes></Suspense>}</main>
      <footer className="app-footer"><ShoppingBag aria-hidden="true" /> CHASQUI · Vista previa local</footer>
    </div>
  </div>
}

function PartnerBoxRoute() {
  const [params] = useSearchParams()
  return <PartnersScreen key={params.get('ally_id') ?? 'master'} kind={params.has('ally_id') ? 'boxDetails' : 'boxMaster'} />
}

export function App() { return <LanguageProvider><AuthProvider><Shell /></AuthProvider></LanguageProvider> }
