-- =====================================================================
-- ZauLink · Registro propio con prueba gratis + pago en 2 partes (semestral)
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Requiere haber ejecutado antes el 21_pagos.sql. Es seguro volver a ejecutarlo.
-- =====================================================================

-- 1) Configuración de la prueba gratis (se edita en Docentes → Datos de cobro y precios)
alter table public.datos_cobro add column if not exists registro_abierto boolean not null default true;
alter table public.datos_cobro add column if not exists prueba_dias int not null default 7;
alter table public.datos_cobro add column if not exists prueba_plan text not null default 'pro';
alter table public.datos_cobro drop constraint if exists datos_cobro_prueba_chk;
alter table public.datos_cobro add constraint datos_cobro_prueba_chk check (prueba_dias between 1 and 60 and prueba_plan in ('basico','pro'));

-- Precios del pago en 2 partes (cada pago cubre 6 meses). Fundador: los $45 divididos en 2 pagos de $22.50, sin recargo.
update public.datos_cobro set precios = jsonb_set(jsonb_set(jsonb_set(precios,
  '{basico,semestral}', coalesce(precios #> '{basico,semestral}', '16')),
  '{pro,semestral}',    coalesce(precios #> '{pro,semestral}', '32')),
  '{fundador,semestral}', case when coalesce(precios #>> '{fundador,semestral}', '24') = '24' then '22.5'::jsonb else precios #> '{fundador,semestral}' end))
where id = 1;

-- 2) Pagos: se acepta el periodo semestral
alter table public.pagos drop constraint if exists pagos_periodo_check;
alter table public.pagos add constraint pagos_periodo_check check (periodo in ('anual','semestral','mensual'));

-- 3) Perfil: marca de cuenta en prueba y de dónde vino
alter table public.perfiles add column if not exists en_prueba boolean not null default false;
alter table public.perfiles add column if not exists origen text not null default '';

-- 4) Toda cuenta nueva empieza con la prueba gratis.
--    Antes, la fecha de la licencia se tomaba de los datos del registro: una cuenta creada por fuera
--    del panel quedaba SIN vencimiento. Ahora solo el administrador (desde el servidor) la cambia.
create or replace function public.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare dias int := 7; pl text := 'pro';
begin
  select prueba_dias, prueba_plan into dias, pl from datos_cobro where id = 1;
  insert into perfiles (id, email, nombre, correo_respuesta, licencia_hasta, plan, en_prueba, origen)
  values (new.id, new.email,
          left(coalesce(new.raw_user_meta_data->>'nombre', ''), 120),
          coalesce(new.email, ''),
          current_date + coalesce(dias, 7),
          coalesce(pl, 'pro'),
          true,
          case when new.raw_user_meta_data->>'origen' = 'registro' then 'registro' else '' end)
  on conflict (id) do nothing;
  perform public.crear_plantillas_base(new.id);
  return new;
end $$;

drop trigger if exists trg_nuevo_usuario on auth.users;
create trigger trg_nuevo_usuario after insert on auth.users
  for each row execute function public.nuevo_usuario();

-- 5) El docente no puede quitarse la marca de prueba ni cambiar su origen
create or replace function public.proteger_prueba() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.es_admin() then
    new.en_prueba := old.en_prueba;
    new.origen := old.origen;
  end if;
  return new;
end $$;
drop trigger if exists trg_proteger_prueba on public.perfiles;
create trigger trg_proteger_prueba before update on public.perfiles
  for each row execute function public.proteger_prueba();

notify pgrst, 'reload schema';
