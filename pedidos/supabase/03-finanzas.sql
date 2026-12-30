-- ============================================================
-- Módulo de Finanzas · Alimentos Saludables
-- Pegar en Supabase → SQL Editor → Run. Se puede volver a correr sin perder datos.
-- ============================================================

-- ---------- Roles de administradores ----------
-- owner: ve todo (resúmenes, caja, proveedores, ganancias)
-- staff: carga movimientos y ve solo los del día
alter table public.admins add column if not exists role text not null default 'owner';
do $$ begin
  alter table public.admins add constraint admins_role_chk check (role in ('owner', 'staff'));
exception when duplicate_object then null; end $$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins
                 where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and role = 'owner')
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) limit 1
$$;

-- Fecha de hoy en Tucumán (la usa la regla "staff ve solo el día")
create or replace function public.fin_today() returns date
language sql stable as $$ select (now() at time zone 'America/Argentina/Tucuman')::date $$;

grant execute on function public.is_owner(), public.my_role(), public.fin_today() to authenticated;

-- ---------- Cajas: efectivo, banco, Mercado Pago ----------
create table if not exists public.fin_accounts (
  id              text primary key,
  name            text not null,
  commission_pct  numeric(6,3) not null default 0,   -- % que se descuenta solo en cada venta
  sort            int not null default 0,
  active          boolean not null default true
);
insert into public.fin_accounts (id, name, sort) values
  ('efectivo', 'Efectivo', 1), ('banco', 'Banco', 2), ('mp', 'Mercado Pago', 3)
on conflict (id) do nothing;

-- ---------- Categorías de gastos ----------
create table if not exists public.fin_categories (
  id      uuid primary key default gen_random_uuid(),
  name    text not null unique,
  sort    int not null default 0,
  active  boolean not null default true
);
insert into public.fin_categories (name, sort) values
  ('Verdulería y frutas', 1), ('Carnes y pollo', 2), ('Almacén', 3), ('Lácteos y huevos', 4),
  ('Soja y legumbres', 5), ('Envases y descartables', 6), ('Gas', 7), ('Luz', 8), ('Agua', 9),
  ('Internet y teléfono', 10), ('Alquiler', 11), ('Sueldos y ayudantes', 12), ('Delivery', 13),
  ('Comisiones', 14), ('Mantenimiento y equipos', 15), ('Limpieza', 16), ('Publicidad', 17),
  ('Impuestos', 18), ('Otros', 19)
on conflict (name) do nothing;

-- ---------- Personal ----------
create table if not exists public.fin_people (
  id      uuid primary key default gen_random_uuid(),
  name    text not null,
  role    text not null default '',
  active  boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Proveedores ----------
create table if not exists public.fin_suppliers (
  id      uuid primary key default gen_random_uuid(),
  name    text not null,
  phone   text not null default '',
  sells   text not null default '',
  active  boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Gastos fijos con recordatorio ----------
create table if not exists public.fin_fixed (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  category_id  uuid references public.fin_categories(id) on delete set null,
  amount       numeric(14,2) not null default 0,       -- monto aproximado (se puede cambiar al pagar)
  due_day      int not null default 10 check (due_day between 1 and 31),
  account_id   text references public.fin_accounts(id) on delete set null,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

-- ---------- Movimientos (todo lo que entra y sale) ----------
-- kind:
--   sale (venta) · expense (gasto) · staff_payment (pago a persona) · purchase (compra a proveedor)
--   supplier_payment (pago de deuda a proveedor) · commission (comisión automática)
--   withdrawal (retiro del dueño) · contribution (aporte) · transfer (pase entre cajas)
--   adjust_in / adjust_out (ajuste por diferencia en el cierre de caja)
create table if not exists public.fin_movements (
  id             uuid primary key default gen_random_uuid(),
  date           date not null default public.fin_today(),
  kind           text not null check (kind in ('sale','expense','staff_payment','purchase','supplier_payment','commission','withdrawal','contribution','transfer','adjust_in','adjust_out')),
  amount         numeric(14,2) not null check (amount >= 0),
  account_id     text references public.fin_accounts(id) on delete set null,
  to_account_id  text references public.fin_accounts(id) on delete set null,
  category_id    uuid references public.fin_categories(id) on delete set null,
  person_id      uuid references public.fin_people(id) on delete set null,
  supplier_id    uuid references public.fin_suppliers(id) on delete set null,
  order_id       uuid references public.orders(id) on delete set null,
  fixed_id       uuid references public.fin_fixed(id) on delete set null,
  period         text,                                   -- 'AAAA-MM' para gastos fijos
  on_credit      boolean not null default false,         -- compra a pagar después
  parent_id      uuid references public.fin_movements(id) on delete cascade,  -- comisión de una venta
  items          jsonb,                                  -- platos de una venta detallada
  note           text not null default '',
  created_by     text default (auth.jwt() ->> 'email'),
  created_at     timestamptz not null default now()
);
create index if not exists fin_movements_date_idx on public.fin_movements(date);
create index if not exists fin_movements_supplier_idx on public.fin_movements(supplier_id);

-- ---------- Apertura y cierre de caja (efectivo) ----------
create table if not exists public.fin_cash_days (
  date        date primary key,
  opening     numeric(14,2),
  opened_by   text,
  counted     numeric(14,2),
  expected    numeric(14,2),
  difference  numeric(14,2),
  closed_by   text,
  closed_at   timestamptz,
  note        text not null default ''
);

-- ---------- Pedidos web: estado de la venta ----------
alter table public.orders add column if not exists status text not null default 'pending';
alter table public.orders add column if not exists final_total numeric(12,2);
alter table public.orders add column if not exists confirmed_at timestamptz;
drop policy if exists "admin update" on public.orders;
create policy "admin update" on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant update on public.orders to authenticated;

-- ============================================================
-- Seguridad
-- ============================================================
alter table public.fin_accounts   enable row level security;
alter table public.fin_categories enable row level security;
alter table public.fin_people     enable row level security;
alter table public.fin_suppliers  enable row level security;
alter table public.fin_fixed      enable row level security;
alter table public.fin_movements  enable row level security;
alter table public.fin_cash_days  enable row level security;

-- Listas (cajas, categorías, personal, proveedores, fijos): las ve cualquier admin, las edita el dueño
do $$
declare t text;
begin
  foreach t in array array['fin_accounts','fin_categories','fin_people','fin_suppliers','fin_fixed'] loop
    execute format('drop policy if exists "fin read" on public.%I', t);
    execute format('create policy "fin read" on public.%I for select to authenticated using (public.is_admin())', t);
    execute format('drop policy if exists "fin owner write" on public.%I', t);
    execute format('create policy "fin owner write" on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;

-- Movimientos y caja diaria: el dueño todo; el staff solo el día de hoy
do $$
declare t text;
begin
  foreach t in array array['fin_movements','fin_cash_days'] loop
    execute format('drop policy if exists "fin day" on public.%I', t);
    execute format('create policy "fin day" on public.%I for all to authenticated
      using (public.is_owner() or (public.is_admin() and date = public.fin_today()))
      with check (public.is_owner() or (public.is_admin() and date = public.fin_today()))', t);
  end loop;
end $$;

revoke all on public.fin_accounts, public.fin_categories, public.fin_people, public.fin_suppliers,
              public.fin_fixed, public.fin_movements, public.fin_cash_days from anon;
grant select, insert, update, delete on public.fin_accounts, public.fin_categories, public.fin_people,
      public.fin_suppliers, public.fin_fixed, public.fin_movements, public.fin_cash_days to authenticated;

-- ============================================================
-- Para sumar a la persona que solo carga (ve el día):
--   insert into public.admins (email, role) values ('correo@ejemplo.com', 'staff')
--   on conflict (email) do update set role = 'staff';
-- ============================================================
