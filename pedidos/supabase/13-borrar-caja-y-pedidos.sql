-- ============================================================
-- BORRAR CAJA Y PEDIDOS de prueba, dejando los clientes · Alimentos Saludables
-- ⚠️ NO SE PUEDE DESHACER.
--
-- SE BORRA:  pedidos web · pedidos cargados (encargos) · cobros, ventas, gastos y retiros
--            · aperturas y cierres de caja · contador de números de pedido
-- SE QUEDA:  CLIENTES (con sus etiquetas y direcciones) · menús · categorías · etiquetas · guarniciones
--            · configuración · cajas (Efectivo, Banco, Mercado Pago) · rubros de gastos
--            · personal · proveedores · gastos fijos (sin sus pagos) · usuarios del panel
--
-- Pegar en Supabase → SQL Editor → Run.
-- ============================================================
begin;

do $$
declare t text;
begin
  -- En este orden, para respetar las relaciones entre tablas
  foreach t in array array['fin_movements', 'fin_cash_days', 'encargos', 'orders', 'order_counters'] loop
    if to_regclass('public.' || t) is not null then
      execute format('delete from public.%I', t);
    end if;
  end loop;
end $$;

commit;

-- Cómo quedó: lo borrado tiene que dar 0 y los clientes, los que cargaste
select 'clientes (quedan)' as que, count(*) from public.customers
union all select 'menús (quedan)', count(*) from public.menus
union all select 'pedidos web', count(*) from public.orders
union all select 'pedidos cargados', count(*) from public.encargos
union all select 'movimientos de caja', count(*) from public.fin_movements
union all select 'aperturas y cierres de caja', count(*) from public.fin_cash_days;
