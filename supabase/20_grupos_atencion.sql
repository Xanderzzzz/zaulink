-- =====================================================================
-- ZauLink · Grupos de atención (NEE, ajustes razonables, adaptación curricular, vulnerabilidad)
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
--
-- Cada docente define sus grupos (nombre, sigla y color) en Mi perfil y marca a qué grupo
-- pertenece cada estudiante en su nómina. Solo se guarda el grupo, nunca un diagnóstico.
-- =====================================================================
alter table public.estudiantes add column if not exists grupo text not null default '';
alter table public.perfiles    add column if not exists grupos jsonb;

notify pgrst, 'reload schema';
