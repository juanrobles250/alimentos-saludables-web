// Elige la fuente de datos según la configuración (.env).
// Sin VITE_SUPABASE_URL → modo demo en el navegador.
import { demoSource } from './demo'
import type { DataSource } from './source'
import { createSupabaseSource } from './supabase'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const db: DataSource = url && key ? createSupabaseSource(url, key) : demoSource
export type { DataSource } from './source'
export { newId } from './source'
