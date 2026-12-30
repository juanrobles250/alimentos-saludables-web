-- ============================================================
-- Clientes con etiquetas y pedidos web que pasan a Encargos · Alimentos Saludables
-- Pegar en Supabase → SQL Editor → Run. Se puede volver a correr sin perder datos.
-- Requiere haber corrido antes 06-encargos.sql.
-- ============================================================
alter table public.customers add column if not exists tags text[] not null default '{}';
create index if not exists customers_tags_idx on public.customers using gin (tags);

-- Pedido web confirmado → encargo (queda en Encargos hasta que se cobra)
alter table public.encargos add column if not exists order_id uuid references public.orders(id) on delete set null;
create index if not exists encargos_order_idx on public.encargos(order_id);

-- El secretario ve los cobros de encargos de cualquier día (solo ver), así sabe bien quién debe.
-- Los demás movimientos los sigue viendo solo del día.
drop policy if exists "encargo cobros read" on public.fin_movements;
create policy "encargo cobros read" on public.fin_movements for select to authenticated
  using (public.is_admin() and encargo_id is not null);

-- Solo para los clientes DE PRUEBA (id 'deadbeef-…'): les pone etiquetas de ejemplo.
-- No toca clientes reales.
update public.customers set tags = array['Tribunales']        where id = 'deadbeef-0e0c-4000-8000-000000000036';
update public.customers set tags = array['Hospital']          where id = 'deadbeef-0e0c-4000-8000-000000000001';
update public.customers set tags = array['Ingenio']           where id = 'deadbeef-0e0c-4000-8000-000000000193';
update public.customers set tags = array['Hospital', 'Celíacos'] where id = 'deadbeef-0e0c-4000-8000-000000000104';
update public.customers set tags = array['Centro']            where id in ('deadbeef-0e0c-4000-8000-000000000089', 'deadbeef-0e0c-4000-8000-0000000000b4', 'deadbeef-0e0c-4000-8000-000000000139');
update public.customers set tags = array['Gimnasios']         where id = 'deadbeef-0e0c-4000-8000-00000000014d';
update public.customers set tags = array['Ingenio']           where id = 'deadbeef-0e0c-4000-8000-000000000174';
