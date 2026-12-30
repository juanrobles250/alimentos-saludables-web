// Cargar o editar un plato. Pensado paso a paso, con botones grandes.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MenuPhoto, TagChip } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { db, newId } from '../../data'
import { money } from '../../lib/format'
import { preparePhoto } from '../../lib/image'
import type { Menu, PriceOption } from '../../lib/types'
import { friendly, useAdmin } from './context'
import { PriceInput } from '../../components/PriceInput'
import { DEFAULT_PREP } from '../../lib/encargos'
import '../encargos/encargos.css'

/** Tiempos de preparación para elegir con un toque (en minutos) */
const PREP_CHOICES = [15, 30, 45, 60, 90]

export function MenuEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const { catalog, run, notify, confirm } = useAdmin()
  const existing = id ? catalog!.menus.find((m) => m.id === id) : undefined
  const [m, setM] = useState<Menu>(() => existing ? structuredClone(existing) : {
    id: newId(), name: '', description: '', ingredients: [], price: 0, variants: [], options: [], hasSide: false,
    photoUrl: null, thumbUrl: null, categoryId: catalog!.categories[0]?.id ?? null, tagIds: [], status: 'active', sort: 999,
  })
  const [withVariants, setWithVariants] = useState(m.variants.length > 0)
  const [ing, setIng] = useState('')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [tried, setTried] = useState(false)
  const [dirty, setDirty] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  if (id && !existing) return <div className="page"><p>No encontramos ese plato. Puede que lo hayan borrado.</p></div>

  const set = <K extends keyof Menu>(k: K, v: Menu[K]) => { setM((p) => ({ ...p, [k]: v })); setDirty(true) }
  // El tiempo de preparación se puede guardar si la base ya tiene la columna (o en el modo de prueba)
  const prepReady = db.kind === 'demo' || catalog!.menus.some((x) => 'prepMinutes' in x)
  const setRow = (k: 'variants' | 'options', i: number, patch: Partial<PriceOption>) =>
    set(k, m[k].map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const addRow = (k: 'variants' | 'options') => set(k, [...m[k], { id: newId(), name: '', price: k === 'variants' ? (m.variants.at(-1)?.price ?? m.price) : 0 }])
  const delRow = (k: 'variants' | 'options', i: number) => set(k, m[k].filter((_, j) => j !== i))

  function addIngredient() {
    const parts = ing.split(',').map((x) => x.trim()).filter(Boolean)
    if (!parts.length) return
    set('ingredients', [...m.ingredients, ...parts.filter((p) => !m.ingredients.includes(p))]); setIng('')
  }
  const onIngKey = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); addIngredient() } }

  async function onPhoto(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) { notify('Ese archivo no es una foto.', 'error'); return }
    setUploading(true)
    try {
      const { big, thumb } = await preparePhoto(file)
      const base = m.name ? m.name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').slice(0, 40) : 'plato'
      const [photoUrl, thumbUrl] = await Promise.all([db.uploadPhoto(big, `${base}.webp`), db.uploadPhoto(thumb, `${base}-mini.webp`)])
      setM((p) => ({ ...p, photoUrl, thumbUrl })); setDirty(true)
      notify('Foto lista. Acordate de tocar Guardar.')
    } catch (e) { notify(friendly(e), 'error') } finally {
      setUploading(false); if (fileRef.current) fileRef.current.value = ''
    }
  }

  const errors = {
    name: !m.name.trim() ? 'Escribí el nombre del plato.' : '',
    price: withVariants
      ? (m.variants.length === 0 ? 'Agregá al menos una opción.' : m.variants.some((v) => !v.name.trim() || v.price <= 0) ? 'Cada opción necesita nombre y precio.' : '')
      : m.price <= 0 ? 'Escribí el precio.' : '',
  }

  async function save() {
    setTried(true)
    if (errors.name || errors.price) { document.querySelector('.err-msg')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return }
    const clean: Menu = {
      ...m, name: m.name.trim(), description: m.description.trim(),
      variants: withVariants ? m.variants.map((v) => ({ ...v, name: v.name.trim() })) : [],
      options: m.options.filter((o) => o.name.trim()).map((o) => ({ ...o, name: o.name.trim() })),
      price: withVariants ? Math.min(...m.variants.map((v) => v.price)) : m.price,
    }
    if (!existing) {
      const same = catalog!.menus.filter((x) => x.categoryId === clean.categoryId)
      clean.sort = same.reduce((a, x) => Math.max(a, x.sort), 0) + 1
    }
    setSaving(true)
    const ok = await run(() => db.saveMenu(clean), existing ? 'Cambios guardados' : 'Plato cargado')
    setSaving(false)
    if (ok) { setDirty(false); nav('/admin/menus') }
  }

  async function cancel() {
    if (!dirty || await confirm({ title: '¿Salir sin guardar?', body: 'Los cambios que hiciste se van a perder.', yes: 'Sí, salir', danger: true })) nav('/admin/menus')
  }

  const tags = [...catalog!.tags].sort((a, b) => a.sort - b.sort)

  return (
    <div className="page editor">
      <h1 className="page-title">{existing ? 'Editar plato' : 'Plato nuevo'}</h1>
      <p className="page-help">Completá los pasos y tocá <b>Guardar</b> al final.</p>

      <section className="card step">
        <h2><span className="n">1</span>Foto</h2>
        <div className="photo-edit">
          <MenuPhoto src={m.photoUrl} alt="Foto del plato" className="photo-big" />
          <div className="photo-btns">
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void onPhoto(e.target.files?.[0])} />
            <button className="btn lg" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Icon name="foto" />{uploading ? 'Subiendo foto…' : m.photoUrl ? 'Cambiar foto' : 'Elegir foto'}
            </button>
            {m.photoUrl && !uploading && <button className="btn ghost" onClick={() => { set('photoUrl', null); set('thumbUrl', null) }}><Icon name="basura" size={18} />Quitar foto</button>}
            <small className="muted">Sirve una foto sacada con el celular. La web la achica sola para que cargue rápido.</small>
          </div>
        </div>
      </section>

      <section className="card step">
        <h2><span className="n">2</span>Nombre y descripción</h2>
        <label className="field"><span>Nombre del plato</span>
          <input className={`input big ${tried && errors.name ? 'err' : ''}`} value={m.name} onChange={(e) => set('name', e.target.value)} placeholder="Ej: Milanesas de berenjena" />
          {tried && errors.name && <span className="err-msg">{errors.name}</span>}
        </label>
        <label className="field"><span>Descripción <small>(opcional)</small></span>
          <textarea className="textarea" value={m.description} onChange={(e) => set('description', e.target.value)} placeholder="Una o dos líneas que cuenten el plato" />
        </label>
      </section>

      <section className="card step">
        <h2><span className="n">3</span>Precio</h2>
        <div className="two-opts">
          <label className="choice big"><input type="radio" checked={!withVariants} onChange={() => { setWithVariants(false); setDirty(true) }} /><span className="grow">Un solo precio</span></label>
          <label className="choice big"><input type="radio" checked={withVariants} onChange={() => { setWithVariants(true); if (!m.variants.length) addRow('variants'); setDirty(true) }} /><span className="grow">Tiene opciones con su precio <small className="muted">(ej: clásica, gratinada, napolitana)</small></span></label>
        </div>
        {!withVariants ? (
          <label className="field"><span>Precio</span><PriceInput label="Precio" value={m.price} onChange={(n) => set('price', n)} /></label>
        ) : (
          <div className="rows-edit">
            {m.variants.map((v, i) => (
              <div key={v.id} className="row-edit">
                <input className="input" aria-label={`Nombre de la opción ${i + 1}`} value={v.name} onChange={(e) => setRow('variants', i, { name: e.target.value })} placeholder="Ej: Gratinadas" />
                <PriceInput label={`Precio de la opción ${i + 1}`} value={v.price} onChange={(n) => setRow('variants', i, { price: n })} />
                <button className="icon-btn" onClick={() => delRow('variants', i)} aria-label={`Quitar opción ${v.name || i + 1}`}><Icon name="basura" /></button>
              </div>
            ))}
            <button className="btn soft" onClick={() => addRow('variants')}><Icon name="mas" />Agregar otra opción</button>
          </div>
        )}
        {tried && errors.price && <span className="err-msg">{errors.price}</span>}
      </section>

      <section className="card step">
        <h2><span className="n">4</span>Guarnición, extras y tiempo</h2>
        <label className="choice big">
          <input type="checkbox" checked={m.hasSide} onChange={(e) => set('hasSide', e.target.checked)} />
          <span className="grow">Viene con guarnición a elección <small className="muted">(el cliente elige de la lista de Guarniciones)</small></span>
        </label>
        <p className="sub">Extras que el cliente puede sumar <small className="muted">(ej: masa integral, doble queso)</small></p>
        <div className="rows-edit">
          {m.options.map((o, i) => (
            <div key={o.id} className="row-edit">
              <input className="input" aria-label={`Extra ${i + 1}`} value={o.name} onChange={(e) => setRow('options', i, { name: e.target.value })} placeholder="Ej: Con masa integral" />
              <PriceInput label={`Precio extra ${i + 1} (0 si no cobra)`} value={o.price} onChange={(n) => setRow('options', i, { price: n })} />
              <button className="icon-btn" onClick={() => delRow('options', i)} aria-label={`Quitar extra ${o.name || i + 1}`}><Icon name="basura" /></button>
            </div>
          ))}
          <button className="btn soft" onClick={() => addRow('options')}><Icon name="mas" />Agregar un extra</button>
          {m.options.length > 0 && <small className="muted">Si el extra no tiene costo, dejá el precio en 0.</small>}
        </div>
        <p className="sub">¿Cuánto tarda en prepararse? <small className="muted">(solo para ordenar la cocina: el cliente no lo ve)</small></p>
        <div className="pick-chips" role="group" aria-label="Tiempo de preparación">
          {PREP_CHOICES.map((n) => {
            const on = (m.prepMinutes || DEFAULT_PREP) === n
            return <button key={n} type="button" disabled={!prepReady} className={on ? 'on' : ''} aria-pressed={on} onClick={() => set('prepMinutes', n === DEFAULT_PREP ? null : n)}>{n} min{n === DEFAULT_PREP && <small>lo normal</small>}</button>
          })}
        </div>
        {prepReady
          ? <label className="field prep-other"><span>Otro tiempo <small className="muted">(en minutos)</small></span>
            <input className="input" inputMode="numeric" value={m.prepMinutes && !PREP_CHOICES.includes(m.prepMinutes) ? m.prepMinutes : ''} placeholder="Ej: 75"
              onChange={(e) => { const n = Math.min(600, Number(e.target.value.replace(/\D/g, '')) || 0); set('prepMinutes', n || null) }} /></label>
          : <small className="muted">Para poder cambiarlo falta correr <b>14-orden-de-cocina.sql</b> en Supabase. Mientras tanto todos los platos cuentan como 30 minutos.</small>}
      </section>

      <section className="card step">
        <h2><span className="n">5</span>Ingredientes</h2>
        <div className="ing-add">
          <input className="input" value={ing} onChange={(e) => setIng(e.target.value)} onKeyDown={onIngKey} placeholder="Escribí un ingrediente" aria-label="Ingrediente" />
          <button className="btn" onClick={addIngredient}><Icon name="mas" />Agregar</button>
        </div>
        <small className="muted">Podés escribir varios separados por coma: pollo, cebolla, zanahoria.</small>
        {m.ingredients.length > 0 && (
          <ul className="ing-list">
            {m.ingredients.map((x) => (
              <li key={x}>{x}<button onClick={() => set('ingredients', m.ingredients.filter((y) => y !== x))} aria-label={`Quitar ${x}`}><Icon name="cerrar" size={16} /></button></li>
            ))}
          </ul>
        )}
      </section>

      <section className="card step">
        <h2><span className="n">6</span>Etiquetas</h2>
        <p className="muted">Tocá las que correspondan. Se pueden crear más en <b>Etiquetas</b>.</p>
        <div className="tag-pick">
          {tags.map((t) => {
            const on = m.tagIds.includes(t.id)
            return (
              <label key={t.id} className={`tag-opt ${on ? 'on' : ''}`}>
                <input type="checkbox" checked={on} onChange={() => set('tagIds', on ? m.tagIds.filter((x) => x !== t.id) : [...m.tagIds, t.id])} />
                <TagChip tag={t} />
                {on && <Icon name="check" size={18} className="tag-check" />}
              </label>
            )
          })}
        </div>
      </section>

      <section className="card step">
        <h2><span className="n">7</span>Dónde aparece</h2>
        <label className="field"><span>Categoría</span>
          <select className="select" value={m.categoryId ?? ''} onChange={(e) => set('categoryId', e.target.value || null)}>
            <option value="">Sin categoría</option>
            {[...catalog!.categories].sort((a, b) => a.sort - b.sort).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <fieldset className="group">
          <legend>Estado</legend>
          <label className="choice big"><input type="radio" checked={m.status === 'active'} onChange={() => set('status', 'active')} /><span className="grow">A la venta <small className="muted">· se ve en la tienda</small></span></label>
          <label className="choice big"><input type="radio" checked={m.status === 'hidden'} onChange={() => set('status', 'hidden')} /><span className="grow">Pausado <small className="muted">· escondido por ahora</small></span></label>
          <label className="choice big"><input type="radio" checked={m.status === 'archived'} onChange={() => set('status', 'archived')} /><span className="grow">Dado de baja <small className="muted">· ya no se vende</small></span></label>
        </fieldset>
      </section>

      <div className="save-bar">
        <button className="btn ghost lg" onClick={() => void cancel()}>Cancelar</button>
        <button className="btn lg" onClick={() => void save()} disabled={saving || uploading}>
          <Icon name="check" />{saving ? 'Guardando…' : 'Guardar'}
          {!withVariants && m.price > 0 && <span className="save-price">{money(m.price)}</span>}
        </button>
      </div>
    </div>
  )
}
