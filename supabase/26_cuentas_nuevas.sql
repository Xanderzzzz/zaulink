-- =====================================================================
-- ZauLink · Corrección para las cuentas nuevas
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
--
-- 1) El SQL 22 dejó de crear la plantilla «alerta de notas» en las cuentas nuevas.
--    Se restaura en la función y se crea en las cuentas a las que les falta.
-- =====================================================================
create or replace function public.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare dias int := 7; pl text := 'pro';
begin
  select prueba_dias, prueba_plan into dias, pl from datos_cobro where id = 1;
  insert into perfiles (id, email, nombre, correo_respuesta, licencia_hasta, plan, en_prueba, origen, activo)
  values (new.id, new.email,
          left(coalesce(new.raw_user_meta_data->>'nombre', ''), 120),
          coalesce(new.email, ''),
          current_date + coalesce(dias, 7),
          coalesce(pl, 'pro'),
          true,
          case when new.raw_user_meta_data->>'origen' = 'registro' then 'registro' else '' end,
          true)
  on conflict (id) do nothing;
  perform public.crear_plantillas_base(new.id);
  perform public.crear_plantilla_alerta(new.id);
  return new;
end $$;

-- Plantilla de alerta para quien no la tenga
do $$ declare u record; begin
  for u in select id from public.perfiles loop perform public.crear_plantilla_alerta(u.id); end loop;
end $$;

notify pgrst, 'reload schema';
