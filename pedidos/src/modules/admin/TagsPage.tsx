import { useState } from 'react'
import { TagChip } from '../../components/Bits'
import { Icon, TAG_ICONS } from '../../components/Icon'
import { db, newId } from '../../data'
import type { Tag } from '../../lib/types'
import { useAdmin } from './context'
import { MenusNav } from './MenusPage'

const COLORS = ['#2F6B1E', '#009F24', '#460052', '#4A1B33', '#E3001B', '#EE5C00', '#F4D500', '#2E6E8E', '#1F4E66', '#855539', '#5B6355']

function TagRow({ tag, isNew, onDone }: { tag: Tag; isNew?: boolean; onDone?: () => void }) {
  const { run, confirm, catalog } = useAdmin()
  const [t, setT] = useState(tag)
  const changed = JSON.stringify(t) !== JSON.stringify(tag)
  const uses = catalog!.menus.filter((m) => m.tagIds.includes(tag.id)).length

  async function save() {
    if (!t.name.trim()) return
    if (await run(() => db.saveTag({ ...t, name: t.name.trim() }), isNew ? 'Etiqueta creada' : 'Etiqueta guardada')) onDone?.()
  }
  async function remove() {
    if (isNew) { onDone?.(); return }
    const ok = await confirm({ title: `¿Borrar la etiqueta "${tag.name}"?`, body: uses ? `Se va a quitar de ${uses} ${uses === 1 ? 'plato' : 'platos'}.` : undefined, yes: 'Sí, borrar', danger: true })
    if (ok) await run(() => db.deleteTag(tag.id), 'Etiqueta borrada')
  }

  return (
    <div className="card tag-edit">
      <div className="tag-preview"><span className="muted">Así se ve:</span><TagChip tag={{ ...t, name: t.name || 'Etiqueta' }} /></div>
      <label className="field"><span>Nombre</span><input className="input" value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} placeholder="Ej: Sin lactosa" /></label>
      <div className="field"><span>Color</span>
        <div className="swatches">
          {COLORS.map((c) => (
            <button key={c} className={`sw ${t.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setT({ ...t, color: c })} aria-label={`Color ${c}`} aria-pressed={t.color === c}>
              {t.color === c && <Icon name="check" size={18} />}
            </button>
          ))}
        </div>
      </div>
      <div className="field"><span>Dibujo</span>
        <div className="icons-pick">
          {TAG_ICONS.map((ic) => (
            <button key={ic.id} className={`ic ${t.icon === ic.id ? 'on' : ''}`} onClick={() => setT({ ...t, icon: ic.id })} aria-pressed={t.icon === ic.id} title={ic.label}>
              <Icon name={ic.id} size={22} /><small>{ic.label}</small>
            </button>
          ))}
        </div>
      </div>
      <label className="choice"><input type="checkbox" checked={t.showFilter} onChange={(e) => setT({ ...t, showFilter: e.target.checked })} /><span className="grow">Mostrar como filtro en la tienda</span></label>
      {!isNew && <p className="muted small">La usan {uses} {uses === 1 ? 'plato' : 'platos'}.</p>}
      <div className="row-btns">
        <button className="btn ghost" onClick={() => void remove()}><Icon name="basura" size={18} />{isNew ? 'Cancelar' : 'Borrar'}</button>
        <button className="btn" onClick={() => void save()} disabled={!t.name.trim() || (!changed && !isNew)}><Icon name="check" size={18} />Guardar</button>
      </div>
    </div>
  )
}

export function TagsPage() {
  const { catalog } = useAdmin()
  const [draft, setDraft] = useState<Tag | null>(null)
  const tags = [...catalog!.tags].sort((a, b) => a.sort - b.sort)
  return (
    <div className="page">
      <MenusNav />
      <div className="page-head">
        <div>
          <h1 className="page-title">Etiquetas</h1>
          <p className="page-help">Aparecen en cada plato y sirven de filtro en la tienda. Cambiá lo que quieras y tocá Guardar en esa etiqueta.</p>
        </div>
        {!draft && <button className="btn lg" onClick={() => setDraft({ id: newId(), name: '', color: '#2F6B1E', icon: 'hoja', showFilter: true, sort: tags.length + 1 })}><Icon name="mas" />Etiqueta nueva</button>}
      </div>
      <div className="tag-grid">
        {draft && <TagRow key={draft.id} tag={draft} isNew onDone={() => setDraft(null)} />}
        {tags.map((t) => <TagRow key={t.id + JSON.stringify(t)} tag={t} />)}
      </div>
    </div>
  )
}
