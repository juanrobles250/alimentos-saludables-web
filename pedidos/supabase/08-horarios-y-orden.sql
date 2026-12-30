-- ============================================================
-- Horario elegido por el cliente y orden de entregas · Alimentos Saludables
-- Pegar en Supabase → SQL Editor → Run. Se puede volver a correr sin perder datos.
-- Requiere haber corrido antes 06-encargos.sql y 07-clientes-y-pedidos.sql.
-- ============================================================

-- Orden de la lista de entregas (se arrastra como en Trello) y "hora fija" (no se mueve)
alter table public.encargos add column if not exists position integer;
alter table public.encargos add column if not exists fixed boolean not null default false;

-- Hora (HH:MM) que sale de un horario escrito: "12:20 h", "12:00 a 12:30 h", "lun 09/11 · 12:20 h"
create or replace function public.slot_time(slot text) returns time
language sql immutable as $$
  select case when slot ~ '\d{1,2}:\d{2}' then (substring(slot from '(\d{1,2}:\d{2})'))::time end
$$;

-- Día de un pedido web: el que eligió ("lun 09/11 · …") o, si no, el día en que se hizo
create or replace function public.order_day(slot text, created timestamptz) returns date
language plpgsql stable as $$
declare m text[]; d date; today date := (now() at time zone 'America/Argentina/Tucuman')::date;
begin
  m := regexp_match(coalesce(slot, ''), '(\d{2})/(\d{2}) ·');
  if m is null then return (created at time zone 'America/Argentina/Tucuman')::date; end if;
  d := make_date(extract(year from today)::int, m[2]::int, m[1]::int);
  if d < today - 30 then d := d + interval '1 year'; end if; -- diciembre → enero
  return d;
end $$;

-- Cuántos pedidos hay cerca de un horario (encargos del día + pedidos web sin confirmar).
-- La usa la tienda para avisar "horario con mucha demanda". Solo devuelve un número: no muestra datos de nadie.
create or replace function public.slot_load(p_date date, p_time text, p_window int default 15)
returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from (
    select public.slot_time(time_slot) as t from public.encargos
      where delivery_date = p_date and status <> 'cancelled'
    union all
    select public.slot_time(time_slot) from public.orders
      where status = 'pending' and public.order_day(time_slot, created_at) = p_date
  ) x
  where x.t is not null and abs(extract(epoch from (x.t - p_time::time))) <= p_window * 60
$$;
revoke all on function public.slot_load(date, text, int) from public;
grant execute on function public.slot_load(date, text, int) to anon, authenticated;

-- Cuántos pedidos hay en la misma franja (12:00–12:14, 12:15–12:29… según "Cada N minutos").
-- La usa la tienda para avisar "esa franja está completa". Solo devuelve un número.
create or replace function public.slot_count(p_date date, p_time text, p_step int default 15)
returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from (
    select public.slot_time(time_slot) as t from public.encargos
      where delivery_date = p_date and status <> 'cancelled'
    union all
    select public.slot_time(time_slot) from public.orders
      where status = 'pending' and public.order_day(time_slot, created_at) = p_date
  ) x
  where x.t is not null
    and floor(extract(epoch from x.t) / 60 / greatest(p_step, 1)) = floor(extract(epoch from p_time::time) / 60 / greatest(p_step, 1))
$$;
revoke all on function public.slot_count(date, text, int) from public;
grant execute on function public.slot_count(date, text, int) to anon, authenticated;
