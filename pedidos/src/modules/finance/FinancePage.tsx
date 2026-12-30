// Finanzas: pestañas. La persona "staff" solo ve "Hoy".
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loading } from '../../components/Bits'
import { Icon, type IconName } from '../../components/Icon'
import { PriceInput } from '../../components/PriceInput'
import { db } from '../../data'
import { money } from '../../lib/format'
import {
  KIND, monthOf, monthRange, movementsCSV, prettyDate, signed, totals, type Movement, type MovementKind,
} from '../../lib/finance'
import type { Order } from '../../lib/types'
import { useAdmin } from '../admin/context'
import { CashTab, FixedTab, PeopleTab, SuppliersTab } from './Tabs'
import { SettingsTab } from './Reports'
import { ReportsTab } from './Summary'
import { MovementForm } from './MovementForm'
import { FinanceProvider, useFin } from './store'
import './finance.css'

const TABS: { id: string; label: string; icon: IconName; owner?: boolean }[] = [
  { id: 'hoy', label: 'Hoy', icon: 'reloj' },
  { id: 'movimientos', label: 'Movimientos', icon: 'lista', owner: true },
  { id: 'caja', label: 'Caja', icon: 'billete', owner: true },
  { id: 'proveedores', label: 'Proveedores', icon: 'caja', owner: true },
  { id: 'personal', label: 'Personal', icon: 'corazon', owner: true },
  { id: 'fijos', label: 'Gastos fijos', icon: 'olla', owner: true },
  { id: 'resumenes', label: 'Resúmenes', icon: 'estrella', owner: true },
  { id: 'ajustes', label: 'Ajustes', icon: 'ajustes', owner: true },
]

export function FinancePage() {
  return <FinanceProvider><FinanceInner /></FinanceProvider>
}

/** Abre el formulario de un movimiento desde cualquier pestaña */
export type OpenForm = (kind: MovementKind, opts?: { initial?: Movement; preset?: Partial<Movement> }) => void

function FinanceInner() {
  const { role } = useAdmin()
  const fin = useFin()
  const owner = role === 'owner'
  const [tab, setTab] = useState(() => { try { return sessionStorage.getItem('as-fin-tab') || 'hoy' } catch { return 'hoy' } })
  const [form, setForm] = useState<{ kind: MovementKind; initial?: Movement; preset?: Partial<Movement> } | null>(null)
  useEffect(() => { try { sessionStorage.setItem('as-fin-tab', tab) } catch { /* nada */ } }, [tab])
  const tabs = TABS.filter((t) => owner || !t.owner)
  const current = tabs.some((t) => t.id === tab) ? tab : 'hoy'
  const open: OpenForm = (kind, opts) => setForm({ kind, ...opts })

  if (!fin.ready) return <Loading text="Cargando finanzas…" />

  return (
    <div className="page fin">
      <h1 className="page-title">Finanzas</h1>
      {tabs.length > 1 && (
        <nav className="fin-tabs" aria-label="Secciones de finanzas">
          {tabs.map((t) => (
            <button key={t.id} className={current === t.id ? 'on' : ''} aria-current={current === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
              <Icon name={t.icon} size={20} />{t.label}
            </button>
          ))}
        </nav>
      )}
      {current === 'hoy' && <TodayTab open={open} goTo={setTab} />}
      {current === 'movimientos' && <MovementsTab open={open} />}
      {current === 'caja' && <CashTab open={open} />}
      {current === 'proveedores' && <SuppliersTab open={open} />}
      {current === 'personal' && <PeopleTab open={open} />}
      {current === 'fijos' && <FixedTab open={open} />}
      {current === 'resumenes' && <ReportsTab />}
      {current === 'ajustes' && <SettingsTab />}
      {form && <MovementForm key={form.initial?.id ?? form.kind} kind={form.kind} initial={form.initial} preset={form.preset} onClose={() => setForm(null)} />}
    </div>
  )
}

/* ---------------- Fila de movimiento ---------------- */
export function MovementRow({ m, open, showDate }: { m: Movement; open: OpenForm; showDate?: boolean }) {
  const { confirm, role, nameOf } = useAdmin()
  const fin = useFin()
  const k = KIND[m.kind]
  const name = (list: { id: string; name: string }[], id?: string | null) => (id ? list.find((x) => x.id === id)?.name : undefined)
  const who = name(fin.people, m.personId) || name(fin.suppliers, m.supplierId) || name(fin.cats, m.categoryId)
  const acc = m.kind === 'transfer' ? `${name(fin.accounts, m.accountId)} → ${name(fin.accounts, m.toAccountId)}` : m.onCredit ? 'A pagar después' : name(fin.accounts, m.accountId)
  const canEdit = role === 'owner' || m.date === fin.today
  const isAuto = m.kind === 'commission' && !!m.parentId

  async function remove() {
    const ok = await confirm({ title: `¿Borrar este movimiento?`, body: `${k.label} de ${money(m.amount)}${m.note ? ` · ${m.note}` : ''}. No se puede deshacer.`, yes: 'Sí, borrar', danger: true })
    if (ok) await fin.deleteMovement(m)
  }
  return (
    <li className="mov">
      <span className="mov-ic" style={{ background: k.color }}><Icon name={k.icon as IconName} size={20} /></span>
      <span className="mov-text">
        <b>{k.label}{who ? ` · ${who}` : ''}</b>
        <small>{[showDate && prettyDate(m.date), acc, m.items?.length ? m.items.map((i) => `${i.qty} ${i.name}`).join(', ') : null, m.note, m.orderId ? 'Pedido web' : null].filter(Boolean).join(' · ')}</small>
        {m.createdBy && <small className="who"><Icon name="corazon" size={14} />Cargó: <b>{nameOf(m.createdBy)}</b>{m.createdAt ? ` · ${new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(m.createdAt))} h` : ''}</small>}
      </span>
      <span className={`mov-amt ${k.sign > 0 ? 'in' : k.sign < 0 ? 'out' : ''}`}>{signed(m)}</span>
      {canEdit && !isAuto && (
        <span className="mov-btns">
          <button className="icon-btn sm" onClick={() => open(m.kind, { initial: m })} aria-label="Editar"><Icon name="lapiz" size={18} /></button>
          <button className="icon-btn sm" onClick={() => void remove()} aria-label="Borrar"><Icon name="basura" size={18} /></button>
        </span>
      )}
    </li>
  )
}

/* ---------------- Hoy ---------------- */
function TodayTab({ open, goTo }: { open: OpenForm; goTo: (t: string) => void }) {
  const { role, me, nameOf } = useAdmin()
  const fin = useFin()
  const owner = role === 'owner'
  const todays = fin.movs.filter((m) => m.date === fin.today)
  const t = totals(todays)
  const day = fin.cashDays.find((d) => d.date === fin.today)
  const [opening, setOpening] = useState(0)
  const [pendingOrders, setPendingOrders] = useState<Order[]>([])
  useEffect(() => { db.listOrders(100).then((o) => setPendingOrders(o.filter((x) => (x.status ?? 'pending') === 'pending'))).catch(() => {}) }, [])

  const ym = monthOf(fin.today)
  const fixedPending = owner ? fin.fixed.filter((f) => f.active && !fin.movs.some((m) => m.fixedId === f.id && m.period === ym)) : []
  const dayNum = Number(fin.today.slice(8, 10))

  const BTN: { kind: MovementKind; label: string; icon: IconName; cls: string }[] = [
    { kind: 'sale', label: 'Venta', icon: 'billete', cls: 'in' },
    { kind: 'expense', label: 'Gasto', icon: 'bolsa', cls: 'out' },
    { kind: 'staff_payment', label: 'Pago a persona', icon: 'corazon', cls: 'out' },
    { kind: 'purchase', label: 'Compra a proveedor', icon: 'caja', cls: 'out' },
    { kind: 'supplier_payment', label: 'Pago a proveedor', icon: 'caja', cls: 'neu' },
    { kind: 'withdrawal', label: 'Retiro del dueño', icon: 'salir', cls: 'neu' },
    { kind: 'contribution', label: 'Aporte', icon: 'mas', cls: 'neu' },
    { kind: 'transfer', label: 'Pase entre cajas', icon: 'adelante', cls: 'neu' },
  ]

  return (
    <div className="fin-tab">
      <p className="page-help">Hoy es <b>{prettyDate(fin.today)}</b>. Cargá acá todo lo que entra y sale.</p>

      {!day?.opening && day?.opening !== 0 ? (
        <section className="card open-box">
          <h2><Icon name="billete" />Apertura de caja</h2>
          <p className="muted">¿Con cuánto efectivo arranca la caja hoy? Contá la plata y anotalo.</p>
          <div className="row-inline">
            <PriceInput label="Efectivo al abrir" value={opening} onChange={setOpening} />
            <button className="btn lg" onClick={() => void fin.saveRow('fin_cash_days', { ...(day ?? { counted: null, expected: null, difference: null, note: '' }), date: fin.today, opening, openedBy: me }, 'Caja abierta')}>
              <Icon name="check" />Abrir caja
            </button>
          </div>
        </section>
      ) : (
        <p className="opened"><Icon name="check" size={20} />Caja abierta con <b>{money(day.opening ?? 0)}</b> en efectivo{day.openedBy ? ` por ${nameOf(day.openedBy)}` : ''}{day.closedAt ? ' · ya se hizo el cierre' : ''}.</p>
      )}

      <div className="big-actions">
        {BTN.map((b) => (
          <button key={b.kind} className={`big-act ${b.cls}`} onClick={() => open(b.kind)}>
            <Icon name={b.icon} size={28} /><span>+ {b.label}</span>
          </button>
        ))}
      </div>

      {pendingOrders.length > 0 && (
        <Link to="/admin" className="notice"><Icon name="lista" />Hay <b>{pendingOrders.length}</b> {pendingOrders.length === 1 ? 'pedido web sin confirmar' : 'pedidos web sin confirmar'}. Confirmalos en Pedidos de hoy para que cuenten como venta.<Icon name="adelante" /></Link>
      )}
      {fixedPending.length > 0 && (
        <button className="notice warn" onClick={() => goTo('fijos')}>
          <Icon name="reloj" /><span>Gastos fijos por pagar este mes: {fixedPending.map((f) => `${f.name}${f.dueDay <= dayNum ? ' (¡vencido!)' : ` (vence el ${f.dueDay})`}`).join(', ')}</span><Icon name="adelante" />
        </button>
      )}

      {owner && (
        <div className="fin-cards">
          <div className="in"><span>Entró hoy</span><b>{money(t.income)}</b></div>
          <div className="out"><span>Salió hoy</span><b>{money(t.expense)}</b></div>
          <div className={t.profit >= 0 ? 'pos' : 'neg'}><span>Ganancia de hoy</span><b>{money(t.profit)}</b></div>
        </div>
      )}

      <section className="card">
        <h2 className="sec-h">Movimientos de hoy <small>({todays.length})</small></h2>
        {todays.length === 0 ? <p className="muted">Todavía no hay nada cargado hoy.</p> : (
          <ul className="movs">{todays.map((m) => <MovementRow key={m.id} m={m} open={open} />)}</ul>
        )}
      </section>
    </div>
  )
}

/* ---------------- Movimientos (con filtro y Excel) ---------------- */
function MovementsTab({ open }: { open: OpenForm }) {
  const fin = useFin()
  const { nameOf } = useAdmin()
  const [ym, setYm] = useState(monthOf(fin.today))
  const [kind, setKind] = useState<'' | MovementKind>('')
  const [who, setWho] = useState('')
  const r = monthRange(ym)
  const list = useMemo(() => fin.movs.filter((m) => m.date >= r.from && m.date <= r.to && (!kind || m.kind === kind) && (!who || (m.createdBy || '').toLowerCase() === who)),
    [fin.movs, r.from, r.to, kind, who])
  const people = useMemo(() => [...new Set(fin.movs.map((m) => (m.createdBy || '').toLowerCase()).filter(Boolean))], [fin.movs])
  const t = totals(list)
  const months = useMemo(() => {
    const set = new Set([monthOf(fin.today), ...fin.movs.map((m) => monthOf(m.date))])
    return [...set].sort().reverse()
  }, [fin.movs, fin.today])

  function exportCSV() {
    const csv = movementsCSV(list, { accounts: fin.accounts, cats: fin.cats, people: fin.people, suppliers: fin.suppliers, nameOf })
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = `movimientos-${ym}.csv`; document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
  }

  return (
    <div className="fin-tab">
      <div className="filters-row">
        <label className="field"><span>Mes</span>
          <select className="select" value={ym} onChange={(e) => setYm(e.target.value)}>
            {months.map((x) => <option key={x} value={x}>{new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(x + '-15T12:00:00Z'))}</option>)}
          </select>
        </label>
        <label className="field"><span>Tipo</span>
          <select className="select" value={kind} onChange={(e) => setKind(e.target.value as MovementKind | '')}>
            <option value="">Todos</option>
            {(Object.keys(KIND) as MovementKind[]).map((k) => <option key={k} value={k}>{KIND[k].label}</option>)}
          </select>
        </label>
        {people.length > 1 && (
          <label className="field"><span>Quién lo cargó</span>
            <select className="select" value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">Todos</option>
              {people.map((p) => <option key={p} value={p}>{nameOf(p)}</option>)}
            </select>
          </label>
        )}
        <button className="btn soft" onClick={exportCSV} disabled={!list.length}><Icon name="abajo" size={18} />Descargar en Excel</button>
      </div>
      <div className="fin-cards">
        <div className="in"><span>Ingresos</span><b>{money(t.income)}</b></div>
        <div className="out"><span>Egresos</span><b>{money(t.expense)}</b></div>
        <div className={t.profit >= 0 ? 'pos' : 'neg'}><span>Ganancia</span><b>{money(t.profit)}</b></div>
      </div>
      <section className="card">
        {list.length === 0 ? <p className="muted">No hay movimientos en este mes.</p> : (
          <ul className="movs">{list.map((m) => <MovementRow key={m.id} m={m} open={open} showDate />)}</ul>
        )}
      </section>
    </div>
  )
}
