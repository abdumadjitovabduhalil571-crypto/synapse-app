-- SYNAPSE: kuchli bozor — paketlar, video portfolio, bandlik, javob tezligi, saqlangan qidiruv, taklif tizimi
-- Supabase → SQL Editor → hammasini qo'yib → Run. Qayta ishga tushirish xavfsiz.

alter table profiles add column if not exists packages jsonb;
alter table profiles add column if not exists videos jsonb;
alter table profiles add column if not exists busy text;
alter table profiles add column if not exists last_seen timestamptz;
alter table profiles add column if not exists resp_avg int not null default 0;
alter table profiles add column if not exists resp_n int not null default 0;
alter table profiles add column if not exists boost_until timestamptz;
alter table profiles add column if not exists alert_at timestamptz;

create table if not exists saved_searches (
  id bigserial primary key,
  user_id bigint not null,
  cat text, role text, city text, q text,
  created_at timestamptz not null default now()
);
create index if not exists saved_searches_user_idx on saved_searches (user_id);

create table if not exists referrals (
  user_id bigint primary key,      -- taklif qilingan odam
  ref_by bigint not null,          -- taklif qilgan odam
  rewarded boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists referrals_by_idx on referrals (ref_by);

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
