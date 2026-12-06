-- Tidi0906 Supabase PostgreSQL Schema
-- Chạy script này trong Supabase Dashboard -> SQL Editor

create table if not exists public.trips (
  id text primary key,
  data jsonb not null,
  sort_order bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id text primary key,
  data jsonb not null,
  sort_order bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists trips_sort_order_idx on public.trips (sort_order asc, created_at desc);
create index if not exists reviews_sort_order_idx on public.reviews (sort_order asc, created_at desc);

-- Bật Row Level Security (RLS) và KHÔNG tạo policy cho anon/authenticated.
-- Trình duyệt không thể truy cập trực tiếp database; mọi thao tác chỉ đi qua Next.js Route Handlers ở phía server.
alter table public.trips enable row level security;
alter table public.reviews enable row level security;

-- Cấp quyền cho role server (service_role) thao tác trên 2 bảng này
grant usage on schema public to service_role;
grant all on table public.trips to service_role;
grant all on table public.reviews to service_role;

-- Hàm RPC reset dữ liệu mẫu trong 1 transaction duy nhất
create or replace function public.reset_demo_data(p_trips jsonb, p_reviews jsonb)
returns void
language plpgsql
security definer
as $$
begin
  delete from public.trips;
  delete from public.reviews;

  insert into public.trips (id, data, sort_order)
  select
    item->>'id',
    item->'data',
    coalesce((item->>'sort_order')::bigint, 0)
  from jsonb_array_elements(p_trips) as item;

  insert into public.reviews (id, data, sort_order)
  select
    item->>'id',
    item->'data',
    coalesce((item->>'sort_order')::bigint, 0)
  from jsonb_array_elements(p_reviews) as item;
end;
$$;

revoke all on function public.reset_demo_data(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.reset_demo_data(jsonb, jsonb) to service_role;
