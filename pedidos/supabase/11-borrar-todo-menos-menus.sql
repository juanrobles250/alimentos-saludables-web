-- ============================================================
-- BORRAR TODO lo cargado, dejando los menús y la configuración · Alimentos Saludables
-- ⚠️ NO SE PUEDE DESHACER. Antes de correrlo, conviene tener la copia de seguridad del día.
--
-- SE BORRA:  pedidos web · encargos · clientes · ventas, gastos y cobros · aperturas y cierres de caja
--            · personal · proveedores · gastos fijos · contador de números de pedido
-- SE QUEDA:  menús (platos y fotos) · categorías · etiquetas · guarniciones · configuración de la web
--            · cajas (Efectivo, Banco, Mercado Pago) · rubros de gastos · usuarios del panel
--
-- Pegar en Supabase → SQL Editor → Run.
-- ============================================================
begin;

do $$
declare t text;
begin
  -- En este orden, para respetar las relaciones entre tablas
  foreach t in array array['fin_movements', 'fin_cash_days', 'encargos', 'customers', 'orders', 'order_counters', 'fin_fixed', 'fin_people', 'fin_suppliers'] loop
    if to_regclass('public.' || t) is not null then
      execute format('delete from public.%I', t);
    end if;
  end loop;
end $$;

commit;

-- Cómo quedó (lo borrado tiene que dar 0; los menús, los que tenías)
select 'menús (quedan)' as que, count(*) from public.menus
union all select 'pedidos web', count(*) from public.orders
union all select 'encargos', count(*) from public.encargos
union all select 'clientes', count(*) from public.customers
union all select 'movimientos de finanzas', count(*) from public.fin_movements
union all select 'personal', count(*) from public.fin_people
union all select 'proveedores', count(*) from public.fin_suppliers
union all select 'gastos fijos', count(*) from public.fin_fixed;
