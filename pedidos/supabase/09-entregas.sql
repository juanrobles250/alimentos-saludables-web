-- ============================================================
-- Entregas: marcar cuándo un encargo sale de cocina para el delivery · Alimentos Saludables
-- Pegar en Supabase → SQL Editor → Run. Se puede volver a correr sin perder datos.
-- Requiere haber corrido antes 06-encargos.sql.
-- ============================================================
-- Vacío = está en cocina (sección Encargos del Inicio). Con fecha = pasó a Entregas (en camino / listo para retirar).
alter table public.encargos add column if not exists dispatched_at timestamptz;
