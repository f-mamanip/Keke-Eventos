create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  email text not null unique check (email = lower(email) and char_length(email) <= 120),
  password_hash text not null,
  role text not null default 'admin' check (role in ('admin', 'customer')),
  created_at timestamptz not null default now()
);

create table if not exists public.rental_items (
  id bigint generated always as identity primary key,
  name text not null unique check (char_length(name) between 2 and 120),
  category text not null check (category in (
    'limosinas-carruajes',
    'sillas-mobiliario',
    'toldos-estructuras',
    'animacion-eventos',
    'decoracion'
  )),
  price numeric(10, 2) not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  description text not null default '' check (char_length(description) <= 1000),
  image_url text check (image_url is null or char_length(image_url) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rentals (
  id bigint generated always as identity primary key,
  code text not null unique check (code ~ '^KE-[0-9]{4}-[A-Z0-9]{4,8}$'),
  status text not null default 'pendiente' check (status in (
    'pendiente',
    'confirmada',
    'en_curso',
    'completada',
    'cancelada'
  )),
  event_date date not null,
  start_time time not null,
  end_time time not null,
  notes text not null default '' check (char_length(notes) <= 500),
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  customer_email text not null check (customer_email = lower(customer_email) and char_length(customer_email) <= 120),
  customer_phone text not null check (char_length(customer_phone) between 7 and 20),
  customer_address text not null check (char_length(customer_address) between 5 and 160),
  total numeric(12, 2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  constraint rentals_time_order check (end_time > start_time)
);

create table if not exists public.rental_item_details (
  id bigint generated always as identity primary key,
  rental_id bigint not null references public.rentals (id) on delete cascade,
  item_id bigint not null references public.rental_items (id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  constraint rental_item_details_unique unique (rental_id, item_id)
);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  client_id text not null check (client_id ~ '^[A-Za-z0-9_-]{16,64}$'),
  client_name text not null check (char_length(client_name) between 2 and 60),
  sender text not null check (sender in ('client', 'admin')),
  body text not null check (char_length(body) between 1 and 1000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_rental_items_category on public.rental_items (category) where active;
create index if not exists idx_rentals_event_date_status on public.rentals (event_date, status);
create index if not exists idx_rentals_customer_email on public.rentals (customer_email);
create index if not exists idx_rentals_status_created on public.rentals (status, created_at desc);
create index if not exists idx_rental_details_rental on public.rental_item_details (rental_id);
create index if not exists idx_rental_details_item on public.rental_item_details (item_id);
create index if not exists idx_chat_client_created on public.chat_messages (client_id, created_at);
create index if not exists idx_chat_unread on public.chat_messages (client_id) where sender = 'client' and not is_read;

alter table public.users enable row level security;
alter table public.rental_items enable row level security;
alter table public.rentals enable row level security;
alter table public.rental_item_details enable row level security;
alter table public.chat_messages enable row level security;
