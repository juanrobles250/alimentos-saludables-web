// Fila de fechas arriba del tablero: 5 días (dos antes, el elegido en el medio, dos después) y flechas a los costados.
// Un puntito marca los días que tienen algo pendiente: pedidos sin entregar o entregados sin cobrar.
import { Icon } from '../../components/Icon'
import { balanceOf } from '../../lib/encargos'
import { addDays } from '../../lib/finance'
import { useFin } from '../finance/store'

const WD = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

export function DayStrip({ day, onPick }: { day: string; onPick: (d: string) => void }) {
  const fin = useFin()
  const pending = new Set(
    fin.encargos
      .filter((e) => e.status === 'scheduled' || (e.status === 'delivered' && e.payMode !== 'account' && balanceOf(e, fin.movs) > 0))
      .map((e) => e.deliveryDate),
  )
  const days = [-2, -1, 0, 1, 2].map((k) => addDays(day, k))
  return (
    <nav className="daystrip" aria-label="Elegir día">
      <button className="ds-arrow" onClick={() => onPick(addDays(day, -1))} aria-label="Día anterior"><Icon name="volver" size={20} /></button>
      {days.map((d) => {
        const wd = d === fin.today ? 'hoy' : WD[new Date(d + 'T12:00:00Z').getUTCDay()]
        const label = `${d.slice(8, 10)}/${d.slice(5, 7)}`
        return (
          <button key={d} className={`ds-day ${d === day ? 'on' : ''} ${d === fin.today ? 'today' : ''}`} onClick={() => onPick(d)}
            aria-current={d === day ? 'date' : undefined} aria-label={`${wd} ${label}${pending.has(d) ? ', tiene pendientes' : ''}`}>
            <small>{wd}</small>
            <b>{label}</b>
            {pending.has(d) && <i className="ds-dot" aria-hidden="true" />}
          </button>
        )
      })}
      <button className="ds-arrow" onClick={() => onPick(addDays(day, 1))} aria-label="Día siguiente"><Icon name="adelante" size={20} /></button>
    </nav>
  )
}
