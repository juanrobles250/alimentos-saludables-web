// Menú para redes: el admin elige platos y diseño, ve la vista previa y descarga la imagen.
import { toBlob } from 'html-to-image'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { MenuPhoto } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { money, menuPriceRange } from '../../lib/format'
import type { Menu } from '../../lib/types'
import { useAdmin } from '../admin/context'
import { BADGE_OPTIONS, TITLE_OPTIONS, renderPoster } from './posters'
import './posters.css'
import './social.css'
import { WhatsAppMenu } from './WhatsAppMenu'
import { DatePick } from './DatePick'
import { todayISO } from '../../lib/finance'

type Mode = '3' | '5' | '10' | 'list'
type Design = 'a' | 'b' | 'c'
type Theme = 'huerta' | 'ciruela' | 'noche'
type Format = 'story' | 'feed'

interface Config {
  mode: Mode; design: Design; theme: Theme; format: Format
  title: string; badge: string; prices: boolean; showDate: boolean
  ids: string[]
}

const KEY = 'as-social-v1'
const MODES: { id: Mode; label: string; help: string; photos: number; list: number }[] = [
  { id: '3', label: 'Top 3', help: 'Tres platos bien grandes, con mucho diseño.', photos: 3, list: 0 },
  { id: '5', label: '5 platos', help: 'Uno grande y cuatro más chicos.', photos: 5, list: 0 },
  { id: '10', label: '10 platos', help: 'Diez platos con foto, más chicos.', photos: 10, list: 0 },
  { id: 'list', label: '3 con foto + lista', help: 'Tres con foto y hasta 10 más solo con el nombre.', photos: 3, list: 10 },
]
const DESIGNS: { id: Design; label: string; help: string }[] = [
  { id: 'a', label: 'Flyer festivo', help: 'Fichas con stickers, cintas y verduras.' },
  { id: 'b', label: 'Bandeja', help: 'Platos redondos sobre color.' },
  { id: 'c', label: 'Revista', help: 'Foto grande y estilo revista.' },
]
const THEMES: { id: Theme; label: string; colors: string[] }[] = [
  { id: 'huerta', label: 'Verde huerta', colors: ['#F0F2EC', '#2F6B1E', '#F4D500'] },
  { id: 'ciruela', label: 'Ciruela', colors: ['#F7EFF3', '#4A1B33', '#F4D500'] },
  { id: 'noche', label: 'Verde hondo', colors: ['#1E4012', '#C5D9A4', '#F4D500'] },
]
const DEFAULT: Config = { mode: '3', design: 'a', theme: 'huerta', format: 'story', title: 'dia', badge: 'dia', prices: true, showDate: true, ids: [] }
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function loadConfig(): Config {
  try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return DEFAULT }
}

/** Datos del plato tal como los usa la plantilla */
function toPosterDish(m: Menu, catName?: string) {
  const { min, max } = menuPriceRange(m)
  const desc = m.description || m.ingredients.slice(0, 4).join(', ') || m.variants.slice(0, 3).map((v) => v.name).join(', ') || catName || ''
  return {
    name: m.name,
    desc: desc.length > 60 ? desc.slice(0, 57).trimEnd() + '…' : desc,
    price: min,
    priceText: min === max ? money(min) : `Desde ${money(min)}`,
    photo: m.photoUrl || m.thumbUrl || null,
  }
}
const PLACEHOLDER = { name: 'Elegí un plato', desc: '', price: 0, priceText: '$ —', photo: null }

/** Menú para redes: la imagen (Instagram, Facebook, estados) o el mensaje de texto para grupos de WhatsApp */
export function SocialPage() {
  const { catalog } = useAdmin()
  const today = todayISO(catalog!.settings.timezone)
  // La fecha que sale en la imagen y en el mensaje (la misma en las dos pestañas). No se guarda: cada vez arranca en hoy.
  const [date, setDate] = useState(today)
  const [tab, setTab] = useState<'img' | 'wa'>(() => { try { return sessionStorage.getItem('as-social-tab') === 'wa' ? 'wa' : 'img' } catch { return 'img' } })
  const go = (t: 'img' | 'wa') => { setTab(t); try { sessionStorage.setItem('as-social-tab', t) } catch { /* nada */ } }
  const tabs = (
    <div className="seg" role="tablist" style={{ gridTemplateColumns: '1fr 1fr' }}>
      <button role="tab" aria-selected={tab === 'img'} className={tab === 'img' ? 'on' : ''} onClick={() => go('img')}>Imagen</button>
      <button role="tab" aria-selected={tab === 'wa'} className={tab === 'wa' ? 'on' : ''} onClick={() => go('wa')}>Mensaje de WhatsApp</button>
    </div>
  )
  return tab === 'wa' ? <WhatsAppMenu tabs={tabs} date={date} today={today} onDate={setDate} /> : <PosterMaker tabs={tabs} date={date} today={today} onDate={setDate} />
}

function PosterMaker({ tabs, date, today, onDate }: { tabs: ReactNode; date: string; today: string; onDate: (iso: string) => void }) {
  const { catalog, notify } = useAdmin()
  const [cfg, setCfg] = useState<Config>(loadConfig)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState<'' | 'download' | 'share'>('')
  const frameRef = useRef<HTMLDivElement>(null)
  const exportRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(cfg)) } catch { /* nada */ } }, [cfg])
  const set = <K extends keyof Config>(k: K, v: Config[K]) => setCfg((p) => ({ ...p, [k]: v }))

  const menus = useMemo(() => catalog!.menus.filter((m) => m.status === 'active').sort((a, b) => a.name.localeCompare(b.name)), [catalog])
  const byId = useMemo(() => new Map(menus.map((m) => [m.id, m])), [menus])
  const catName = (m: Menu) => catalog!.categories.find((c) => c.id === m.categoryId)?.name
  const mode = MODES.find((x) => x.id === cfg.mode)!
  const max = mode.photos + mode.list
  const ids = cfg.ids.filter((id) => byId.has(id)).slice(0, max)
  const photoIds = ids.slice(0, mode.photos)
  const listIds = ids.slice(mode.photos)
  const missing = mode.photos - photoIds.length
  const ready = missing === 0 && (mode.id !== 'list' || listIds.length > 0)

  const dateText = useMemo(() => new Intl.DateTimeFormat('es-AR', { timeZone: catalog!.settings.timezone, weekday: 'long', day: '2-digit', month: '2-digit', year: '2-digit' })
    .format(new Date(`${date}T12:00:00-03:00`)).replace(',', ''), [catalog, date])

  const poster = useMemo(() => {
    const dishes = photoIds.map((id) => toPosterDish(byId.get(id)!, catName(byId.get(id)!)))
    while (dishes.length < mode.photos) dishes.push(PLACEHOLDER)
    const list = listIds.map((id) => toPosterDish(byId.get(id)!))
    return renderPoster({
      design: cfg.design, theme: cfg.theme, format: cfg.format, mode: cfg.mode, prices: cfg.prices,
      title: cfg.title, badge: cfg.badge, showDate: cfg.showDate, dateText, web: window.location.host,
      dishes, list: list.length ? list : mode.id === 'list' ? [{ ...PLACEHOLDER, desc: 'Agregá platos a la lista' }] : [],
    })
  }, [cfg, photoIds.join(), listIds.join(), byId, dateText, mode]) // eslint-disable-line react-hooks/exhaustive-deps

  // Escalar la vista previa al ancho disponible
  useLayoutEffect(() => {
    const el = frameRef.current
    if (!el) return
    const fit = () => setScale(el.clientWidth / 1080)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  function toggle(id: string) {
    if (ids.includes(id)) { set('ids', ids.filter((x) => x !== id)); return }
    if (ids.length >= max) { notify(`Ya elegiste ${max} platos. Sacá uno para agregar otro.`, 'error'); return }
    set('ids', [...ids, id])
  }
  function move(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= ids.length) return
    const next = ids.slice(); [next[i], next[j]] = [next[j], next[i]]
    set('ids', next)
  }
  function useFeatured() {
    const f = catalog!.settings.featured.filter((id) => byId.has(id))
    if (!f.length) { notify('Todavía no elegiste destacados de hoy.', 'error'); return }
    set('ids', [...f, ...ids.filter((x) => !f.includes(x))].slice(0, max))
  }

  async function makeBlob() {
    const node = exportRef.current?.firstElementChild as HTMLElement | null
    if (!node) throw new Error('No se encontró la imagen')
    await document.fonts.ready
    // Esperar a que carguen las fotos de la pieza
    await Promise.all([...node.querySelectorAll('img')].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r }))))
    const blob = await toBlob(node, { width: poster.width, height: poster.height, pixelRatio: 1, cacheBust: true, backgroundColor: '#ffffff' })
    if (!blob) throw new Error('No se pudo generar la imagen')
    return blob
  }
  const fileName = () => `alimentos-saludables-${cfg.format === 'story' ? 'historia' : 'feed'}-${date}.png`

  async function download() {
    setBusy('download')
    try {
      const blob = await makeBlob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = fileName(); document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
      notify('Imagen descargada. Está en la carpeta Descargas (o en Archivos del celular).')
    } catch (e) {
      notify('No se pudo generar la imagen. Probá de nuevo. ' + (e instanceof Error ? e.message : ''), 'error')
    } finally { setBusy('') }
  }

  const canShare = typeof navigator !== 'undefined' && 'canShare' in navigator
  async function share() {
    setBusy('share')
    try {
      const blob = await makeBlob()
      const file = new File([blob], fileName(), { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Menú Alimentos Saludables' })
      } else {
        notify('Este celular no permite compartir directo. Usá "Descargar imagen".', 'error')
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) notify('No se pudo compartir. Probá con "Descargar imagen".', 'error')
    } finally { setBusy('') }
  }

  const filtered = menus.filter((m) => !q.trim() || norm(m.name).includes(norm(q.trim())))
  const H = poster.height

  return (
    <div className="page social">
      <h1 className="page-title">Menú para redes</h1>
      {tabs}
      <p className="page-help">Elegí qué mostrar, el diseño y los colores. La imagen se arma sola con las fotos y nombres de tus platos, lista para subir a Instagram, Facebook o WhatsApp.</p>

      <div className="social-grid">
        <div className="social-opts">
          <section className="card step">
            <h2><span className="n">1</span>¿Qué querés mostrar?</h2>
            <div className="mode-pick">
              {MODES.map((m) => (
                <button key={m.id} className={`mode-card ${cfg.mode === m.id ? 'on' : ''}`} aria-pressed={cfg.mode === m.id} onClick={() => set('mode', m.id)}>
                  <b>{m.label}</b><small>{m.help}</small>
                </button>
              ))}
            </div>
          </section>

          <section className="card step">
            <h2><span className="n">2</span>Elegí los platos</h2>
            <p className={`pick-count ${ready ? 'ok' : ''}`}>
              {mode.id === 'list'
                ? <>Con foto: <b>{photoIds.length} de 3</b> · En la lista: <b>{listIds.length} de 10</b></>
                : <>Elegiste <b>{photoIds.length} de {mode.photos}</b></>}
              {missing > 0 && <span> · Faltan {missing}</span>}
            </p>
            {ids.length > 0 && (
              <ol className="picked">
                {ids.map((id, i) => {
                  const m = byId.get(id)!
                  return (
                    <li key={id} className={i >= mode.photos ? 'in-list' : ''}>
                      {i === mode.photos && <span className="picked-sep">También hoy (solo nombre)</span>}
                      <span className="picked-row">
                        <span className="picked-n">{i + 1}</span>
                        <MenuPhoto src={m.thumbUrl || m.photoUrl} alt="" className="picked-thumb" />
                        <b>{m.name}</b>
                        <span className="order-btns">
                          <button className="icon-btn sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Subir ${m.name}`}><Icon name="arriba" /></button>
                          <button className="icon-btn sm" onClick={() => move(i, 1)} disabled={i === ids.length - 1} aria-label={`Bajar ${m.name}`}><Icon name="abajo" /></button>
                          <button className="icon-btn sm" onClick={() => toggle(id)} aria-label={`Quitar ${m.name}`}><Icon name="cerrar" /></button>
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}
            <p className="muted small">El primero es el más grande{cfg.badge !== 'none' ? ' y lleva el sello' : ''}. Con las flechas cambiás el orden.</p>
            <div className="pick-tools">
              <button className="btn soft" onClick={useFeatured}><Icon name="estrella" size={18} />Usar los destacados de hoy</button>
              {ids.length > 0 && <button className="btn ghost" onClick={() => set('ids', [])}><Icon name="basura" size={18} />Empezar de nuevo</button>}
            </div>
            <label className="search adm-search">
              <Icon name="buscar" size={20} />
              <span className="sr-only">Buscar plato</span>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un plato" />
            </label>
            <ul className="menu-pick">
              {filtered.map((m) => {
                const on = ids.includes(m.id)
                return (
                  <li key={m.id}>
                    <button className={`mp ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle(m.id)}>
                      <MenuPhoto src={m.thumbUrl || m.photoUrl} alt="" className="mp-thumb" />
                      <span className="mp-text"><b>{m.name}</b>{!m.photoUrl && <small>Sin foto</small>}</span>
                      <span className="mp-check">{on ? <Icon name="check" /> : <Icon name="mas" />}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="card step">
            <h2><span className="n">3</span>Diseño y colores</h2>
            <div className="design-pick">
              {DESIGNS.map((d) => (
                <button key={d.id} className={`mode-card ${cfg.design === d.id ? 'on' : ''}`} aria-pressed={cfg.design === d.id} onClick={() => set('design', d.id)}>
                  <b>{d.label}</b><small>{d.help}</small>
                </button>
              ))}
            </div>
            <div className="theme-pick">
              {THEMES.map((t) => (
                <button key={t.id} className={`theme-card ${cfg.theme === t.id ? 'on' : ''}`} aria-pressed={cfg.theme === t.id} onClick={() => set('theme', t.id)}>
                  <span className="dots">{t.colors.map((c) => <i key={c} style={{ background: c }} />)}</span>{t.label}
                </button>
              ))}
            </div>
            <div className="two-opts">
              <label className="choice big"><input type="radio" checked={cfg.format === 'story'} onChange={() => set('format', 'story')} /><span className="grow">Historia <small className="muted">· vertical, para estados e historias</small></span></label>
              <label className="choice big"><input type="radio" checked={cfg.format === 'feed'} onChange={() => set('format', 'feed')} /><span className="grow">Publicación <small className="muted">· para el feed de Instagram y Facebook</small></span></label>
            </div>
          </section>

          <section className="card step">
            <h2><span className="n">4</span>Textos</h2>
            <label className="field"><span>Título</span>
              <select className="select" value={cfg.title} onChange={(e) => set('title', e.target.value)}>
                {TITLE_OPTIONS.map((t: { id: string; label: string }) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </label>
            <label className="field"><span>Sello del primer plato</span>
              <select className="select" value={cfg.badge} onChange={(e) => set('badge', e.target.value)}>
                {BADGE_OPTIONS.map((b: { id: string; label: string }) => <option key={b.id} value={b.id}>{b.label}</option>)}
              </select>
            </label>
            <label className="choice"><input type="checkbox" checked={cfg.prices} onChange={(e) => set('prices', e.target.checked)} /><span className="grow">Mostrar precios</span></label>
            <label className="choice"><input type="checkbox" checked={cfg.showDate} onChange={(e) => set('showDate', e.target.checked)} /><span className="grow">Mostrar la fecha <small className="muted">({dateText})</small></span></label>
            {cfg.showDate && <DatePick label="¿Qué fecha sale?" value={date} today={today} onChange={onDate} />}
          </section>
        </div>

        <aside className="social-preview">
          <div className="preview-head"><Icon name="ojo" size={20} />Vista previa</div>
          <div className="px-frame" ref={frameRef} style={{ aspectRatio: `1080 / ${H}` }}>
            <div className={poster.className} style={{ transform: `scale(${scale})` }} dangerouslySetInnerHTML={{ __html: poster.html }} />
          </div>
          {!ready && <p className="warn-line"><Icon name="info" size={18} />{missing > 0 ? `Elegí ${missing} ${missing === 1 ? 'plato más' : 'platos más'} para poder descargar.` : 'Agregá al menos un plato a la lista.'}</p>}
          <div className="preview-actions">
            <button className="btn lg block" onClick={() => void download()} disabled={!ready || !!busy}>
              <Icon name="abajo" />{busy === 'download' ? 'Preparando la imagen…' : 'Descargar imagen'}
            </button>
            {canShare && (
              <button className="btn soft lg block" onClick={() => void share()} disabled={!ready || !!busy}>
                <Icon name="chat" />{busy === 'share' ? 'Preparando…' : 'Compartir'}
              </button>
            )}
            <p className="muted small">Medida: {H === 1920 ? '1080 × 1920 (historia)' : '1080 × 1350 (publicación)'}</p>
          </div>
        </aside>
      </div>

      {/* Copia a tamaño real, fuera de la pantalla, para generar la imagen */}
      <div className="px-export" ref={exportRef} aria-hidden="true">
        <div className={poster.className} dangerouslySetInnerHTML={{ __html: poster.html }} />
      </div>
    </div>
  )
}
