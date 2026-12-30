// TABLERO DE PEDIDOS (Inicio, para todos).
// El pedido va pasando de estado: Nuevo (web) → En cocina → En camino → Entregado.
// Cada tarjeta muestra qué pidió y cómo está la plata, y tiene UN botón grande con el próximo paso.
// Lo demás (editar, cobrar, WhatsApp, cancelar…) queda en "⋯". En vez de "¿Seguro?" hay "Deshacer".
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { PriceInput } from '../../components/PriceInput'
import { db, newId } from '../../data'
import {
  balanceOf, bucketOf, salesOf, confirmMessage, cookOrderReady, cookQueue, DEFAULT_PREP, prepOf, startBy, dayLabel, itemLabel, kitchenList, nextBucket, orderColumnsReady, payChip, placeDay, prevBucket,
  rebalance, slotTime, waLink, type Encargo, type Placed,
} from '../../lib/encargos'
import { addDays, FIN } from '../../lib/finance'
import { money } from '../../lib/format'
import { dateTimeIn, slotRules, splitDatedSlot } from '../../lib/schedule'
import type { Order } from '../../lib/types'
import { friendly, useAdmin } from '../admin/context'
import { onDbChange } from '../admin/live'
import { announceOrdersChanged, ORDERS_CHANGED } from '../admin/NewOrdersBar'
import { confirmErrorText, confirmWebOrder, stepFor } from '../encargos/confirmOrder'
import { ChargeForm, EncargoForm } from '../encargos/EncargoForm'
import { useFin } from '../finance/store'
import '../encargos/encargos.css'
import '../finance/finance.css'
import './board.css'

type Stage = 'nuevos' | 'cocina' | 'camino' | 'listos'
const STAGES: { id: Stage; label: string; dot: string }[] = [
  { id: 'nuevos', label: 'Nuevos', dot: 'var(--morron)' },
  { id: 'cocina', label: 'Cocina', dot: 'var(--zanahoria)' },
  { id: 'camino', label: 'Camino', dot: 'var(--verde)' },
  { id: 'listos', label: 'Listos', dot: 'var(--ciruela)' },
]
const KEY = 'as-board-stage'
const VIEW_KEY = 'as-cocina-vista'
/** Cocina se puede ver como fila de preparación (qué va primero) o por franja de entrega */
type CookView = 'orden' | 'horario'
const summary = (e: Encargo) => e.items.map((i) => `${i.qty} ${itemLabel(i)}`).join(' · ')
const orderSummary = (o: Order) => o.items.map((i) => `${i.qty} ${i.name}${i.variant ? ` ${i.variant.name}` : ''}${i.side ? ` con ${i.side}` : ''}`).join(' · ')
const timeOf = (slot?: string) => (slot && slotTime(slot)) || (slot && /antes posible/i.test(slot) ? 'Ya' : '—')

/** El día que se está mirando en el tablero (para que «＋ Anotar» cargue el pedido en ese día) */
export const boardDay: { current?: string } = {}

export function Board({ day: picked, onToday }: { day?: string; onToday?: () => void } = {}) {
  const fin = useFin()
  const { catalog, notify, confirm, role } = useAdmin()
  const s = catalog!.settings
  const owner = role === 'owner'
  const [stage, setStage] = useState<Stage | null>(() => { try { return (sessionStorage.getItem(KEY) as Stage) || null } catch { return null } })
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [moreId, setMoreId] = useState<string | null>(null)
  const [form, setForm] = useState<{ initial?: Encargo } | null>(null)
  const [charge, setCharge] = useState<Encargo | null>(null)
  const [paying, setPaying] = useState<Encargo | null>(null)
  /** «Pagó una parte» al entregar: cuánto dejó y dónde entró */
  const [part, setPart] = useState<{ amount: number; acc: string } | null>(null)
  const [undo, setUndo] = useState<{ msg: string; run: () => void; n: number; wa?: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [showFree, setShowFree] = useState(false)
  const [cookSheet, setCookSheet] = useState(false)
  const [cookView, setCookView] = useState<CookView>(() => { try { return sessionStorage.getItem(VIEW_KEY) === 'horario' ? 'horario' : 'orden' } catch { return 'orden' } })
  // La hora avanza sola: lo que ya habría que estar preparando se marca sin tocar nada
  const [, setTick] = useState(0)
  useEffect(() => { const t = window.setInterval(() => setTick((n) => n + 1), 60000); return () => window.clearInterval(t) }, [])
  const [tapped, setTapped] = useState(false) // tocó un estado en esta visita: se respeta aunque esté vacío
  const [drag, setDrag] = useState<{ id: string; placed: Placed[] } | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const live$ = useRef<{ move: (y: number) => void; up: () => void } | null>(null)

  // Pedidos web sin confirmar: se actualizan solos
  const loadOrders = useCallback(() => db.listOrders(80).then((l) => setOrders(l.filter((o) => (o.status ?? 'pending') === 'pending'))).catch(() => { /* reintenta */ }), [])
  useEffect(() => {
    void loadOrders()
    const off = onDbChange((t) => { if (t === 'orders' || t === '*') void loadOrders() })
    const on = () => { void loadOrders() }
    window.addEventListener(ORDERS_CHANGED, on)
    return () => { off(); window.removeEventListener(ORDERS_CHANGED, on) }
  }, [loadOrders])
  // La franja amarilla "+N pedidos nuevos" lleva a la pestaña Nuevos
  useEffect(() => {
    const on = (ev: Event) => { const st = (ev as CustomEvent<Stage>).detail; setStage(st); setTapped(true); try { sessionStorage.setItem(KEY, st) } catch { /* nada */ } }
    window.addEventListener('as-board-stage', on)
    return () => window.removeEventListener('as-board-stage', on)
  }, [])
  // "Deshacer" dura 7 segundos
  useEffect(() => { if (!undo) return; const t = window.setTimeout(() => setUndo(null), 7000); return () => window.clearTimeout(t) }, [undo])
  // «＋ Anotar» carga el pedido para el día que se está mirando
  useEffect(() => { boardDay.current = picked; return () => { boardDay.current = undefined } }, [picked])
  // Al elegir otro día, se abre el primer estado que tenga pedidos ese día
  useEffect(() => { setTapped(false); setOpenId(null); setMoreId(null); setShowFree(false) }, [picked])

  if (!fin.ready) return <p className="muted">Cargando pedidos…</p>
  if (!fin.encargosReady) return <p className="notice warn">Falta activar Encargos en la base de datos (correr 06-encargos.sql).</p>

  // ---------- qué hay en cada estado ----------
  const step = stepFor(s, 'delivery')
  const cap = slotRules(s).limit
  /** ¿Se puede guardar el orden del reparto? (columna "position", 08-horarios-y-orden.sql) */
  const routeReady = orderColumnsReady(fin.encargos)
  const live = fin.encargos.filter((e) => e.status !== 'cancelled')
  // Día de trabajo: hoy; si hoy no hay nada, el próximo día con encargos
  // El día lo elige la fila de fechas de arriba (por defecto, hoy)
  const day = picked ?? fin.today
  const isToday = day === fin.today
  const kitchen = live.filter((e) => e.status === 'scheduled' && !e.dispatchedAt && e.deliveryDate === day).map((e) => ({ ...e, fixed: false }))
  // Cada fecha muestra solo sus pedidos: nada de ayer ni de mañana (los días con pendientes tienen el puntito naranja arriba)
  const lateKitchen: Encargo[] = []
  // En camino: en el orden del reparto (el que se armó con las flechas; si no, el orden en que fueron saliendo)
  const onTheWay = live.filter((e) => e.status === 'scheduled' && e.dispatchedAt && e.deliveryDate === day)
    .sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER) || (a.dispatchedAt ?? '').localeCompare(b.dispatchedAt ?? ''))
  const done = live.filter((e) => e.status === 'delivered' && e.deliveryDate === day).sort((a, b) => (b.deliveredAt ?? '').localeCompare(a.deliveredAt ?? ''))
  // Pedidos web: cada uno es del día que eligió el cliente (o del día en que llegó)
  const orderDay = (o: Order) => splitDatedSlot(o.timeSlot ?? '', fin.today).date ?? (o.createdAt ? dateTimeIn(s.timezone, new Date(o.createdAt)).date : fin.today)
  const newOrders = (orders ?? []).filter((o) => orderDay(o) === day)
  // Recorrido del reparto: las direcciones de lo que está en camino, en el orden de las franjas
  const town = (s.pickupAddress.split(',').slice(1).join(',').trim()) || 'Monteros, Tucumán'
  const routeStops = onTheWay.filter((e) => e.fulfillment === 'delivery' && e.address.trim())
    .map((e) => (/,/.test(e.address) ? e.address.trim() : `${e.address.trim()}, ${town}`))
  const routeUrl = routeStops.length ? `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(routeStops[routeStops.length - 1])}${routeStops.length > 1 ? `&waypoints=${encodeURIComponent(routeStops.slice(0, -1).slice(0, 9).join('|'))}` : ''}` : ''
  const upcoming: Encargo[] = []
  const upcomingDays = [...new Set(upcoming.map((e) => e.deliveryDate))]
  const count: Record<Stage, number> = { nuevos: newOrders.length, cocina: kitchen.length + lateKitchen.length + upcoming.length, camino: onTheWay.length, listos: done.length }
  // Si el estado elegido quedó vacío (o se cambió de día), se abre el primero que tenga pedidos (si no hay nada, Cocina)
  const firstWith: Stage = count.nuevos ? 'nuevos' : count.cocina ? 'cocina' : count.camino ? 'camino' : count.listos ? 'listos' : 'cocina'
  const current: Stage = stage && (tapped || count[stage] > 0) ? stage : firstWith
  const go = (st: Stage) => { setStage(st); setTapped(true); setOpenId(null); setMoreId(null); try { sessionStorage.setItem(KEY, st) } catch { /* nada */ } }

  // ---------- acciones (se ven al instante y se guardan por detrás) ----------
  const saveEnc = async (next: Encargo) => {
    fin.patchLocal('encargos', [next])
    try { await db.finSave<Encargo>(FIN.encargos, next) } catch (err) { notify(confirmErrorText(friendly(err)), 'error'); void fin.reload(['enc']) }
  }
  const withUndo = (e: Encargo, patch: Partial<Encargo>, msg: string) => {
    const before = fin.encargos.find((x) => x.id === e.id)!
    void saveEnc({ ...before, ...patch })
    setMoreId(null); setOpenId(null)
    setUndo({ msg, run: () => { void saveEnc(before); setUndo(null) }, n: Date.now() })
  }
  const toKitchen = async (o: Order) => {
    setBusy(o.id ?? null)
    try {
      const when = await confirmWebOrder(o, s)
      setOrders((l) => (l ?? []).filter((x) => x.id !== o.id)); announceOrdersChanged()
      notify(when && when !== fin.today ? `${o.customerName} pasó a cocina para el ${dayLabel(when)}` : `${o.customerName} pasó a cocina`)
    }
    catch (err) { notify(confirmErrorText(friendly(err)), 'error') } finally { setBusy(null) }
  }
  /** Pedido web: se confirma (pasa a cocina) y se abre para agregar o cambiar platos */
  const editWeb = async (o: Order) => {
    setBusy(o.id ?? null)
    try {
      await confirmWebOrder(o, s)
      setOrders((l) => (l ?? []).filter((x) => x.id !== o.id)); announceOrdersChanged()
      const enc = (await db.finList<Encargo>(FIN.encargos)).find((x) => x.orderId === o.id)
      void fin.reload(['enc'])
      if (enc) { fin.patchLocal('encargos', [enc]); setForm({ initial: enc }) }
    }
    catch (err) { notify(confirmErrorText(friendly(err)), 'error') } finally { setBusy(null) }
  }
  const notDone = async (o: Order) => {
    if (!(await confirm({ title: `¿El pedido de ${o.customerName} no se concretó?`, body: 'Sale de la lista de nuevos.', yes: 'Sí, no se concretó', danger: true }))) return
    setOrders((l) => (l ?? []).filter((x) => x.id !== o.id))
    try { await db.updateOrder(o.id!, { status: 'cancelled', finalTotal: null }); announceOrdersChanged() } catch (err) { notify(friendly(err), 'error'); void loadOrders() }
  }
  const dispatch = (e: Encargo) => {
    // Sale último en el reparto: queda al final de «Camino» (después se acomoda con las flechas)
    const last = onTheWay.reduce((m, x) => Math.max(m, x.position ?? 0), 0) + 1
    withUndo(e, { dispatchedAt: new Date().toISOString(), ...(routeReady ? { position: last } : {}) }, `${e.customerName} salió 🛵`)
    // Un toque para avisarle al cliente que ya va en camino
    if (e.phone && e.fulfillment === 'delivery') setUndo((u) => u && { ...u, wa: waLink(e.phone, `¡Hola ${e.customerName}! 🛵 Tu pedido de ${s.businessName} ya salió, llega en unos minutos.`) })
    if (e.phone && e.fulfillment === 'pickup') setUndo((u) => u && { ...u, wa: waLink(e.phone, `¡Hola ${e.customerName}! Tu pedido de ${s.businessName} ya está listo para retirar 🙌`) })
  }
  const deliveredPatch = (): Partial<Encargo> => ({ status: 'delivered', deliveredAt: new Date().toISOString() })
  const deliver = (e: Encargo) => {
    if (balanceOf(e, fin.movs) > 0 && e.payMode !== 'account') { setUndo(null); setPart(null); setPaying(e); return }
    withUndo(e, deliveredPatch(), `${e.customerName}: entregado ✓`)
  }
  /** Entregado + cobro en un paso: la venta entra sola a la caja */
  const deliverAndPay = async (e: Encargo, accountId: string | null) => {
    setPaying(null)
    const left = balanceOf(e, fin.movs)
    if (accountId) {
      await fin.saveMovement({ id: newId(), date: fin.today, kind: 'sale', amount: left, accountId, encargoId: e.id, orderId: e.orderId ?? null, note: `Cobro de pedido · ${e.customerName}` }, `${e.customerName}: entregado y cobrado ✓`)
      void saveEnc({ ...fin.encargos.find((x) => x.id === e.id)!, ...deliveredPatch() })
    } else {
      withUndo(e, deliveredPatch(), `${e.customerName}: entregado · queda debiendo ${money(left)}`)
    }
  }
  /** Entregado y pagó solo una parte: esa plata entra a la caja y el resto queda debiendo */
  const deliverPart = async (e: Encargo, amount: number, accountId: string) => {
    const left = balanceOf(e, fin.movs)
    const paid = Math.min(amount, left)
    setPaying(null); setPart(null)
    await fin.saveMovement({ id: newId(), date: fin.today, kind: 'sale', amount: paid, accountId, encargoId: e.id, orderId: e.orderId ?? null, note: `Pago parcial de pedido · ${e.customerName}` },
      left - paid > 0 ? `${e.customerName}: entregado · pagó ${money(paid)}, debe ${money(left - paid)}` : `${e.customerName}: entregado y cobrado ✓`)
    void saveEnc({ ...fin.encargos.find((x) => x.id === e.id)!, ...deliveredPatch() })
  }
  /** Entregado y lo que falta va a su cuenta corriente (se cobra después desde Clientes) */
  const deliverOnAccount = (e: Encargo) => {
    setPaying(null); setPart(null)
    withUndo(e, { ...deliveredPatch(), payMode: 'account' }, `${e.customerName}: entregado · ${money(balanceOf(e, fin.movs))} a cuenta`)
  }
  const cancelEnc = async (e: Encargo) => {
    const sales = salesOf(e, fin.movs)
    const paid = sales.reduce((a, m) => a + m.amount, 0)
    if (!(await confirm({ title: `¿Cancelar el pedido de ${e.customerName}?`, body: paid > 0 ? `Ya pagó ${money(paid)}: ese cobro también se borra de la caja.` : 'El pedido queda como cancelado en el historial.', yes: 'Sí, cancelar', danger: true }))) return
    // El cobro se borra junto con el pedido (si no, seguiría sumando en "Vendido" y en la caja)
    for (const m of sales) if (!(await fin.deleteMovement(m))) { notify('No se pudo borrar el cobro (es de otro día: solo el dueño puede). El pedido no se canceló.', 'error'); return }
    if (paid > 0) { void saveEnc({ ...e, status: 'cancelled' }); notify(`Pedido de ${e.customerName} cancelado y cobro borrado`); return }
    withUndo(e, { status: 'cancelled' }, `Pedido de ${e.customerName} cancelado`)
  }

  // ---------- fila de cocina: el orden en que se prepara (lo cambia cualquiera con las flechas) ----------
  const menus = catalog!.menus
  const queue = cookQueue(kitchen, menus)
  const cookReady = cookOrderReady(fin.encargos)
  const nowTime = dateTimeIn(s.timezone, new Date()).time
  const moveCook = (id: string, dir: -1 | 1) => {
    const i = queue.findIndex((e) => e.id === id), j = i + dir
    if (i < 0 || j < 0 || j >= queue.length) return
    const next = queue.slice(); [next[i], next[j]] = [next[j], next[i]]
    // Toda la fila queda numerada: así el orden armado a mano no se pierde cuando entra un pedido nuevo
    const changed = next.map((e, k) => ({ e: fin.encargos.find((x) => x.id === e.id)!, pos: k + 1 })).filter((x) => x.e.cookPosition !== x.pos).map((x) => ({ ...x.e, cookPosition: x.pos }))
    fin.patchLocal('encargos', changed)
    void Promise.all(changed.map((e) => db.finSave<Encargo>(FIN.encargos, e))).catch((err) => { notify(confirmErrorText(friendly(err)), 'error'); void fin.reload(['enc']) })
  }
  // ---------- orden del reparto: a quién se le lleva primero (flechas en «Camino») ----------
  const moveRoute = (id: string, dir: -1 | 1) => {
    const i = onTheWay.findIndex((e) => e.id === id), j = i + dir
    if (i < 0 || j < 0 || j >= onTheWay.length) return
    const next = onTheWay.slice(); [next[i], next[j]] = [next[j], next[i]]
    const changed = next.map((e, k) => ({ e: fin.encargos.find((x) => x.id === e.id)!, pos: k + 1 })).filter((x) => x.e.position !== x.pos).map((x) => ({ ...x.e, position: x.pos }))
    fin.patchLocal('encargos', changed)
    void Promise.all(changed.map((e) => db.finSave<Encargo>(FIN.encargos, e))).catch((err) => { notify(confirmErrorText(friendly(err)), 'error'); void fin.reload(['enc']) })
  }
  const setView = (v: CookView) => { setCookView(v); setOpenId(null); setMoreId(null); try { sessionStorage.setItem(VIEW_KEY, v) } catch { /* nada */ } }

  // ---------- arrastrar entre franjas (solo dueños; el secretario usa "Editar") ----------
  const canSort = owner && orderColumnsReady(fin.encargos)
  const placed = drag ? drag.placed : placeDay(kitchen, step)
  function dropTarget(y: number, id: string): { bucket: string; index: number } | null {
    const els = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-bucket]') ?? [])].filter((el) => el.dataset.id !== id)
    let target: { bucket: string; index: number } | null = null
    for (const el of els) {
      const r = el.getBoundingClientRect()
      if (r.top > y) break
      const b = el.dataset.bucket
      if (!b) continue
      target = el.dataset.id ? { bucket: b, index: Number(el.dataset.index) + (y > r.top + r.height / 2 ? 1 : 0) } : { bucket: b, index: 0 }
    }
    return target ?? (els[0]?.dataset.bucket ? { bucket: els[0].dataset.bucket, index: 0 } : null)
  }
  function arrange(base: Placed[], id: string, to: { bucket: string; index: number }) {
    const me = base.find((p) => p.e.id === id)!
    const rest = base.filter((p) => p.e.id !== id)
    const inBucket = rest.filter((p) => p.bucket === to.bucket)
    let at: number
    if (inBucket.length && to.index < inBucket.length) at = rest.indexOf(inBucket[to.index])
    else if (inBucket.length) at = rest.indexOf(inBucket[inBucket.length - 1]) + 1
    else { const after = rest.findIndex((p) => !p.bucket || p.bucket > to.bucket); at = after < 0 ? rest.length : after }
    rest.splice(at, 0, { ...me, bucket: to.bucket })
    return rebalance(rest, step, cap, id)
  }
  function onDown(ev: RPointerEvent, e: Encargo) {
    if (!canSort) return
    ev.preventDefault(); setOpenId(null)
    setDrag({ id: e.id, placed: placeDay(kitchen, step) })
    const move = (pe: PointerEvent) => {
      pe.preventDefault()
      if (pe.clientY < 90) window.scrollBy(0, -14); else if (pe.clientY > window.innerHeight - 90) window.scrollBy(0, 14)
      live$.current?.move(pe.clientY)
    }
    const stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel) }
    const up = () => { stop(); live$.current?.up() }
    const cancel = () => { stop(); setDrag(null) }
    window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel)
  }
  live$.current = {
    move: (y) => {
      if (!drag) return
      const to = dropTarget(y, drag.id); if (!to) return
      const next = arrange(placeDay(kitchen, step), drag.id, to)
      if (next.map((p) => p.e.id + p.bucket).join() !== drag.placed.map((p) => p.e.id + p.bucket).join()) setDrag({ ...drag, placed: next })
    },
    up: () => {
      if (!drag) return
      const original = placeDay(kitchen, step)
      const changed: Encargo[] = []
      for (const [i, p] of drag.placed.entries()) {
        const was = original.find((x) => x.e.id === p.e.id)
        const timeSlot = was && was.bucket !== p.bucket && p.bucket ? `${p.bucket} h` : p.e.timeSlot
        const orig = fin.encargos.find((x) => x.id === p.e.id)!
        if (orig.position !== i + 1 || timeSlot !== orig.timeSlot || orig.fixed) changed.push({ ...orig, position: i + 1, timeSlot, fixed: false })
      }
      fin.patchLocal('encargos', changed); setDrag(null)
      void Promise.all(changed.map((e) => db.finSave<Encargo>(FIN.encargos, e))).catch((err) => { notify(confirmErrorText(friendly(err)), 'error'); void fin.reload(['enc']) })
    },
  }

  // ---------- piezas de la tarjeta ----------
  const chip = (e: Encargo) => { const c = payChip(e, fin.movs); return <span className={`bpay ${c.cls}`}>{c.text}</span> }
  const more = (id: string, items: ReactNode) => (
    <>
      <button className="bmore" onClick={() => setMoreId(moreId === id ? null : id)} aria-expanded={moreId === id} aria-label="Más opciones">⋯</button>
      {moreId === id && <div className="bmenu" role="menu">{items}</div>}
    </>
  )
  const detail = (e: Encargo) => (
    <div className="bdetail">
      <ul>{e.items.map((i, k) => <li key={k}><b>{i.qty}</b> {i.name}{i.side && <em> · con {i.side}</em>}{i.notes ? <span> · {i.notes}</span> : null}</li>)}</ul>
      {e.notes && <p className="muted small">{e.notes}</p>}
      {e.phone && <p className="muted small">📞 {e.phone}</p>}
      <button className="btn soft bedit" onClick={() => { setMoreId(null); setForm({ initial: e }) }}><Icon name="mas" size={18} />Agregar o cambiar platos</button>
    </div>
  )

  const encCard = (e: Encargo, kind: 'cocina' | 'camino' | 'listos', bucket: string | null = null, index = 0, q?: { n: number; first: boolean; last: boolean }) => {
    const old = e.deliveryDate < fin.today
    const open = openId === e.id
    const grip = kind === 'cocina' && !q && canSort && !old && e.deliveryDate === day // los de otros días no se arrastran
    // Fila de cocina: a qué hora hay que empezarlo (entrega menos lo que tarda su plato más lento)
    const start = q && kind === 'cocina' ? startBy(e, menus) : null
    const prep = q && kind === 'cocina' ? prepOf(e, menus) : DEFAULT_PREP
    // Semáforo (solo hoy): verde = todavía hay tiempo · amarillo = ya hay que empezarlo (hasta 15 min pasado) · rojo = más de 15 min tarde.
    // "Lo antes posible" y los que no tienen horario quedan en color neutro (no hay una hora contra la cual medir).
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
    const timed = start != null && start !== '00:00'
    const lateMin = q && isToday && timed ? mins(nowTime) - mins(start) : null
    const tone = lateMin == null ? '' : lateMin < 0 ? 'ok' : lateMin <= 15 ? 'warn' : 'bad'
    const startNow = tone === 'warn' || tone === 'bad'
    return (
      <li key={e.id} className={`bcard ${open ? 'open' : ''} ${old ? 'late' : ''} ${drag?.id === e.id ? 'lifted' : ''}`} data-id={e.id} data-bucket={kind === 'cocina' && !old ? bucket ?? '' : undefined} data-index={index}>
        <div className="brow">
          {grip && <span className="grip" onPointerDown={(ev) => onDown(ev, e)} aria-hidden="true" title="Arrastrar a otra franja">⠿</span>}
          {q && <span className="bnum" aria-label={`Lugar ${q.n} en la fila`}>{q.n}</span>}
          <span className={`btime ${q ? `big ${tone}` : ''}`}>{old ? 'Atrasado' : (drag && bucket ? bucket : timeOf(e.timeSlot))}</span>
          <button className="bname" onClick={() => setOpenId(open ? null : e.id)} aria-expanded={open}>{e.customerName}</button>
          <span className={`bfrom ${e.orderId ? 'web' : ''}`}>{e.orderId ? 'Web' : 'Cargado'}</span>
        </div>
        {q && timed && (
          <p className={`bstart ${tone}`}>{tone === 'bad' ? `Atrasado ${lateMin} min` : startNow ? 'Empezar ya' : `Empezar ${start}`}{prep !== DEFAULT_PREP && ` · tarda ${prep} min`}</p>
        )}
        {kind !== 'camino' && <button className="bitems" onClick={() => setOpenId(open ? null : e.id)}>{summary(e)}</button>}
        {kind === 'camino'
          ? <div className="bmeta"><span className="baddr big">{e.fulfillment === 'pickup' ? '🏠 Retira en el local' : `📍 ${e.address || 'Sin dirección'}`}</span>{chip(e)}</div>
          : <div className="bmeta"><span className="baddr">{e.fulfillment === 'pickup' ? '🏠 Retira' : `📍 ${e.address || 'Sin dirección'}`}</span>{chip(e)}</div>}
        {open && detail(e)}
        <div className="bacts">
          {kind === 'cocina' && <button className="bgo" onClick={() => dispatch(e)}>Listo, sale 🛵</button>}
          {kind === 'camino' && <button className="bgo deep" onClick={() => deliver(e)}>✓ Entregado</button>}
          {q && (kind === 'cocina' ? cookReady : routeReady) && <>
            <button className="bmove" disabled={q.first} onClick={() => (kind === 'cocina' ? moveCook : moveRoute)(e.id, -1)} aria-label={`Subir el pedido de ${e.customerName}`}><Icon name="arriba" size={24} /></button>
            <button className="bmove" disabled={q.last} onClick={() => (kind === 'cocina' ? moveCook : moveRoute)(e.id, 1)} aria-label={`Bajar el pedido de ${e.customerName}`}><Icon name="abajo" size={24} /></button>
          </>}
          {kind === 'listos' && (balanceOf(e, fin.movs) > 0 && e.payMode !== 'account'
            ? <button className="bgo" onClick={() => setCharge(e)}>Cobrar {money(balanceOf(e, fin.movs))}</button>
            : <span className="bdone">✓ Entregado</span>)}
          {more(e.id, <>
            <button onClick={() => { setMoreId(null); setForm({ initial: e }) }}><Icon name="lapiz" size={18} />Editar (platos, hora, datos)</button>
            {balanceOf(e, fin.movs) > 0 && kind !== 'listos' && <button onClick={() => { setMoreId(null); setCharge(e) }}><Icon name="billete" size={18} />Cobrar ahora</button>}
            {e.phone && kind === 'cocina' && <a href={waLink(e.phone, confirmMessage(e, fin.movs, s.businessName))} target="_blank" rel="noreferrer" onClick={() => setMoreId(null)}><Icon name="chat" size={18} />WhatsApp: confirmar pedido</a>}
            {e.phone && kind === 'camino' && <a href={waLink(e.phone, `¡Hola ${e.customerName}! 🛵 Tu pedido de ${s.businessName} ya está en camino.`)} target="_blank" rel="noreferrer" onClick={() => setMoreId(null)}><Icon name="chat" size={18} />WhatsApp: avisar que sale</a>}
            {kind === 'camino' && <button onClick={() => withUndo(e, { dispatchedAt: null }, `${e.customerName} volvió a cocina`)}><Icon name="volver" size={18} />Volver a cocina</button>}
            {kind === 'listos' && <button onClick={() => withUndo(e, { status: 'scheduled', deliveredAt: null }, `${e.customerName} volvió a "en camino"`)}><Icon name="volver" size={18} />No se entregó</button>}
            {kind === 'cocina' && <button className="danger" onClick={() => { setMoreId(null); void cancelEnc(e) }}><Icon name="cerrar" size={18} />Cancelar pedido</button>}
          </>)}
        </div>
      </li>
    )
  }

  const orderCard = (o: Order) => {
    const open = openId === o.id
    return (
      <li key={o.id ?? o.code} className={`bcard ${open ? 'open' : ''}`}>
        <div className="brow">
          <span className="btime">{timeOf(o.timeSlot)}</span>
          <button className="bname" onClick={() => setOpenId(open ? null : o.id ?? null)}>{o.customerName}</button>
          <span className="bfrom web">Web</span>
        </div>
        <button className="bitems" onClick={() => setOpenId(open ? null : o.id ?? null)}>{orderSummary(o)}</button>
        <div className="bmeta"><span className="baddr">{o.fulfillment === 'pickup' ? '🏠 Retira' : `📍 ${o.address || 'Sin dirección'}`}{o.timeSlot && /·/.test(o.timeSlot) ? ` · ${o.timeSlot.split('·')[0].trim()}` : ''}</span>
          <span className="bpay debe">Sin pagar · {money(o.total)}{o.payment ? ` · ${o.payment}` : ''}</span></div>
        {open && (
          <div className="bdetail">
            <ul>{o.items.map((i, k) => (
              <li key={k}>
                <b>{i.qty}</b> {i.name}{i.variant ? ` · ${i.variant.name}` : ''}{i.side && <em> · con {i.side}{i.sidePrice ? ` (+${money(i.sidePrice)})` : ''}</em>}
                <span className="bprice"> · {i.special ? 'precio a confirmar' : money(i.unitPrice * i.qty)}</span>
                {i.options?.length > 0 && <small className="bsub">{i.options.map((x) => x.name).join(', ')}</small>}
                {i.notes && <small className="bsub">{i.special ? `“${i.notes}”` : `Aclaración: ${i.notes}`}</small>}
              </li>
            ))}</ul>
            <p className="muted small">{[o.timeSlot && `🕐 ${o.timeSlot}`, o.payment && `💳 ${o.payment}`].filter(Boolean).join(' · ')}</p>
            <p className="muted small">{[`Pedido ${o.code}`, o.createdAt && `llegó ${dateTimeIn(s.timezone, new Date(o.createdAt)).time} h`, `Total ${money(o.total)}`].filter(Boolean).join(' · ')}</p>
            {o.notes && <p className="bnote">“{o.notes}”</p>}
          </div>
        )}
        {open && <button className="btn soft bedit" disabled={busy === o.id} onClick={() => void editWeb(o)}><Icon name="mas" size={18} />{busy === o.id ? 'Abriendo…' : 'Confirmar y agregar o cambiar platos'}</button>}
        <div className="bacts">
          <button className="bgo" disabled={busy === o.id} onClick={() => void toKitchen(o)}>{busy === o.id ? 'Pasando…' : 'Confirmar → cocina'}</button>
          {more(o.id ?? o.code, <>
            <button className="danger" onClick={() => { setMoreId(null); void notDone(o) }}><Icon name="cerrar" size={18} />No se concretó</button>
            <Link to="/admin/historial" onClick={() => setMoreId(null)}><Icon name="lista" size={18} />Ver en el historial</Link>
          </>)}
        </div>
      </li>
    )
  }

  // Franjas de cocina (con las libres alrededor si se pide)
  const groups = new Map<string, Placed[]>()
  if (showFree || drag) {
    const w = s.delivery.enabled ? s.delivery : s.pickup
    const used = placed.map((p) => p.bucket).filter((b): b is string => !!b).sort()
    const lo = bucketOf(w.start, step)
    let from = used[0] ?? lo, to = used[used.length - 1] ?? lo
    for (let k = 0; k < 2; k++) { const p = prevBucket(from, step); if (p >= lo && p < from) from = p }
    for (let k = 0; k < 2; k++) { const n = nextBucket(to, step); if (n <= w.end && n > to) to = n }
    for (let b = from; b <= to; b = nextBucket(b, step)) { groups.set(b, []); if (nextBucket(b, step) === b) break }
  }
  for (const p of placed) if (p.bucket) groups.set(p.bucket, [...(groups.get(p.bucket) ?? []), p])
  const untimed = placed.filter((p) => !p.bucket)

  return (
    <section className="board">
      <div className="bhead">
      <div className="bstates" role="tablist" aria-label="Estado de los pedidos">
        {STAGES.map((st) => (
          <button key={st.id} role="tab" aria-selected={current === st.id} className={current === st.id ? 'on' : ''} onClick={() => go(st.id)}>
            <b>{count[st.id]}</b><span><i style={{ background: current === st.id ? '#fff' : st.dot }} />{st.label}</span>
          </button>
        ))}
      </div>
      <button className="bnew" onClick={() => setForm({})}><Icon name="mas" />Cargar pedido</button>
      </div>
      {!isToday && <p className="bday">Estás viendo el <b>{dayLabel(day)}</b>{onToday && <> · <button className="linkish" onClick={onToday}>Volver a hoy</button></>}</p>}

      {current === 'nuevos' && (newOrders.length === 0
        ? <p className="bempty">{isToday ? 'No hay pedidos nuevos. Cuando alguien pida por la web, aparece acá.' : 'No hay pedidos de la web para ese día.'}</p>
        : <ul className="blist">{newOrders.map(orderCard)}</ul>)}

      {current === 'cocina' && (count.cocina === 0
        ? <p className="bempty">{isToday ? 'No hay nada para preparar. 🎉' : day < fin.today ? 'Ese día no quedó nada sin preparar.' : 'Para ese día no hay nada por preparar.'}</p>
        : (<>
          {kitchen.length + lateKitchen.length > 0 && <button className="btn soft bcook" onClick={() => setCookSheet(true)}><Icon name="olla" size={18} />Qué cocinar {isToday ? 'hoy' : `el ${dayLabel(day)}`}</button>}
          {kitchen.length + lateKitchen.length === 0 && <p className="bempty">{isToday ? 'Para hoy no queda nada por preparar.' : day < fin.today ? 'Ese día no quedó nada sin preparar.' : 'Para ese día no hay nada por preparar.'}</p>}
          {kitchen.length > 0 && (
            <div className="bview" role="group" aria-label="Cómo ver la cocina">
              <button className={cookView === 'orden' ? 'on' : ''} aria-pressed={cookView === 'orden'} onClick={() => setView('orden')}>Orden de cocina</button>
              <button className={cookView === 'horario' ? 'on' : ''} aria-pressed={cookView === 'horario'} onClick={() => setView('horario')}>Por horario</button>
            </div>
          )}
          {cookView === 'orden' && kitchen.length > 0 && <>
            <ol className="blist bqueue">{queue.map((e, i) => encCard(e, 'cocina', null, i, { n: i + 1, first: i === 0, last: i === queue.length - 1 }))}</ol>
            <p className="muted small bqueue-help">{cookReady
              ? <>Arriba va lo que se prepara primero. Cambiá el orden con las flechas <b>↑ ↓</b>.</>
              : <>Para poder cambiar el orden con flechas falta correr <b>14-orden-de-cocina.sql</b> en Supabase. Mientras tanto se ordena solo por la hora en que hay que empezar.</>}</p>
          </>}
          {cookView === 'horario' && <div className={`slot-list ${drag ? 'dragging' : ''}`} ref={listRef}>
            {lateKitchen.length > 0 && <ul className="blist">{lateKitchen.map((e) => encCard(e, 'cocina'))}</ul>}
            {[...groups.keys()].sort().map((b) => {
              const items = groups.get(b)!
              return (
                <div key={b} className={`slot ${items.length >= cap ? 'full' : ''} ${items.length === 0 ? 'slot-free' : ''}`}>
                  <div className="slot-h" data-bucket={b}><b>{b}</b><small>{items.length}/{cap}{items.length === 0 ? ' · libre' : items.length >= cap ? ' · completa' : ''}</small></div>
                  {items.length > 0 && <ul className="blist">{items.map((p, i) => encCard(p.e, 'cocina', b, i))}</ul>}
                </div>
              )
            })}
            {untimed.length > 0 && <div className="slot"><div className="slot-h"><b>Sin horario</b></div><ul className="blist">{untimed.map((p, i) => encCard(p.e, 'cocina', null, i))}</ul></div>}
            {canSort && placed.length > 0 && (
              <button className="btn ghost sm-self" onClick={() => setShowFree(!showFree)}><Icon name={showFree ? 'arriba' : 'abajo'} size={18} />{showFree ? 'Ocultar franjas libres' : 'Mostrar franjas libres (para arrastrar)'}</button>
            )}
          </div>}
          {upcomingDays.map((d) => {
            const list = upcoming.filter((e) => e.deliveryDate === d)
            return (
              <section key={d} className="bfuture">
                <h3 className="bday-h">{d === addDays(fin.today, 1) ? 'Mañana' : 'Próximo'} · {dayLabel(d)} <small>({list.length})</small></h3>
                <ul className="blist">{list.map((e) => encCard(e, 'cocina'))}</ul>
              </section>
            )
          })}
        </>))}

      {current === 'camino' && (onTheWay.length === 0
        ? <p className="bempty">Nada en camino. Cuando un pedido está listo, en Cocina tocá <b>Listo, sale 🛵</b>.</p>
        : <>
          {routeUrl && <a className="btn soft broute" href={routeUrl} target="_blank" rel="noreferrer"><Icon name="moto" size={18} />Abrir recorrido en Google Maps ({routeStops.length} {routeStops.length === 1 ? 'dirección' : 'direcciones'})</a>}
          <ol className="blist bqueue">{onTheWay.map((e, i) => encCard(e, 'camino', null, i, { n: i + 1, first: i === 0, last: i === onTheWay.length - 1 }))}</ol>
          {onTheWay.length > 1 && <p className="muted small bqueue-help">{routeReady
            ? <>Arriba va el que se entrega primero. Cambiá el orden con las flechas <b>↑ ↓</b>{routeUrl ? ': el recorrido de Google Maps sigue ese orden.' : '.'}</>
            : <>Para poder cambiar el orden con flechas falta correr <b>08-horarios-y-orden.sql</b> en Supabase.</>}</p>}
        </>)}

      {current === 'listos' && (done.length === 0
        ? <p className="bempty">{isToday ? 'Todavía no se entregó nada hoy.' : 'Ese día no se entregó nada.'}</p>
        : <ul className="blist">{done.map((e) => encCard(e, 'listos'))}</ul>)}

      {/* ¿Pagó? al entregar */}
      {cookSheet && (() => {
        const list = live.filter((e) => e.deliveryDate === day)
        const dishes = kitchenList(list)
        const units = dishes.filter((d) => !d.name.startsWith('Guarnición')).reduce((a, d) => a + d.qty, 0)
        return (
          <div className="sheet-backdrop" onClick={() => setCookSheet(false)}>
            <div className="sheet fin-form cook-print" role="dialog" aria-modal="true" aria-labelledby="ck-t" onClick={(ev) => ev.stopPropagation()}>
              <div className="fin-form-head"><h2 id="ck-t">Qué cocinar {isToday ? 'hoy' : `el ${dayLabel(day)}`}</h2><button className="icon-btn" onClick={() => setCookSheet(false)} aria-label="Cerrar"><Icon name="cerrar" /></button></div>
              <div className="fin-form-body">
                <p className="muted">{list.length} {list.length === 1 ? 'pedido' : 'pedidos'} · {units} porciones (incluye lo ya entregado del día)</p>
                <ul className="cook">
                  {dishes.map((d) => <li key={d.name}><span className="cook-q">{d.qty}</span><span className="grow"><b>{d.name}</b>{d.notes.length > 0 && <small>{d.notes.join(' · ')}</small>}</span></li>)}
                </ul>
              </div>
              <div className="sheet-actions">
                <a className="btn ghost lg" href={waLink('', [`🍳 *Qué cocinar ${isToday ? 'hoy' : `el ${dayLabel(day)}`}*`, `${list.length} pedidos · ${units} porciones`, '', ...dishes.map((d) => `${d.qty} × ${d.name}${d.notes.length ? ` (${d.notes.join('; ')})` : ''}`)].join('\n'))} target="_blank" rel="noreferrer"><Icon name="chat" size={18} />WhatsApp</a>
                <button className="btn ghost lg" onClick={() => window.print()}><Icon name="lista" size={18} />Imprimir</button>
                <button className="btn lg grow" onClick={() => setCookSheet(false)}>Listo</button>
              </div>
            </div>
          </div>
        )
      })()}
      {paying && (() => {
        const left = balanceOf(paying, fin.movs)
        const accs = fin.accounts.filter((a) => a.active)
        return (
          <div className="sheet-backdrop" onClick={() => setPaying(null)}>
            <div className="sheet bpaysheet" role="dialog" aria-modal="true" aria-labelledby="bp-t" onClick={(ev) => ev.stopPropagation()}>
              <h2 id="bp-t">¿{paying.customerName} pagó?</h2>
              <p className="bamount">{money(left)}</p>
              <div className="bpaygrid">
                {accs.map((a) => <button key={a.id} className="bbig" onClick={() => void deliverAndPay(paying, a.id)}>Sí<small>{a.id === 'efectivo' ? 'en efectivo' : a.id === 'banco' ? 'por transferencia' : `por ${a.name}`}</small></button>)}
              </div>
              {part ? (
                <div className="bpart">
                  <p className="caja-q">¿Cuánto pagó?</p>
                  <PriceInput label="Monto que pagó" value={part.amount} onChange={(n) => setPart({ ...part, amount: n })} />
                  <div className="paygrid acc">
                    {accs.map((a) => <button key={a.id} type="button" className={`po ${part.acc === a.id ? 'on' : ''}`} aria-pressed={part.acc === a.id} onClick={() => setPart({ ...part, acc: a.id })}><b>{a.name}</b></button>)}
                  </div>
                  {part.amount > 0 && part.amount < left && <p className="muted small">Queda debiendo <b>{money(left - part.amount)}</b>.</p>}
                  {part.amount >= left && <p className="muted small">Es todo lo que debía: queda pagado.</p>}
                  <button className="bbig" disabled={part.amount <= 0} onClick={() => void deliverPart(paying, part.amount, part.acc)}>Guardar{part.amount > 0 ? ` · pagó ${money(Math.min(part.amount, left))}` : ''}</button>
                </div>
              ) : <button className="bbig ghost" onClick={() => setPart({ amount: 0, acc: accs[0]?.id ?? 'efectivo' })}>Pagó una parte<small>el resto queda debiendo</small></button>}
              <button className="bbig ghost" onClick={() => deliverOnAccount(paying)}>A cuenta<small>se suma a su cuenta corriente</small></button>
              <button className="bbig ghost" onClick={() => void deliverAndPay(paying, null)}>No, queda debiendo</button>
              <button className="linkish" onClick={() => setPaying(null)}>Cancelar (todavía no se entregó)</button>
            </div>
          </div>
        )
      })()}

      {undo && (
        <div className="bundo" role="status" key={undo.n}>
          <span>{undo.msg}</span>
          {undo.wa && <a className="bundo-wa" href={undo.wa} target="_blank" rel="noreferrer" onClick={() => setUndo(null)}><Icon name="chat" size={18} />Avisar</a>}
          <button onClick={undo.run}>Deshacer</button>
        </div>
      )}
      {form && <EncargoForm {...form} defaultDate={day} onClose={() => setForm(null)} />}
      {charge && <ChargeForm encargo={charge} left={balanceOf(charge, fin.movs)} onClose={() => setCharge(null)} />}
    </section>
  )
}
