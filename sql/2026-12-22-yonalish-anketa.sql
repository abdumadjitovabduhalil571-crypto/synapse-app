-- SYNAPSE: har bir yo'nalishning o'z anketasi (mobilograf, SMM, model, dizayner, rassom)
-- Supabase → SQL Editor → shu faylni joylab, Run bosing. Bir marta yetarli.
alter table profiles add column if not exists details jsonb;
