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
