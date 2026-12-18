-- SYNAPSE: profil statistikasi, asoschilar, Instagram tasdiqlash, bildirishnoma sozlamalari, haftalik dayjest
-- Supabase → SQL Editor → hammasini qo'yib → Run. Qayta ishga tushirish xavfsiz.

alter table profiles add column if not exists founder boolean not null default false;
alter table profiles add column if not exists ig_handle text;

-- Hozirgi birinchi 100 ta profil — «🌱 Asoschi» (0% komissiya 2027-04-01 gacha)
update profiles set founder = true
where user_id in (select user_id from profiles order by created_at asc limit 100) and founder = false;

create table if not exists profile_views (
  profile_id bigint not null,
  viewer bigint not null,
  day date not null,
  primary key (profile_id, viewer, day)
);
create index if not exists profile_views_day_idx on profile_views (profile_id, day desc);

create table if not exists notif_prefs (
  user_id bigint primary key,
  chat boolean not null default true,
  jobs boolean not null default true,
  digest boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists digest_runs (
  week text primary key,
  last_user_id bigint not null default 0,
  sent int not null default 0,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
