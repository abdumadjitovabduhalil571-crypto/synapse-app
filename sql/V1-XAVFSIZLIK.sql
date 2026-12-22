-- SYNAPSE 1.0 — XAVFSIZLIK. Ishlab turgan bazada ham, yangisida ham bemalol, qayta-qayta ishga tushirsa bo'ladi.
-- Hech qanday ma'lumot o'chirilmaydi. Supabase → SQL Editor → shu matnni qo'ying → Run.

-- 1) Hamma jadval qulflanadi: faqat ilova serveri (service_role) o'qiy oladi.
--    Chat, xabar va kelishuvlar shu paytgacha bu qulfsiz edi.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on table public.%I from anon, authenticated', t); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant all on table public.%I to service_role', t); end if;
  end loop;
end $$;

-- 2) Funksiyalar ham faqat server uchun
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('revoke execute on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke execute on function %s from anon, authenticated', f); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;

-- 3) Keyin yaratiladigan jadvallar ham ochiq qolmasin
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    alter default privileges in schema public revoke all on tables from anon, authenticated;
    alter default privileges in schema public revoke execute on functions from anon, authenticated;
  end if;
end $$;

-- 4) Tezlik: galereya va avtomatik qabul uchun indekslar
create index if not exists works_gallery_idx on public.works (created_at desc) where section = 'art';
create index if not exists deals_delivered_idx on public.deals (delivered_at) where status = 'delivered';
create index if not exists reviews_pair_idx on public.reviews (author, target);

notify pgrst, 'reload schema';

-- Tekshiruv: natija 0 bo'lishi kerak
select count(*) as qulfsiz_jadvallar from pg_tables where schemaname = 'public' and not rowsecurity;
