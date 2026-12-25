-- =====================================================================
-- ZauLink · Plan Institucional: instituciones, cursos y nómina compartidos,
-- tutores y consolidado de notas.
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo: no borra datos.
--
-- Cómo funciona
--  * El administrador de ZauLink crea la institución y nombra a su coordinador.
--  * El coordinador agrega a los docentes, crea los cursos de la institución,
--    carga la nómina de cada curso y nombra al tutor.
--  * Cada docente vincula sus cursos a los de la institución (o los trae ya
--    hechos). Sus estudiantes quedan enlazados a la nómina institucional.
--  * Desde Calificaciones, el docente «entrega» al tutor las notas ya
--    calculadas (trimestres, promedio anual, supletorio y nota final).
--  * El tutor ve el consolidado de su curso y registra el comportamiento.
-- Nadie ve los insumos ni las notas de otro docente: solo lo que entrega.
-- =====================================================================

-- 1. Tablas
create table if not exists public.instituciones (
  id      uuid primary key default gen_random_uuid(),
  nombre  text not null,
  amie    text not null default '',
  creado  timestamptz not null default now()
);

-- Un docente pertenece como máximo a una institución
create table if not exists public.inst_miembros (
  docente_id     uuid primary key references public.perfiles(id) on delete cascade,
  institucion_id uuid not null references public.instituciones(id) on delete cascade,
  rol            text not null default 'docente' check (rol in ('docente', 'coordinador')),
  creado         timestamptz not null default now()
);
create index if not exists idx_instmiem_inst on public.inst_miembros(institucion_id);

create table if not exists public.inst_cursos (
  id             uuid primary key default gen_random_uuid(),
  institucion_id uuid not null references public.instituciones(id) on delete cascade,
  nombre         text not null,
  tutor_id       uuid references public.perfiles(id) on delete set null,
  orden          int not null default 0,
  creado         timestamptz not null default now()
);
create index if not exists idx_instcur_inst on public.inst_cursos(institucion_id);

create table if not exists public.inst_estudiantes (
  id             uuid primary key default gen_random_uuid(),
  institucion_id uuid not null references public.instituciones(id) on delete cascade,
  inst_curso_id  uuid not null references public.inst_cursos(id) on delete cascade,
  nombre         text not null,
  cedula         text not null default '',
  orden          int not null default 0,
  activo         boolean not null default true,
  creado         timestamptz not null default now()
);
create index if not exists idx_instest_curso on public.inst_estudiantes(inst_curso_id);

-- Enlaces desde los datos propios de cada docente
alter table public.cursos      add column if not exists inst_curso_id uuid references public.inst_cursos(id) on delete set null;
alter table public.estudiantes add column if not exists inst_est_id   uuid references public.inst_estudiantes(id) on delete set null;

-- Notas que cada docente entrega al tutor (ya calculadas por ZauLink)
create table if not exists public.consolidado_notas (
  id            uuid primary key default gen_random_uuid(),
  inst_est_id   uuid not null references public.inst_estudiantes(id) on delete cascade,
  inst_curso_id uuid not null references public.inst_cursos(id) on delete cascade,
  docente_id    uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  asignatura    text not null,
  t1            numeric(4,2) check (t1 between 0 and 10),
  t2            numeric(4,2) check (t2 between 0 and 10),
  t3            numeric(4,2) check (t3 between 0 and 10),
  anual         numeric(4,2) check (anual between 0 and 10),
  supletorio    numeric(4,2) check (supletorio between 0 and 10),
  final         numeric(4,2) check (final between 0 and 10),
  entregado     timestamptz not null default now(),
  constraint consolidado_unico unique (inst_est_id, docente_id, asignatura)
);
create index if not exists idx_consol_curso on public.consolidado_notas(inst_curso_id);

-- Comportamiento que registra el tutor (escala A–E)
create table if not exists public.comportamiento (
  id            uuid primary key default gen_random_uuid(),
  inst_est_id   uuid not null references public.inst_estudiantes(id) on delete cascade,
  inst_curso_id uuid not null references public.inst_cursos(id) on delete cascade,
  trimestre     smallint not null check (trimestre between 1 and 3),
  valor         text not null check (valor in ('A', 'B', 'C', 'D', 'E')),
  tutor_id      uuid default auth.uid() references public.perfiles(id) on delete set null,
  actualizado   timestamptz not null default now(),
  constraint comportamiento_unico unique (inst_est_id, trimestre)
);
create index if not exists idx_comp_curso on public.comportamiento(inst_curso_id);

-- 2. Funciones de ayuda (security definer: consultan sin pasar por RLS)
create or replace function public.mi_inst() returns uuid
language sql stable security definer set search_path = public as $$
  select institucion_id from inst_miembros where docente_id = auth.uid();
$$;
create or replace function public.es_coord(i uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_admin() or exists (select 1 from inst_miembros where docente_id = auth.uid() and institucion_id = i and rol = 'coordinador');
$$;
create or replace function public.es_tutor(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from inst_cursos where id = c and tutor_id = auth.uid());
$$;
create or replace function public.inst_de_curso(c uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select institucion_id from inst_cursos where id = c;
$$;
create or replace function public.dicta_en(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cursos where docente_id = auth.uid() and inst_curso_id = c);
$$;

-- 3. Permisos
alter table public.instituciones     enable row level security;
alter table public.inst_miembros     enable row level security;
alter table public.inst_cursos       enable row level security;
alter table public.inst_estudiantes  enable row level security;
alter table public.consolidado_notas enable row level security;
alter table public.comportamiento    enable row level security;

drop policy if exists inst_leer on public.instituciones;
create policy inst_leer on public.instituciones for select using (id = public.mi_inst() or public.es_admin());
-- Crear o cambiar instituciones y miembros: solo el administrador (desde el servidor) o las funciones de abajo.

drop policy if exists instmiem_leer on public.inst_miembros;
create policy instmiem_leer on public.inst_miembros for select using (institucion_id = public.mi_inst() or public.es_admin());

drop policy if exists instcur_leer on public.inst_cursos;
create policy instcur_leer on public.inst_cursos for select using (institucion_id = public.mi_inst() or public.es_admin());
drop policy if exists instcur_crear on public.inst_cursos;
create policy instcur_crear on public.inst_cursos for insert with check (public.es_coord(institucion_id));
drop policy if exists instcur_editar on public.inst_cursos;
create policy instcur_editar on public.inst_cursos for update using (public.es_coord(institucion_id)) with check (public.es_coord(institucion_id));
drop policy if exists instcur_borrar on public.inst_cursos;
create policy instcur_borrar on public.inst_cursos for delete using (public.es_coord(institucion_id));

drop policy if exists instest_leer on public.inst_estudiantes;
create policy instest_leer on public.inst_estudiantes for select using (institucion_id = public.mi_inst() or public.es_admin());
drop policy if exists instest_crear on public.inst_estudiantes;
create policy instest_crear on public.inst_estudiantes for insert with check (public.es_coord(institucion_id) or public.es_tutor(inst_curso_id));
drop policy if exists instest_editar on public.inst_estudiantes;
create policy instest_editar on public.inst_estudiantes for update using (public.es_coord(institucion_id) or public.es_tutor(inst_curso_id)) with check (public.es_coord(institucion_id) or public.es_tutor(inst_curso_id));
drop policy if exists instest_borrar on public.inst_estudiantes;
create policy instest_borrar on public.inst_estudiantes for delete using (public.es_coord(institucion_id) or public.es_tutor(inst_curso_id));

drop policy if exists consol_leer on public.consolidado_notas;
create policy consol_leer on public.consolidado_notas for select
  using (docente_id = auth.uid() or public.es_tutor(inst_curso_id) or public.es_coord(public.inst_de_curso(inst_curso_id)));
drop policy if exists consol_crear on public.consolidado_notas;
create policy consol_crear on public.consolidado_notas for insert
  with check (docente_id = auth.uid() and public.dicta_en(inst_curso_id) and public.licencia_vigente());
drop policy if exists consol_editar on public.consolidado_notas;
create policy consol_editar on public.consolidado_notas for update
  using (docente_id = auth.uid() and public.licencia_vigente())
  with check (docente_id = auth.uid() and public.dicta_en(inst_curso_id));
drop policy if exists consol_borrar on public.consolidado_notas;
create policy consol_borrar on public.consolidado_notas for delete using (docente_id = auth.uid());

drop policy if exists comp_leer on public.comportamiento;
create policy comp_leer on public.comportamiento for select
  using (public.es_tutor(inst_curso_id) or public.es_coord(public.inst_de_curso(inst_curso_id)));
drop policy if exists comp_crear on public.comportamiento;
create policy comp_crear on public.comportamiento for insert with check (public.es_tutor(inst_curso_id) and public.licencia_vigente());
drop policy if exists comp_editar on public.comportamiento;
create policy comp_editar on public.comportamiento for update using (public.es_tutor(inst_curso_id)) with check (public.es_tutor(inst_curso_id));
drop policy if exists comp_borrar on public.comportamiento;
create policy comp_borrar on public.comportamiento for delete using (public.es_tutor(inst_curso_id));

-- 4. Validaciones (que nadie enlace datos de otra institución)
create or replace function public.validar_inst_estudiante() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select institucion_id into new.institucion_id from inst_cursos where id = new.inst_curso_id;
  if new.institucion_id is null then raise exception 'Curso de la institución no válido'; end if;
  new.nombre := upper(btrim(regexp_replace(new.nombre, '\s+', ' ', 'g')));
  if new.nombre = '' then raise exception 'Falta el nombre del estudiante'; end if;
  return new;
end $$;
drop trigger if exists trg_validar_inst_est on public.inst_estudiantes;
create trigger trg_validar_inst_est before insert or update on public.inst_estudiantes
  for each row execute function public.validar_inst_estudiante();

create or replace function public.validar_curso_inst() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.inst_curso_id is not null and not exists (
    select 1 from inst_cursos ic join inst_miembros m on m.institucion_id = ic.institucion_id
    where ic.id = new.inst_curso_id and m.docente_id = new.docente_id) then
    raise exception 'Ese curso no es de tu institución';
  end if;
  -- Si cambia o se quita el vínculo, sus estudiantes dejan de estar enlazados
  if tg_op = 'UPDATE' and new.inst_curso_id is distinct from old.inst_curso_id then
    update estudiantes set inst_est_id = null where curso_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists trg_validar_curso_inst on public.cursos;
create trigger trg_validar_curso_inst before insert or update of inst_curso_id on public.cursos
  for each row execute function public.validar_curso_inst();

create or replace function public.validar_est_inst() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.inst_est_id is not null and not exists (
    select 1 from inst_estudiantes ie join cursos c on c.inst_curso_id = ie.inst_curso_id
    where ie.id = new.inst_est_id and c.id = new.curso_id) then
    raise exception 'Ese estudiante no es de la nómina del curso vinculado';
  end if;
  return new;
end $$;
drop trigger if exists trg_validar_est_inst on public.estudiantes;
create trigger trg_validar_est_inst before insert or update of inst_est_id, curso_id on public.estudiantes
  for each row execute function public.validar_est_inst();

create or replace function public.preparar_consolidado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select inst_curso_id into new.inst_curso_id from inst_estudiantes where id = new.inst_est_id;
  if new.inst_curso_id is null then raise exception 'Estudiante no válido'; end if;
  new.asignatura := btrim(new.asignatura);
  new.entregado := now();
  return new;
end $$;
drop trigger if exists trg_preparar_consolidado on public.consolidado_notas;
create trigger trg_preparar_consolidado before insert or update on public.consolidado_notas
  for each row execute function public.preparar_consolidado();

create or replace function public.preparar_comportamiento() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select inst_curso_id into new.inst_curso_id from inst_estudiantes where id = new.inst_est_id;
  if new.inst_curso_id is null then raise exception 'Estudiante no válido'; end if;
  new.tutor_id := auth.uid(); new.actualizado := now();
  return new;
end $$;
drop trigger if exists trg_preparar_comportamiento on public.comportamiento;
create trigger trg_preparar_comportamiento before insert or update on public.comportamiento
  for each row execute function public.preparar_comportamiento();

create or replace function public.validar_tutor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.nombre := btrim(new.nombre);
  if new.nombre = '' then raise exception 'Falta el nombre del curso'; end if;
  if new.tutor_id is not null and not exists (select 1 from inst_miembros where docente_id = new.tutor_id and institucion_id = new.institucion_id) then
    raise exception 'El tutor debe ser un docente de la institución';
  end if;
  return new;
end $$;
drop trigger if exists trg_validar_tutor on public.inst_cursos;
create trigger trg_validar_tutor before insert or update on public.inst_cursos
  for each row execute function public.validar_tutor();

-- 5. Funciones que usa la app
-- Mi institución, mi rol y sus docentes (con nombre; el correo solo lo ve el coordinador)
create or replace function public.inst_info() returns json
language plpgsql stable security definer set search_path = public as $$
declare i uuid := public.mi_inst(); r text;
begin
  if i is null then return null; end if;
  select rol into r from inst_miembros where docente_id = auth.uid();
  return json_build_object(
    'institucion', (select json_build_object('id', id, 'nombre', nombre, 'amie', amie) from instituciones where id = i),
    'rol', r,
    'miembros', coalesce((select json_agg(json_build_object('id', p.id, 'nombre', p.nombre,
        'email', case when r = 'coordinador' then p.email else null end, 'rol', m.rol) order by p.nombre)
      from inst_miembros m join perfiles p on p.id = m.docente_id where m.institucion_id = i), '[]'::json));
end $$;

-- El coordinador agrega a un docente que ya tiene cuenta en ZauLink
create or replace function public.inst_agregar_docente(correo text, nuevo_rol text default 'docente') returns json
language plpgsql security definer set search_path = public as $$
declare i uuid := public.mi_inst(); p record; otra uuid;
begin
  if i is null or not public.es_coord(i) then raise exception 'Solo el coordinador puede agregar docentes'; end if;
  if nuevo_rol not in ('docente', 'coordinador') then nuevo_rol := 'docente'; end if;
  select id, nombre into p from perfiles where lower(email) = lower(btrim(correo));
  if p.id is null then raise exception 'No hay una cuenta de ZauLink con ese correo. Pide al administrador que la cree.'; end if;
  select institucion_id into otra from inst_miembros where docente_id = p.id;
  if otra is not null and otra <> i then raise exception 'Ese docente ya pertenece a otra institución'; end if;
  insert into inst_miembros (docente_id, institucion_id, rol) values (p.id, i, nuevo_rol)
    on conflict (docente_id) do update set rol = excluded.rol;
  return json_build_object('id', p.id, 'nombre', p.nombre);
end $$;

-- El coordinador quita a un docente (no a sí mismo); sus cursos dejan de estar vinculados
create or replace function public.inst_quitar_docente(docente uuid) returns void
language plpgsql security definer set search_path = public as $$
declare i uuid := public.mi_inst();
begin
  if i is null or not public.es_coord(i) then raise exception 'Solo el coordinador puede quitar docentes'; end if;
  if docente = auth.uid() then raise exception 'No puedes quitarte a ti mismo'; end if;
  update inst_cursos set tutor_id = null where institucion_id = i and tutor_id = docente;
  update cursos set inst_curso_id = null where docente_id = docente and inst_curso_id in (select id from inst_cursos where institucion_id = i);
  delete from inst_miembros where docente_id = docente and institucion_id = i;
end $$;

-- Docentes que vincularon un curso suyo a este curso de la institución (para el tutor y el coordinador)
create or replace function public.inst_docentes_curso(c uuid) returns table (docente_id uuid, nombre text)
language sql stable security definer set search_path = public as $$
  select distinct p.id, p.nombre from cursos cu join perfiles p on p.id = cu.docente_id
  where cu.inst_curso_id = c and (public.es_tutor(c) or public.es_coord(public.inst_de_curso(c)));
$$;

grant execute on function public.inst_info() to authenticated;
grant execute on function public.inst_agregar_docente(text, text) to authenticated;
grant execute on function public.inst_quitar_docente(uuid) to authenticated;
grant execute on function public.inst_docentes_curso(uuid) to authenticated;

notify pgrst, 'reload schema';
