-- =====================================================================
-- ZauLink · Módulos de pago (por ahora: «calificaciones»)
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
-- =====================================================================

-- 1. Módulos activados para cada docente y teléfono de contacto
alter table public.perfiles add column if not exists modulos  text[] not null default '{}';
alter table public.perfiles add column if not exists telefono text   not null default '';

-- 2. ¿El usuario actual tiene este módulo? (el administrador los tiene todos)
create or replace function public.tiene_modulo(m text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and (rol = 'admin' or m = any(modulos)));
$$;
grant execute on function public.tiene_modulo(text) to authenticated;

-- 3. Un docente no puede activarse módulos ni cambiar su licencia
create or replace function public.proteger_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.es_admin() then
    new.rol            := old.rol;
    new.activo         := old.activo;
    new.licencia_hasta := old.licencia_hasta;
    new.plan           := old.plan;
    new.notas_admin    := old.notas_admin;
    new.email          := old.email;
    new.modulos        := old.modulos;
  end if;
  return new;
end $$;

-- 4. Calificaciones, actividades y alertas solo se guardan con el módulo activo
do $$
declare t text;
begin
  foreach t in array array['actividades','calificaciones','alertas'] loop
    execute format('drop policy if exists %1$s_crear on public.%1$s', t);
    execute format('create policy %1$s_crear on public.%1$s for insert with check (docente_id = auth.uid() and public.licencia_vigente() and public.tiene_modulo(''calificaciones''))', t);
    execute format('drop policy if exists %1$s_editar on public.%1$s', t);
    execute format('create policy %1$s_editar on public.%1$s for update using (docente_id = auth.uid() and public.licencia_vigente() and public.tiene_modulo(''calificaciones'')) with check (docente_id = auth.uid())', t);
    execute format('drop policy if exists %1$s_borrar on public.%1$s', t);
    execute format('create policy %1$s_borrar on public.%1$s for delete using (docente_id = auth.uid() and public.licencia_vigente() and public.tiene_modulo(''calificaciones''))', t);
  end loop;
end $$;

-- Para activar el módulo a mano a un docente (también se hace desde la pestaña Docentes):
--   update public.perfiles set modulos = array['calificaciones'] where email = 'correo@docente.com';
