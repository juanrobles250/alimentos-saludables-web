// Listas simples: Guarniciones (con precio extra opcional) y Categorías. Mismo diseño para las dos.
import { useState, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { PriceInput } from '../../components/PriceInput'
import { db, newId } from '../../data'
import { money } from '../../lib/format'
import { useAdmin } from './context'
import { MenusNav } from './MenusPage'

interface Item { id: string; name: string; sort: number; active?: boolean; price?: number }
interface Draft { name: string; price: number }

function SimpleList<T extends Item>({ title, help, items, placeholder, withActive, withPrice, save, remove, deleteWarning, top }: {
  /** Algo arriba del título (las pestañas de Menús) */ top?: ReactNode
  title: string; help: string; items: T[]; placeholder: string; withActive?: boolean; withPrice?: boolean
  save: (x: T) => Promise<unknown>; remove: (id: string) => Promise<unknown>; deleteWarning: (x: T) => string | undefined
}) {
  const { run, confirm } = useAdmin()
  const sorted = [...items].sort((a, b) => a.sort - b.sort)
  const [newName, setNewName] = useState('')
  const [newPrice, setNewPrice] = useState(0)
  const [edits, setEdits] = useState<Record<string, Draft>>({})

  const draftOf = (x: T): Draft => edits[x.id] ?? { name: x.name, price: x.price || 0 }
  const setDraft = (x: T, patch: Partial<Draft>) => setEdits((p) => ({ ...p, [x.id]: { ...draftOf(x), ...patch } }))
  const isDirty = (x: T) => { const d = draftOf(x); return d.name.trim() !== x.name || (withPrice && d.price !== (x.price || 0)) }

  async function add() {
    const name = newName.trim(); if (!name) return
    const item = { id: newId(), name, sort: (sorted.at(-1)?.sort ?? 0) + 1, ...(withActive ? { active: true } : {}), ...(withPrice ? { price: newPrice } : {}) } as T
    if (await run(() => save(item), 'Agregado')) { setNewName(''); setNewPrice(0) }
  }
  async function saveRow(x: T) {
    const d = draftOf(x); if (!d.name.trim() || !isDirty(x)) return
    if (await run(() => save({ ...x, name: d.name.trim(), ...(withPrice ? { price: d.price } : {}) }), 'Guardado')) {
      setEdits((e) => { const c = { ...e }; delete c[x.id]; return c })
    }
  }
  async function move(i: number, dir: -1 | 1) {
    const j = i + dir; if (j < 0 || j >= sorted.length) return
    const a = sorted[i], b = sorted[j]
    await run(async () => { await save({ ...a, sort: j + 1 }); await save({ ...b, sort: i + 1 }) }, 'Orden actualizado')
  }
  async function del(x: T) {
    if (await confirm({ title: `¿Borrar "${x.name}"?`, body: deleteWarning(x), yes: 'Sí, borrar', danger: true })) await run(() => remove(x.id), 'Borrado')
  }

  return (
    <div className="page">
      {top}
      <h1 className="page-title">{title}</h1>
      <p className="page-help">{help}</p>
      <div className="card add-line">
        <label className="field grow"><span>Agregar nuevo</span>
          <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void add() }} placeholder={placeholder} /></label>
        {withPrice && (
          <label className="field price-field"><span>Costo extra</span><PriceInput label="Costo extra de la nueva guarnición" value={newPrice} onChange={setNewPrice} /></label>
        )}
        <button className="btn lg" onClick={() => void add()} disabled={!newName.trim()}><Icon name="mas" />Agregar</button>
      </div>
      {withPrice && <p className="tab-help"><Icon name="info" size={18} />Si la guarnición viene incluida en el plato, dejá el costo extra en 0. Si cuesta más (por ej. $800), escribilo y se suma al precio del plato.</p>}
      <ul className="rows simple">
        {sorted.map((x, i) => {
          const d = draftOf(x)
          const dirty = isDirty(x)
          return (
            <li key={x.id} className={`row ${withActive && !x.active ? 'off' : ''} ${withPrice ? 'with-price' : ''}`}>
              <span className="order-btns">
                <button className="icon-btn sm" onClick={() => void move(i, -1)} disabled={i === 0} aria-label={`Subir ${x.name}`}><Icon name="arriba" /></button>
                <button className="icon-btn sm" onClick={() => void move(i, 1)} disabled={i === sorted.length - 1} aria-label={`Bajar ${x.name}`}><Icon name="abajo" /></button>
              </span>
              <input className="input" value={d.name} aria-label={`Nombre de ${x.name}`} onChange={(e) => setDraft(x, { name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') void saveRow(x) }} />
              {withPrice && (
                <label className="row-price">
                  <span className="muted">Extra</span>
                  <PriceInput label={`Costo extra de ${x.name}`} value={d.price} onChange={(n) => setDraft(x, { price: n })} />
                </label>
              )}
              <div className="row-actions">
                {withPrice && !dirty && (x.price || 0) > 0 && <span className="badge-extra">+ {money(x.price || 0)}</span>}
                {dirty && <button className="btn" onClick={() => void saveRow(x)}><Icon name="check" size={18} />Guardar</button>}
                {withActive && (
                  <button className={`btn ${x.active ? 'ghost' : ''}`} onClick={() => void run(() => save({ ...x, active: !x.active }), x.active ? 'Ya no se ofrece' : 'Se vuelve a ofrecer')}>
                    <Icon name={x.active ? 'ojo-no' : 'ojo'} size={18} />{x.active ? 'Pausar' : 'Mostrar'}
                  </button>
                )}
                <button className="btn ghost" onClick={() => void del(x)} aria-label={`Borrar ${x.name}`}><Icon name="basura" size={18} /><span className="hide-s">Borrar</span></button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function SidesPage() {
  const { catalog } = useAdmin()
  return (
    <SimpleList top={<MenusNav />} title="Guarniciones" help='Es la lista que ve el cliente cuando un plato dice "con guarnición a elección". Podés pausar las que no haya hoy y ponerle un costo extra a las que cuesten más.'
      items={catalog!.sides} placeholder="Ej: Puré de calabaza" withActive withPrice
      save={(x) => db.saveSide({ id: x.id, name: x.name, sort: x.sort, active: x.active ?? true, price: x.price || 0 })}
      remove={(id) => db.deleteSide(id)} deleteWarning={() => undefined} />
  )
}

export function CategoriesPage() {
  const { catalog } = useAdmin()
  return (
    <SimpleList title="Categorías" help="Son los grupos del catálogo, en el orden en que aparecen en la tienda."
      items={catalog!.categories} placeholder="Ej: Postres"
      save={(x) => db.saveCategory({ id: x.id, name: x.name, sort: x.sort })} remove={(id) => db.deleteCategory(id)}
      deleteWarning={(x) => {
        const n = catalog!.menus.filter((m) => m.categoryId === x.id).length
        return n ? `Tiene ${n} ${n === 1 ? 'plato' : 'platos'}: van a quedar "Sin categoría" (no se borran).` : undefined
      }} />
  )
}
