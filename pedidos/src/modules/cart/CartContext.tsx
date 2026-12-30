// Carrito del cliente. Se guarda en el navegador para no perderlo si cierra la pestaña.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { CartItem } from '../../lib/types'

const KEY = 'as-cart-v1'

interface CartApi {
  items: CartItem[]
  count: number
  total: number
  add(item: Omit<CartItem, 'key'>): void
  setQty(key: string, qty: number): void
  remove(key: string): void
  clear(): void
}

const Ctx = createContext<CartApi | null>(null)

const keyOf = (i: Omit<CartItem, 'key' | 'qty'>) =>
  [i.menuId, i.variant?.id ?? '', i.side ?? '', i.options.map((o) => o.id).sort().join('+'), i.notes ?? ''].join('|')

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]') as CartItem[] } catch { return [] }
  })
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* nada */ } }, [items])

  const api = useMemo<CartApi>(() => ({
    items,
    count: items.reduce((a, i) => a + i.qty, 0),
    total: items.reduce((a, i) => a + i.qty * i.unitPrice, 0),
    add(item) {
      const key = keyOf(item)
      setItems((prev) => {
        const found = prev.find((p) => p.key === key)
        if (found) return prev.map((p) => (p.key === key ? { ...p, qty: p.qty + item.qty } : p))
        return [...prev, { ...item, key }]
      })
    },
    setQty(key, qty) { setItems((prev) => (qty <= 0 ? prev.filter((p) => p.key !== key) : prev.map((p) => (p.key === key ? { ...p, qty } : p)))) },
    remove(key) { setItems((prev) => prev.filter((p) => p.key !== key)) },
    clear() { setItems([]) },
  }), [items])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useCart fuera de CartProvider')
  return c
}
