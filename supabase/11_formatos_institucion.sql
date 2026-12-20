-- =====================================================================
-- ZauLink · Varias instituciones con formato propio (Consejo Provincial, Sucre, …)
-- Ejecutar después de 08_convocatorias.sql.
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
-- =====================================================================

-- Cada convocatoria recuerda el formato de qué institución usa
alter table public.convocatorias add column if not exists formato text not null default 'cpp';

-- Solo puede crearlas quien tiene habilitado ESE formato
drop policy if exists convocatorias_crear on public.convocatorias;
create policy convocatorias_crear on public.convocatorias for insert
  with check (docente_id = auth.uid() and public.licencia_vigente() and public.tiene_formato(formato));

notify pgrst, 'reload schema';
