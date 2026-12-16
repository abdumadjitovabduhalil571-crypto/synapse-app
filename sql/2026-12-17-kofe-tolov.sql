-- SYNAPSE: kofe buyurtmalari, sitatalar va to'lov himoyasi
-- Supabase → SQL Editor → New query → shu faylni to'liq qo'yib → Run. Qayta ishga tushirish xavfsiz.

-- 1) To'lovlar: bitta Telegram to'lovi ikki marta yozilmasin
create unique index if not exists payments_charge_id_uniq on payments (charge_id) where charge_id is not null;
create index if not exists payments_status_idx on payments (status, method);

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
