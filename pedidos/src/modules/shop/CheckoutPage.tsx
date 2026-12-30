// Pedido: 1) revisar platos y completar datos · 2) previsualizar · 3) enviar por WhatsApp
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loading } from '../../components/Bits'
import { Icon } from '../../components/Icon'
import { publicDb as db } from '../../data/public'
import { money } from '../../lib/format'
import { dateTimeIn, nextOrderDay, nowIn, slotRules, storeStatus, timeSlots } from '../../lib/schedule'
import type { Order } from '../../lib/types'
import { buildMessage, fallbackOrderCode, formatOrderCode, whatsappLink } from '../../lib/whatsapp'
import { useCart } from '../cart/CartContext'
import { useCatalog } from './useCatalog'
import './shop.css'

const ME = 'as-customer-v1'
const ASAP = 'Lo antes posible'
interface Me { name: string; fulfillment: 'delivery' | 'pickup'; address: string; payment: string }

export default function CheckoutPage() {
  const { catalog } = useCatalog()
  const cart = useCart()
  const nav = useNavigate()
  const [step, setStep] = useState<'form' | 'review' | 'sent'>('form')
  const [me, setMe] = useState<Me>(() => {
    try { return { name: '', fulfillment: 'delivery', address: '', payment: '', ...JSON.parse(localStorage.getItem(ME) || '{}') } }
    catch { return { name: '', fulfillment: 'delivery', address: '', payment: '' } }
  })
  const [slot, setSlot] = useState('')
  const [dayPick, setDayPick] = useState<'today' | 'next'>('today')
  const [load, setLoad] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  const [tried, setTried] = useState(false)
  const [sentLink, setSentLink] = useState('')
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => { window.scrollTo({ top: 0 }) }, [step])

  const settings = catalog?.settings
  // Horarios: hoy (los que todavía se llegan a cumplir) o el próximo día de reparto. Lista cada N minutos (Configuración).
  const sched = useMemo(() => {
    if (!settings) return null
    const kind = !settings.delivery.enabled ? 'pickup' : !settings.pickup.enabled ? 'delivery' : me.fulfillment
    const w = kind === 'delivery' ? settings.delivery : settings.pickup
    return {
      // Hoy solo si hoy es día de entregas (los pedidos se toman a toda hora)
      todayIsDay: settings.days.includes(nowIn(settings.timezone).day),
      today: settings.days.includes(nowIn(settings.timezone).day) ? timeSlots(w, settings.timezone) : [], next: nextOrderDay(settings.days, settings.timezone),
      nextSlots: timeSlots(w, settings.timezone, -100000), todayIso: dateTimeIn(settings.timezone, new Date()).date,
      step: Math.max(5, w.step || 15),
    }
  }, [settings, me.fulfillment])
  const canToday = !!sched && sched.today.length > 0
  const day: 'today' | 'next' = canToday && dayPick === 'today' ? 'today' : 'next'
  const options = !sched ? [] : day === 'today' ? sched.today : sched.nextSlots
  const chosen = options.includes(slot) ? slot : day === 'today' ? '' : options[0] ?? ''
  const chosenIso = day === 'today' ? sched?.todayIso : sched?.next?.iso
  const timeSlotText = !chosen ? (day === 'today' ? ASAP : '') : day === 'today' ? chosen : `${sched!.next!.short} · ${chosen}`

  // ¿Ese horario ya tiene muchos pedidos? (cuenta encargos y pedidos web sin confirmar, sin mostrar datos de nadie)
  useEffect(() => {
    if (!settings || !chosen || !chosenIso) { setLoad(null); return }
    let off = false
    const t = chosen.match(/\d{1,2}:\d{2}/)?.[0]
    if (!t) return
    void db.slotLoad(chosenIso, t, sched?.step ?? 15).then((n) => { if (!off) setLoad(n) })
    return () => { off = true }
  }, [settings, chosen, chosenIso, sched?.step])
  const busy = !!settings && load != null && load >= slotRules(settings).limit

  if (!catalog || !settings) return <Loading />

  const status = storeStatus(settings)
  const canDeliver = settings.delivery.enabled
  const canPickup = settings.pickup.enabled
  const fulfillment: Me['fulfillment'] = !canDeliver ? 'pickup' : !canPickup ? 'delivery' : me.fulfillment
  const set = <K extends keyof Me>(k: K, v: Me[K]) => setMe((p) => ({ ...p, [k]: v }))

  const errors = {
    name: !me.name.trim() ? 'Escribí tu nombre.' : '',
    address: fulfillment === 'delivery' && !me.address.trim() ? 'Escribí la dirección de entrega.' : '',
    payment: settings.paymentMethods.length > 0 && !me.payment ? 'Elegí cómo vas a pagar.' : '',
  }
  const hasErrors = Object.values(errors).some(Boolean)

  const order: Order = {
    code: code || formatOrderCode(settings.timezone, '…'), customerName: me.name.trim(), fulfillment,
    address: fulfillment === 'delivery' ? me.address.trim() : undefined,
    timeSlot: timeSlotText || ASAP, payment: me.payment || undefined, notes: notes.trim() || undefined,
    items: cart.items, total: cart.total,
  }
  const message = buildMessage(order, settings)

  function toReview() {
    setTried(true)
    if (hasErrors) {
      document.querySelector('.err-msg')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    try { localStorage.setItem(ME, JSON.stringify({ ...me, fulfillment })) } catch { /* nada */ }
    setStep('review')
  }

  async function send() {
    if (sending) return
    setSending(true)
    // Se abre la pestaña ya, dentro del toque, para que el navegador no la bloquee;
    // cuando llega el número de pedido se la manda a WhatsApp.
    const win = window.open('', '_blank')
    let finalCode: string
    try { finalCode = await db.nextOrderCode(settings!.timezone) } catch { finalCode = fallbackOrderCode(settings!.timezone) }
    const finalOrder: Order = { ...order, code: finalCode }
    const link = whatsappLink(settings!.whatsapp, buildMessage(finalOrder, settings!))
    setCode(finalCode)
    setSentLink(link)
    // Guardar el pedido para el historial del panel (si falla, igual se envía por WhatsApp)
    db.createOrder(finalOrder).catch(() => {})
    if (win) { win.opener = null; win.location.href = link } else window.location.href = link
    cart.clear()
    setSending(false)
    setStep('sent')
  }

  if (step === 'sent') {
    return (
      <div className="checkout">
        <div className="wrap narrow sent">
          <img src="/marca/02-sello-plato-del-dia.svg" alt="" width={120} height={120} />
          <h1>¡Pedido listo!</h1>
          <p>Te abrimos WhatsApp con tu pedido <b>{code}</b>. Solo tenés que tocar <b>Enviar</b> en el chat.</p>
          <a className="btn wa lg block" href={sentLink}><Icon name="chat" />Abrir WhatsApp de nuevo</a>
          <Link className="btn ghost block" to="/">Volver al menú</Link>
        </div>
      </div>
    )
  }

  if (cart.items.length === 0) {
    return (
      <div className="checkout">
        <div className="wrap narrow sent">
          <img src="/marca/01-hoja.svg" alt="" width={70} height={70} />
          <h1>Tu pedido está vacío</h1>
          <p className="muted">Elegí tus platos en el menú y volvé acá para enviarlo.</p>
          <Link className="btn lg block" to="/">Ver el menú</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="checkout">
      <header className="co-top">
        <div className="wrap narrow co-top-in">
          <button className="icon-btn" onClick={() => (step === 'review' ? setStep('form') : nav('/'))} aria-label="Volver"><Icon name="volver" /></button>
          <h1>{step === 'form' ? 'Tu pedido' : 'Revisá y enviá'}</h1>
          <span className="steps" aria-label={`Paso ${step === 'form' ? 1 : 2} de 2`}><i className="on" /><i className={step === 'review' ? 'on' : ''} /></span>
        </div>
      </header>

      <main className="wrap narrow co-main">
        {!status.open && (
          <div className="closed-note" role="status">
            <Icon name="reloj" />
            <div><b>{settings.closedMessage}</b>{status.reason !== 'manual' && status.next && <span>Volvemos {status.next}.</span>}</div>
          </div>
        )}

        {step === 'form' && (
          <>
            <section className="co-card">
              <h2>Platos</h2>
              <ul className="co-items">
                {cart.items.map((it) => it.special ? (
                  <li key={it.key}>
                    <div className="grow">
                      <b>{it.name}</b>
                      <span className="muted co-special">“{it.notes}”</span>
                      <span className="price small-note">Precio a confirmar</span>
                    </div>
                    <button className="icon-btn" onClick={() => cart.remove(it.key)} aria-label={`Quitar ${it.name}`}><Icon name="basura" size={18} /></button>
                  </li>
                ) : (
                  <li key={it.key}>
                    <div className="grow">
                      <b>{it.name}</b>
                      <span className="muted">{[it.variant?.name, it.side && `Guarnición: ${it.side}${it.sidePrice ? ` (+${money(it.sidePrice)})` : ''}`, ...it.options.map((o) => o.name), it.notes && `“${it.notes}”`].filter(Boolean).join(' · ')}</span>
                      <span className="price">{money(it.unitPrice * it.qty)}</span>
                    </div>
                    <div className="qty sm">
                      <button onClick={() => cart.setQty(it.key, it.qty - 1)} aria-label={it.qty === 1 ? `Quitar ${it.name}` : 'Uno menos'}>
                        <Icon name={it.qty === 1 ? 'basura' : 'menos'} size={18} />
                      </button>
                      <output>{it.qty}</output>
                      <button onClick={() => cart.setQty(it.key, it.qty + 1)} aria-label="Uno más"><Icon name="mas" size={18} /></button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="co-total"><span>Subtotal</span><b>{cart.items.every((i) => i.special) ? 'A confirmar' : money(cart.total)}</b></div>
              {settings.priceNote && <p className="price-note"><Icon name="chat" size={18} />{settings.priceNote}</p>}
              <Link to="/" className="linkish add-more"><Icon name="mas" size={18} />Agregar más platos</Link>
            </section>

            <section className="co-card">
              <h2>Tus datos</h2>
              <label className="field">
                <span>Nombre</span>
                <input className={`input ${tried && errors.name ? 'err' : ''}`} autoComplete="name" value={me.name} onChange={(e) => set('name', e.target.value)} placeholder="¿Cómo te llamás?" />
                {tried && errors.name && <span className="err-msg">{errors.name}</span>}
              </label>

              {canDeliver && canPickup && (
                <fieldset className="group">
                  <legend>¿Cómo lo recibís?</legend>
                  <div className="two">
                    <label className="choice big">
                      <input type="radio" name="ful" checked={fulfillment === 'delivery'} onChange={() => set('fulfillment', 'delivery')} />
                      <Icon name="moto" /><span className="grow">Envío a domicilio</span>
                    </label>
                    <label className="choice big">
                      <input type="radio" name="ful" checked={fulfillment === 'pickup'} onChange={() => set('fulfillment', 'pickup')} />
                      <Icon name="casa" /><span className="grow">Retiro en el local</span>
                    </label>
                  </div>
                </fieldset>
              )}

              {fulfillment === 'delivery' ? (
                <label className="field">
                  <span>Dirección de entrega</span>
                  <input className={`input ${tried && errors.address ? 'err' : ''}`} autoComplete="street-address" value={me.address} onChange={(e) => set('address', e.target.value)} placeholder="Calle, número, barrio y alguna referencia" />
                  {tried && errors.address && <span className="err-msg">{errors.address}</span>}
                  {settings.deliveryNote && <small>{settings.deliveryNote}</small>}
                </label>
              ) : settings.pickupAddress ? (
                <p className="pickup-at"><Icon name="casa" size={18} />Retirás en: <b>{settings.pickupAddress}</b></p>
              ) : null}

              <label className="field">
                <span>{fulfillment === 'delivery' ? '¿A qué hora lo querés recibir?' : '¿A qué hora lo retirás?'}</span>
                {canToday && sched?.next && (
                  <div className="day-choice" role="group" aria-label="Día">
                    <button type="button" className={day === 'today' ? 'on' : ''} onClick={() => setDayPick('today')}>Hoy</button>
                    <button type="button" className={day === 'next' ? 'on' : ''} onClick={() => setDayPick('next')}>{sched.next.tomorrow ? 'Mañana' : sched.next.long}<small>{sched.next.short}</small></button>
                  </div>
                )}
                <select className="select" value={chosen} onChange={(e) => setSlot(e.target.value)}>
                  {day === 'today' && <option value="">{ASAP}</option>}
                  {options.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                {!canToday && sched?.next && <small className="later-note">{sched.todayIsDay ? `Hoy ya no quedan horarios de ${fulfillment === 'delivery' ? 'entrega' : 'retiro'}` : 'Hoy no hay entregas'}: tu pedido queda para {sched.next.tomorrow ? 'mañana, ' : 'el '}<b>{sched.next.long}</b>.</small>}
                {busy && <small className="busy-note" role="status">⚠️ Ese horario está completo (ya hay {load} pedidos). Podés enviarlo igual: <b>esperá la confirmación del negocio por WhatsApp</b> y ahí coordinan el horario (puede pasar al siguiente).</small>}
              </label>

              {settings.paymentMethods.length > 0 && (
                <fieldset className="group">
                  <legend>¿Cómo pagás?</legend>
                  <div className="two">
                    {settings.paymentMethods.map((p) => (
                      <label key={p.id} className="choice big">
                        <input type="radio" name="pay" checked={me.payment === p.name} onChange={() => set('payment', p.name)} />
                        <Icon name="billete" /><span className="grow">{p.name}</span>
                      </label>
                    ))}
                  </div>
                  {tried && errors.payment && <span className="err-msg">{errors.payment}</span>}
                </fieldset>
              )}

              <label className="field">
                <span>Comentarios <small>(opcional)</small></span>
                <textarea className="textarea" rows={2} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej: tocar timbre, departamento B…" />
              </label>
            </section>

            <div className="co-actions">
              <button className="btn lg block" onClick={toReview}>Revisar pedido<Icon name="adelante" /></button>
            </div>
          </>
        )}

        {step === 'review' && (
          <>
            <section className="co-card">
              <h2>Así llega tu pedido</h2>
              <p className="muted">Este es el mensaje que se va a abrir en WhatsApp. Revisalo y tocá enviar. El número de pedido se asigna al enviarlo.</p>
              <div className="wa-preview"><pre>{message}</pre></div>
            </section>
            <div className="co-actions">
              <button className="btn wa lg block" onClick={() => void send()} disabled={!status.open || sending}>
                <Icon name="chat" />{sending ? 'Preparando…' : 'Enviar por WhatsApp'}
              </button>
              {!status.open && <p className="err-msg center">Ahora no estamos tomando pedidos.</p>}
              <button className="btn ghost block" onClick={() => setStep('form')}><Icon name="lapiz" size={18} />Cambiar algo</button>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
