// Aviso de pedido nuevo en todo el panel: suena, vibra, la pestaña dice "(2) Panel" y aparece una franja arriba.
// Así un pedido de la web no queda esperando aunque nadie esté mirando el tablero.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { db } from '../../data'
import type { Order } from '../../lib/types'
import { onDbChange } from './live'
import { ORDERS_CHANGED } from './NewOrdersBar'

/** "Ding-dong" corto hecho con el navegador (no hace falta ningún archivo de sonido) */
function ding() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const note = (freq: number, at: number) => {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = freq
      g.gain.setValueAtTime(0.0001, ctx.currentTime + at)
      g.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + at + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.45)
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.5)
    }
    note(880, 0); note(660, 0.25); note(880, 0.6); note(660, 0.85)
    setTimeout(() => void ctx.close(), 1600)
  } catch { /* sin sonido */ }
  try { navigator.vibrate?.([200, 100, 200]) } catch { /* nada */ }
}

const BASE_TITLE = document.title

export function NewOrderAlert() {
  const nav = useNavigate()
  const seen = useRef<Set<string> | null>(null)
  const [pending, setPending] = useState<Order[]>([])
  const [fresh, setFresh] = useState<Order | null>(null)

  useEffect(() => {
    const load = () => db.listOrders(40).then((list) => {
      const p = list.filter((o) => (o.status ?? 'pending') === 'pending')
      setPending(p)
      const ids = new Set(p.map((o) => o.id ?? o.code))
      if (seen.current) {
        const nuevo = p.find((o) => !seen.current!.has(o.id ?? o.code))
        if (nuevo) { setFresh(nuevo); ding() }
      }
      seen.current = ids
    }).catch(() => { /* reintenta en la próxima */ })
    void load()
    const off = onDbChange((t) => { if (t === 'orders' || t === '*') void load() })
    const on = () => { void load() }
    window.addEventListener(ORDERS_CHANGED, on)
    return () => { off(); window.removeEventListener(ORDERS_CHANGED, on) }
  }, [])

  // La pestaña del navegador muestra cuántos esperan
  useEffect(() => {
    document.title = pending.length ? `(${pending.length}) Panel · ${BASE_TITLE}` : BASE_TITLE
    return () => { document.title = BASE_TITLE }
  }, [pending.length])
  // Si ya lo confirmaron, la franja se va sola
  useEffect(() => { if (fresh && !pending.some((o) => (o.id ?? o.code) === (fresh.id ?? fresh.code))) setFresh(null) }, [pending, fresh])

  if (!fresh) return null
  const go = () => {
    setFresh(null)
    nav('/admin')
    setTimeout(() => window.dispatchEvent(new CustomEvent('as-board-stage', { detail: 'nuevos' })), 50)
  }
  return (
    <div className="new-alert" role="alert">
      <span className="bell" aria-hidden="true">🔔</span>
      <button className="grow" onClick={go}>
        <b>Pedido nuevo de {fresh.customerName}</b>
        <small>{pending.length > 1 ? `${pending.length} pedidos esperando · ` : ''}Tocá para confirmarlo</small>
      </button>
      <button className="icon-btn" onClick={() => setFresh(null)} aria-label="Cerrar aviso"><Icon name="cerrar" size={18} /></button>
    </div>
  )
}
