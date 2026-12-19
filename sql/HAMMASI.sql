-- SYNAPSE: BARCHA yangi jadvallar va indekslar — BITTA fayl
-- Supabase → SQL Editor → New query → hammasini qo'yib → Run.
-- Necha marta ishga tushirsangiz ham xavfsiz: bor narsa qayta yaratilmaydi, ma'lumot o'chmaydi.

-- ========== 1) Kofe buyurtmalari va sitatalar ==========

-- 1) To'lovlar: bitta Telegram to'lovi ikki marta yozilmasin

-- 2) Kofe buyurtmalari va chaqiruvlar
create table if not exists orders (
  id bigserial primary key,
  user_id bigint not null,
  username text,
  type text not null default 'order' check (type in ('order', 'call')),
  items jsonb,
  total int not null default 0,
  place text,
  note text,
  status text not null default 'new' check (status in ('new', 'accepted', 'ready', 'rejected')),
  created_at timestamptz not null default now()
);
create index if not exists orders_user_idx on orders (user_id, created_at desc);
create index if not exists orders_status_idx on orders (status, created_at desc);
alter table orders enable row level security;

-- 3) Sitatalar va layklar
create table if not exists quotes (
  id bigserial primary key,
  user_id bigint not null,
  name text not null default 'Mehmon',
  text text not null check (char_length(text) between 3 and 200),
  likes int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists quote_likes (
  quote_id bigint not null references quotes(id) on delete cascade,
  user_id bigint not null,
  created_at timestamptz not null default now(),
  primary key (quote_id, user_id)
);
create index if not exists quotes_likes_idx on quotes (likes desc, id desc);
create index if not exists quotes_created_idx on quotes (created_at);
alter table quotes enable row level security;
alter table quote_likes enable row level security;

-- ========== 2) Reklama birjasi, media-kit, avatar ==========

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

-- ========== 3) Yangiliklarga layk va izohlar ==========

create table if not exists news_likes (
  key text not null,
  user_id bigint not null,
  created_at timestamptz not null default now(),
  primary key (key, user_id)
);

create table if not exists news_comments (
  id bigserial primary key,
  key text not null,
  user_id bigint not null,
  name text not null default 'Mehmon',
  text text not null check (char_length(text) between 2 and 300),
  created_at timestamptz not null default now()
);
create index if not exists news_comments_key_idx on news_comments (key, created_at desc);
create index if not exists news_comments_user_idx on news_comments (user_id, created_at desc);

alter table news_likes enable row level security;
alter table news_comments enable row level security;

-- ========== 4) Tezlik indekslari (jadval yo'q bo'lsa o'tkazib yuboriladi) ==========

do $$
declare q text;
begin
  foreach q in array array[
    -- lenta va e'lonlar
    'create index if not exists posts_feed_idx on posts (vip desc, created_at desc)',
    'create index if not exists posts_user_idx on posts (user_id, created_at desc)',
    'create index if not exists posts_week_views_idx on posts (created_at desc, views desc)',
    -- profillar va ishlar
    'create index if not exists profiles_list_idx on profiles (hidden, created_at desc)',
    'create index if not exists profiles_kind_idx on profiles (kind) where hidden = false',
    'create index if not exists works_list_idx on works (created_at desc)',
    'create index if not exists works_user_idx on works (user_id)',
    -- tariflar va to'lovlar
    'create index if not exists subs_active_idx on subs (expires_at)',
    'create index if not exists subs_user_idx on subs (user_id)',
    'create index if not exists payments_user_idx on payments (user_id, status)',
    'create index if not exists payments_pending_idx on payments (created_at) where status = ''pending''',
    'create unique index if not exists payments_charge_id_uniq on payments (charge_id) where charge_id is not null',
    -- senariylar, bot, yangiliklar
    'create index if not exists scen_access_user_idx on scen_access (user_id)',
    'create index if not exists news_status_idx on news (status, id desc)',
    -- sitatalar va buyurtmalar (hafta toplari uchun)
    'create index if not exists quotes_week_idx on quotes (created_at desc, likes desc)',
    'create index if not exists quote_likes_quote_idx on quote_likes (quote_id)',
    'create index if not exists orders_status_idx on orders (status, created_at desc)'
  ] loop
    begin
      execute q;
    exception when others then
      raise notice 'O‘tkazildi: % — %', q, sqlerrm;
    end;
  end loop;
end $$;

analyze;

-- ========== 4b) Chat, kelishuv, baho, shikoyat ==========
create table if not exists chats (
  id bigserial primary key,
  a bigint not null,               -- kichik user_id
  b bigint not null,               -- katta user_id
  a_name text, b_name text,
  a_unread int not null default 0,
  b_unread int not null default 0,
  a_notified timestamptz, b_notified timestamptz,
  last_text text default '',
  last_at timestamptz not null default now(),
  blocked_by bigint,
  created_at timestamptz not null default now(),
  unique (a, b),
  check (a < b)
);
create index if not exists chats_a_idx on chats (a, last_at desc);
create index if not exists chats_b_idx on chats (b, last_at desc);

create table if not exists messages (
  id bigserial primary key,
  chat_id bigint not null references chats(id) on delete cascade,
  sender bigint,                   -- null = tizim xabari
  text text not null,
  kind text not null default 'text',
  deal_id bigint,
  created_at timestamptz not null default now()
);
create index if not exists messages_chat_idx on messages (chat_id, id desc);

create table if not exists deals (
  id bigserial primary key,
  chat_id bigint not null references chats(id) on delete cascade,
  client bigint not null,
  worker bigint not null,
  by_user bigint not null,
  title text not null,
  details text default '',
  price bigint not null check (price >= 0),
  deadline date,
  revisions int not null default 0,
  rev_used int not null default 0,
  fee numeric not null default 10,
  status text not null default 'offer',
  pay_ref text,
  dispute_note text,
  paid_out boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  paid_at timestamptz, delivered_at timestamptz, done_at timestamptz
);
create index if not exists deals_chat_idx on deals (chat_id, id desc);
create index if not exists deals_client_idx on deals (client, id desc);
create index if not exists deals_worker_idx on deals (worker, id desc);
create index if not exists deals_status_idx on deals (status);

create table if not exists reviews (
  id bigserial primary key,
  deal_id bigint not null references deals(id) on delete cascade,
  author bigint not null,
  author_name text,
  target bigint not null,
  stars int not null check (stars between 1 and 5),
  text text default '',
  role text,
  created_at timestamptz not null default now(),
  unique (deal_id, author)
);
create index if not exists reviews_target_idx on reviews (target, id desc);

create table if not exists reports (
  id bigserial primary key,
  author bigint not null,
  target bigint not null,
  reason text not null,
  text text default '',
  status text not null default 'new',
  created_at timestamptz not null default now()
);
create index if not exists reports_target_idx on reports (target, created_at desc);

-- Profil reytingi va bajarilgan ishlar soni
alter table profiles add column if not exists rating_sum int not null default 0;
alter table profiles add column if not exists rating_n int not null default 0;
alter table profiles add column if not exists deals_done int not null default 0;


-- ========== 4c) Bozor: paketlar, video, bandlik, qidiruv, referal ==========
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


-- ========== 4d) Statistika, asoschilar, tasdiqlash, bildirishnomalar, dayjest ==========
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


-- ========== 4e) Click, voronka, moderatsiya, spam cheklovi ==========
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


-- ========== 4f) To‘g‘ridan to‘lov, takliflar, chat rasmlari ==========
-- Kelishuv to'lov usuli
alter table deals add column if not exists pay_mode text not null default 'escrow'; -- escrow | direct
alter table deals add column if not exists split boolean not null default false;      -- 50% oldindan, 50% topshirgach
alter table deals add column if not exists worker_card text;                          -- to'g'ridan to'lovda ijrochi kartasi

-- Takliflar: brend e'loniga ijrochilar narx bilan javob beradi
create table if not exists proposals (
  id bigserial primary key,
  post_id bigint not null references posts(id) on delete cascade,
  user_id bigint not null,
  price bigint not null check (price >= 0),
  days int not null default 3,
  note text not null default '',
  status text not null default 'new',   -- new | accepted | declined
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);
create index if not exists proposals_post_idx on proposals (post_id, id desc);
create index if not exists proposals_user_idx on proposals (user_id, id desc);

-- Chatdagi rasmlar (faqat imzolangan havola orqali ochiladi)
create table if not exists chat_images (
  id bigserial primary key,
  chat_id bigint not null references chats(id) on delete cascade,
  user_id bigint not null,
  img_full text not null,   -- "full" Postgres'da band so'z, shuning uchun img_full
  img_thumb text not null,
  created_at timestamptz not null default now()
);
create index if not exists chat_images_chat_idx on chat_images (chat_id);


-- ========== 5) Server ruxsatlari ==========

grant usage on schema public to service_role;

-- Mavjud barcha jadvallar va ketma-ketliklar (id raqamlari) uchun
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Bundan keyin yaratiladigan jadvallar uchun ham avtomatik
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- Supabase API sxemani darhol yangilasin
notify pgrst, 'reload schema';
-- SYNAPSE: ijtimoiy tarmoqlar, Telegram Premium belgisi, chatda video/ovoz
alter table profiles add column if not exists socials jsonb;
alter table profiles add column if not exists pstatus text;
alter table profiles add column if not exists tg_premium boolean not null default false;
-- Video/ovoz fayllari Supabase Storage'dagi yopiq "chat-media" omborida saqlanadi (ilova o'zi yaratadi)
insert into storage.buckets (id, name, public, file_size_limit)
values ('chat-media', 'chat-media', false, 52428800)
on conflict (id) do nothing;
grant all privileges on all tables in schema public to service_role;
notify pgrst, 'reload schema';
-- SYNAPSE: chatda faqat ovoz (video o'chirildi), ombor hajmini o'lchash
update storage.buckets set file_size_limit = 5242880,
  allowed_mime_types = array['audio/mp4','audio/x-m4a','audio/aac','audio/mpeg','audio/webm','audio/ogg','audio/wav','video/webm']
where id = 'chat-media';

create or replace function syn_media_bytes() returns bigint
language sql security definer set search_path = public, storage as $$
  select coalesce(sum((metadata->>'size')::bigint), 0)::bigint from storage.objects where bucket_id = 'chat-media'
$$;

create or replace function syn_chatimg_bytes() returns bigint
language sql security definer set search_path = public as $$
  select coalesce(sum(length(img_full) + length(img_thumb)), 0)::bigint from chat_images
$$;

revoke all on function syn_media_bytes() from public, anon, authenticated;
revoke all on function syn_chatimg_bytes() from public, anon, authenticated;
grant execute on function syn_media_bytes() to service_role;
grant execute on function syn_chatimg_bytes() to service_role;
notify pgrst, 'reload schema';
-- SYNAPSE: chat tarixi hech qachon yo'qolmasin — har bir ovoz va rasmning Telegram arxividagi nusxasi
alter table messages add column if not exists tg_file text;
alter table chat_images add column if not exists tg_file text;
create index if not exists messages_tgfile_null_idx on messages (id) where kind = 'voice' and tg_file is null;
create index if not exists chat_images_tgfile_null_idx on chat_images (id) where tg_file is null;
notify pgrst, 'reload schema';
