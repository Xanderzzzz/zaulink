-- =====================================================================
-- ZauLink · Atención a padres: citas con representantes
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
--
--  · Cada convocatoria enviada (comunicado con fecha y hora de reunión) crea una cita.
--  · El docente marca si el representante asistió (con acuerdos), no asistió o se reprogramó.
--  · También se registran atenciones sin convocatoria (el representante llegó por su cuenta).
--  · 2 inasistencias seguidas → alerta de informe individualizado (se calcula en la app).
-- =====================================================================

create table if not exists public.citas (
  id             uuid primary key default gen_random_uuid(),
  docente_id     uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  estudiante_id  uuid not null references public.estudiantes(id) on delete cascade,
  curso_id       uuid references public.cursos(id) on delete cascade,
  comunicado_id  uuid references public.comunicados(id) on delete set null,
  motivo         text not null default '',
  asignatura     text not null default '',
  fecha          date not null,
  hora           text not null default '',
  estado         text not null default 'pendiente' check (estado in ('pendiente','asistio','no_asistio','reprogramada')),
  acuerdos       text not null default '',
  origen         text not null default 'convocatoria' check (origen in ('convocatoria','manual')),
  marcada        timestamptz,
  creado         timestamptz not null default now()
);
create index if not exists idx_citas_docente_fecha on public.citas(docente_id, fecha);
create index if not exists idx_citas_estudiante on public.citas(estudiante_id, fecha);

create or replace function public.preparar_cita() returns trigger
language plpgsql security definer set search_path = public as $$
declare e record;
begin
  select * into e from estudiantes where id = new.estudiante_id and docente_id = new.docente_id;
  if e is null then raise exception 'Estudiante no válido'; end if;
  new.curso_id := e.curso_id;
  if tg_op = 'UPDATE' and new.estado is distinct from old.estado then new.marcada := now(); end if;
  return new;
end $$;
drop trigger if exists trg_preparar_cita on public.citas;
create trigger trg_preparar_cita before insert or update on public.citas
  for each row execute function public.preparar_cita();

alter table public.citas enable row level security;
drop policy if exists citas_leer on public.citas;
create policy citas_leer on public.citas for select using (docente_id = auth.uid());
drop policy if exists citas_crear on public.citas;
create policy citas_crear on public.citas for insert with check (docente_id = auth.uid() and public.licencia_vigente());
drop policy if exists citas_editar on public.citas;
create policy citas_editar on public.citas for update using (docente_id = auth.uid() and public.licencia_vigente()) with check (docente_id = auth.uid());
drop policy if exists citas_borrar on public.citas;
create policy citas_borrar on public.citas for delete using (docente_id = auth.uid() and public.licencia_vigente());
grant select, insert, update, delete on public.citas to authenticated;
grant all on public.citas to service_role;

-- Correo de cada mañana «Hoy te visitan» (plan Pro, el docente lo activa en Mi perfil)
alter table public.perfiles add column if not exists resumen_citas boolean not null default false;
