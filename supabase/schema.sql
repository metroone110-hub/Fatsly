-- FATSLY E-Commerce Database Schema (PostgreSQL / Supabase)
-- Exécuter dans Supabase SQL Editor

create extension if not exists "uuid-ossp";

-- 1. PROFILES UTILISATEURS
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique not null,
  full_name text,
  phone text,
  zodiac_sign text,
  role text default 'customer' check (role in ('customer', 'admin')),
  notify_drops boolean default true,
  notify_orders boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. PRODUITS (Collection Zodiaque + Accessoires)
create table if not exists public.products (
  id text primary key,
  slug text unique not null,
  name_fr text not null,
  name_en text not null,
  category text not null check (category in ('t-shirts', 'manches-longues', 'sweats', 'pantalons', 'casquettes', 'accessoires')),
  gender text not null check (gender in ('homme', 'femme', 'unisexe')),
  sign_slug text,
  sign_number text,
  price_fcfa integer not null,
  description_fr text not null,
  description_en text not null,
  fabric_care_fr text not null,
  fabric_care_en text not null,
  colors jsonb not null default '[]'::jsonb,
  images jsonb not null default '[]'::jsonb,
  available boolean not null default false,
  size_stock jsonb not null default '{}'::jsonb,
  featured boolean default false,
  is_new boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. ADRESSES DE LIVRAISON
create table if not exists public.addresses (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  label text not null,
  full_name text not null,
  phone text not null,
  city text not null,
  commune text,
  street text not null,
  country text default 'Côte d''Ivoire',
  is_default boolean default false,
  created_at timestamptz default now()
);

-- 4. COMMANDES
create table if not exists public.orders (
  id text primary key,
  user_id uuid references public.profiles(id) on delete set null,
  customer_email text not null,
  customer_name text not null,
  customer_phone text not null,
  shipping_address jsonb not null,
  items jsonb not null,
  subtotal_fcfa integer not null,
  discount_fcfa integer default 0,
  shipping_fcfa integer not null,
  total_fcfa integer not null,
  promo_code text,
  payment_method text not null check (payment_method in ('mobile_money', 'stripe', 'cod')),
  payment_provider text,
  payment_status text default 'pending' check (payment_status in ('pending', 'paid', 'failed')),
  status text default 'en_attente' check (status in ('en_attente', 'payee', 'expediee', 'livree', 'annulee')),
  tracking_code text unique not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 5. LISTE "ME PRÉVENIR QUAND DISPONIBLE"
create table if not exists public.restock_alerts (
  id uuid default uuid_generate_v4() primary key,
  product_id text references public.products(id) on delete cascade,
  size text,
  email text not null,
  notified boolean default false,
  created_at timestamptz default now()
);

-- 6. CODES PROMO
create table if not exists public.promo_codes (
  code text primary key,
  discount_percent integer not null check (discount_percent between 1 and 90),
  active boolean default true,
  uses_count integer default 0,
  created_at timestamptz default now()
);

-- 7. PARAMÈTRES SITE (Bannière d'annonce)
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now()
);

-- 8. NEWSLETTER & AVIS CLIENTS
create table if not exists public.newsletter_subscribers (
  id uuid default uuid_generate_v4() primary key,
  email text unique not null,
  created_at timestamptz default now()
);

create table if not exists public.product_reviews (
  id uuid default uuid_generate_v4() primary key,
  product_id text references public.products(id) on delete cascade,
  author_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  verified boolean default true,
  created_at timestamptz default now()
);

-- ROW LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.addresses enable row level security;
alter table public.orders enable row level security;
alter table public.restock_alerts enable row level security;
alter table public.promo_codes enable row level security;
alter table public.site_settings enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.product_reviews enable row level security;

-- Public read access for catalog & settings
create policy "Public read products" on public.products for select using (true);
create policy "Public read settings" on public.site_settings for select using (true);
create policy "Public read reviews" on public.product_reviews for select using (true);

-- User-owned profile & addresses
create policy "Users view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users manage own addresses" on public.addresses for all using (auth.uid() = user_id);
create policy "Users view own orders" on public.orders for select using (auth.uid() = user_id);
create policy "Anyone can submit restock alert" on public.restock_alerts for insert with check (true);
create policy "Anyone can subscribe newsletter" on public.newsletter_subscribers for insert with check (true);
