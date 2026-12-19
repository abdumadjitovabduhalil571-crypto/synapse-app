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
