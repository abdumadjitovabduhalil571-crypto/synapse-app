-- SYNAPSE: yangiliklarga layk va izohlar
-- Supabase → SQL Editor → New query → hammasini qo'yib → Run. Qayta ishga tushirish xavfsiz.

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
