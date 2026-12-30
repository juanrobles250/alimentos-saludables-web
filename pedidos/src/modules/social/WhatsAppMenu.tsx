// Menú para redes → Mensaje de WhatsApp: arma el texto del menú del día para grupos y listas de difusión.
// Plantilla = encabezado (con {fecha}) + platos del día (se eligen tocando y se arman solos) + cuerpo fijo (se escribe).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { db, newId } from '../../data'
import { money, menuPriceRange } from '../../lib/format'
import type { Menu } from '../../lib/types'
import { waDate, waMessage, type WaTemplate } from '../../lib/waMenu'
import { useAdmin } from '../admin/context'
import '../encargos/encargos.css'
import '../finance/finance.css'
import { DatePick } from './DatePick'
import { DEFAULT_WA_TEMPLATES } from './waDefaults'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const TPL_KEY = 'as-wa-template'

export function WhatsAppMenu({ tabs, date, today, onDate }: { tabs: ReactNode; date: string; today: string; onDate: (iso: string) => void }) {
  const { catalog, run, notify, confirm, reload } = useAdmin()
  const s = catalog!.settings
  const menus = useMemo(() => catalog!.menus.filter((m) => m.status === 'active'), [catalog])
  const byId = useMemo(() => new Map(catalog!.menus.map((m) => [m.id, m])), [catalog])

  const [templates, setTemplates] = useState<WaTemplate[]>(() => s.waTemplates?.length ? s.waTemplates : DEFAULT_WA_TEMPLATES)
  const [tplId, setTplId] = useState(() => { try { return localStorage.getItem(TPL_KEY) || templates[0].id } catch { return templates[0].id } })
  const tpl = templates.find((t) => t.id === tplId) ?? templates[0]
  const [ids, setIds] = useState<string[]>(() => (s.waMenuIds ?? []).filter((id) => byId.has(id)))
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<WaTemplate>(tpl)
  const [copied, setCopied] = useState(false)
  useEffect(() => { try { localStorage.setItem(TPL_KEY, tpl.id) } catch { /* nada */ } }, [tpl.id])

  // Los platos elegidos se guardan solos (para que el secretario vea lo mismo en otro celular)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const t = window.setTimeout(() => {
      void db.saveSettings({ ...catalog!.settings, waMenuIds: ids, waTemplates: templates }).then(() => reload()).catch(() => notify('No se pudo guardar la selección.', 'error'))
    }, 900)
    return () => window.clearTimeout(t)
  }, [ids]) // eslint-disable-line react-hooks/exhaustive-deps

  const dishes = ids.map((id) => byId.get(id)).filter((m): m is Menu => !!m)
  const fecha = waDate(s.timezone, new Date(`${date}T12:00:00-03:00`))
  const message = waMessage(editing ? draft : tpl, dishes, fecha)
  const shown = menus.filter((m) => !q.trim() || norm(m.name).includes(norm(q.trim()))).sort((a, b) => a.name.localeCompare(b.name))

  const toggle = (id: string) => setIds((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))
  const move = (i: number, d: number) => setIds((l) => { const n = l.slice(); const j = i + d; if (j < 0 || j >= n.length) return l; [n[i], n[j]] = [n[j], n[i]]; return n })
  const useFeatured = () => setIds(s.featured.filter((id) => byId.has(id)))
  const useImage = () => { try { const c = JSON.parse(localStorage.getItem('as-social-v1') || '{}') as { ids?: string[] }; setIds((c.ids ?? []).filter((id) => byId.has(id))) } catch { /* nada */ } }

  async function copy() {
    try { await navigator.clipboard.writeText(message); setCopied(true); window.setTimeout(() => setCopied(false), 2500) }
    catch { notify('No se pudo copiar. Mantené apretado el texto y elegí "Copiar".', 'error') }
  }
  function openEditor() { setDraft(tpl); setEditing(true) }
  async function saveTemplate() {
    const list = templates.map((t) => (t.id === draft.id ? { ...draft, name: draft.name.trim() || 'Sin nombre' } : t))
    if (await run(() => db.saveSettings({ ...catalog!.settings, waTemplates: list, waMenuIds: ids }), 'Plantilla guardada')) { setTemplates(list); setEditing(false) }
  }
  async function addTemplate() {
    const t: WaTemplate = { id: newId(), name: 'Nueva plantilla', prices: true, header: '¡Buen día!\nMenú de hoy "{fecha}"', footer: '' }
    const list = [...templates, t]
    setTemplates(list); setTplId(t.id); setDraft(t); setEditing(true)
  }
  async function removeTemplate() {
    if (templates.length <= 1) return
    if (!(await confirm({ title: `¿Borrar la plantilla "${tpl.name}"?`, body: 'No se puede deshacer.', yes: 'Sí, borrar', danger: true }))) return
    const list = templates.filter((t) => t.id !== tpl.id)
    if (await run(() => db.saveSettings({ ...catalog!.settings, waTemplates: list, waMenuIds: ids }), 'Plantilla borrada')) { setTemplates(list); setTplId(list[0].id); setEditing(false) }
  }

  return (
    <div className="page social wa">
      <h1 className="page-title">Menú para redes</h1>
      {tabs}
      <p className="page-help">Elegí la plantilla y los platos del día: el mensaje se arma solo. Después tocá <b>Copiar</b> y pegalo en los grupos de WhatsApp.</p>

      <section className="card step">
        <h2><span className="n">1</span>Plantilla</h2>
        <div className="wa-tpls">
          {templates.map((t) => (
            <button key={t.id} className={`tag-chip ${t.id === tpl.id ? 'on' : ''}`} onClick={() => { setTplId(t.id); setEditing(false) }}>{t.name}</button>
          ))}
          <button className="tag-chip add" onClick={() => void addTemplate()}><Icon name="mas" size={14} />Nueva</button>
        </div>
        <p className="muted small">{tpl.prices ? 'Con precios en los platos del día.' : 'Sin precios.'}</p>
      </section>

      <section className="card step">
        <h2><span className="n">2</span>Platos del día <small>({dishes.length})</small></h2>
        <DatePick label="Fecha del mensaje" value={date} today={today} onChange={onDate} />
        <p className="muted small">Sale como: <b>{fecha}</b></p>
        <div className="row-actions">
          <button className="btn soft" onClick={useFeatured}><Icon name="estrella" size={18} />Usar los destacados</button>
          <button className="btn soft" onClick={useImage}><Icon name="foto" size={18} />Usar los de la imagen</button>
          {ids.length > 0 && <button className="btn ghost" onClick={() => setIds([])}><Icon name="basura" size={18} />Vaciar</button>}
        </div>
        {dishes.length > 0 && (
          <ol className="wa-picked">
            {dishes.map((m, i) => (
              <li key={m.id}>
                <span className="grow">{m.name}</span>
                <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Subir ${m.name}`}><Icon name="arriba" size={18} /></button>
                <button className="icon-btn" onClick={() => move(i, 1)} disabled={i === dishes.length - 1} aria-label={`Bajar ${m.name}`}><Icon name="abajo" size={18} /></button>
                <button className="icon-btn" onClick={() => toggle(m.id)} aria-label={`Quitar ${m.name}`}><Icon name="cerrar" size={18} /></button>
              </li>
            ))}
          </ol>
        )}
        <label className="search adm-search"><Icon name="buscar" size={20} /><span className="sr-only">Buscar plato</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar plato para sumar" /></label>
        <ul className="dish-list wa-list">
          {shown.map((m) => {
            const on = ids.includes(m.id)
            const { min, max } = menuPriceRange(m)
            return (
              <li key={m.id} className={on ? 'on' : ''}>
                <span className="grow"><b>{m.name}</b><small>{min === max ? money(min) : `${money(min)} a ${money(max)}`}{m.hasSide ? ' · con guarnición' : ''}</small></span>
                <button className={`add-btn ${on ? 'on' : ''}`} onClick={() => toggle(m.id)} aria-pressed={on} aria-label={on ? `Quitar ${m.name}` : `Sumar ${m.name}`}>
                  <Icon name={on ? 'check' : 'mas'} size={22} />
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="card step">
        <h2><span className="n">3</span>Mensaje listo</h2>
        <textarea className="input wa-out" readOnly value={message} rows={14} aria-label="Mensaje para copiar" />
        <p className="muted small">{message.length.toLocaleString('es-AR')} caracteres.</p>
        <div className="row-actions">
          <button className="btn lg" onClick={() => void copy()}><Icon name={copied ? 'check' : 'lista'} />{copied ? '¡Copiado!' : 'Copiar mensaje'}</button>
          <a className="btn lg soft" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><Icon name="chat" />Abrir WhatsApp</a>
        </div>
        <p className="muted small">"Abrir WhatsApp" te deja elegir el grupo. Si el mensaje es muy largo y no aparece completo, usá <b>Copiar</b> y pegalo.</p>
      </section>

      <section className="card step">
        <h2><span className="n">4</span>Texto de la plantilla</h2>
        {!editing ? (
          <>
            <p className="muted small">El encabezado y el cuerpo fijo (wraps, ensaladas, guarniciones…) se escriben acá y quedan guardados.</p>
            <button className="btn soft" onClick={openEditor}><Icon name="lapiz" size={18} />Editar "{tpl.name}"</button>
          </>
        ) : (
          <>
            <label className="field"><span>Nombre de la plantilla</span><input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
            <label className="choice big"><input type="checkbox" checked={draft.prices} onChange={(e) => setDraft({ ...draft, prices: e.target.checked })} /><span className="grow">Mostrar precios en los platos del día</span></label>
            <label className="field"><span>Encabezado</span>
              <textarea className="input" rows={3} value={draft.header} onChange={(e) => setDraft({ ...draft, header: e.target.value })} />
              <small>Donde escribas <b>{'{fecha}'}</b> va el día: {fecha}.</small></label>
            <label className="field"><span>Cuerpo fijo <small>(va después de los platos del día)</small></span>
              <textarea className="input wa-body" rows={16} value={draft.footer} onChange={(e) => setDraft({ ...draft, footer: e.target.value })} /></label>
            <div className="row-actions">
              <button className="btn lg" onClick={() => void saveTemplate()}><Icon name="check" />Guardar plantilla</button>
              <button className="btn ghost" onClick={() => { setEditing(false); if (!s.waTemplates?.some((t) => t.id === draft.id) && !DEFAULT_WA_TEMPLATES.some((t) => t.id === draft.id)) { const list = templates.filter((t) => t.id !== draft.id); setTemplates(list); setTplId(list[0].id) } }}>Cancelar</button>
              {templates.length > 1 && <button className="btn ghost danger-t" onClick={() => void removeTemplate()}><Icon name="basura" size={18} />Borrar plantilla</button>}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
