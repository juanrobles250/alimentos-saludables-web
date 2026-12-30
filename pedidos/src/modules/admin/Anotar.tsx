// ＋ ANOTAR: el botón del medio de la barra de abajo. Reemplaza a la libretita:
// desde cualquier pantalla se anota un pedido, un gasto o el pago de un cliente.
import { useState } from 'react'
import { Icon, type IconName } from '../../components/Icon'
import { customerDebt, type Customer } from '../../lib/encargos'
import { money } from '../../lib/format'
import { boardDay } from '../board/Board'
import { AccountPayment } from '../encargos/ClientesPage'
import { EncargoForm } from '../encargos/EncargoForm'
import { MoneySheet } from '../finance/CajaHoy'
import { useFin } from '../finance/store'
import { useAdmin } from './context'
import '../board/board.css'

type Step = 'menu' | 'pedido' | 'gasto' | 'pago'
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const OPTIONS: { key: Exclude<Step, 'menu'>; icon: IconName; title: string; sub: string; cls: string }[] = [
  { key: 'pedido', icon: 'lista', title: 'Pedido', sub: 'Lo que te pidieron', cls: 'verde' },
  { key: 'gasto', icon: 'billete', title: 'Gasto', sub: 'Verdulería, envases, delivery…', cls: 'rojo' },
  { key: 'pago', icon: 'corazon', title: 'Pago de un cliente', sub: 'Alguien que debía y te pagó', cls: 'ciruela' },
]

export function Anotar({ onClose }: { onClose: () => void }) {
  const fin = useFin()
  const { confirm } = useAdmin()
  const [step, setStep] = useState<Step>('menu')
  const [payer, setPayer] = useState<Customer | null>(null)

  async function pick(k: Exclude<Step, 'menu'>) {
    // Con la caja cerrada se puede cargar igual, pero avisa (cambia lo que se contó)
    const closed = fin.cashDays.find((d) => d.date === fin.today)?.closedAt
    if (k === 'gasto' && closed && !(await confirm({ title: 'La caja ya está cerrada', body: 'Si cargás esto, cambia lo que quedó en la caja. ¿Cargar igual?', yes: 'Sí, cargar' }))) return
    setStep(k)
  }

  if (step === 'pedido') return <EncargoForm defaultDate={boardDay.current} onClose={onClose} />
  if (step === 'gasto') return <MoneySheet kind="out" onClose={onClose} />
  if (step === 'pago') return payer ? <AccountPayment c={payer} onClose={onClose} /> : <WhoPaid onPick={setPayer} onClose={onClose} />

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet bpaysheet anotar" role="dialog" aria-modal="true" aria-labelledby="an-t" onClick={(ev) => ev.stopPropagation()}>
        <h2 id="an-t">¿Qué querés anotar?</h2>
        {OPTIONS.map((o) => (
          <button key={o.key} className="anotar-opt" onClick={() => void pick(o.key)}>
            <i className={o.cls} aria-hidden="true"><Icon name={o.icon} size={28} /></i>
            <span><b>{o.title}</b><small>{o.sub}</small></span>
            <Icon name="adelante" size={22} />
          </button>
        ))}
        <button className="bbig ghost" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  )
}

/** ¿Quién pagó?: los que deben, el que más debe primero */
function WhoPaid({ onPick, onClose }: { onPick: (c: Customer) => void; onClose: () => void }) {
  const fin = useFin()
  const [q, setQ] = useState('')
  const debtors = fin.customers.map((c) => ({ c, debt: customerDebt(c.id, fin.encargos, fin.movs) })).filter((r) => r.debt > 0)
    .sort((a, b) => b.debt - a.debt || a.c.name.localeCompare(b.c.name))
  const shown = debtors.filter((r) => !q.trim() || norm(r.c.name).includes(norm(q.trim())))
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet bpaysheet anotar" role="dialog" aria-modal="true" aria-labelledby="wp-t" onClick={(ev) => ev.stopPropagation()}>
        <h2 id="wp-t">¿Quién te pagó?</h2>
        {debtors.length === 0 ? <p className="bempty">Nadie te debe nada. 🎉</p> : (
          <>
            {debtors.length > 6 && (
              <label className="search adm-search"><Icon name="buscar" size={20} /><span className="sr-only">Buscar cliente</span>
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre" /></label>
            )}
            <div className="anotar-list">
              {shown.map(({ c, debt }) => (
                <button key={c.id} className="anotar-opt" onClick={() => onPick(c)}>
                  <span><b>{c.name}</b></span>
                  <em>Debe {money(debt)}</em>
                  <Icon name="adelante" size={22} />
                </button>
              ))}
              {shown.length === 0 && <p className="muted">No hay nadie con ese nombre que deba.</p>}
            </div>
          </>
        )}
        <button className="bbig ghost" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  )
}
