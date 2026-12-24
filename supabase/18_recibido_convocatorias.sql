-- =====================================================================
-- ZauLink · Confirmación de recepción de las convocatorias
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
--
-- El representante abre la citación (enlace de WhatsApp o botón del correo) y toca
-- «Confirmo que recibí esta convocatoria». Se guarda la fecha, la hora y el canal.
-- Solo el servidor de ZauLink puede escribir estos datos: el docente los ve, pero no
-- puede crearlos, cambiarlos ni borrarlos (así sirven como evidencia).
-- =====================================================================
alter table public.convocatorias add column if not exists recibido_en timestamptz;
alter table public.convocatorias add column if not exists recibido_canal text;
alter table public.convocatorias add column if not exists abierto_en timestamptz;
alter table public.convocatorias drop constraint if exists convocatorias_recibido_canal_chk;
alter table public.convocatorias add constraint convocatorias_recibido_canal_chk
  check (recibido_canal is null or recibido_canal in ('whatsapp', 'correo'));

create or replace function public.proteger_recibido_conv() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin') then return new; end if;
  if tg_op = 'INSERT' then
    new.recibido_en := null; new.recibido_canal := null; new.abierto_en := null;
  else
    new.recibido_en := old.recibido_en; new.recibido_canal := old.recibido_canal; new.abierto_en := old.abierto_en;
  end if;
  return new;
end $$;

drop trigger if exists trg_proteger_recibido_conv on public.convocatorias;
create trigger trg_proteger_recibido_conv before insert or update on public.convocatorias
  for each row execute function public.proteger_recibido_conv();

notify pgrst, 'reload schema';
