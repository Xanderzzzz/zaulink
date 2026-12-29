-- =====================================================================
-- ZauLink · Registro de la aceptación de Términos y condiciones y Política de privacidad
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Requiere el 22. Es seguro volver a ejecutarlo.
--
-- Guarda la fecha y la versión que aceptó cada docente (prueba de consentimiento, LOPDP)
-- y la declaración de que cuenta con autorización para registrar datos de sus estudiantes.
-- El docente no puede escribir estas columnas directamente: solo mediante aceptar_terminos().
-- =====================================================================
alter table public.perfiles add column if not exists terminos_version text not null default '';
alter table public.perfiles add column if not exists terminos_aceptados_en timestamptz;
alter table public.perfiles add column if not exists declara_autorizacion boolean not null default false;

-- Protección: amplía la del SQL 22 (prueba y origen) a las columnas de aceptación
create or replace function public.proteger_prueba() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.es_admin()
     and coalesce(current_setting('zaulink.aceptando', true), '') <> '1' then
    new.en_prueba := old.en_prueba;
    new.origen := old.origen;
    new.terminos_version := old.terminos_version;
    new.terminos_aceptados_en := old.terminos_aceptados_en;
    new.declara_autorizacion := old.declara_autorizacion;
  end if;
  return new;
end $$;

-- El docente acepta la versión vigente: la fecha la pone el servidor, no el navegador
create or replace function public.aceptar_terminos(version text, autorizacion boolean) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare ahora timestamptz := now();
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  if coalesce(version, '') !~ '^[0-9A-Za-z.\-]{1,20}$' then raise exception 'Versión no válida'; end if;
  if not coalesce(autorizacion, false) then raise exception 'Debes declarar que cuentas con autorización'; end if;
  perform set_config('zaulink.aceptando', '1', true);
  update perfiles set terminos_version = version, terminos_aceptados_en = ahora, declara_autorizacion = true where id = auth.uid();
  perform set_config('zaulink.aceptando', '', true);
  return ahora;
end $$;
revoke all on function public.aceptar_terminos(text, boolean) from public, anon;
grant execute on function public.aceptar_terminos(text, boolean) to authenticated;

notify pgrst, 'reload schema';
