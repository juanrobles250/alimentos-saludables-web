-- ============================================================
-- Encargos (pedidos programados) y Clientes · Alimentos Saludables
-- Pegar en Supabase → SQL Editor → Run. Se puede volver a correr sin perder datos.
-- Requiere haber corrido antes 03-finanzas.sql.
-- ============================================================

-- ---------- Clientes ----------
create table if not exists public.customers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text not null default '',
  address     text not null default '',
  notes       text not null default '',
  created_at  timestamptz not null default now()
);

-- ---------- Encargos ----------
-- pay_mode: prepaid (pagado por adelantado) · pending (paga al recibir o después)
--           deposit (seña) · account (cuenta corriente)
-- status:   scheduled (programado) · delivered (entregado) · cancelled (cancelado)
create table if not exists public.encargos (
  id             uuid primary key default gen_random_uuid(),
  customer_id    uuid references public.customers(id) on delete set null,
  customer_name  text not null,
  phone          text not null default '',
  address        text not null default '',
  delivery_date  date not null,
  time_slot      text not null default '',
  fulfillment    text not null default 'delivery' check (fulfillment in ('delivery', 'pickup')),
  items          jsonb not null default '[]',
  total          numeric(12,2) not null default 0,
  notes          text not null default '',
  pay_mode       text not null default 'pending' check (pay_mode in ('prepaid', 'pending', 'deposit', 'account')),
  status         text not null default 'scheduled' check (status in ('scheduled', 'delivered', 'cancelled')),
  delivered_at   timestamptz,
  created_by     text default (auth.jwt() ->> 'email'),
  created_at     timestamptz not null default now()
);
create index if not exists encargos_date_idx on public.encargos(delivery_date);
create index if not exists encargos_customer_idx on public.encargos(customer_id);

-- Cada cobro de un encargo es una venta en Finanzas (el día que se paga)
alter table public.fin_movements add column if not exists encargo_id uuid references public.encargos(id) on delete set null;
create index if not exists fin_movements_encargo_idx on public.fin_movements(encargo_id);

-- ---------- Seguridad: solo administradores (dueño y secretario) ----------
alter table public.customers enable row level security;
alter table public.encargos  enable row level security;
do $$
declare t text;
begin
  foreach t in array array['customers', 'encargos'] loop
    execute format('drop policy if exists "admin all" on public.%I', t);
    execute format('create policy "admin all" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
revoke all on public.customers, public.encargos from anon;
grant select, insert, update, delete on public.customers, public.encargos to authenticated;
