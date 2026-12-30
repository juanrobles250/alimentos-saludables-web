// Ficha del plato: elegir variante, guarnición, extras, cantidad y nota.
import { useEffect, useRef, useState } from 'react'
import { MenuPhoto, TagChip } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { money } from '../../lib/format'
import type { Catalog, Menu, PriceOption } from '../../lib/types'
import { useCart } from '../cart/CartContext'

export function MenuSheet({ menu, catalog, onClose }: { menu: Menu; catalog: Catalog; onClose: () => void }) {
  const cart = useCart()
  const [variant, setVariant] = useState<PriceOption | undefined>(menu.variants.length === 1 ? menu.variants[0] : undefined)
  const [side, setSide] = useState('')
  const [opts, setOpts] = useState<PriceOption[]>([])
  const [qty, setQty] = useState(1)
  const [notes, setNotes] = useState('')
  const [tried, setTried] = useState(false)
  const [added, setAdded] = useState(false)
  const panel = useRef<HTMLDivElement>(null)

  const sides = catalog.sides.filter((s) => s.active).sort((a, b) => a.sort - b.sort)
  const needsVariant = menu.variants.length > 0
  const needsSide = menu.hasSide && sides.length > 0
  const base = needsVariant ? (variant?.price ?? 0) : menu.price
  const sidePrice = needsSide ? (sides.find((s) => s.name === side)?.price || 0) : 0
  const unit = base + sidePrice + opts.reduce((a, o) => a + o.price, 0)
  const missingVariant = needsVariant && !variant
  const missingSide = needsSide && !side
  const tags = menu.tagIds.map((id) => catalog.tags.find((t) => t.id === id)).filter(Boolean)

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  function add() {
    setTried(true)
    if (missingVariant || missingSide) {
      panel.current?.querySelector('.need')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    cart.add({ menuId: menu.id, name: menu.name, variant, side: side || undefined, sidePrice: sidePrice || undefined, options: opts, notes: notes.trim() || undefined, qty, unitPrice: unit })
    setAdded(true)
    setTimeout(onClose, 650)
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabIndex={-1} ref={panel} onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn sheet-close" onClick={onClose} aria-label="Cerrar"><Icon name="cerrar" /></button>
        <div className="sheet-photo"><MenuPhoto src={menu.photoUrl} alt={menu.name} /></div>
        <div className="sheet-body">
          {tags.length > 0 && <div className="tags-row">{tags.map((t) => <TagChip key={t!.id} tag={t!} />)}</div>}
          <h2 id="sheet-title">{menu.name}</h2>
          {menu.description && <p>{menu.description}</p>}
          {menu.ingredients.length > 0 && (
            <p className="ingredients"><b>Ingredientes:</b> {menu.ingredients.join(', ')}.</p>
          )}

          {needsVariant && (
            <fieldset className={`group ${tried && missingVariant ? 'need' : ''}`}>
              <legend>Elegí una opción <em>Obligatorio</em></legend>
              {menu.variants.map((v) => (
                <label key={v.id} className="choice">
                  <input type="radio" name="variant" checked={variant?.id === v.id} onChange={() => setVariant(v)} />
                  <span className="grow">{v.name}</span>
                  <span className="price">{money(v.price)}</span>
                </label>
              ))}
              {tried && missingVariant && <p className="err-msg">Elegí una opción para seguir.</p>}
            </fieldset>
          )}

          {needsSide && (
            <div className={`group ${tried && missingSide ? 'need' : ''}`}>
              <label className="field">
                <span className="legend-like">Guarnición <em>Obligatorio</em></span>
                <select className={`select ${tried && missingSide ? 'input err' : ''}`} value={side} onChange={(e) => setSide(e.target.value)}>
                  <option value="">Elegí tu guarnición…</option>
                  {sides.map((s) => <option key={s.id} value={s.name}>{s.name}{s.price ? ` (+ ${money(s.price)})` : ''}</option>)}
                </select>
                {sidePrice > 0 && <small>Esta guarnición suma {money(sidePrice)}.</small>}
              </label>
              {tried && missingSide && <p className="err-msg">Elegí una guarnición para seguir.</p>}
            </div>
          )}

          {menu.options.length > 0 && (
            <fieldset className="group">
              <legend>Extras <em className="opt">Opcional</em></legend>
              {menu.options.map((o) => (
                <label key={o.id} className="choice">
                  <input type="checkbox" checked={opts.some((x) => x.id === o.id)}
                    onChange={(e) => setOpts((p) => (e.target.checked ? [...p, o] : p.filter((x) => x.id !== o.id)))} />
                  <span className="grow">{o.name}</span>
                  <span className="price">{o.price ? `+ ${money(o.price)}` : 'Sin cargo'}</span>
                </label>
              ))}
            </fieldset>
          )}

          <label className="field group">
            <span className="legend-like">¿Algo para aclarar? <em className="opt">Opcional</em></span>
            <textarea className="textarea" rows={2} maxLength={200} placeholder="Ej: sin cebolla, salsa mixta…" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
        </div>

        <div className="sheet-actions">
          <div className="qty" aria-label="Cantidad">
            <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Uno menos" disabled={qty <= 1}><Icon name="menos" /></button>
            <output aria-live="polite">{qty}</output>
            <button onClick={() => setQty((q) => Math.min(50, q + 1))} aria-label="Uno más"><Icon name="mas" /></button>
          </div>
          <button className="btn lg grow" onClick={add} disabled={added}>
            {added ? <><Icon name="check" />Agregado</> : <>Agregar {unit > 0 && <span className="cart-total">{money(unit * qty)}</span>}</>}
          </button>
        </div>
      </div>
    </div>
  )
}
