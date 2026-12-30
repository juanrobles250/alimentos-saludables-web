-- ============================================================
-- Alimentos Saludables · Plataforma de pedidos
-- Esquema de base de datos para Supabase (plan gratuito)
-- Pegar completo en Supabase → SQL Editor → Run.
-- Se puede volver a correr sin romper nada.
-- ============================================================

-- ---------- Categorías del catálogo ----------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  sort        int  not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------- Etiquetas (Sin TACC, Veggie, Nuevo, etc.) ----------
create table if not exists public.tags (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  color       text not null default '#2F6B1E',
  icon        text not null default 'hoja',        -- nombre de ícono interno de la web
  show_filter boolean not null default true,       -- aparece como filtro en la tienda
  sort        int  not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------- Guarniciones ----------
create table if not exists public.sides (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  price       numeric(12,2) not null default 0,   -- costo extra (0 = incluida)
  active      boolean not null default true,
  sort        int  not null default 0,
  created_at  timestamptz not null default now()
);

-- si la tabla ya existía de una versión anterior
alter table public.sides add column if not exists price numeric(12,2) not null default 0;

-- ---------- Menús / platos ----------
-- status: 'active' (se vende), 'hidden' (pausado, no se ve), 'archived' (dado de baja)
create table if not exists public.menus (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  description   text not null default '',
  ingredients   text[] not null default '{}',
  price         numeric(12,2) not null default 0,
  variants      jsonb not null default '[]',   -- [{id, name, price}]
  options       jsonb not null default '[]',   -- extras tildables [{id, name, price}]
  has_side      boolean not null default false, -- "con guarnición a elección"
  photo_url     text,
  thumb_url     text,
  category_id   uuid references public.categories(id) on delete set null,
  tag_ids       uuid[] not null default '{}',
  status        text not null default 'active' check (status in ('active','hidden','archived')),
  sort          int  not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists menus_status_idx on public.menus(status);

-- ---------- Configuración (una sola fila, id = 1) ----------
create table if not exists public.settings (
  id          int primary key default 1 check (id = 1),
  data        jsonb not null default '{}',
  updated_at  timestamptz not null default now()
);
insert into public.settings (id, data) values (1, '{}') on conflict (id) do nothing;

-- ---------- Pedidos (registro para módulos futuros: clientes, análisis) ----------
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  code          text not null,
  customer_name text not null,
  fulfillment   text not null,                -- 'delivery' | 'pickup'
  address       text,
  time_slot     text,
  payment       text,
  notes         text,
  items         jsonb not null,
  total         numeric(12,2) not null,
  created_at    timestamptz not null default now()
);

-- ---------- updated_at automático ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists menus_touch on public.menus;
create trigger menus_touch before update on public.menus for each row execute function public.touch_updated_at();
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();

-- ---------- Administradores ----------
-- Solo los correos de esta tabla pueden editar. Aunque alguien cree una cuenta,
-- si su correo no está acá no puede tocar nada.
create table if not exists public.admins (
  email text primary key
);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
$$;

-- ============================================================
-- Seguridad (Row Level Security)
-- Público: solo lee el catálogo y crea pedidos.
-- Admin (usuario logueado): puede todo.
-- ============================================================
alter table public.categories enable row level security;
alter table public.tags       enable row level security;
alter table public.sides      enable row level security;
alter table public.menus      enable row level security;
alter table public.settings   enable row level security;
alter table public.orders     enable row level security;

do $$
declare t text;
begin
  foreach t in array array['categories','tags','sides','settings'] loop
    execute format('drop policy if exists "public read" on public.%I', t);
    execute format('create policy "public read" on public.%I for select using (true)', t);
    execute format('drop policy if exists "admin all" on public.%I', t);
    execute format('create policy "admin all" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "public read active" on public.menus;
create policy "public read active" on public.menus for select using (status = 'active');
drop policy if exists "admin all" on public.menus;
create policy "admin all" on public.menus for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public insert" on public.orders;
create policy "public insert" on public.orders for insert to anon, authenticated with check (true);
drop policy if exists "admin read" on public.orders;
create policy "admin read" on public.orders for select to authenticated using (public.is_admin());
drop policy if exists "admin delete" on public.orders;
create policy "admin delete" on public.orders for delete to authenticated using (public.is_admin());

-- ============================================================
-- Permisos explícitos de la API (funciona aunque el proyecto tenga
-- desactivado "Automatically expose new tables"). La seguridad fina
-- la ponen las políticas RLS de arriba.
-- ============================================================
grant usage on schema public to anon, authenticated;
grant select on public.categories, public.tags, public.sides, public.menus, public.settings to anon, authenticated;
grant insert, update, delete on public.categories, public.tags, public.sides, public.menus, public.settings to authenticated;
grant insert on public.orders to anon, authenticated;
grant select, delete on public.orders to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
revoke all on public.admins from anon, authenticated;

-- ============================================================
-- Fotos: bucket público "menu-photos"
-- ============================================================
insert into storage.buckets (id, name, public) values ('menu-photos', 'menu-photos', true)
on conflict (id) do nothing;

drop policy if exists "photos public read" on storage.objects;
create policy "photos public read" on storage.objects for select using (bucket_id = 'menu-photos');
drop policy if exists "photos admin write" on storage.objects;
create policy "photos admin write" on storage.objects for insert to authenticated with check (bucket_id = 'menu-photos' and public.is_admin());
drop policy if exists "photos admin update" on storage.objects;
create policy "photos admin update" on storage.objects for update to authenticated using (bucket_id = 'menu-photos' and public.is_admin());
drop policy if exists "photos admin delete" on storage.objects;
create policy "photos admin delete" on storage.objects for delete to authenticated using (bucket_id = 'menu-photos' and public.is_admin());

-- ============================================================
-- ÚLTIMO PASO: poné acá el correo de la persona administradora
-- (el mismo con el que la creás en Authentication → Users) y corré esta línea.
-- ============================================================
-- insert into public.admins (email) values ('correo-del-admin@gmail.com') on conflict do nothing;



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
