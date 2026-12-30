// Pedido especial: el cliente escribe lo que quiere y el precio se confirma por WhatsApp.
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import type { SpecialOrder } from '../../lib/types'
import { useCart } from '../cart/CartContext'

export function SpecialSheet({ special, onClose }: { special: SpecialOrder; onClose: () => void }) {
  const cart = useCart()
  const [text, setText] = useState('')
  const [tried, setTried] = useState(false)
  const [added, setAdded] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const tooShort = text.trim().length < 4

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.querySelector('textarea')?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  function add() {
    setTried(true)
    if (tooShort) return
    cart.add({ menuId: 'pedido-especial', name: special.title || 'Pedido especial', special: true, options: [], notes: text.trim(), qty: 1, unitPrice: 0 })
    setAdded(true)
    setTimeout(onClose, 650)
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet special-sheet" role="dialog" aria-modal="true" aria-labelledby="sp-title" ref={panel} onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn sheet-close" onClick={onClose} aria-label="Cerrar"><Icon name="cerrar" /></button>
        <div className="special-head">
          <span className="script">¿Algo distinto?</span>
          <h2 id="sp-title">{special.title || 'Pedido especial'}</h2>
        </div>
        <div className="sheet-body">
          {special.description && <p>{special.description}</p>}
          <label className="field group">
            <span className="legend-like">Contanos qué querés <em>Obligatorio</em></span>
            <textarea className={`textarea ${tried && tooShort ? 'input err' : ''}`} rows={5} maxLength={600}
              placeholder={special.placeholder} value={text} onChange={(e) => setText(e.target.value)} />
            {tried && tooShort && <span className="err-msg">Escribí qué te gustaría pedir.</span>}
          </label>
          <p className="price-note"><Icon name="chat" size={18} />El precio te lo confirmamos por WhatsApp.</p>
        </div>
        <div className="sheet-actions">
          <button className="btn lg grow" onClick={add} disabled={added}>
            {added ? <><Icon name="check" />Agregado</> : <><Icon name="mas" />Agregar al pedido</>}
          </button>
        </div>
      </div>
    </div>
  )
}
