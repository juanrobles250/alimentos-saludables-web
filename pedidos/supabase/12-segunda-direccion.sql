-- ============================================================
-- Clientes con una segunda dirección (trabajo, otra casa…) · Alimentos Saludables
-- Pegar en Supabase → SQL Editor → Run. Se puede volver a correr sin perder datos.
-- ============================================================
alter table public.customers add column if not exists address2 text not null default '';
