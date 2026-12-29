-- =====================================================================
-- ZauLink · Página de pago: datos de cobro y pagos reportados por los docentes
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
--
-- · datos_cobro: una sola fila con tus datos bancarios, el QR de Deuna y los precios.
--   Solo el administrador la edita (desde la pestaña Docentes); los docentes la leen.
-- · pagos: cada docente reporta su pago («Ya pagué»); el administrador lo aprueba y
--   ZauLink extiende la licencia y el plan solo.
-- =====================================================================

create table if not exists public.datos_cobro (
  id            int primary key default 1 check (id = 1),
  banco         text not null default '',
  tipo_cuenta   text not null default '',
  numero        text not null default '',
  titular       text not null default '',
  cedula        text not null default '',
  deuna_qr      text not null default '',          -- imagen del QR (data:image/…)
  deuna_numero  text not null default '',          -- celular asociado a Deuna (opcional)
  precios       jsonb not null default '{"basico":{"anual":30,"mensual":3.5},"pro":{"anual":60,"mensual":6},"fundador":{"activo":true,"anual":45,"texto":"Precio de fundador: $45 al año durante 2 años para los primeros docentes."}}',
  indicaciones  text not null default '',
  actualizado   timestamptz not null default now()
);
insert into public.datos_cobro (id) values (1) on conflict (id) do nothing;

alter table public.datos_cobro enable row level security;
drop policy if exists datos_cobro_ver on public.datos_cobro;
create policy datos_cobro_ver on public.datos_cobro for select to authenticated using (true);
drop policy if exists datos_cobro_editar on public.datos_cobro;
create policy datos_cobro_editar on public.datos_cobro for update to authenticated using (public.es_admin()) with check (public.es_admin());
grant select, update on public.datos_cobro to authenticated;

create table if not exists public.pagos (
  id          uuid primary key default gen_random_uuid(),
  docente_id  uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  plan        text not null check (plan in ('basico','pro')),
  periodo     text not null check (periodo in ('anual','mensual')),
  monto       numeric(8,2) not null check (monto > 0 and monto < 10000),
  metodo      text not null check (metodo in ('transferencia','deuna')),
  referencia  text not null default '' check (length(referencia) <= 80),
  fecha_pago  date not null default current_date,
  estado      text not null default 'pendiente' check (estado in ('pendiente','aprobado','rechazado')),
  nota_admin  text not null default '' check (length(nota_admin) <= 300),
  creado      timestamptz not null default now(),
  revisado    timestamptz
);
create index if not exists pagos_docente on public.pagos (docente_id, creado desc);
create index if not exists pagos_pendientes on public.pagos (estado) where estado = 'pendiente';

alter table public.pagos enable row level security;
drop policy if exists pagos_ver on public.pagos;
create policy pagos_ver on public.pagos for select to authenticated using (docente_id = auth.uid() or public.es_admin());
-- El docente solo reporta (aunque su licencia esté vencida) y siempre queda «pendiente»
drop policy if exists pagos_crear on public.pagos;
create policy pagos_crear on public.pagos for insert to authenticated
  with check (docente_id = auth.uid() and estado = 'pendiente' and revisado is null and nota_admin = '');
-- Puede anular su propio reporte mientras siga pendiente (por si se equivocó)
drop policy if exists pagos_borrar on public.pagos;
create policy pagos_borrar on public.pagos for delete to authenticated using (docente_id = auth.uid() and estado = 'pendiente');
grant select, insert, delete on public.pagos to authenticated;
-- Aprobar o rechazar se hace solo desde el servidor (api/admin), que también extiende la licencia.

-- Máximo 3 reportes pendientes por docente (evita llenar la tabla por error)
create or replace function public.limitar_pagos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from pagos where docente_id = new.docente_id and estado = 'pendiente') >= 3 then
    raise exception 'Ya tienes 3 pagos en revisión. Espera la confirmación o anula uno.';
  end if;
  return new;
end $$;
drop trigger if exists trg_limitar_pagos on public.pagos;
create trigger trg_limitar_pagos before insert on public.pagos for each row execute function public.limitar_pagos();

notify pgrst, 'reload schema';
