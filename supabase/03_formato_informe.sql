-- =====================================================================
-- ZauLink · Formato del informe por docente (logos, títulos, escala, firmas)
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
-- =====================================================================
alter table public.perfiles add column if not exists formato_informe jsonb not null default '{}'::jsonb;

-- Límite de tamaño (los logos se guardan reducidos dentro del formato)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'formato_informe_tamano') then
    alter table public.perfiles add constraint formato_informe_tamano check (pg_column_size(formato_informe) < 600000);
  end if;
end $$;
