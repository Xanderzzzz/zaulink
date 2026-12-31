-- =====================================================================
-- ZauLink · La convocatoria cuenta como «recibida» cuando el representante abre el enlace
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Requiere el 18. Es seguro volver a ejecutarlo.
--
-- recibido_por: 'apertura'     = el representante abrió el enlace (se registra solo)
--               'confirmacion' = además tocó «Confirmo que recibí»
-- El docente puede anular una recepción por apertura si fue él quien abrió el enlace
-- («Lo abrí yo»); no puede marcar recepciones ni tocar las confirmadas.
-- =====================================================================
alter table public.convocatorias add column if not exists recibido_por text;
alter table public.convocatorias drop constraint if exists convocatorias_recibido_por_chk;
alter table public.convocatorias add constraint convocatorias_recibido_por_chk
  check (recibido_por is null or recibido_por in ('apertura', 'confirmacion'));
update public.convocatorias set recibido_por = 'confirmacion' where recibido_en is not null and recibido_por is null;

create or replace function public.proteger_recibido_conv() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin') then return new; end if;
  if tg_op = 'INSERT' then
    new.recibido_en := null; new.recibido_canal := null; new.abierto_en := null; new.recibido_por := null;
  elsif old.recibido_por = 'apertura' and new.recibido_en is null then
    -- «Lo abrí yo»: el docente anula la recepción por apertura
    new.recibido_canal := null; new.abierto_en := null; new.recibido_por := null;
  else
    new.recibido_en := old.recibido_en; new.recibido_canal := old.recibido_canal;
    new.abierto_en := old.abierto_en; new.recibido_por := old.recibido_por;
  end if;
  return new;
end $$;

notify pgrst, 'reload schema';
