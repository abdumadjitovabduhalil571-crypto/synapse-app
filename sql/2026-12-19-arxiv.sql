-- SYNAPSE: chat tarixi hech qachon yo'qolmasin — har bir ovoz va rasmning Telegram arxividagi nusxasi
alter table messages add column if not exists tg_file text;
alter table chat_images add column if not exists tg_file text;
create index if not exists messages_tgfile_null_idx on messages (id) where kind = 'voice' and tg_file is null;
create index if not exists chat_images_tgfile_null_idx on chat_images (id) where tg_file is null;
notify pgrst, 'reload schema';
