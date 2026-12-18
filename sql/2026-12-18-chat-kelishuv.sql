-- SYNAPSE: ilova ichidagi chat, kelishuv (kafolatli to'lov), baho/sharh, shikoyat
-- Supabase → SQL Editor → hammasini qo'yib → Run. Qayta ishga tushirish xavfsiz.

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

-- Server ruxsatlari
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
