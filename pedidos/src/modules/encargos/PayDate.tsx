// "¿Cuándo entró la plata?" — solo para los dueños. Sirve para cargar una venta que se olvidó ese día.
// El secretario siempre cobra con fecha de hoy (solo puede tocar la caja del día).
import { dayLabel } from '../../lib/encargos'
import { useAdmin } from '../admin/context'
import { useFin } from '../finance/store'

export function PayDate({ value, onChange, orderDate }: { value: string; onChange: (d: string) => void; orderDate?: string }) {
  const { role } = useAdmin()
  const fin = useFin()
  if (role !== 'owner') return null
  const closed = value !== fin.today && fin.cashDays.find((c) => c.date === value)?.closedAt
  const showOrder = orderDate && orderDate < fin.today
  return (
    <div className="field paydate"><span>¿Cuándo entró la plata?</span>
      <div className="paygrid acc">
        <button type="button" className={`po ${value === fin.today ? 'on' : ''}`} aria-pressed={value === fin.today} onClick={() => onChange(fin.today)}><b>Hoy</b></button>
        {showOrder && <button type="button" className={`po ${value === orderDate ? 'on' : ''}`} aria-pressed={value === orderDate} onClick={() => onChange(orderDate)}><b>El día del pedido</b><small>{dayLabel(orderDate)}</small></button>}
      </div>
      <label className="paydate-other"><small>Otra fecha</small>
        <input className="input" type="date" value={value} max={fin.today} onChange={(e) => e.target.value && onChange(e.target.value)} /></label>
      {value !== fin.today && <small className="hint-only">Se carga como venta del {dayLabel(value)}, no de hoy.</small>}
      {closed && <small className="hint-only">⚠ La caja del {dayLabel(value)} ya estaba cerrada: este cobro cambia lo que había que contar ese día.</small>}
    </div>
  )
}
