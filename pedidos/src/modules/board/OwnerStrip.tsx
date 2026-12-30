// Franja chica para los dueños (arriba del tablero): lo vendido y lo que deben, del día elegido. Al tocarla, el historial de ese día con lo que falta cobrar.
import { Link } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { balanceOf, isOrphanSale } from '../../lib/encargos'
import { money } from '../../lib/format'
import { useAdmin } from '../admin/context'
import { useFin } from '../finance/store'

export function OwnerStrip({ day }: { day?: string } = {}) {
  const { role } = useAdmin()
  const fin = useFin()
  if (role !== 'owner' || !fin.ready) return null
  const d = day ?? fin.today
  // Todo del día elegido: lo cobrado ese día y lo que falta cobrar de los pedidos de ese día
  const sold = fin.movs.filter((m) => m.kind === 'sale' && m.date === d && !isOrphanSale(m, fin.encargos)).reduce((a, m) => a + m.amount, 0)
  const owed = fin.encargos.filter((e) => e.status !== 'cancelled' && e.deliveryDate === d).reduce((a, e) => a + balanceOf(e, fin.movs), 0)
  return (
    <Link to={`/admin/historial?f=cobrar&d=${d}`} className="owner-strip" aria-label="Ver quién debe en el historial">
      <div><small>Vendido</small><b>{money(sold)}</b></div>
      <div><small>Te deben</small><b>{money(owed)}</b></div>
      <span className="go"><Icon name="adelante" /></span>
    </Link>
  )
}
