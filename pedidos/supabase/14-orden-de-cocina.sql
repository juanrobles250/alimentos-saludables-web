-- ============================================================
-- Orden de cocina y tiempo de preparación · Alimentos Saludables
-- Pegar en Supabase → SQL Editor → Run. Se puede volver a correr sin perder datos.
-- Requiere haber corrido antes 06-encargos.sql.
-- ============================================================

-- Cuántos minutos tarda en prepararse cada plato. Vacío = 30 minutos.
-- Solo lo usa el panel (para ordenar la cocina): la tienda no lo muestra.
alter table public.menus add column if not exists prep_minutes integer;

-- Lugar de cada pedido en la fila de cocina (se cambia con las flechas ↑ ↓).
-- Vacío = el panel lo ubica solo según la hora en que hay que empezarlo.
alter table public.encargos add column if not exists cook_position integer;
