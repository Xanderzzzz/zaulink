-- =====================================================================
-- ZauLink · Las funciones Pro dependen solo del plan
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- =====================================================================

-- Las funciones Pro las tiene el administrador o quien tenga plan 'pro' (ya no se usan módulos sueltos)
create or replace function public.tiene_modulo(m text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and (rol = 'admin' or plan = 'pro'));
$$;
grant execute on function public.tiene_modulo(text) to authenticated;

-- Limpia los módulos sueltos de la versión anterior
update public.perfiles set modulos = '{}' where modulos <> '{}';
