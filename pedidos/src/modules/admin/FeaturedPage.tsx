// Elegir los 3 platos destacados que se ven en grande arriba de la tienda.
import { useState } from 'react'
import { MenuPhoto } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { db } from '../../data'
import { priceLabel } from '../../lib/format'
import { useAdmin } from './context'

const PLACES = ['1° lugar · el más grande, con el sello "Plato del día"', '2° lugar', '3° lugar']

export function FeaturedPage() {
  const { catalog, run } = useAdmin()
  const { menus, settings } = catalog!
  const active = menus.filter((m) => m.status === 'active').sort((a, b) => a.name.localeCompare(b.name))
  const [picks, setPicks] = useState<string[]>(() => [0, 1, 2].map((i) => settings.featured[i] ?? ''))
  const [choosing, setChoosing] = useState<number | null>(null)
  const changed = picks.join() !== [0, 1, 2].map((i) => settings.featured[i] ?? '').join()

  const pick = (slot: number, id: string) => {
    setPicks((p) => p.map((x, i) => (i === slot ? id : x === id ? '' : x)))
    setChoosing(null)
  }
  const save = () => run(() => db.saveSettings({ ...settings, featured: picks.filter(Boolean) }), 'Destacados guardados: ya se ven en la tienda')

  return (
    <div className="page">
      <h1 className="page-title">Destacados de hoy</h1>
      <p className="page-help">Son los 3 platos que aparecen en grande arriba de todo en la tienda. Debajo se muestra el resto del catálogo.</p>

      <div className="feat-slots">
        {picks.map((id, i) => {
          const m = menus.find((x) => x.id === id)
          return (
            <div key={i} className="card feat-slot">
              <span className="eyebrow">{PLACES[i]}</span>
              {m ? (
                <div className="slot-menu">
                  <MenuPhoto src={m.thumbUrl || m.photoUrl} alt="" className="row-thumb" />
                  <div><b>{m.name}</b><span className="muted">{priceLabel(m)}{m.status !== 'active' && ' · ⚠ no está a la venta'}</span></div>
                </div>
              ) : <p className="muted">Sin elegir</p>}
              <div className="slot-btns">
                <button className="btn" onClick={() => setChoosing(i)}><Icon name={m ? 'lapiz' : 'mas'} size={18} />{m ? 'Cambiar' : 'Elegir plato'}</button>
                {m && <button className="btn ghost" onClick={() => setPicks((p) => p.map((x, j) => (j === i ? '' : x)))}>Quitar</button>}
              </div>
            </div>
          )
        })}
      </div>

      <div className="save-bar">
        <button className="btn lg block" onClick={() => void save()} disabled={!changed}><Icon name="check" />{changed ? 'Guardar destacados' : 'Sin cambios'}</button>
      </div>

      {choosing !== null && (
        <div className="sheet-backdrop" onClick={() => setChoosing(null)}>
          <div className="sheet picker" role="dialog" aria-modal="true" aria-label="Elegí un plato" onClick={(e) => e.stopPropagation()}>
            <div className="picker-head">
              <h2>Elegí el plato para el {choosing + 1}° lugar</h2>
              <button className="icon-btn" onClick={() => setChoosing(null)} aria-label="Cerrar"><Icon name="cerrar" /></button>
            </div>
            <ul className="rows">
              {active.map((m) => (
                <li key={m.id}>
                  <button className={`row-main pick ${picks[choosing] === m.id ? 'on' : ''}`} onClick={() => pick(choosing, m.id)}>
                    <MenuPhoto src={m.thumbUrl || m.photoUrl} alt="" className="row-thumb" />
                    <span className="row-text"><b>{m.name}</b><span>{priceLabel(m)}</span></span>
                    {picks.includes(m.id) && <span className="badge">{picks.indexOf(m.id) + 1}° lugar</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
