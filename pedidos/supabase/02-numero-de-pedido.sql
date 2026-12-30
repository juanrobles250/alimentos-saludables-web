-- ============================================================
-- Número de pedido diario: AS-08/11/26-1, AS-08/11/26-2, ...
-- Pegar en Supabase → SQL Editor → Run. Se puede volver a correr.
-- ============================================================

-- Un contador por día (fecha de Tucumán)
create table if not exists public.order_counters (
  day  date primary key,
  n    int  not null default 0
);
alter table public.order_counters enable row level security;
revoke all on public.order_counters from anon, authenticated;

-- Devuelve el próximo código del día. Es atómico: dos pedidos al mismo
-- tiempo nunca reciben el mismo número.
create or replace function public.next_order_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'America/Argentina/Tucuman')::date;
  num   int;
begin
  insert into public.order_counters (day, n) values (today, 1)
  on conflict (day) do update set n = public.order_counters.n + 1
  returning n into num;
  return 'AS-' || to_char(today, 'DD/MM/YY') || '-' || num;
end $$;

grant execute on function public.next_order_code() to anon, authenticated;
