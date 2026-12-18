-- ZauLink · Permisos de acceso a las tablas
-- Ejecutar en Supabase → SQL Editor → New query → Run
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
grant execute on function public.restaurar_plantillas() to authenticated;
grant execute on function public.licencia_vigente() to authenticated;
grant execute on function public.es_admin() to authenticated;
