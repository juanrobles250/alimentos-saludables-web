// Tipos compartidos por toda la plataforma.
// Si sumás un módulo nuevo (clientes, stock...), agregá acá sus tipos.

export type MenuStatus = 'active' | 'hidden' | 'archived'

export interface PriceOption {
  id: string
  name: string
  price: number
}

export interface Menu {
  id: string
  name: string
  description: string
  ingredients: string[]
  price: number
  /** Variantes excluyentes (Clásica / Gratinada / Napolitana). Si hay, reemplazan a `price`. */
  variants: PriceOption[]
  /** Extras tildables (Masa integral, Doble queso...). `price` es lo que suma. */
  options: PriceOption[]
  hasSide: boolean
  photoUrl: string | null
  thumbUrl: string | null
  categoryId: string | null
  tagIds: string[]
  status: MenuStatus
  sort: number
  /** Minutos que tarda en prepararse (solo para el panel; la tienda no lo muestra). Vacío = 30. 14-orden-de-cocina.sql */
  prepMinutes?: number | null
}

export interface Category {
  id: string
  name: string
  sort: number
}

export type TagIcon = 'hoja' | 'trigo' | 'sin-tacc' | 'estrella' | 'copo' | 'nuevo' | 'sol' | 'corazon' | 'fuego' | 'olla'
  | 'sin-lactosa' | 'sin-azucar' | 'pescado' | 'pollo' | 'proteico' | 'manzana'

export interface Tag {
  id: string
  name: string
  color: string
  icon: TagIcon
  showFilter: boolean
  sort: number
}

export interface Side {
  id: string
  name: string
  /** Costo extra de la guarnición (0 = incluida en el precio del plato) */
  price: number
  active: boolean
  sort: number
}

export interface SpecialOrder {
  enabled: boolean
  title: string
  description: string
  placeholder: string
}

export interface TimeWindow {
  enabled: boolean
  start: string // "HH:MM"
  end: string
  /** Minutos entre opciones de horario que ve el cliente */
  step: number
}

export interface PaymentMethod {
  id: string
  name: string
  /** Texto que se agrega al mensaje si el cliente elige este pago (ej. alias) */
  details: string
}

export interface Settings {
  businessName: string
  whatsapp: string // solo dígitos con código de país, ej 5493863576865
  /** Interruptor manual: si está apagado, la tienda no toma pedidos */
  ordersEnabled: boolean
  /** Días que se toman pedidos: 0 = domingo ... 6 = sábado */
  days: number[]
  ordersOpen: string // hora desde que se toman pedidos
  kitchenClose: string // hora de cierre de cocina (último pedido)
  delivery: TimeWindow
  pickup: TimeWindow
  /** Aviso de "horario con mucha demanda": desde cuántos pedidos (por defecto 3) */
  slotLimit?: number
  /** Minutos antes y después de la hora elegida que cuentan como "la misma hora" (por defecto 15) */
  slotWindow?: number
  /** "Lo antes posible": minutos después de recibido el pedido (por defecto 40) */
  asapMinutes?: number
  deliveryNote: string
  pickupAddress: string
  paymentMethods: PaymentMethod[]
  /** Hasta 3 ids de menús destacados del día, en orden */
  featured: string[]
  greeting: string
  closedMessage: string
  /** Aviso de que el precio es un subtotal y se confirma por WhatsApp */
  priceNote: string
  /** Tarjeta "Pedido especial": el cliente escribe lo que quiere */
  special: SpecialOrder
  /** Nombres de quienes usan el panel, para mostrar quién cargó cada movimiento */
  panelUsers?: { email: string; name: string }[]
  /** Mensajes de WhatsApp con el menú del día (Menú para redes → Mensaje de WhatsApp) */
  waTemplates?: import('./waMenu').WaTemplate[]
  /** Platos elegidos para el mensaje del día, en orden */
  waMenuIds?: string[]
  timezone: string
}

export interface Order {
  id?: string
  code: string
  customerName: string
  fulfillment: 'delivery' | 'pickup'
  address?: string
  timeSlot?: string
  payment?: string
  notes?: string
  items: CartItem[]
  total: number
  createdAt?: string
  /** pending: llegó · confirmed: se concretó (cuenta como venta) · cancelled: no se concretó */
  status?: 'pending' | 'confirmed' | 'cancelled'
  finalTotal?: number | null
}

export interface CartItem {
  key: string
  menuId: string
  name: string
  variant?: PriceOption
  side?: string
  /** Costo extra de la guarnición elegida, ya incluido en unitPrice */
  sidePrice?: number
  /** Pedido especial escrito por el cliente: precio a confirmar */
  special?: boolean
  options: PriceOption[]
  notes?: string
  qty: number
  unitPrice: number
}

export interface Catalog {
  menus: Menu[]
  categories: Category[]
  tags: Tag[]
  sides: Side[]
  settings: Settings
}
