-- SYNAPSE: server (service_role) uchun jadval ruxsatlari
-- Sabab: Supabase SQL orqali yaratilgan yangi jadvallarga service_role'ga avtomatik ruxsat bermagan.
-- Supabase → SQL Editor → New query → hammasini qo'yib → Run. Qayta ishga tushirish xavfsiz.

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
