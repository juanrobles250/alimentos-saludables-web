// Contrato único de acceso a datos.
// La tienda y el panel usan solo estas funciones, así se puede cambiar
// de proveedor (Supabase, demo local, otro) sin tocar las pantallas.
import type { FinTable, Role } from '../lib/finance'
import type { Catalog, Category, Menu, Order, Settings, Side, Tag } from '../lib/types'

/** Suscripción a cambios en la base (tiempo real) */
export interface LiveSub { stop(): void; isLive(): boolean }

export interface DataSource {
  /** Avisa cuando cambia algo en esas tablas (si la base lo permite). Si no, isLive() da false y se consulta cada tanto. */
  subscribe?(tables: string[], onChange: (table: string) => void): LiveSub
  /** 'supabase' en producción, 'demo' cuando no hay base configurada */
  kind: 'supabase' | 'demo'
  /** Catálogo público: solo menús activos */
  loadPublic(): Promise<Catalog>
  /** Catálogo completo para el panel: incluye pausados y dados de baja */
  loadAdmin(): Promise<Catalog>

  saveMenu(menu: Menu): Promise<Menu>
  deleteMenu(id: string): Promise<void>
  saveCategory(cat: Category): Promise<Category>
  deleteCategory(id: string): Promise<void>
  saveTag(tag: Tag): Promise<Tag>
  deleteTag(id: string): Promise<void>
  saveSide(side: Side): Promise<Side>
  deleteSide(id: string): Promise<void>
  saveSettings(settings: Settings): Promise<Settings>

  /** Sube una foto ya comprimida y devuelve su URL pública */
  uploadPhoto(file: Blob, name: string): Promise<string>

  /** Próximo código de pedido del día: AS-dd/mm/aa-N (correlativo, sin repetirse) */
  nextOrderCode(timezone: string): Promise<string>
  createOrder(order: Order): Promise<void>
  listOrders(limit?: number): Promise<Order[]>
  /** Cuántos pedidos hay en la misma franja de `step` minutos ese día (encargos + pedidos web sin confirmar). null si no se puede saber. */
  slotLoad(date: string, time: string, step: number): Promise<number | null>
  deleteOrder(id: string): Promise<void>
  updateOrder(id: string, patch: Partial<Pick<Order, 'status' | 'finalTotal'>>): Promise<void>

  // ---------- Finanzas (operaciones genéricas por tabla) ----------
  /** Rol del admin conectado: owner ve todo, staff solo el día */
  myRole(): Promise<Role>
  /** Correo del admin conectado (para saber quién carga cada movimiento) */
  myEmail(): Promise<string | null>
  /** Lista una tabla de finanzas; en movimientos y caja diaria se puede filtrar por fechas (AAAA-MM-DD) */
  finList<T>(table: FinTable, range?: { from?: string; to?: string }): Promise<T[]>
  finSave<T extends object>(table: FinTable, row: T): Promise<T>
  finDelete(table: FinTable, key: string): Promise<void>

  /** Carga el menú de ejemplo (solo si la base está vacía o el admin lo pide) */
  importSeed(): Promise<void>

  // Sesión del administrador
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  isSignedIn(): Promise<boolean>
}

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
