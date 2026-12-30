// Conversión entre las filas de la base (snake_case) y los datos de la web.
// Sin la librería de Supabase: así la tienda puede usarlas sin cargarla.
import type { Menu, Order, Settings, Tag } from '../lib/types'
import { defaultSettings } from './seed'

export type Row = Record<string, unknown>

export const toMenu = (r: Row): Menu => ({
  id: r.id as string,
  name: r.name as string,
  description: (r.description as string) ?? '',
  ingredients: (r.ingredients as string[]) ?? [],
  price: Number(r.price ?? 0),
  variants: (r.variants as Menu['variants']) ?? [],
  options: (r.options as Menu['options']) ?? [],
  hasSide: Boolean(r.has_side),
  photoUrl: (r.photo_url as string) ?? null,
  thumbUrl: (r.thumb_url as string) ?? null,
  categoryId: (r.category_id as string) ?? null,
  tagIds: (r.tag_ids as string[]) ?? [],
  status: (r.status as Menu['status']) ?? 'active',
  sort: Number(r.sort ?? 0),
  // Solo si la base ya tiene la columna (14-orden-de-cocina.sql): así se sabe si se puede guardar
  ...('prep_minutes' in r ? { prepMinutes: r.prep_minutes == null ? null : Number(r.prep_minutes) } : {}),
})
export const fromMenu = (m: Menu): Row => ({
  id: m.id, name: m.name, description: m.description, ingredients: m.ingredients, price: m.price,
  variants: m.variants, options: m.options, has_side: m.hasSide, photo_url: m.photoUrl, thumb_url: m.thumbUrl,
  category_id: m.categoryId, tag_ids: m.tagIds, status: m.status, sort: m.sort,
  // No se manda si la base todavía no tiene la columna (falta correr 14-orden-de-cocina.sql)
  ...('prepMinutes' in m ? { prep_minutes: m.prepMinutes ?? null } : {}),
})
export const toTag = (r: Row): Tag => ({
  id: r.id as string, name: r.name as string, color: r.color as string, icon: r.icon as Tag['icon'],
  showFilter: Boolean(r.show_filter), sort: Number(r.sort ?? 0),
})
export const fromTag = (t: Tag): Row => ({ id: t.id, name: t.name, color: t.color, icon: t.icon, show_filter: t.showFilter, sort: t.sort })
export const toOrder = (r: Row): Order => ({
  id: r.id as string, code: r.code as string, customerName: r.customer_name as string,
  fulfillment: r.fulfillment as Order['fulfillment'], address: (r.address as string) ?? undefined,
  timeSlot: (r.time_slot as string) ?? undefined, payment: (r.payment as string) ?? undefined,
  notes: (r.notes as string) ?? undefined, items: r.items as Order['items'], total: Number(r.total),
  createdAt: r.created_at as string,
  status: (r.status as Order['status']) ?? 'pending',
  finalTotal: r.final_total == null ? null : Number(r.final_total),
})

/** Configuración guardada + valores por defecto para lo que falte */
export const toSettings = (saved: Partial<Settings> | null | undefined): Settings => {
  const s = saved ?? {}
  return { ...defaultSettings, ...s, special: { ...defaultSettings.special, ...(s.special ?? {}) } }
}
