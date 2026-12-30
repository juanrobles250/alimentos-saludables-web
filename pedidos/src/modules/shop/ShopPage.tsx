import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loading, MenuPhoto, TagChip } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { money, priceLabel } from '../../lib/format'
import { deliversToday, nextOrderDay, storeStatus } from '../../lib/schedule'
import type { Catalog, Menu } from '../../lib/types'
import { useCart } from '../cart/CartContext'
import { MenuSheet } from './MenuSheet'
import { SpecialSheet } from './SpecialSheet'
import { useCatalog } from './useCatalog'
import './shop.css'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function ShopPage() {
  const { catalog, error, reload } = useCatalog()
  if (!catalog) {
    if (error) {
      return (
        <div className="center-screen">
          <div style={{ display: 'grid', gap: 14, justifyItems: 'center' }}>
            <img src="/marca/logo-320.webp" alt="" width={120} height={120} />
            <p>No pudimos cargar el menú. Revisá tu conexión.</p>
            <button className="btn" onClick={() => void reload()}>Reintentar</button>
          </div>
        </div>
      )
    }
    return <Loading text="Preparando el menú…" />
  }
  return <Shop catalog={catalog} />
}

function Shop({ catalog }: { catalog: Catalog }) {
  const { settings, menus, categories, tags } = catalog
  const cart = useCart()
  const [open, setOpen] = useState<Menu | null>(null)
  const [specialOpen, setSpecialOpen] = useState(false)
  const special = settings.special
  const onlySpecial = cart.items.length > 0 && cart.items.every((i) => i.special)
  const [query, setQuery] = useState('')
  const [activeTags, setActiveTags] = useState<string[]>([])
  const status = storeStatus(settings)

  const tagById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags])
  const featured = settings.featured.map((id) => menus.find((m) => m.id === id)).filter(Boolean) as Menu[]
  const filterTags = tags.filter((t) => t.showFilter && menus.some((m) => m.tagIds.includes(t.id))).sort((a, b) => a.sort - b.sort)

  const filtered = useMemo(() => {
    const q = norm(query.trim())
    return menus.filter((m) => {
      if (activeTags.length && !activeTags.every((t) => m.tagIds.includes(t))) return false
      if (!q) return true
      const hay = norm([m.name, m.description, ...m.ingredients, ...m.variants.map((v) => v.name)].join(' '))
      return q.split(/\s+/).every((w) => hay.includes(w))
    })
  }, [menus, query, activeTags])

  const sections = useMemo(() => {
    const cats = [...categories].sort((a, b) => a.sort - b.sort)
    const out = cats.map((c) => ({ id: c.id, name: c.name, items: filtered.filter((m) => m.categoryId === c.id).sort((a, b) => a.sort - b.sort) }))
    const orphans = filtered.filter((m) => !m.categoryId || !cats.some((c) => c.id === m.categoryId))
    if (orphans.length) out.push({ id: 'otros', name: 'Más opciones', items: orphans })
    return out.filter((s) => s.items.length)
  }, [categories, filtered])

  const today = new Intl.DateTimeFormat('es-AR', { timeZone: settings.timezone, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const filtering = query.trim() !== '' || activeTags.length > 0
  const toggleTag = (id: string) => setActiveTags((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  return (
    <div className="shop">
      <header className="shop-top">
        <div className="wrap shop-top-in">
          <Link to="/" className="brand" aria-label={settings.businessName}>
            <img src="/marca/logo-320.webp" alt="" width={48} height={48} />
            <span>
              <b>{settings.businessName}</b>
              <small>Fresco, casero y saludable</small>
            </span>
          </Link>
          <span className={`status ${status.open ? 'on' : 'off'}`}>
            <i />{status.open ? (deliversToday(settings) ? <>Pedidos abiertos<span className="st-long"> · entregamos hoy</span></> : <>Pedidos abiertos<span className="st-long"> · para el {nextOrderDay(settings.days, settings.timezone)?.long ?? 'próximo día'}</span></>) : 'Cerrado'}
          </span>
          {/* Acceso para el personal del negocio */}
          <Link to="/admin" className="top-login" aria-label="Ingresar al panel" title="Ingresar al panel"><Icon name="ajustes" size={18} /><span>Ingresar</span></Link>
        </div>
      </header>

      <section className="hero">
        <img className="hero-corner" src="/marca/08-esquina-huerta.svg" alt="" />
        <div className="wrap">
          <p className="hero-date">{today}</p>
          <h1><span className="script">Menú</span> de hoy</h1>
          {!status.open && (
            <div className="closed-note" role="status">
              <Icon name="reloj" />
              <div>
                <b>{settings.closedMessage}</b>
                {status.reason !== 'manual' && status.next && <span>Volvemos a tomar pedidos {status.next}. Podés ir mirando el menú.</span>}
              </div>
            </div>
          )}
        </div>

        {featured.length > 0 && (
          <div className="featured" aria-label="Destacados del día">
            {featured.map((m, i) => (
              <article key={m.id} className="feat-card" onClick={() => setOpen(m)}>
                <div className="feat-photo">
                  <MenuPhoto src={m.photoUrl} alt={m.name} />
                  {i === 0 && <img className="feat-seal" src="/marca/02-sello-plato-del-dia.svg" alt="Plato del día" />}
                  <span className="feat-rank">{i === 0 ? 'Destacado' : `Top ${i + 1}`}</span>
                </div>
                <div className="feat-body">
                  <div className="tags-row">{m.tagIds.map((t) => tagById.get(t)).filter(Boolean).slice(0, 3).map((t) => <TagChip key={t!.id} tag={t!} />)}</div>
                  <h2>{m.name}</h2>
                  {m.description && <p className="muted clamp2">{m.description}</p>}
                  <div className="feat-foot">
                    <span className="price">{priceLabel(m)}</span>
                    <button className="btn" onClick={(e) => { e.stopPropagation(); setOpen(m) }}><Icon name="mas" size={20} />Agregar</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {special?.enabled && (
          <div className="wrap">
            <button className="special-card" onClick={() => setSpecialOpen(true)}>
              <span className="special-ic"><Icon name="lapiz" size={26} /></span>
              <span className="special-txt">
                <span className="script">¿Algo distinto?</span>
                <b>{special.title || 'Pedido especial'}</b>
                <span className="clamp2">{special.description}</span>
              </span>
              <span className="special-go">Escribir<Icon name="adelante" size={20} /></span>
            </button>
          </div>
        )}
      </section>

      <div className="filters">
        <div className="wrap filters-in">
          <label className="search">
            <Icon name="buscar" size={20} />
            <span className="sr-only">Buscar en el menú</span>
            <input type="search" placeholder="Buscar un plato o ingrediente" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {filterTags.length > 0 && (
            <div className="chips" role="group" aria-label="Filtrar por etiqueta">
              {filterTags.map((t) => (
                <button key={t.id} className={`chip ${activeTags.includes(t.id) ? 'on' : ''}`} aria-pressed={activeTags.includes(t.id)} onClick={() => toggleTag(t.id)}>
                  <Icon name={t.icon} size={16} />{t.name}
                </button>
              ))}
            </div>
          )}
          {!filtering && sections.length > 1 && (
            <nav className="cat-nav" aria-label="Categorías">
              {sections.map((s) => <a key={s.id} href={`#cat-${s.id}`}>{s.name}</a>)}
            </nav>
          )}
        </div>
      </div>

      <main className="wrap catalog">
        {filtering && (
          <p className="result-line">
            {filtered.length === 0 ? 'No encontramos platos con ese filtro.' : `${filtered.length} ${filtered.length === 1 ? 'plato' : 'platos'}`}
            <button className="linkish" onClick={() => { setQuery(''); setActiveTags([]) }}>Ver todo el menú</button>
          </p>
        )}
        {sections.map((s) => (
          <section key={s.id} id={`cat-${s.id}`} className="cat-section">
            <h2 className="cat-title"><img src="/marca/01-hoja.svg" alt="" width={22} height={22} />{s.name}</h2>
            <div className="menu-grid">
              {s.items.map((m) => (
                <button key={m.id} className="menu-card" onClick={() => setOpen(m)}>
                  <MenuPhoto src={m.thumbUrl || m.photoUrl} alt="" className="menu-thumb" />
                  <span className="menu-info">
                    <b>{m.name}</b>
                    {(m.description || m.ingredients.length > 0) && (
                      <span className="muted clamp2">{m.description || m.ingredients.join(', ')}</span>
                    )}
                    <span className="menu-foot">
                      <span className="price">{priceLabel(m)}</span>
                      <span className="tags-mini">{m.tagIds.map((t) => tagById.get(t)).filter(Boolean).slice(0, 4).map((t) => <TagChip key={t!.id} tag={t!} compact />)}</span>
                    </span>
                  </span>
                  <span className="add-dot" aria-hidden="true"><Icon name="mas" size={20} /></span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </main>

      <footer className="shop-foot">
        <div className="wrap">
          <img src="/marca/12-frase-elegi-saludable.svg" alt="¡Elegí saludable, elegí sentirte bien!" className="foot-quote" />
          <p className="muted">{settings.businessName} · Monteros, Tucumán · Pedidos por WhatsApp</p>
          {/* Acceso para el personal del negocio */}
          <Link to="/admin" className="staff-login"><Icon name="ajustes" size={16} />Ingresar al panel</Link>
        </div>
      </footer>

      {cart.count > 0 && (
        <div className="cart-bar">
          <Link to="/pedido" className="btn lg block">
            <Icon name="bolsa" />
            Ver mi pedido ({cart.count})
            <span className="cart-total">{onlySpecial ? 'A confirmar' : <><small>Subtotal </small>{money(cart.total)}</>}</span>
          </Link>
        </div>
      )}

      {open && <MenuSheet menu={open} catalog={catalog} onClose={() => setOpen(null)} />}
      {specialOpen && special && <SpecialSheet special={special} onClose={() => setSpecialOpen(false)} />}
    </div>
  )
}
