// Fecha que sale en la imagen y en el mensaje: Hoy · Mañana · Otro día (con calendario).
import { useState } from 'react'
import { addDays } from '../../lib/finance'
import '../encargos/encargos.css'

export function DatePick({ value, today, onChange, label = 'Fecha' }: { value: string; today: string; onChange: (iso: string) => void; label?: string }) {
  const tomorrow = addDays(today, 1)
  const [other, setOther] = useState(value !== today && value !== tomorrow)
  const short = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y.slice(2)}` }
  return (
    <div className="field"><span>{label}</span>
      <div className="pick-chips" role="group" aria-label={label}>
        <button type="button" className={value === today && !other ? 'on' : ''} onClick={() => { setOther(false); onChange(today) }}>Hoy</button>
        <button type="button" className={value === tomorrow && !other ? 'on' : ''} onClick={() => { setOther(false); onChange(tomorrow) }}>Mañana</button>
        <button type="button" className={other ? 'on' : ''} onClick={() => setOther(true)}>{other ? short(value) : 'Otro día'}</button>
      </div>
      {other && <input className="input" type="date" value={value} onChange={(e) => onChange(e.target.value || value)} aria-label="Elegir fecha" />}
    </div>
  )
}
