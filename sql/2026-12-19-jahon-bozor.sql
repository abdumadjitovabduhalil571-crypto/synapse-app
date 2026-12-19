-- SYNAPSE: Click'siz to'lov (to'g'ridan-to'g'ri / 50-50), takliflar, chatda rasm
-- Supabase → SQL Editor → hammasini qo'yib → Run. Qayta ishga tushirish xavfsiz.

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

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
