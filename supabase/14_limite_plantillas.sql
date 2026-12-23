-- =====================================================================
-- ZauLink · Límite de plantillas (tipos de comunicado) propias por plan
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
--   Básico: hasta 5 plantillas propias · Pro: hasta 50 · Administrador: sin límite
--   Las plantillas del sistema (con «clave») no cuentan; editar no cuenta, solo crear.
--   Si un docente baja de plan, conserva sus plantillas; solo no puede crear nuevas.
-- =====================================================================
create or replace function public.puede_crear_tipo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p
    where p.id = auth.uid() and (
      p.rol = 'admin' or
      (select count(*) from tipos_comunicado t where t.docente_id = p.id and t.clave = '')
        < case when p.plan = 'pro' then 50 else 5 end));
$$;
grant execute on function public.puede_crear_tipo() to authenticated;

drop policy if exists tipos_comunicado_crear on public.tipos_comunicado;
create policy tipos_comunicado_crear on public.tipos_comunicado for insert
  with check (docente_id = auth.uid() and public.licencia_vigente() and (clave <> '' or public.puede_crear_tipo()));
