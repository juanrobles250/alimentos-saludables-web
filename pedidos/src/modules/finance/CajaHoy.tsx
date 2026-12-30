// CAJA DE HOY: la parte de Finanzas pensada para el día a día (y para quien no es "de la tecnología").
// Lo cobrado en los pedidos aparece solo. Acá solo se carga lo que entra o sale aparte, con botones grandes.
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { PriceInput } from '../../components/PriceInput'
import { newId } from '../../data'
import { accountEffects, KIND, type Movement } from '../../lib/finance'
import { balanceOf, dayLabel, isOrphanSale, waLink } from '../../lib/encargos'
import { money } from '../../lib/format'
import { useAdmin } from '../admin/context'
import { useFin } from './store'
import './finance.css'
import '../board/board.css'
import '../encargos/encargos.css'
import './caja.css'

/** Gastos de todos los días, con su dibujito (los que no están acá van en "Otro") */
const EMOJI: Record<string, string> = {
  'Verdulería y frutas': '🥬', 'Carnes y pollo': '🍗', 'Almacén': '🛒', 'Lácteos y huevos': '🥚', 'Soja y legumbres': '🫘',
  'Envases y descartables': '📦', 'Delivery': '🛵', 'Gas': '🔥', 'Limpieza': '🧽', 'Sueldos y ayudantes': '👩‍🍳', 'Otros': '⋯',
}
/** Lo que quedó en la caja al cerrar (se guarda en la nota del día, así lo ve también el secretario) */
const LEFT_RE = /Quedaron en caja: (\d+)/
export const leftAfterClose = (note?: string | null) => { const m = (note ?? '').match(LEFT_RE); return m ? Number(m[1]) : null }

const DAILY = ['Verdulería y frutas', 'Carnes y pollo', 'Almacén', 'Lácteos y huevos', 'Envases y descartables', 'Delivery', 'Limpieza', 'Otros']

export function CajaHoy() {
  const fin = useFin()
  const { me, confirm } = useAdmin()
  const [sheet, setSheet] = useState<'in' | 'out' | 'close' | null>(null)
  // Al abrir: viene puesto lo que quedó en la caja el último día que se cerró
  const lastClosed = [...fin.cashDays].filter((d) => d.date < fin.today && d.closedAt).sort((a, b) => b.date.localeCompare(a.date))[0]
  const suggested = lastClosed ? leftAfterClose(lastClosed.note) ?? lastClosed.counted ?? 0 : 0
  const [opening, setOpening] = useState<number | null>(null)
  const [fixOpen, setFixOpen] = useState(false)

  if (!fin.ready) return <p className="muted">Cargando la caja…</p>
  const today = fin.today
  const day = fin.cashDays.find((d) => d.date === today)
  const todays = fin.movs.filter((m) => m.date === today && m.kind !== 'commission')
  const effects = (acc: string) => fin.movs.filter((m) => m.date === today).reduce((a, m) => a + (accountEffects(m)[acc] || 0), 0)
  const accounts = fin.accounts.filter((a) => a.active)
  const cash = (day?.opening ?? 0) + effects('efectivo')
  const label = (m: Movement) => {
    if (m.note) return m.note
    if (m.categoryId) return fin.cats.find((c) => c.id === m.categoryId)?.name ?? KIND[m.kind].label
    return KIND[m.kind].label
  }
  // Resumen del día para mandar por WhatsApp (al otro dueño, por ejemplo): se elige el contacto en WhatsApp
  const soldToday = todays.filter((m) => m.kind === 'sale' && !isOrphanSale(m, fin.encargos)).reduce((a, m) => a + m.amount, 0)
  const spentToday = todays.filter((m) => KIND[m.kind].profit === 'expense').reduce((a, m) => a + m.amount, 0)
  const owed = fin.encargos.filter((e) => e.status !== 'cancelled' && e.deliveryDate <= today).reduce((a, e) => a + balanceOf(e, fin.movs), 0)
  const delivered = fin.encargos.filter((e) => e.status === 'delivered' && e.deliveryDate === today).length
  const summaryLink = waLink('', [
    `📊 *Resumen del ${dayLabel(today)}*`,
    `🧾 Pedidos entregados: ${delivered}`,
    `💵 Vendido: ${money(soldToday)}`,
    ...accounts.filter((a) => a.id !== 'efectivo').map((a) => `🏦 ${a.name}: ${money(effects(a.id))}`),
    `💸 Gastos: ${money(spentToday)}`,
    `💰 Efectivo en caja: ${money(cash)}${day?.closedAt ? ' (caja cerrada)' : ''}`,
    `📌 Te deben: ${money(owed)}`,
  ].join('\n'))
  // Con la caja cerrada se puede cargar igual, pero avisa (cambia lo que se contó)
  const openSheet = async (k: 'in' | 'out') => {
    if (day?.closedAt && !(await confirm({ title: 'La caja ya está cerrada', body: 'Si cargás esto, cambia lo que quedó en la caja. ¿Cargar igual?', yes: 'Sí, cargar' }))) return
    setSheet(k)
  }
  const icon = (m: Movement) => (m.encargoId || m.orderId ? '🧾' : m.kind === 'expense' ? EMOJI[fin.cats.find((c) => c.id === m.categoryId)?.name ?? ''] ?? '💸' : KIND[m.kind].sign > 0 ? '💵' : '💸')

  return (
    <div className="page caja">
      <h1 className="page-title">Caja de hoy</h1>

      {!day && (
        <section className="card step caja-open">
          <h2><Icon name="billete" />Abrir la caja</h2>
          <p className="muted">¿Con cuánta plata en efectivo arrancás hoy?</p>
          <PriceInput label="Efectivo al abrir" value={opening ?? suggested} onChange={setOpening} />
          {lastClosed && opening === null && <small className="muted">Es lo que quedó al cerrar el {lastClosed.date.slice(8, 10)}/{lastClosed.date.slice(5, 7)}. Si es correcto, tocá Abrir caja.</small>}
          <button className="bgo" onClick={() => void fin.saveRow('fin_cash_days', { date: today, opening: opening ?? suggested, openedBy: me, note: '' }, 'Caja abierta')}>Abrir caja</button>
        </section>
      )}

      {day?.opening != null && !day.closedAt && (
        <p className="caja-opened">Abriste con <b>{money(day.opening)}</b> · <button className="linkish" onClick={() => setFixOpen(true)}>Corregir</button></p>
      )}
      {day?.closedAt && (
        <p className="result ok caja-closed"><Icon name="check" /><span>Caja cerrada · quedaron <b>{money(cash)}</b> en efectivo para el día siguiente.</span></p>
      )}

      <div className="caja-money">
        {accounts.map((a) => (
          <div key={a.id}>
            <span>{a.id === 'efectivo' ? '💵 Efectivo en caja' : `🏦 ${a.name} · hoy`}</span>
            <b>{money(a.id === 'efectivo' ? cash : effects(a.id))}</b>
          </div>
        ))}
      </div>

      <div className="caja-io">
        <button className="in" onClick={() => void openSheet('in')}><span>＋</span>Entró plata</button>
        <button className="out" onClick={() => void openSheet('out')}><span>－</span>Anotar gasto</button>
      </div>
      <p className="muted small">Lo que se cobra en los pedidos aparece solo acá. No hace falta cargarlo.</p>

      <h2 className="sec-h">Hoy <small>({todays.length})</small></h2>
      {todays.length === 0 ? <p className="bempty">Todavía no hay movimientos hoy.</p> : (
        <ul className="caja-movs">
          {todays.map((m) => {
            const sign = KIND[m.kind].sign
            return (
              <li key={m.id}>
                <span className="ic" aria-hidden="true">{icon(m)}</span>
                <span className="grow">{label(m)}{isOrphanSale(m, fin.encargos) && <em className="orphan">El pedido se canceló o se borró: si no cobraste, borralo</em>}<small>{fin.accounts.find((a) => a.id === m.accountId)?.name ?? ''}</small></span>
                <b className={sign > 0 ? 'in' : sign < 0 ? 'out' : ''}>{sign > 0 ? '+' : sign < 0 ? '−' : ''}{money(m.amount)}</b>
                <button className="icon-btn" aria-label={`Borrar ${money(m.amount)}`} onClick={async () => {
                  if (await confirm({ title: `¿Borrar este movimiento de ${money(m.amount)}?`, body: 'Se saca de la caja de hoy. No se puede deshacer.', yes: 'Sí, borrar', danger: true })) void fin.deleteMovement(m)
                }}><Icon name="basura" size={18} /></button>
              </li>
            )
          })}
        </ul>
      )}

      {day?.closedAt ? (
        <p className={`result ${day.difference === 0 ? 'ok' : 'bad'}`}><Icon name={day.difference === 0 ? 'check' : 'info'} />
          <span>Caja cerrada: se contaron <b>{money(day.counted ?? 0)}</b>. {day.difference === 0 ? 'Coincide.' : (day.difference ?? 0) > 0 ? `Sobraron ${money(day.difference ?? 0)}.` : `Faltaron ${money(Math.abs(day.difference ?? 0))}.`}</span></p>
      ) : (
        <button className="bgo caja-close" onClick={() => setSheet('close')}>Cerrar caja</button>
      )}
      <a className="btn soft" href={summaryLink} target="_blank" rel="noreferrer"><Icon name="chat" size={18} />Mandar resumen del día por WhatsApp</a>
      <Link className="btn ghost" to="/admin/finanzas"><Icon name="lista" size={18} />Ver Finanzas completo</Link>

      {sheet === 'in' && <MoneySheet kind="in" onClose={() => setSheet(null)} />}
      {sheet === 'out' && <MoneySheet kind="out" onClose={() => setSheet(null)} />}
      {sheet === 'close' && <CloseSheet expected={cash} onClose={() => setSheet(null)} />}
      {fixOpen && day && <FixOpening current={day.opening ?? 0} onClose={() => setFixOpen(false)} />}
    </div>
  )
}

/** Entró plata / Anotar gasto: monto, para qué (solo el gasto) y en qué caja. También se abre desde «＋ Anotar». */
export function MoneySheet({ kind, onClose }: { kind: 'in' | 'out'; onClose: () => void }) {
  const fin = useFin()
  const [amount, setAmount] = useState(0)
  const [acc, setAcc] = useState('efectivo')
  const [cat, setCat] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  // "Guardar y anotar otro": lo que se fue guardando sin cerrar la hoja (varios tickets seguidos)
  const [saved, setSaved] = useState<{ n: number; total: number; key: number }>({ n: 0, total: 0, key: 0 })
  const sheetRef = useRef<HTMLDivElement>(null)
  // Los gastos más usados primero
  const used = new Map<string, number>()
  for (const m of fin.movs) if (m.kind === 'expense' && m.categoryId) used.set(m.categoryId, (used.get(m.categoryId) ?? 0) + 1)
  const cats = fin.cats.filter((c) => c.active && (DAILY.includes(c.name) || (used.get(c.id) ?? 0) > 2))
    .sort((a, b) => (used.get(b.id) ?? 0) - (used.get(a.id) ?? 0) || DAILY.indexOf(a.name) - DAILY.indexOf(b.name))
  const ok = amount > 0 && (kind === 'in' || !!cat)

  async function save(another = false) {
    setSaving(true)
    const done = await fin.saveMovement({
      id: newId(), date: fin.today, kind: kind === 'in' ? 'sale' : 'expense', amount, accountId: acc,
      categoryId: kind === 'out' ? cat : null, note: note.trim(),
    }, kind === 'in' ? 'Entrada guardada' : 'Gasto guardado')
    setSaving(false)
    if (!done) return
    if (!another) return onClose()
    // Queda la hoja abierta y vacía para el próximo ticket (la cuenta elegida se mantiene)
    setSaved((s) => ({ n: s.n + 1, total: s.total + amount, key: s.key + 1 }))
    setAmount(0); setCat(null); setNote('')
    sheetRef.current?.scrollTo({ top: 0 })
  }
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div ref={sheetRef} className="sheet bpaysheet" role="dialog" aria-modal="true" aria-labelledby="ms-t" onClick={(ev) => ev.stopPropagation()}>
        <h2 id="ms-t">{kind === 'in' ? 'Entró plata' : 'Anotar gasto'}</h2>
        {saved.n > 0 && <p className="result ok" aria-live="polite"><Icon name="check" /><span>{saved.n === 1 ? 'Guardaste 1 gasto' : `Guardaste ${saved.n} gastos`} por <b>{money(saved.total)}</b>. Anotá el siguiente.</span></p>}
        <p className="caja-q">¿Cuánto?</p>
        <PriceInput key={saved.key} label="Monto" value={amount} onChange={setAmount} />
        {kind === 'out' && (
          <>
            <p className="caja-q">¿Para qué?</p>
            <div className="caja-chips tiles">
              {cats.map((c) => (
                <button key={c.id} type="button" className={cat === c.id ? 'on' : ''} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}><span aria-hidden="true">{EMOJI[c.name] ?? '•'}</span>{c.name}</button>
              ))}
            </div>
          </>
        )}
        <p className="caja-q">{kind === 'in' ? '¿Dónde entró?' : '¿De dónde salió la plata?'}</p>
        <div className="paygrid acc">
          {fin.accounts.filter((a) => a.active).map((a) => (
            <button key={a.id} type="button" className={`po ${acc === a.id ? 'on' : ''}`} onClick={() => setAcc(a.id)}><b>{a.name}</b></button>
          ))}
        </div>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === 'in' ? 'Detalle (opcional): venta en el local' : 'Detalle (opcional): verdulería de la esquina'} aria-label="Detalle" />
        {/* Los botones de guardar quedan siempre a la vista, sin tener que bajar */}
        <div className="caja-save">
          <div>
            <button className={`bbig ${kind === 'out' ? 'out' : ''}`} disabled={!ok || saving} onClick={() => void save()}>{saving ? 'Guardando…' : kind === 'out' ? 'Guardar gasto' : 'Guardar'}</button>
            {kind === 'out' && <button className="bbig ghost" disabled={!ok || saving} onClick={() => void save(true)}>Guardar y anotar otro</button>}
          </div>
          <button className="linkish" onClick={onClose}>{saved.n > 0 ? 'Listo, cerrar' : 'Cancelar'}</button>
        </div>
      </div>
    </div>
  )
}

/** Cerrar caja: contar el efectivo y comparar con lo que debería haber */
function CloseSheet({ expected, onClose }: { expected: number; onClose: () => void }) {
  const fin = useFin()
  const { me } = useAdmin()
  const [counted, setCounted] = useState(0)
  const [take, setTake] = useState(false)
  const [keep, setKeep] = useState(0) // lo que queda en la caja para el día siguiente (cambio)
  const day = fin.cashDays.find((d) => d.date === fin.today)
  const diff = counted - expected
  const left = take ? Math.min(keep, counted) : counted
  async function close() {
    const note = [(day?.note ?? '').replace(LEFT_RE, '').trim(), `Quedaron en caja: ${Math.round(left)}`].filter(Boolean).join(' · ')
    const ok = await fin.saveRow('fin_cash_days', {
      date: fin.today, opening: day?.opening ?? 0, openedBy: day?.openedBy ?? null, counted, expected, difference: diff,
      closedAt: new Date().toISOString(), closedBy: me, note,
    }, diff === 0 ? 'Caja cerrada: coincide' : 'Caja cerrada')
    if (ok && diff !== 0) {
      await fin.saveMovement({ id: newId(), date: fin.today, kind: diff > 0 ? 'adjust_in' : 'adjust_out', amount: Math.abs(diff), accountId: 'efectivo', note: 'Diferencia en el cierre de caja' })
    }
    // "Me llevo la plata": sale de la caja como retiro y queda solo el cambio
    if (ok && take && counted - left > 0) {
      await fin.saveMovement({ id: newId(), date: fin.today, kind: 'withdrawal', amount: counted - left, accountId: 'efectivo', note: `Retiro al cerrar la caja${me ? ` · ${me}` : ''}` })
    }
    if (ok) onClose()
  }
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet bpaysheet" role="dialog" aria-modal="true" aria-labelledby="cs-t" onClick={(ev) => ev.stopPropagation()}>
        <h2 id="cs-t">Cerrar caja</h2>
        <p className="caja-q">Debería haber en efectivo</p>
        <p className="bamount" style={{ color: 'var(--verde-hondo)' }}>{money(expected)}</p>
        <p className="caja-q">¿Cuánto efectivo contaste?</p>
        <PriceInput label="Efectivo contado" value={counted} onChange={setCounted} />
        {counted > 0 && <p className={`result ${diff === 0 ? 'ok' : 'bad'}`}><Icon name={diff === 0 ? 'check' : 'info'} /><span>{diff === 0 ? '¡Coincide justo!' : diff > 0 ? `Sobran ${money(diff)}.` : `Faltan ${money(Math.abs(diff))}.`}</span></p>}
        {counted > 0 && (
          <>
            <p className="caja-q">¿Qué hacés con la plata?</p>
            <div className="paygrid acc">
              <button type="button" className={`po ${!take ? 'on' : ''}`} onClick={() => setTake(false)}><b>Queda en la caja</b></button>
              <button type="button" className={`po ${take ? 'on' : ''}`} onClick={() => setTake(true)}><b>Me la llevo</b><span>dejo solo el cambio</span></button>
            </div>
            {take && <>
              <p className="caja-q">¿Cuánto dejás de cambio para mañana?</p>
              <PriceInput label="Cambio que queda" value={keep} onChange={setKeep} />
              <small className="muted">Te llevás {money(Math.max(0, counted - left))} (queda como retiro).</small>
            </>}
          </>
        )}
        <button className="bbig" disabled={counted <= 0} onClick={() => void close()}>Guardar cierre</button>
        <button className="linkish" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  )
}

/** Corregir con cuánta plata se abrió la caja (si se escribió mal) */
function FixOpening({ current, onClose }: { current: number; onClose: () => void }) {
  const fin = useFin()
  const [v, setV] = useState(current)
  const day = fin.cashDays.find((d) => d.date === fin.today)
  async function save() {
    if (!day) return
    if (await fin.saveRow('fin_cash_days', { ...day, opening: v }, 'Apertura corregida')) onClose()
  }
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet bpaysheet" role="dialog" aria-modal="true" aria-labelledby="fo-t" onClick={(ev) => ev.stopPropagation()}>
        <h2 id="fo-t">Corregir apertura</h2>
        <p className="caja-q">¿Con cuánto efectivo arrancaste hoy?</p>
        <PriceInput label="Efectivo al abrir" value={v} onChange={setV} />
        <button className="bbig" onClick={() => void save()}>Guardar</button>
        <button className="linkish" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  )
}
