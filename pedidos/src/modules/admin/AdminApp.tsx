import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Loading } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { db } from '../../data'
import { CategoriesPage, SidesPage } from './ListPages'
import { AdminProvider, friendly, useAdmin } from './context'
import { Dashboard } from './Dashboard'
import { FeaturedPage } from './FeaturedPage'
import { MenuEditor } from './MenuEditor'
import { MenusPage } from './MenusPage'
import { HistorialPage } from '../historial/HistorialPage'
import { useLiveUpdates } from './live'
import { FinanceProvider } from '../finance/store'
import { UpdateBar } from './UpdateBar'
import { NewOrderAlert } from './NewOrderAlert'
import { InstallApp } from './InstallApp'
import { sections } from './registry'
import { Anotar } from './Anotar'
import { SettingsPage } from './SettingsPage'
import { TagsPage } from './TagsPage'
import { SocialPage } from '../social/SocialPage'
import { FinancePage } from '../finance/FinancePage'
import { CajaHoy } from '../finance/CajaHoy'
import { ClientesPage } from '../encargos/ClientesPage'
import './admin.css'

export default function AdminApp() {
  const [state, setState] = useState<'checking' | 'in' | 'out'>('checking')
  useEffect(() => { db.isSignedIn().then((ok) => setState(ok ? 'in' : 'out')).catch(() => setState('out')) }, [])
  if (state === 'checking') return <Loading />
  if (state === 'out') return <Login onIn={() => setState('in')} />
  return (
    <AdminProvider>
      <Shell onOut={() => setState('out')} />
    </AdminProvider>
  )
}

function Login({ onIn }: { onIn: () => void }) {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const demo = db.kind === 'demo'

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await db.signIn(email.trim().toLowerCase(), pass.trim()); onIn() } catch (x) { setErr(friendly(x)) } finally { setBusy(false) }
  }
  return (
    <div className="adm login">
      <form className="login-card" onSubmit={submit}>
        <img src="/marca/logo-320.webp" alt="" width={110} height={110} />
        <h1>Panel de administración</h1>
        {demo ? (
          <p className="demo-note">Estás en <b>modo de prueba</b>: los cambios se guardan solo en este navegador. Tocá <b>Entrar</b>, no hace falta contraseña.</p>
        ) : (
          <>
            <label className="field"><span>Correo</span>
              <input className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="field"><span>Contraseña</span>
              <div className="pass">
                <input className="input" type={show ? 'text' : 'password'} autoComplete="current-password" required value={pass} onChange={(e) => setPass(e.target.value)} />
                <button type="button" className="btn soft" onClick={() => setShow((s) => !s)}>{show ? 'Ocultar' : 'Mostrar'}</button>
              </div>
            </label>
          </>
        )}
        {err && <p className="err-msg">{err}</p>}
        <button className="btn lg block" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        <Link to="/" className="linkish">Ir a la tienda</Link>
      </form>
    </div>
  )
}

/** Nombres cortos para la barra de abajo */
const TAB_LABEL: Record<string, string> = { '': 'Hoy', caja: 'Caja', clientes: 'Clientes', historial: 'Historial' }

function Shell({ onOut }: { onOut: () => void }) {
  const { catalog, confirm } = useAdmin()
  const loc = useLocation()
  const nav = useNavigate()
  const sub = loc.pathname.replace(/^\/admin\/?/, '')
  const current = sections.find((s) => s.path && sub.startsWith(s.path))
  const atHome = !current

  // Una sola conexión en tiempo real para todo el panel
  useLiveUpdates()
  const [menu, setMenu] = useState(false)
  // ＋ Anotar: pedido, gasto o pago de un cliente, desde cualquier pantalla
  const [anotar, setAnotar] = useState(false)
  const mainTabs = sections.filter((s) => s.main)
  const half = Math.ceil(mainTabs.length / 2)
  const tab = (s: (typeof sections)[number]) => (
    <NavLink key={s.path} to={s.path ? `/admin/${s.path}` : '/admin'} end={!s.path} className="tab">
      <Icon name={s.icon} size={24} /><span>{TAB_LABEL[s.path] ?? s.label}</span>
    </NavLink>
  )

  async function logout() {
    if (await confirm({ title: '¿Salir del panel?', yes: 'Sí, salir' })) { await db.signOut(); onOut() }
  }

  return (
    <div className="adm">
      <aside className="adm-side">
        <Link to="/admin" className="adm-brand"><img src="/marca/logo-320.webp" alt="" width={56} height={56} /><span>Panel<br /><small>Alimentos Saludables</small></span></Link>
        <nav>
          <button className="adm-anotar" disabled={!catalog} onClick={() => setAnotar(true)}><Icon name="mas" />Anotar</button>
          {sections.map((s, i) => (
            <NavLink key={s.path} to={s.path ? `/admin/${s.path}` : '/admin'} end={!s.path} className={`adm-nav ${!s.main && sections[i - 1]?.main ? 'sep' : ''}`}>
              <Icon name={s.icon} />{s.label}
            </NavLink>
          ))}
        </nav>
        <div className="adm-side-foot">
          <a className="adm-nav" href="/" target="_blank" rel="noreferrer"><Icon name="tienda" />Ver la tienda</a>
          <button className="adm-nav" onClick={() => void logout()}><Icon name="salir" />Salir</button>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-top">
          <button className="burger" onClick={() => setMenu(true)} aria-label="Abrir el menú" aria-expanded={menu}><i /><i /><i /></button>
          {atHome ? (
            <Link to="/admin" className="adm-brand sm"><img src="/marca/logo-320.webp" alt="" width={44} height={44} /><span>Panel</span></Link>
          ) : (
            <button className="btn soft back" onClick={() => nav(sub.includes('/') ? `/admin/${current!.path}` : '/admin')}>
              <Icon name="volver" />{sub.includes('/') ? 'Volver' : 'Inicio'}
            </button>
          )}
          <a className="btn ghost sm-btn" href="/" target="_blank" rel="noreferrer"><Icon name="tienda" size={20} /><span>Tienda</span></a>
        </header>
        {menu && (
          <div className="drawer-bg" onClick={() => setMenu(false)}>
            <nav className="drawer" aria-label="Menú" onClick={(e) => e.stopPropagation()}>
              <div className="drawer-head"><img src="/marca/logo-320.webp" alt="" width={44} height={44} /><span><b>Panel</b><small>Alimentos Saludables</small></span>
                <button className="icon-btn" onClick={() => setMenu(false)} aria-label="Cerrar el menú"><Icon name="cerrar" /></button></div>
              {sections.map((s, i) => (
                <NavLink key={s.path} to={s.path ? `/admin/${s.path}` : '/admin'} end={!s.path} onClick={() => setMenu(false)}
                  className={`drawer-item ${!s.main && sections[i - 1]?.main ? 'sep' : ''}`}><Icon name={s.icon} />{s.label}</NavLink>
              ))}
              <InstallApp className="drawer-item sep install" onDone={() => setMenu(false)} />
              <a className="drawer-item sep" href="/" target="_blank" rel="noreferrer"><Icon name="tienda" />Ver la tienda</a>
              <button className="drawer-item danger" onClick={() => { setMenu(false); void logout() }}><Icon name="salir" />Salir</button>
            </nav>
          </div>
        )}
        {db.kind === 'demo' && <div className="demo-bar"><Icon name="info" size={18} />Modo de prueba: los cambios se guardan solo en este navegador.</div>}
        <UpdateBar />
        <NewOrderAlert />
        <main className="adm-content">
          {!catalog ? <Loading /> : (
            // Finanzas, encargos y clientes se cargan una vez para todo el panel (no en cada pantalla)
            <FinanceProvider>
            <Routes>
              <Route index element={<Dashboard onLogout={() => void logout()} />} />
              <Route path="menus" element={<MenusPage />} />
              <Route path="menus/nuevo" element={<MenuEditor />} />
              <Route path="menus/etiquetas" element={<TagsPage />} />
              <Route path="menus/guarniciones" element={<SidesPage />} />
              <Route path="menus/:id" element={<MenuEditor />} />
              <Route path="destacados" element={<FeaturedPage />} />
              <Route path="redes" element={<SocialPage />} />
              <Route path="finanzas" element={<FinancePage />} />
              <Route path="caja" element={<CajaHoy />} />
              <Route path="historial" element={<HistorialPage />} />
              <Route path="encargos" element={<HistorialPage />} />
              <Route path="clientes" element={<ClientesPage />} />
              <Route path="pedidos" element={<HistorialPage />} />
              <Route path="etiquetas" element={<Navigate to="/admin/menus/etiquetas" replace />} />
              <Route path="guarniciones" element={<Navigate to="/admin/menus/guarniciones" replace />} />
              <Route path="categorias" element={<CategoriesPage />} />
              <Route path="configuracion" element={<SettingsPage />} />
              <Route path="*" element={<Dashboard onLogout={() => void logout()} />} />
            </Routes>
            {anotar && <Anotar onClose={() => setAnotar(false)} />}
            </FinanceProvider>
          )}
        </main>
        {/* Celular: lo de todos los días siempre a un toque, abajo (como en WhatsApp) */}
        <nav className="tabbar" aria-label="Secciones principales">
          {mainTabs.slice(0, half).map(tab)}
          <button className="tab tab-add" disabled={!catalog} onClick={() => setAnotar(true)} aria-label="Anotar un pedido, un gasto o un pago">
            <i aria-hidden="true"><Icon name="mas" size={30} /></i><span>Anotar</span>
          </button>
          {mainTabs.slice(half).map(tab)}
        </nav>
      </div>
    </div>
  )
}
