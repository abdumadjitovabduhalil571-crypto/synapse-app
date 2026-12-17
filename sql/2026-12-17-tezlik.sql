-- SYNAPSE: ko'p foydalanuvchi uchun tezlik indekslari
-- Supabase → SQL Editor → New query → hammasini qo'yib → Run.
-- Qayta ishga tushirish xavfsiz. Biror jadval yoki ustun bo'lmasa, o'sha qator o'tkazib yuboriladi.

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
