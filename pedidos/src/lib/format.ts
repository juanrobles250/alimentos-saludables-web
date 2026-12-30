const ars = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })

/** $9.000 */
export const money = (n: number) => `$${ars.format(Math.round(n))}`

/** Precio "desde" de un menú: el mínimo entre variantes, o el precio base */
export function menuPriceRange(m: { price: number; variants: { price: number }[] }) {
  if (!m.variants.length) return { min: m.price, max: m.price }
  const prices = m.variants.map((v) => v.price)
  return { min: Math.min(...prices), max: Math.max(...prices) }
}

export function priceLabel(m: { price: number; variants: { price: number }[] }) {
  const { min, max } = menuPriceRange(m)
  return min === max ? money(min) : `Desde ${money(min)}`
}

/** Texto legible sobre un color de fondo (blanco o tinta oscura) */
export function inkOn(hex: string) {
  const h = hex.replace('#', '')
  if (h.length < 6) return '#fff'
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return L > 0.45 ? '#1E2A16' : '#FFFFFF'
}

/** Solo dígitos, para links de WhatsApp */
export const digits = (s: string) => s.replace(/\D/g, '')
