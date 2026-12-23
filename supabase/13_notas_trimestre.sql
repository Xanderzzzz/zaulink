-- =====================================================================
-- ZauLink · Notas trimestrales traídas del Excel del docente
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- (después de 12_instructivo_2026.sql). Es seguro volver a ejecutarlo.
--
-- Para docentes que llevan sus notas en un Excel propio (o que cerraron un trimestre
-- con lineamientos anteriores): la nota final del trimestre se pega en ZauLink y cuenta
-- para el promedio anual, el supletorio, las alertas, el informe y el SIEE.
-- Si existe, reemplaza al cálculo por insumos de ese trimestre.
-- =====================================================================

create table if not exists public.notas_trimestre (
  id            uuid primary key default gen_random_uuid(),
  docente_id    uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  asignatura_id uuid not null references public.asignaturas(id) on delete cascade,
  curso_id      uuid references public.cursos(id) on delete cascade,
  trimestre     smallint not null check (trimestre between 1 and 3),
  nota          numeric(4,2) not null check (nota >= 0 and nota <= 10),
  actualizado   timestamptz not null default now(),
  constraint nota_trimestre_unica unique (estudiante_id, asignatura_id, trimestre)
);
create index if not exists idx_ntri_curso on public.notas_trimestre(curso_id);

create or replace function public.preparar_nota_trimestre() returns trigger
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
drop trigger if exists trg_preparar_nota_trimestre on public.notas_trimestre;
create trigger trg_preparar_nota_trimestre before insert or update on public.notas_trimestre
  for each row execute function public.preparar_nota_trimestre();

alter table public.notas_trimestre enable row level security;
drop policy if exists ntri_leer on public.notas_trimestre;
create policy ntri_leer on public.notas_trimestre for select using (docente_id = auth.uid());
drop policy if exists ntri_crear on public.notas_trimestre;
create policy ntri_crear on public.notas_trimestre for insert with check (docente_id = auth.uid() and public.licencia_vigente());
drop policy if exists ntri_editar on public.notas_trimestre;
create policy ntri_editar on public.notas_trimestre for update using (docente_id = auth.uid() and public.licencia_vigente()) with check (docente_id = auth.uid());
drop policy if exists ntri_borrar on public.notas_trimestre;
create policy ntri_borrar on public.notas_trimestre for delete using (docente_id = auth.uid() and public.licencia_vigente());
grant select, insert, update, delete on public.notas_trimestre to authenticated;
grant all on public.notas_trimestre to service_role;
