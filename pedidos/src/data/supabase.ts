// Fuente de datos real: Supabase (plan gratuito).
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { FinTable, Role } from '../lib/finance'
import type { Catalog, Category, Settings, Side } from '../lib/types'
import { seedCatalog } from './seed'
import { newId, type DataSource } from './source'

import { fromMenu, fromTag, toMenu, toOrder, toSettings, toTag, type Row } from './mappers'

// Finanzas: columnas en snake_case en la base, camelCase en la web
const snake = (k: string) => k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase())
const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
const NUMERIC = new Set(['amount', 'commissionPct', 'opening', 'counted', 'expected', 'difference', 'total'])
const toDb = (o: object): Row => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [snake(k), v]))
const fromDb = (r: Row): Row => Object.fromEntries(Object.entries(r).map(([k, v]) => {
  const ck = camel(k)
  return [ck, NUMERIC.has(ck) && v != null ? Number(v) : v]
}))
const DATED = new Set<FinTable>(['fin_movements', 'fin_cash_days'])

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}
const rows = (res: { data: unknown; error: { message: string } | null }): Row[] => (check(res) as Row[] | null) ?? []

export function createSupabaseSource(url: string, key: string): DataSource {
  const sb: SupabaseClient = createClient(url, key, { auth: { persistSession: true } })

  async function load(admin: boolean): Promise<Catalog> {
    let mq = sb.from('menus').select('*').order('sort')
    if (!admin) mq = mq.eq('status', 'active')
    let sq = sb.from('sides').select('*').order('sort')
    if (!admin) sq = sq.eq('active', true)
    const [menus, categories, tags, sides, settings] = await Promise.all([
      mq, sb.from('categories').select('*').order('sort'), sb.from('tags').select('*').order('sort'),
      sq, sb.from('settings').select('data').eq('id', 1).maybeSingle(),
    ])
    return {
      menus: rows(menus).map(toMenu),
      categories: rows(categories).map((r: Row) => ({ id: r.id as string, name: r.name as string, sort: Number(r.sort) })),
      tags: rows(tags).map(toTag),
      sides: rows(sides).map((r: Row) => ({ id: r.id as string, name: r.name as string, price: Number(r.price ?? 0), active: Boolean(r.active), sort: Number(r.sort) })),
      settings: toSettings(check(settings)?.data as Partial<Settings>),
    }
  }

  return {
    kind: 'supabase',
    loadPublic: () => load(false),
    subscribe(tables, onChange) {
      let live = false
      const ch = sb.channel(`panel-${Math.random().toString(36).slice(2)}`)
      for (const t of tables) ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => onChange(t))
      ch.subscribe((status) => { live = status === 'SUBSCRIBED' })
      return { stop: () => { void sb.removeChannel(ch) }, isLive: () => live }
    },
    loadAdmin: () => load(true),
    async saveMenu(menu) { return toMenu(check(await sb.from('menus').upsert(fromMenu(menu)).select().single()) as Row) },
    async deleteMenu(id) { check(await sb.from('menus').delete().eq('id', id)) },
    async saveCategory(cat: Category) { check(await sb.from('categories').upsert(cat)); return cat },
    async deleteCategory(id) { check(await sb.from('categories').delete().eq('id', id)) },
    async saveTag(tag) { check(await sb.from('tags').upsert(fromTag(tag))); return tag },
    async deleteTag(id) {
      check(await sb.from('tags').delete().eq('id', id))
      // sacar la etiqueta de los menús que la tenían
      const menus = check(await sb.from('menus').select('id, tag_ids').contains('tag_ids', [id])) as Row[]
      for (const m of menus) {
        check(await sb.from('menus').update({ tag_ids: (m.tag_ids as string[]).filter((t) => t !== id) }).eq('id', m.id as string))
      }
    },
    async saveSide(side: Side) { check(await sb.from('sides').upsert(side)); return side },
    async deleteSide(id) { check(await sb.from('sides').delete().eq('id', id)) },
    async saveSettings(settings) { check(await sb.from('settings').upsert({ id: 1, data: settings })); return settings },
    async uploadPhoto(file, name) {
      const path = `${new Date().getFullYear()}/${newId()}-${name}`
      check(await sb.storage.from('menu-photos').upload(path, file, { contentType: file.type || 'image/webp', cacheControl: '31536000', upsert: false }))
      return sb.storage.from('menu-photos').getPublicUrl(path).data.publicUrl
    },
    async nextOrderCode() {
      const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))
      const res = await Promise.race([sb.rpc('next_order_code'), timeout])
      return check(res) as string
    },
    async createOrder(o) {
      check(await sb.from('orders').insert({
        code: o.code, customer_name: o.customerName, fulfillment: o.fulfillment, address: o.address ?? null,
        time_slot: o.timeSlot ?? null, payment: o.payment ?? null, notes: o.notes ?? null, items: o.items, total: o.total,
      }))
    },
    async slotLoad(date, time, step) {
      const { data, error } = await sb.rpc('slot_count', { p_date: date, p_time: time, p_step: step })
      return error ? null : Number(data)
    },
    async listOrders(limit = 100) {
      return (check(await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(limit)) as Row[]).map(toOrder)
    },
    async deleteOrder(id) { check(await sb.from('orders').delete().eq('id', id)) },
    async updateOrder(id, patch) {
      const row: Row = {}
      if (patch.status) { row.status = patch.status; row.confirmed_at = patch.status === 'confirmed' ? new Date().toISOString() : null }
      if (patch.finalTotal !== undefined) row.final_total = patch.finalTotal
      check(await sb.from('orders').update(row).eq('id', id))
    },
    async myEmail() { return (await sb.auth.getSession()).data.session?.user.email?.toLowerCase() ?? null },
    async myRole(): Promise<Role> {
      const { data, error } = await sb.rpc('my_role')
      if (error) return 'owner' // todavía no se corrió 03-finanzas.sql: se comporta como antes
      return data === 'staff' ? 'staff' : 'owner'
    },
    async finList<T>(table: FinTable, range?: { from?: string; to?: string }) {
      let q = sb.from(table).select('*')
      if (DATED.has(table)) {
        if (range?.from) q = q.gte('date', range.from)
        if (range?.to) q = q.lte('date', range.to)
        q = q.order('date', { ascending: false })
      }
      if (table === 'fin_movements') q = q.order('created_at', { ascending: false }).limit(20000)
      return rows(await q).map(fromDb) as T[]
    },
    async finSave<T extends object>(table: FinTable, row: T) {
      return fromDb(check(await sb.from(table).upsert(toDb(row)).select().single()) as Row) as T
    },
    async finDelete(table, key) {
      check(await sb.from(table).delete().eq(table === 'fin_cash_days' ? 'date' : 'id', key))
    },
    async importSeed() {
      const seed = seedCatalog()
      const map = new Map<string, string>()
      const id = (old: string) => { if (!map.has(old)) map.set(old, newId()); return map.get(old)! }
      check(await sb.from('categories').insert(seed.categories.map((c) => ({ ...c, id: id(c.id) }))))
      check(await sb.from('tags').insert(seed.tags.map((t) => fromTag({ ...t, id: id(t.id) }))))
      check(await sb.from('sides').insert(seed.sides.map((s) => ({ ...s, id: id(s.id) }))))
      check(await sb.from('menus').insert(seed.menus.map((m) => fromMenu({
        ...m, id: id(m.id), categoryId: m.categoryId ? id(m.categoryId) : null, tagIds: m.tagIds.map(id),
      }))))
      const current = await load(true)
      const featured = seed.settings.featured.map(id)
      check(await sb.from('settings').upsert({ id: 1, data: { ...current.settings, featured } }))
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password })
      if (!error) return
      const code = (error as { code?: string }).code
      if (code === 'email_not_confirmed') throw new Error('Ese usuario no está confirmado. En Supabase → Users, confirmalo o crealo de nuevo con "Auto confirm user" tildado.')
      if (code === 'invalid_credentials') throw new Error('El correo o la contraseña no coinciden. Tocá "Mostrar" para revisar la contraseña y fijate que no haya espacios de más.')
      if (code === 'over_request_rate_limit' || error.status === 429) throw new Error('Hubo muchos intentos seguidos. Esperá un par de minutos y probá de nuevo.')
      throw new Error(error.message || 'No se pudo entrar. Probá de nuevo.')
    },
    async signOut() { await sb.auth.signOut() },
    async isSignedIn() { return Boolean((await sb.auth.getSession()).data.session) },
  }
}
