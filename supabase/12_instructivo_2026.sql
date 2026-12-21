-- =====================================================================
-- ZauLink · Calificaciones según el Instructivo de evaluación estudiantil 2026
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- (después de 02_calificaciones.sql). Es seguro volver a ejecutarlo.
--
--  · Primer parcial, segundo parcial y evaluaciones sumativas del período académico
--  · Nivel de cada curso (Básica Elemental o Media/Superior/Bachillerato)
--  · Refuerzo pedagógico en los parciales (Anexo 13)
--  · Mejora directa y mejora con refuerzo pedagógico de las sumativas
--  · Evaluación supletoria
-- =====================================================================

-- 1. Parcial de cada insumo formativo (1 o 2). Los sumativos son del período académico.
alter table public.actividades add column if not exists parcial smallint;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'act_parcial_valido') then
    alter table public.actividades add constraint act_parcial_valido check (parcial is null or parcial in (1, 2));
  end if;
end $$;
update public.actividades set parcial = 1 where tipo = 'formativa' and parcial is null;
-- Columna de refuerzo pedagógico del parcial (Anexo 13: se promedia con los aportes, hasta 7,00)
alter table public.actividades add column if not exists refuerzo boolean not null default false;
-- Variante por insumo (según el MIEE): el refuerzo pertenece a una lección, tarea… concreta
alter table public.actividades add column if not exists refuerzo_de uuid references public.actividades(id) on delete cascade;

-- 2. Nivel del curso: 'elemental' (promedio de parciales) o 'media' (70 % formativa + 30 % sumativa)
alter table public.cursos add column if not exists nivel text not null default 'media';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'curso_nivel_valido') then
    alter table public.cursos add constraint curso_nivel_valido check (nivel in ('elemental', 'media'));
  end if;
end $$;

-- 3. Mejora de calificaciones (se guarda junto a la nota original, que no se pierde)
alter table public.calificaciones add column if not exists mejora numeric(4,2);
alter table public.calificaciones add column if not exists mejora_tipo text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'calif_mejora_valida') then
    alter table public.calificaciones add constraint calif_mejora_valida check (
      (mejora is null or (mejora >= 0 and mejora <= 10)) and
      (mejora_tipo is null or mejora_tipo in ('directa', 'refuerzo', 'formativa')));
  end if;
end $$;

-- 4. Ajustes del docente
alter table public.perfiles add column if not exists fiscal boolean not null default true;            -- 70/30 obligatorio
alter table public.perfiles add column if not exists refuerzo_modo text not null default 'parcial';  -- 'parcial' (Anexo 13) o 'insumo' (MIEE)

-- 5. Evaluación supletoria (una por estudiante y asignatura en el año)
create table if not exists public.supletorios (
  id            uuid primary key default gen_random_uuid(),
  docente_id    uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  asignatura_id uuid not null references public.asignaturas(id) on delete cascade,
  curso_id      uuid references public.cursos(id) on delete cascade,
  nota          numeric(4,2) not null check (nota >= 0 and nota <= 10),
  actualizado   timestamptz not null default now(),
  constraint supletorio_unico unique (estudiante_id, asignatura_id)
);
create index if not exists idx_sup_curso on public.supletorios(curso_id);

create or replace function public.preparar_supletorio() returns trigger
language plpgsql security definer set search_path = public as $$
declare e record;
begin
  select * into e from estudiantes where id = new.estudiante_id and docente_id = new.docente_id;
  if e is null or not exists (select 1 from asignaturas where id = new.asignatura_id and docente_id = new.docente_id) then
    raise exception 'Estudiante o asignatura no válidos';
  end if;
  new.curso_id := e.curso_id;
  new.actualizado := now();
  return new;
end $$;
drop trigger if exists trg_preparar_supletorio on public.supletorios;
create trigger trg_preparar_supletorio before insert or update on public.supletorios
  for each row execute function public.preparar_supletorio();

alter table public.supletorios enable row level security;
drop policy if exists supletorios_leer on public.supletorios;
create policy supletorios_leer on public.supletorios for select using (docente_id = auth.uid());
drop policy if exists supletorios_crear on public.supletorios;
create policy supletorios_crear on public.supletorios for insert with check (docente_id = auth.uid() and public.licencia_vigente());
drop policy if exists supletorios_editar on public.supletorios;
create policy supletorios_editar on public.supletorios for update using (docente_id = auth.uid() and public.licencia_vigente()) with check (docente_id = auth.uid());
drop policy if exists supletorios_borrar on public.supletorios;
create policy supletorios_borrar on public.supletorios for delete using (docente_id = auth.uid() and public.licencia_vigente());
grant select, insert, update, delete on public.supletorios to authenticated;
grant all on public.supletorios to service_role;
