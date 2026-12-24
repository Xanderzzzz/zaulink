-- =====================================================================
-- ZauLink · Guías de uso por pestaña
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Guarda qué guías ya vio cada docente, para no repetirlas en otro celular o computadora.
-- =====================================================================
alter table public.perfiles add column if not exists guias text[] not null default '{}';
