-- SYNAPSE: Click to'lovi, voronka, profil moderatsiyasi, bazadagi spam cheklovi
-- Supabase → SQL Editor → hammasini qo'yib → Run. Qayta ishga tushirish xavfsiz.

-- Click tranzaksiyalari (bitta click_trans_id — bitta yozuv)
create table if not exists click_tx (
  id bigserial primary key,
  click_trans_id text not null unique,
  deal_id bigint not null references deals(id) on delete cascade,
  amount numeric not null,
  status text not null default 'prepared',   -- prepared | confirmed | cancelled
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);
create index if not exists click_tx_deal_idx on click_tx (deal_id);

-- Ilova ochilishlari (kuniga 1 marta) — voronka uchun
create table if not exists app_opens (
  day date not null,
  user_id bigint not null,
  primary key (day, user_id)
);

-- Yangi profillar tekshiruvi: mavjudlar tasdiqlangan, yangilari admin ko'rguncha pastda
alter table profiles add column if not exists approved boolean not null default true;

-- Spam cheklovi: atomik hisoblagich
create table if not exists rate_limits (
  key text primary key,
  win_start timestamptz not null default now(),
  n int not null default 0
);
create or replace function hit_rate(k text, win int, mx int) returns boolean
language plpgsql as $$
declare cnt int;
begin
  insert into rate_limits(key, win_start, n) values (k, now(), 1)
  on conflict (key) do update set
    n = case when rate_limits.win_start < now() - make_interval(secs => win) then 1 else rate_limits.n + 1 end,
    win_start = case when rate_limits.win_start < now() - make_interval(secs => win) then now() else rate_limits.win_start end
  returning rate_limits.n into cnt;
  return cnt <= mx;
end $$;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
notify pgrst, 'reload schema';
