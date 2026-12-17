-- SYNAPSE: reklama birjasi, media-kit va rasm orqasidagi avatar
-- Supabase → SQL Editor → New query → hammasini qo'yib → Run. Qayta ishga tushirish xavfsiz.

-- 1) Profil: avatar sozlamasi (rasm orqasida) va media-kit (platforma, obunachi, narxlar)
alter table profiles add column if not exists avatar_cfg jsonb;
alter table profiles add column if not exists mediakit jsonb;

-- 2) Brend kampaniyalari
create table if not exists campaigns (
  id bigserial primary key,
  user_id bigint not null,
  username text,
  brand text,
  title text not null check (char_length(title) between 5 and 90),
  platforms text[] not null default '{}',
  format text not null default 'post',
  budget bigint not null default 0,
  deadline date,
  niche text,
  requirements text not null default '',
  status text not null default 'open' check (status in ('open', 'closed')),
  apps int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists campaigns_open_idx on campaigns (status, created_at desc);
create index if not exists campaigns_user_idx on campaigns (user_id, created_at desc);
alter table campaigns enable row level security;

-- 3) Blogerlar arizalari (bitta kampaniyaga bitta ariza)
create table if not exists campaign_apps (
  id bigserial primary key,
  campaign_id bigint not null references campaigns(id) on delete cascade,
  user_id bigint not null,
  username text,
  name text,
  price bigint not null default 0,
  message text not null default '',
  status text not null default 'new' check (status in ('new', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  unique (campaign_id, user_id)
);
create index if not exists campaign_apps_user_idx on campaign_apps (user_id);
alter table campaign_apps enable row level security;
