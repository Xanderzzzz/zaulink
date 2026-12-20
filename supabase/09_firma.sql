-- =====================================================================
-- ZauLink · Firma en imagen (rúbrica) para las citaciones a representantes
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
-- =====================================================================
alter table public.perfiles add column if not exists firma_img  text;
alter table public.perfiles add column if not exists usar_firma boolean not null default false;
alter table public.perfiles drop constraint if exists perfiles_firma_tamano;
alter table public.perfiles add constraint perfiles_firma_tamano check (firma_img is null or length(firma_img) < 400000);  -- unos 300 KB

notify pgrst, 'reload schema';
