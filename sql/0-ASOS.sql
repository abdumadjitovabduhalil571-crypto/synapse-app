-- SYNAPSE 1.0 — ASOSIY JADVALLAR (0-qadam). Faqat YANGI, bo'sh Supabase uchun: avval shu fayl, keyin HAMMASI.sql, keyin V1-XAVFSIZLIK.sql.
-- Ishlab turgan bazada bu faylni ishga tushirmang (hammasi allaqachon bor).
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  user_id bigint not null,
  cat text not null check (cat in ('G‘oya sotuvi','Mobilograf','SMM')),
  role text not null check (role in ('Brend','SMM','Mobilograf')),
  title text not null check (char_length(title) between 1 and 120),
  description text not null check (char_length(description) between 1 and 1500),
  price text not null default 'Kelishiladi' check (char_length(price) <= 60),
  contact text not null check (contact ~ '^[A-Za-z0-9_]{4,32}$'),
  vip boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists posts_feed_idx on public.posts (vip desc, created_at desc);
create index if not exists posts_user_idx on public.posts (user_id, created_at desc);

alter table public.posts enable row level security;
revoke all on public.posts from anon, authenticated;
grant select, insert, delete on public.posts to service_role;
create table if not exists public.subs (
  user_id bigint primary key,
  plan text not null check (plan in ('middle','pro')),
  expires_at timestamptz not null,
  vip_left int not null default 0 check (vip_left >= 0)
);
create table if not exists public.payments (
  id bigint generated always as identity primary key,
  user_id bigint not null,
  username text,
  product text not null check (product in ('vip','middle','pro')),
  post_id bigint,
  method text not null check (method in ('stars','card')),
  amount int not null,
  charge_id text unique,
  ref text check (char_length(ref) <= 100),
  status text not null default 'pending' check (status in ('pending','paid','rejected','refunded')),
  created_at timestamptz not null default now()
);
create unique index if not exists payments_one_pending
  on public.payments (user_id, product, coalesce(post_id, 0)) where status = 'pending' and method = 'card';

alter table public.subs enable row level security;
alter table public.payments enable row level security;
revoke all on public.subs, public.payments from anon, authenticated;
grant select, insert, update, delete on public.subs, public.payments to service_role;
grant update on public.posts to service_role;

-- To'lovni bir marta va to'liq qo'llaydi
create or replace function public.apply_payment(p_id bigint) returns boolean language plpgsql as $$
declare p public.payments;
begin
  update public.payments set status = 'paid' where id = p_id and status = 'pending' returning * into p;
  if not found then return false; end if;
  if p.product = 'vip' then
    update public.posts set vip = true where id = p.post_id and user_id = p.user_id;
    if not found then raise exception 'post_topilmadi'; end if;
  else
    if p.product = 'middle' and exists (select 1 from public.subs where user_id = p.user_id and plan = 'pro' and expires_at > now()) then
      raise exception 'pro_faol';
    end if;
    insert into public.subs (user_id, plan, expires_at, vip_left)
    values (p.user_id, p.product, now() + interval '30 days', case when p.product = 'pro' then 3 else 0 end)
    on conflict (user_id) do update set
      plan = excluded.plan,
      expires_at = case when subs.plan = excluded.plan and subs.expires_at > now()
                        then subs.expires_at + interval '30 days' else excluded.expires_at end,
      vip_left = case when subs.plan = excluded.plan and subs.expires_at > now()
                      then subs.vip_left + excluded.vip_left else excluded.vip_left end;
  end if;
  return true;
end $$;

-- Pro tarifidagi bepul VIP
create or replace function public.use_vip(p_user bigint, p_post bigint) returns boolean language plpgsql as $$
begin
  update public.subs set vip_left = vip_left - 1
   where user_id = p_user and plan = 'pro' and expires_at > now() and vip_left > 0;
  if not found then return false; end if;
  update public.posts set vip = true where id = p_post and user_id = p_user and not vip;
  if not found then raise exception 'post_topilmadi'; end if;
  return true;
end $$;

-- Pul qaytarilganda xizmatni bekor qiladi
create or replace function public.refund_payment(p_id bigint) returns boolean language plpgsql as $$
declare p public.payments;
begin
  update public.payments set status = 'refunded' where id = p_id and status = 'paid' returning * into p;
  if not found then return false; end if;
  if p.product = 'vip' then
    update public.posts set vip = false where id = p.post_id;
  else
    update public.subs set expires_at = expires_at - interval '30 days',
      vip_left = greatest(0, vip_left - case when p.product = 'pro' then 3 else 0 end)
     where user_id = p.user_id and plan = p.product;
  end if;
  return true;
end $$;

revoke execute on function public.apply_payment(bigint), public.use_vip(bigint,bigint), public.refund_payment(bigint) from public, anon, authenticated;
grant execute on function public.apply_payment(bigint), public.use_vip(bigint,bigint), public.refund_payment(bigint) to service_role;
-- 1) E'lon kategoriyalari endi kengaygan: eski cheklovlarni yangilaymiz
alter table public.posts drop constraint if exists posts_cat_check;
alter table public.posts drop constraint if exists posts_role_check;
update public.posts set cat = 'Ssenarist' where cat = 'G‘oya sotuvi';
update public.posts set cat = 'SMM-menejer' where cat = 'SMM';
alter table public.posts add constraint posts_cat_check check (char_length(cat) between 1 and 40);
alter table public.posts add constraint posts_role_check check (role in ('Brend','Ijrochi','SMM','Mobilograf'));

-- 2) Profillar
create table if not exists public.profiles (
  user_id bigint primary key,
  kind text not null check (kind in ('specialist','face','artist')),
  name text not null check (char_length(name) between 2 and 60),
  username text not null check (username ~ '^[A-Za-z0-9_]{4,32}$'),
  city text check (char_length(city) <= 40),
  bio text not null check (char_length(bio) between 10 and 800),
  specialties text[] not null default '{}' check (cardinality(specialties) between 1 and 4),
  experience text check (char_length(experience) <= 60),
  price_from text check (char_length(price_from) <= 60),
  params text check (char_length(params) <= 120),
  links text check (char_length(links) <= 300),
  avatar_id bigint,
  verified boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_list_idx on public.profiles (kind, created_at desc) where not hidden;

-- 3) Rasmlar (kichik va katta variant)
create table if not exists public.images (
  id bigint generated always as identity primary key,
  user_id bigint not null,
  thumb text not null,
  "full" text not null,
  created_at timestamptz not null default now()
);

-- 4) Ishlar: portfolio, brend yuzi suratlari, sotiladigan rasmlar
create table if not exists public.works (
  id bigint generated always as identity primary key,
  user_id bigint not null,
  section text not null check (section in ('portfolio','photo','art')),
  title text not null check (char_length(title) between 1 and 80),
  description text check (char_length(description) <= 500),
  price text check (char_length(price) <= 40),
  style text check (char_length(style) <= 40),
  status text not null default 'active' check (status in ('active','sold')),
  image_id bigint not null,
  created_at timestamptz not null default now()
);
create index if not exists works_user_idx on public.works (user_id, created_at desc);
create index if not exists works_art_idx on public.works (section, status, created_at desc);

alter table public.profiles enable row level security;
alter table public.images enable row level security;
alter table public.works enable row level security;
revoke all on public.profiles, public.images, public.works from anon, authenticated;
grant select, insert, update, delete on public.profiles, public.images, public.works to service_role;

-- 5) Ishni rasmi bilan birga o'chirish
create or replace function public.remove_work(p_id bigint, p_user bigint, p_admin boolean) returns boolean language plpgsql as $$
declare img bigint;
begin
  delete from public.works where id = p_id and (p_admin or user_id = p_user) returning image_id into img;
  if not found then return false; end if;
  delete from public.images where id = img;
  return true;
end $$;

-- 6) Profilni hamma ishlari va rasmlari bilan o'chirish
create or replace function public.remove_profile(p_user bigint) returns void language plpgsql as $$
begin
  delete from public.images where id in (select image_id from public.works where user_id = p_user)
     or id in (select avatar_id from public.profiles where user_id = p_user and avatar_id is not null);
  delete from public.works where user_id = p_user;
  delete from public.profiles where user_id = p_user;
end $$;

revoke execute on function public.remove_work(bigint,bigint,boolean), public.remove_profile(bigint) from public, anon, authenticated;
grant execute on function public.remove_work(bigint,bigint,boolean), public.remove_profile(bigint) to service_role;

-- 5) E'lon tafsilotlari: joylashuv, ish formati, muddat
alter table public.posts add column if not exists city text check (char_length(city) <= 60);
alter table public.posts add column if not exists deadline text check (char_length(deadline) <= 60);
alter table public.posts add column if not exists format text check (format in ('Ofisda','Masofaviy','Aralash'));

-- Kodda ishlatiladigan, lekin oldin SQL fayllarda bo'lmagan jadvallar
alter table public.posts add column if not exists views int not null default 0;
alter table public.payments drop constraint if exists payments_product_check;
create table if not exists public.bot_users (user_id bigint primary key, chat_id bigint not null, username text, active boolean not null default true, created_at timestamptz not null default now());
create table if not exists public.news (id bigint generated always as identity primary key, text text not null, status text not null default 'draft', sent int not null default 0, failed int not null default 0, last_user_id bigint not null default 0, created_at timestamptz not null default now());
create table if not exists public.scen_access (user_id bigint primary key, charge_id text, method text, created_at timestamptz not null default now());
create or replace function public.inc_post_view(p_id bigint) returns void language sql as $$ update public.posts set views = coalesce(views, 0) + 1 where id = p_id $$;
