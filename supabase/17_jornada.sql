-- =====================================================================
-- ZauLink · Jornada del docente
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- El docente elige en Mi perfil en qué jornada trabaja (matutina, vespertina o nocturna).
-- Se usa en los formatos de las instituciones (reportes y citaciones que piden la jornada).
-- =====================================================================
alter table public.perfiles add column if not exists jornada text;
alter table public.perfiles drop constraint if exists perfiles_jornada_chk;
alter table public.perfiles add constraint perfiles_jornada_chk check (jornada is null or jornada in ('MATUTINA', 'VESPERTINA', 'NOCTURNA'));
