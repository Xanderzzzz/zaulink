-- =====================================================================
-- ZauLink · Planes Básico y Pro
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- (después de 04_modulos.sql). Es seguro volver a ejecutarlo.
-- =====================================================================

-- 1. Solo dos planes: 'basico' y 'pro'. Quien ya tenía Calificaciones pasa a Pro.
update public.perfiles set plan = 'pro' where 'calificaciones' = any(modulos) and plan <> 'pro';
update public.perfiles set plan = 'basico' where plan is null or plan not in ('basico', 'pro');
alter table public.perfiles alter column plan set default 'basico';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'perfiles_plan_valido') then
    alter table public.perfiles add constraint perfiles_plan_valido check (plan in ('basico', 'pro'));
  end if;
end $$;

-- 2. Funciones del plan Pro: el administrador y el plan Pro las tienen todas
create or replace function public.tiene_modulo(m text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and (rol = 'admin' or plan = 'pro' or m = any(modulos)));
$$;
grant execute on function public.tiene_modulo(text) to authenticated;

-- 3. Crear nuevos tipos de comunicado es del plan Pro
--    (editar las plantillas incluidas sigue disponible en Básico)
drop policy if exists tipos_comunicado_crear on public.tipos_comunicado;
create policy tipos_comunicado_crear on public.tipos_comunicado for insert
  with check (docente_id = auth.uid() and public.licencia_vigente() and public.tiene_modulo('tipos'));

-- Cambiar el plan de un docente a mano (también se hace desde la pestaña Docentes):
--   update public.perfiles set plan = 'pro' where email = 'correo@docente.com';
