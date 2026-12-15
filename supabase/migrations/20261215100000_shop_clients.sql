-- Client records owned by a shop. Two uses:
--   user_id is null: someone without a trujas account, created by the barber (phone bookings).
--   user_id is set:  the shop's private notes about a client who books with their own account.
--                    Name and phone then come from the account, never from here.
-- Additive: existing appointments and booking flows are unchanged.

create table if not exists public.shop_clients (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shop_clients_contact_check check (
    user_id is not null
    or (length(btrim(coalesce(full_name, ''))) > 0 and length(btrim(coalesce(phone, ''))) > 0)
  ),
  constraint shop_clients_shop_user_key unique (shop_id, user_id)
);

-- Not unique on purpose: families often share one phone.
create index if not exists shop_clients_shop_phone_idx on public.shop_clients(shop_id, phone);

-- Personal data entered by the shop: only the server, after checking shop membership.
alter table public.shop_clients enable row level security;
revoke all on table public.shop_clients from public, anon, authenticated;
grant select, insert, update, delete on table public.shop_clients to service_role;

alter table public.appointments
  add column if not exists shop_client_id uuid references public.shop_clients(id) on delete set null;

alter table public.appointments drop constraint if exists appointments_single_client_check;
alter table public.appointments
  add constraint appointments_single_client_check check (client_id is null or shop_client_id is null);

create index if not exists appointments_shop_client_idx
  on public.appointments(shop_client_id) where shop_client_id is not null;

notify pgrst, 'reload schema';
