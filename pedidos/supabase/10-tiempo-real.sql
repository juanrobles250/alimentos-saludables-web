-- ============================================================
-- Tiempo real: el panel se actualiza solo al instante cuando entra un pedido,
-- se carga un encargo, una venta, o se cambia el menú · Alimentos Saludables
-- Pegar en Supabase → SQL Editor → Run. Se puede volver a correr sin problema.
-- (Sin esto el panel igual se actualiza, pero consultando cada 5 segundos.)
-- Cada persona solo recibe avisos de lo que ya puede ver (se respetan los permisos).
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['orders', 'encargos', 'customers', 'fin_movements', 'fin_cash_days', 'settings', 'menus', 'categories', 'tags', 'sides'] loop
    if to_regclass('public.' || t) is not null
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Para ver qué tablas quedaron en tiempo real:
select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1;
