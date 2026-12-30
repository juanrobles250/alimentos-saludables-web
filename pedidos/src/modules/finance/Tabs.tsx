// Pestañas del dueño: Caja, Proveedores, Personal y Gastos fijos.
import { useMemo, useState } from 'react'
import { Icon } from '../../components/Icon'
import { PriceInput } from '../../components/PriceInput'
import { newId } from '../../data'
import { money } from '../../lib/format'
import {
  accountEffects, balances, monthName, monthOf, prettyDate, supplierDebts, type Fixed, type Person, type Supplier,
} from '../../lib/finance'
import { useAdmin } from '../admin/context'
import { MovementRow, type OpenForm } from './FinancePage'
import { useFin } from './store'

/* ---------------- Caja ---------------- */
export function CashTab({ open }: { open: OpenForm }) {
  const fin = useFin()
  const { me, nameOf } = useAdmin()
  const bal = balances(fin.movs, fin.accounts)
  // El efectivo arranca de la última apertura de caja (lo que se contó) y suma lo que pasó desde ese día
  const lastOpen = fin.cashDays.filter((d) => d.opening != null && d.date <= fin.today).sort((a, b) => b.date.localeCompare(a.date))[0]
  if (lastOpen) bal.efectivo = (lastOpen.opening ?? 0) + fin.movs.filter((m) => m.date >= lastOpen.date).reduce((a, m) => a + (accountEffects(m).efectivo || 0), 0)
  const [fixing, setFixing] = useState<string | null>(null)
  const [real, setReal] = useState(0)
  const [date, setDate] = useState(fin.today)
  const day = fin.cashDays.find((d) => d.date === date)
  const cashIn = fin.movs.filter((m) => m.date === date).reduce((a, m) => a + (accountEffects(m).efectivo || 0), 0)
  const expected = (day?.opening ?? 0) + cashIn
  const [counted, setCounted] = useState(0)
  const [adjust, setAdjust] = useState(true)
  const diff = counted - expected

  async function close() {
    const ok = await fin.saveRow('fin_cash_days', {
      date, opening: day?.opening ?? 0, openedBy: day?.openedBy ?? null, counted, expected, difference: diff,
      closedAt: new Date().toISOString(), closedBy: me, note: day?.note ?? '',
    }, diff === 0 ? 'Cierre guardado: la caja coincide' : 'Cierre guardado')
    if (ok && adjust && diff !== 0) {
      await fin.saveMovement({ id: newId(), date, kind: diff > 0 ? 'adjust_in' : 'adjust_out', amount: Math.abs(diff), accountId: 'efectivo', note: 'Diferencia en el cierre de caja' }, 'Ajuste registrado')
    }
  }

  return (
    <div className="fin-tab">
      <h2 className="sec-h">¿Cuánto hay en cada caja?</h2>
      <div className="fin-cards">
        {fin.accounts.filter((a) => a.active).map((a) => (
          <div key={a.id} className={bal[a.id] >= 0 ? 'pos' : 'neg'}>
            <span>{a.name}</span><b>{money(bal[a.id] || 0)}</b>
            <button className="linkish" onClick={() => { setFixing(a.id); setReal(Math.max(0, Math.round(bal[a.id] || 0))) }}>Corregir saldo</button>
          </div>
        ))}
      </div>
      {fixing && (() => {
        const acc = fin.accounts.find((a) => a.id === fixing)!
        const diff = real - (bal[fixing] || 0)
        return (
          <section className="card step">
            <h2><Icon name="ajustes" />Corregir saldo de {acc.name}</h2>
            <p className="muted">Escribí cuánto hay realmente (por ejemplo, lo que dice el banco o la app de Mercado Pago). La diferencia se guarda como ajuste y no cambia la ganancia.</p>
            <label className="field"><span>¿Cuánto hay realmente?</span><PriceInput label={`Saldo real de ${acc.name}`} value={real} onChange={setReal} /></label>
            <p>{diff === 0 ? 'Coincide, no hace falta ajustar.' : diff > 0 ? `Se suma un ajuste de ${money(diff)}.` : `Se resta un ajuste de ${money(Math.abs(diff))}.`}</p>
            <div className="row-btns">
              <button className="btn ghost" onClick={() => setFixing(null)}>Cancelar</button>
              <button className="btn" disabled={diff === 0} onClick={async () => {
                const ok = await fin.saveMovement({ id: newId(), date: fin.today, kind: diff > 0 ? 'adjust_in' : 'adjust_out', amount: Math.abs(diff), accountId: fixing, note: 'Corrección de saldo' }, 'Saldo corregido')
                if (ok) setFixing(null)
              }}><Icon name="check" size={18} />Guardar</button>
            </div>
          </section>
        )
      })()}
      <p className="muted small">Es lo que debería haber según lo cargado. El efectivo parte de la última apertura de caja. Si algún saldo no coincide con la realidad (por ejemplo al empezar a usar el sistema), tocá <b>Corregir saldo</b>.</p>
      <div className="pick-tools">
        <button className="btn soft" onClick={() => open('transfer')}><Icon name="adelante" size={18} />Pase entre cajas</button>
        <button className="btn soft" onClick={() => open('withdrawal')}><Icon name="salir" size={18} />Retiro del dueño</button>
        <button className="btn soft" onClick={() => open('contribution')}><Icon name="mas" size={18} />Aporte</button>
      </div>

      <section className="card step">
        <h2><Icon name="billete" />Cierre de caja (efectivo)</h2>
        <label className="field"><span>Día</span><input className="input" type="date" value={date} max={fin.today} onChange={(e) => setDate(e.target.value || fin.today)} /></label>
        <div className="calc">
          <div><span>Abrió con</span><b>{day?.opening != null ? money(day.opening) : 'Sin apertura'}</b></div>
          <div><span>Movimientos en efectivo</span><b>{cashIn >= 0 ? '+ ' : '− '}{money(Math.abs(cashIn))}</b></div>
          <div className="tot"><span>Debería haber</span><b>{money(expected)}</b></div>
        </div>
        {day?.closedAt ? (
          <div className={`result ${day.difference === 0 ? 'ok' : 'bad'}`}>
            <Icon name={day.difference === 0 ? 'check' : 'info'} />
            <span>Cierre hecho{day.closedBy ? ` por ${nameOf(day.closedBy)}` : ''}: se contaron <b>{money(day.counted ?? 0)}</b>.{' '}
              {day.difference === 0 ? 'Coincide.' : (day.difference ?? 0) > 0 ? `Sobraron ${money(day.difference ?? 0)}.` : `Faltaron ${money(Math.abs(day.difference ?? 0))}.`}</span>
          </div>
        ) : (
          <>
            <label className="field"><span>¿Cuánto efectivo contaste?</span><PriceInput label="Efectivo contado" value={counted} onChange={setCounted} /></label>
            {counted > 0 && (
              <div className={`result ${diff === 0 ? 'ok' : 'bad'}`}>
                <Icon name={diff === 0 ? 'check' : 'info'} />
                <span>{diff === 0 ? '¡Coincide justo!' : diff > 0 ? `Sobran ${money(diff)}.` : `Faltan ${money(Math.abs(diff))}.`}</span>
              </div>
            )}
            {counted > 0 && diff !== 0 && (
              <label className="choice"><input type="checkbox" checked={adjust} onChange={(e) => setAdjust(e.target.checked)} /><span className="grow">Registrar la diferencia como ajuste, así el saldo de efectivo queda igual a lo contado</span></label>
            )}
            <button className="btn lg block" onClick={() => void close()} disabled={counted <= 0}><Icon name="check" />Guardar cierre</button>
          </>
        )}
      </section>

      <section className="card">
        <h2 className="sec-h">Últimos cierres</h2>
        {fin.cashDays.filter((d) => d.closedAt).length === 0 ? <p className="muted">Todavía no hay cierres.</p> : (
          <ul className="simple-list">
            {fin.cashDays.filter((d) => d.closedAt).slice(0, 15).map((d) => (
              <li key={d.date}><span>{prettyDate(d.date)}{d.closedBy ? ` · ${nameOf(d.closedBy)}` : ''}</span><span>Contado {money(d.counted ?? 0)}</span>
                <b className={d.difference === 0 ? 'ok' : 'bad'}>{d.difference === 0 ? 'Coincide' : (d.difference ?? 0) > 0 ? `Sobró ${money(d.difference ?? 0)}` : `Faltó ${money(Math.abs(d.difference ?? 0))}`}</b></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/* ---------------- Proveedores ---------------- */
export function SuppliersTab({ open }: { open: OpenForm }) {
  const fin = useFin()
  const { confirm } = useAdmin()
  const debts = useMemo(() => supplierDebts(fin.movs), [fin.movs])
  const [edit, setEdit] = useState<Supplier | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const totalDebt = [...debts.values()].filter((v) => v > 0).reduce((a, v) => a + v, 0)

  return (
    <div className="fin-tab">
      <div className="page-head">
        <p className="page-help">Le debés en total: <b>{money(totalDebt)}</b></p>
        <button className="btn lg" onClick={() => setEdit({ id: newId(), name: '', phone: '', sells: '', active: true })}><Icon name="mas" />Proveedor nuevo</button>
      </div>
      {edit && <SupplierEditor s={edit} onClose={() => setEdit(null)} />}
      {fin.suppliers.length === 0 && !edit && <div className="empty"><p>Todavía no cargaste proveedores.</p></div>}
      <ul className="rows">
        {fin.suppliers.map((s) => {
          const debt = debts.get(s.id) || 0
          const hist = fin.movs.filter((m) => m.supplierId === s.id)
          const byMonth = new Map<string, number>()
          hist.filter((m) => m.kind === 'purchase').forEach((m) => byMonth.set(monthOf(m.date), (byMonth.get(monthOf(m.date)) || 0) + m.amount))
          const isOpen = openId === s.id
          return (
            <li key={s.id} className={`card sup ${s.active ? '' : 'off'}`}>
              <div className="sup-head">
                <div className="grow">
                  <b>{s.name}</b>
                  <small>{[s.sells, s.phone].filter(Boolean).join(' · ') || 'Sin datos'}</small>
                </div>
                <span className={`debt ${debt > 0 ? 'has' : ''}`}>{debt > 0 ? `Le debés ${money(debt)}` : 'Sin deuda'}</span>
              </div>
              <div className="row-actions">
                <button className="btn" onClick={() => open('purchase', { preset: { supplierId: s.id } })}><Icon name="mas" size={18} />Compra</button>
                {debt > 0 && <button className="btn soft" onClick={() => open('supplier_payment', { preset: { supplierId: s.id, amount: debt } })}><Icon name="billete" size={18} />Pagar deuda</button>}
                <button className="btn ghost" onClick={() => setOpenId(isOpen ? null : s.id)}><Icon name={isOpen ? 'arriba' : 'abajo'} size={18} />Historial</button>
                <button className="btn ghost" onClick={() => setEdit(s)}><Icon name="lapiz" size={18} />Editar</button>
                {s.phone && <a className="btn ghost" href={`https://wa.me/${s.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><Icon name="chat" size={18} />WhatsApp</a>}
              </div>
              {isOpen && (
                <div className="sup-hist">
                  {byMonth.size > 0 && (
                    <ul className="simple-list">
                      {[...byMonth.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([mo, v]) => <li key={mo}><span>Compras de {monthName(mo)}</span><b>{money(v)}</b></li>)}
                    </ul>
                  )}
                  {hist.length === 0 ? <p className="muted">Sin movimientos.</p> : <ul className="movs">{hist.slice(0, 30).map((m) => <MovementRow key={m.id} m={m} open={open} showDate />)}</ul>}
                  {debt <= 0 && hist.length === 0 && (
                    <button className="btn ghost danger-t" onClick={async () => { if (await confirm({ title: `¿Borrar a ${s.name}?`, yes: 'Sí, borrar', danger: true })) void fin.deleteRow('fin_suppliers', s.id) }}>
                      <Icon name="basura" size={18} />Borrar proveedor
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function SupplierEditor({ s, onClose }: { s: Supplier; onClose: () => void }) {
  const fin = useFin()
  const [v, setV] = useState(s)
  return (
    <section className="card step">
      <h2><Icon name="caja" />{fin.suppliers.some((x) => x.id === s.id) ? 'Editar proveedor' : 'Proveedor nuevo'}</h2>
      <label className="field"><span>Nombre</span><input className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Ej: Verdulería Don Pepe" /></label>
      <label className="field"><span>Teléfono / WhatsApp <small>(opcional)</small></span><input className="input" inputMode="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} placeholder="Ej: 3863 123456" /></label>
      <label className="field"><span>¿Qué te vende? <small>(opcional)</small></span><input className="input" value={v.sells} onChange={(e) => setV({ ...v, sells: e.target.value })} placeholder="Ej: verdura y fruta" /></label>
      <label className="choice"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /><span className="grow">Activo (aparece al cargar compras)</span></label>
      <div className="row-btns">
        <button className="btn ghost" onClick={onClose}>Cancelar</button>
        <button className="btn" disabled={!v.name.trim()} onClick={async () => { if (await fin.saveRow('fin_suppliers', { ...v, name: v.name.trim() }, 'Proveedor guardado')) onClose() }}><Icon name="check" size={18} />Guardar</button>
      </div>
    </section>
  )
}

/* ---------------- Personal ---------------- */
export function PeopleTab({ open }: { open: OpenForm }) {
  const fin = useFin()
  const [edit, setEdit] = useState<Person | null>(null)
  const ym = monthOf(fin.today)
  return (
    <div className="fin-tab">
      <div className="page-head">
        <p className="page-help">Las personas a las que se les paga. Cada pago queda como gasto en "Sueldos y ayudantes".</p>
        <button className="btn lg" onClick={() => setEdit({ id: newId(), name: '', role: '', active: true })}><Icon name="mas" />Persona nueva</button>
      </div>
      {edit && (
        <section className="card step">
          <h2><Icon name="corazon" />{fin.people.some((x) => x.id === edit.id) ? 'Editar persona' : 'Persona nueva'}</h2>
          <label className="field"><span>Nombre</span><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
          <label className="field"><span>¿Qué hace? <small>(opcional)</small></span><input className="input" value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })} placeholder="Ej: ayudante de cocina, delivery" /></label>
          <label className="choice"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /><span className="grow">Activa</span></label>
          <div className="row-btns">
            <button className="btn ghost" onClick={() => setEdit(null)}>Cancelar</button>
            <button className="btn" disabled={!edit.name.trim()} onClick={async () => { if (await fin.saveRow('fin_people', { ...edit, name: edit.name.trim() }, 'Persona guardada')) setEdit(null) }}><Icon name="check" size={18} />Guardar</button>
          </div>
        </section>
      )}
      {fin.people.length === 0 && !edit && <div className="empty"><p>Todavía no cargaste personas.</p></div>}
      <ul className="rows">
        {fin.people.map((p) => {
          const paid = fin.movs.filter((m) => m.personId === p.id && m.kind === 'staff_payment')
          const month = paid.filter((m) => monthOf(m.date) === ym).reduce((a, m) => a + m.amount, 0)
          const last = paid[0]
          return (
            <li key={p.id} className={`card sup ${p.active ? '' : 'off'}`}>
              <div className="sup-head">
                <div className="grow"><b>{p.name}</b><small>{[p.role, last ? `Último pago: ${prettyDate(last.date)} (${money(last.amount)})` : 'Sin pagos'].filter(Boolean).join(' · ')}</small></div>
                <span className="debt">Este mes: {money(month)}</span>
              </div>
              <div className="row-actions">
                <button className="btn" onClick={() => open('staff_payment', { preset: { personId: p.id } })}><Icon name="billete" size={18} />Registrar pago</button>
                <button className="btn ghost" onClick={() => setEdit(p)}><Icon name="lapiz" size={18} />Editar</button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/* ---------------- Gastos fijos ---------------- */
export function FixedTab({ open }: { open: OpenForm }) {
  const fin = useFin()
  const { confirm } = useAdmin()
  const [edit, setEdit] = useState<Fixed | null>(null)
  const ym = monthOf(fin.today)
  const dayNum = Number(fin.today.slice(8, 10))
  return (
    <div className="fin-tab">
      <div className="page-head">
        <p className="page-help">Se cargan una vez. Cada mes aparecen como pendientes hasta que los pagás. Mes actual: <b>{monthName(ym)}</b>.</p>
        <button className="btn lg" onClick={() => setEdit({ id: newId(), name: '', categoryId: null, amount: 0, dueDay: 10, accountId: 'efectivo', active: true })}><Icon name="mas" />Gasto fijo nuevo</button>
      </div>
      {edit && (
        <section className="card step">
          <h2><Icon name="olla" />{fin.fixed.some((x) => x.id === edit.id) ? 'Editar gasto fijo' : 'Gasto fijo nuevo'}</h2>
          <label className="field"><span>Nombre</span><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Ej: Alquiler del local" /></label>
          <label className="field"><span>Categoría</span>
            <select className="select" value={edit.categoryId ?? ''} onChange={(e) => setEdit({ ...edit, categoryId: e.target.value || null })}>
              <option value="">Elegí…</option>{fin.cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <div className="times">
            <label className="field"><span>Monto aproximado</span><PriceInput label="Monto aproximado" value={edit.amount} onChange={(n) => setEdit({ ...edit, amount: n })} /></label>
            <label className="field"><span>Vence el día</span><input className="input" type="number" min={1} max={31} value={edit.dueDay} onChange={(e) => setEdit({ ...edit, dueDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)) })} /></label>
          </div>
          <label className="field"><span>Se paga desde</span>
            <select className="select" value={edit.accountId ?? ''} onChange={(e) => setEdit({ ...edit, accountId: e.target.value || null })}>
              {fin.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label className="choice"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /><span className="grow">Activo (recordarlo cada mes)</span></label>
          <div className="row-btns">
            {fin.fixed.some((x) => x.id === edit.id) && (
              <button className="btn ghost" onClick={async () => { if (await confirm({ title: `¿Borrar "${edit.name}"?`, body: 'Los pagos ya hechos quedan guardados.', yes: 'Sí, borrar', danger: true })) { await fin.deleteRow('fin_fixed', edit.id); setEdit(null) } }}><Icon name="basura" size={18} />Borrar</button>
            )}
            <button className="btn ghost" onClick={() => setEdit(null)}>Cancelar</button>
            <button className="btn" disabled={!edit.name.trim()} onClick={async () => { if (await fin.saveRow('fin_fixed', { ...edit, name: edit.name.trim() }, 'Gasto fijo guardado')) setEdit(null) }}><Icon name="check" size={18} />Guardar</button>
          </div>
        </section>
      )}
      {fin.fixed.length === 0 && !edit && <div className="empty"><p>Todavía no cargaste gastos fijos (alquiler, luz, gas, internet…).</p></div>}
      <ul className="rows">
        {fin.fixed.map((f) => {
          const paid = fin.movs.find((m) => m.fixedId === f.id && m.period === ym)
          const state = !f.active ? 'off' : paid ? 'ok' : f.dueDay < dayNum ? 'late' : 'pending'
          return (
            <li key={f.id} className={`card sup ${f.active ? '' : 'off'}`}>
              <div className="sup-head">
                <div className="grow"><b>{f.name}</b><small>Vence el {f.dueDay} · aprox. {money(f.amount)}</small></div>
                <span className={`state ${state}`}>{state === 'ok' ? `Pagado (${money(paid!.amount)})` : state === 'late' ? 'Vencido' : state === 'pending' ? 'Pendiente' : 'Pausado'}</span>
              </div>
              <div className="row-actions">
                {f.active && !paid && (
                  <button className="btn" onClick={() => open('expense', { preset: { amount: f.amount, categoryId: f.categoryId, accountId: f.accountId, fixedId: f.id, period: ym, note: f.name } })}>
                    <Icon name="billete" size={18} />Pagar
                  </button>
                )}
                <button className="btn ghost" onClick={() => setEdit(f)}><Icon name="lapiz" size={18} />Editar</button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
