import { useMemo, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { MenuPhoto } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { db } from '../../data'
import { priceLabel } from '../../lib/format'
import type { Menu, MenuStatus } from '../../lib/types'
import { useAdmin } from './context'

const TABS: { id: MenuStatus; label: string; help: string }[] = [
  { id: 'active', label: 'A la venta', help: 'Los clientes los ven en la tienda.' },
  { id: 'hidden', label: 'Pausados', help: 'Escondidos por ahora. No se borran: los podés volver a mostrar cuando quieras.' },
  { id: 'archived', label: 'Dados de baja', help: 'Ya no se venden. Quedan guardados por si vuelven. Desde acá también se pueden borrar para siempre.' },
]
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Pestañas de la sección Menús: platos, etiquetas y guarniciones en un solo lugar */
export function MenusNav() {
  return (
    <nav className="lfilters menus-nav" aria-label="Secciones de Menús">
      <NavLink to="/admin/menus" end className={({ isActive }) => (isActive ? 'on' : '')}>Platos</NavLink>
      <NavLink to="/admin/menus/etiquetas" className={({ isActive }) => (isActive ? 'on' : '')}>Etiquetas</NavLink>
      <NavLink to="/admin/menus/guarniciones" className={({ isActive }) => (isActive ? 'on' : '')}>Guarniciones</NavLink>
    </nav>
  )
}

export function MenusPage() {
  const { catalog, run, confirm } = useAdmin()
  const [tab, setTab] = useState<MenuStatus>('active')
  const [q, setQ] = useState('')
  const { menus, categories } = catalog!

  const groups = useMemo(() => {
    const list = menus.filter((m) => m.status === tab && (!q.trim() || norm(m.name).includes(norm(q.trim()))))
    const cats = [...categories].sort((a, b) => a.sort - b.sort)
    const out = cats.map((c) => ({ id: c.id, name: c.name, items: list.filter((m) => m.categoryId === c.id).sort((a, b) => a.sort - b.sort) }))
    const rest = list.filter((m) => !cats.some((c) => c.id === m.categoryId))
    if (rest.length) out.push({ id: 'none', name: 'Sin categoría', items: rest })
    return out.filter((g) => g.items.length)
  }, [menus, categories, tab, q])

  const count = (s: MenuStatus) => menus.filter((m) => m.status === s).length
  const featuredCount = catalog!.settings.featured.filter((id) => menus.some((m) => m.id === id)).length
  const setStatus = (m: Menu, status: MenuStatus, msg: string) => run(() => db.saveMenu({ ...m, status }), msg)

  async function move(items: Menu[], i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= items.length) return
    const a = items[i], b = items[j]
    // normaliza el orden del grupo y cambia de lugar los dos platos
    const order = items.map((x, k) => ({ ...x, sort: k + 1 }))
    order[i] = { ...a, sort: j + 1 }; order[j] = { ...b, sort: i + 1 }
    await run(async () => { for (const x of order) if (x.sort !== items.find((y) => y.id === x.id)!.sort) await db.saveMenu(x) }, 'Orden actualizado')
  }

  async function destroy(m: Menu) {
    const ok = await confirm({ title: `¿Borrar "${m.name}" para siempre?`, body: 'No se puede deshacer. Si solo querés que no se vea, usá "Pausar".', yes: 'Sí, borrar', danger: true })
    if (ok) await run(() => db.deleteMenu(m.id), 'Plato borrado')
  }

  return (
    <div className="page">
      <MenusNav />
      <div className="page-head">
        <div>
          <h1 className="page-title">Menús</h1>
          <p className="page-help">Tocá un plato para cambiar su nombre, precio, foto o etiquetas.</p>
        </div>
        <Link to="/admin/menus/nuevo" className="btn lg"><Icon name="mas" />Plato nuevo</Link>
      </div>

      <div className="stats">
        <div><b>{count('active')}</b><span>platos a la venta</span></div>
        <div><b>{count('hidden')}</b><span>platos pausados</span></div>
        <div><b>{featuredCount}/3</b><span>destacados elegidos</span></div>
      </div>
      <Link to="/admin/destacados" className="btn lg soft"><Icon name="estrella" />Elegir destacados de hoy</Link>

      <div className="seg" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.label} <span className="count">{count(t.id)}</span>
          </button>
        ))}
      </div>
      <p className="tab-help"><Icon name="info" size={18} />{TABS.find((t) => t.id === tab)!.help}</p>

      <label className="search adm-search">
        <Icon name="buscar" size={20} />
        <span className="sr-only">Buscar plato</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre" />
      </label>

      {groups.length === 0 && <div className="empty"><img src="/marca/01-hoja.svg" alt="" width={48} /><p>{q ? 'No hay platos con ese nombre.' : 'No hay platos en esta lista.'}</p></div>}

      {groups.map((g) => (
        <section key={g.id} className="adm-group">
          <h2>{g.name}</h2>
          <ul className="rows">
            {g.items.map((m, i) => (
              <li key={m.id} className="row">
                <Link to={`/admin/menus/${m.id}`} className="row-main">
                  <MenuPhoto src={m.thumbUrl || m.photoUrl} alt="" className="row-thumb" />
                  <span className="row-text">
                    <b>{m.name}</b>
                    <span>{priceLabel(m)}{m.variants.length > 0 && ` · ${m.variants.length} opciones`}{catalog!.settings.featured.includes(m.id) && ' · ⭐ Destacado'}</span>
                  </span>
                </Link>
                <div className="row-actions">
                  {tab === 'active' && !q && (
                    <span className="order-btns">
                      <button className="icon-btn sm" onClick={() => void move(g.items, i, -1)} disabled={i === 0} aria-label={`Subir ${m.name}`}><Icon name="arriba" /></button>
                      <button className="icon-btn sm" onClick={() => void move(g.items, i, 1)} disabled={i === g.items.length - 1} aria-label={`Bajar ${m.name}`}><Icon name="abajo" /></button>
                    </span>
                  )}
                  <Link to={`/admin/menus/${m.id}`} className="btn soft"><Icon name="lapiz" size={18} />Editar</Link>
                  {tab === 'active' && <button className="btn ghost" onClick={() => void setStatus(m, 'hidden', 'Plato pausado: ya no se ve en la tienda')}><Icon name="ojo-no" size={18} />Pausar</button>}
                  {tab === 'hidden' && <button className="btn" onClick={() => void setStatus(m, 'active', 'Plato visible en la tienda')}><Icon name="ojo" size={18} />Mostrar</button>}
                  {tab !== 'archived' && <button className="btn ghost" onClick={() => void setStatus(m, 'archived', 'Plato dado de baja')}><Icon name="caja" size={18} />Dar de baja</button>}
                  {tab === 'archived' && <>
                    <button className="btn" onClick={() => void setStatus(m, 'active', 'El plato volvió a la venta')}><Icon name="check" size={18} />Volver a vender</button>
                    <button className="btn danger" onClick={() => void destroy(m)}><Icon name="basura" size={18} />Borrar</button>
                  </>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
