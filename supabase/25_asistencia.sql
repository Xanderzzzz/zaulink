-- =====================================================================
-- ZauLink · Registro de asistencia con aviso al representante
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
--
-- · asistencia_sesiones: cada vez que el docente pasa lista (curso, asignatura, fecha,
--   hora de clase y cuántas horas cubre esa lista).
-- · asistencia: solo las novedades (quien no aparece está «Presente»):
--   F = falta, J = falta justificada, A = atraso, AB = abandono de clase.
--   Guarda cuándo se avisó al representante por correo y por WhatsApp (evidencia).
-- =====================================================================

create table if not exists public.asistencia_sesiones (
  id             uuid primary key default gen_random_uuid(),
  docente_id     uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  curso_id       uuid not null references public.cursos(id) on delete cascade,
  asignatura_id  uuid not null references public.asignaturas(id) on delete cascade,
  fecha          date not null,
  hora           smallint check (hora between 1 and 12),        -- 1.ª hora, 2.ª hora… (opcional)
  horas          smallint not null default 1 check (horas between 1 and 6),
  creado         timestamptz not null default now(),
  actualizado    timestamptz not null default now()
);
create unique index if not exists asis_ses_unica on public.asistencia_sesiones (docente_id, curso_id, asignatura_id, fecha, coalesce(hora, 0));
create index if not exists asis_ses_fecha on public.asistencia_sesiones (docente_id, fecha desc);

create table if not exists public.asistencia (
  id              uuid primary key default gen_random_uuid(),
  sesion_id       uuid not null references public.asistencia_sesiones(id) on delete cascade,
  docente_id      uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  estudiante_id   uuid not null references public.estudiantes(id) on delete cascade,
  estado          text not null check (estado in ('F','J','A','AB')),
  nota            text not null default '' check (length(nota) <= 200),
  avisado_correo  timestamptz,
  avisado_wa      timestamptz,
  creado          timestamptz not null default now(),
  unique (sesion_id, estudiante_id)
);
create index if not exists asis_est on public.asistencia (estudiante_id);
create index if not exists asis_doc on public.asistencia (docente_id);

-- Coherencia: la sesión y el estudiante deben ser del mismo docente y del mismo curso
create or replace function public.validar_sesion_asis() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from cursos where id = new.curso_id and docente_id = new.docente_id) then raise exception 'Curso no válido'; end if;
  if not exists (select 1 from asignaturas where id = new.asignatura_id and docente_id = new.docente_id) then raise exception 'Asignatura no válida'; end if;
  if new.fecha > current_date + 1 then raise exception 'No se puede registrar asistencia de días futuros'; end if;
  new.actualizado := now();
  return new;
end $$;
drop trigger if exists trg_validar_sesion_asis on public.asistencia_sesiones;
create trigger trg_validar_sesion_asis before insert or update on public.asistencia_sesiones
  for each row execute function public.validar_sesion_asis();

create or replace function public.validar_asistencia() returns trigger
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  select * into s from asistencia_sesiones where id = new.sesion_id;
  if s is null or s.docente_id <> new.docente_id then raise exception 'Lista no válida'; end if;
  if not exists (select 1 from estudiantes where id = new.estudiante_id and docente_id = new.docente_id and curso_id = s.curso_id) then
    raise exception 'El estudiante no pertenece a ese curso';
  end if;
  return new;
end $$;
drop trigger if exists trg_validar_asistencia on public.asistencia;
create trigger trg_validar_asistencia before insert or update on public.asistencia
  for each row execute function public.validar_asistencia();

alter table public.asistencia_sesiones enable row level security;
drop policy if exists asis_ses_leer on public.asistencia_sesiones;
create policy asis_ses_leer on public.asistencia_sesiones for select using (docente_id = auth.uid());
drop policy if exists asis_ses_crear on public.asistencia_sesiones;
create policy asis_ses_crear on public.asistencia_sesiones for insert with check (docente_id = auth.uid() and public.licencia_vigente());
drop policy if exists asis_ses_editar on public.asistencia_sesiones;
create policy asis_ses_editar on public.asistencia_sesiones for update using (docente_id = auth.uid() and public.licencia_vigente()) with check (docente_id = auth.uid());
drop policy if exists asis_ses_borrar on public.asistencia_sesiones;
create policy asis_ses_borrar on public.asistencia_sesiones for delete using (docente_id = auth.uid() and public.licencia_vigente());
grant select, insert, update, delete on public.asistencia_sesiones to authenticated;
grant all on public.asistencia_sesiones to service_role;

alter table public.asistencia enable row level security;
drop policy if exists asis_leer on public.asistencia;
create policy asis_leer on public.asistencia for select using (docente_id = auth.uid());
drop policy if exists asis_crear on public.asistencia;
create policy asis_crear on public.asistencia for insert with check (docente_id = auth.uid() and public.licencia_vigente());
drop policy if exists asis_editar on public.asistencia;
create policy asis_editar on public.asistencia for update using (docente_id = auth.uid() and public.licencia_vigente()) with check (docente_id = auth.uid());
drop policy if exists asis_borrar on public.asistencia;
create policy asis_borrar on public.asistencia for delete using (docente_id = auth.uid() and public.licencia_vigente());
grant select, insert, update, delete on public.asistencia to authenticated;
grant all on public.asistencia to service_role;

-- Preferencia del docente: aviso automático por correo al guardar (por defecto, sí)
alter table public.perfiles add column if not exists asis_aviso_auto boolean not null default true;

notify pgrst, 'reload schema';
