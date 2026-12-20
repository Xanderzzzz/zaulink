-- =====================================================================
-- ZauLink · Módulo de calificaciones, alertas de bajo rendimiento e informes
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- (después de schema.sql). Es seguro volver a ejecutarlo.
-- =====================================================================

-- 1. Ajustes de evaluación de cada docente
alter table public.perfiles add column if not exists umbral          numeric(4,2) not null default 7;
alter table public.perfiles add column if not exists peso_formativa  numeric(5,2) not null default 70;
alter table public.perfiles add column if not exists alerta_auto     boolean      not null default true;
alter table public.perfiles add column if not exists alerta_min_notas int         not null default 2;

-- 2. Actividades (columnas del cuadro de notas)
create table if not exists public.actividades (
  id            uuid primary key default gen_random_uuid(),
  docente_id    uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  curso_id      uuid not null references public.cursos(id) on delete cascade,
  asignatura_id uuid not null references public.asignaturas(id) on delete cascade,
  trimestre     int  not null check (trimestre between 1 and 3),
  tipo          text not null default 'formativa' check (tipo in ('formativa','sumativa')),
  nombre        text not null,
  fecha         date not null default current_date,
  orden         int  not null default 0,
  creado        timestamptz not null default now()
);
create index if not exists idx_act_curso on public.actividades(curso_id, asignatura_id, trimestre);

-- 3. Calificaciones (una por estudiante y actividad)
alter table public.calificaciones add column if not exists actividad_id uuid references public.actividades(id) on delete cascade;
alter table public.calificaciones add column if not exists curso_id uuid references public.cursos(id) on delete cascade;
alter table public.calificaciones add column if not exists actualizado timestamptz not null default now();
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'calif_unica') then
    alter table public.calificaciones add constraint calif_unica unique (actividad_id, estudiante_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'calif_rango') then
    alter table public.calificaciones add constraint calif_rango check (nota is null or (nota >= 0 and nota <= nota_maxima));
  end if;
end $$;
create index if not exists idx_cal_curso on public.calificaciones(curso_id);

-- Completa curso y asignatura desde la actividad y verifica que todo sea del mismo docente
create or replace function public.preparar_calificacion() returns trigger
language plpgsql security definer set search_path = public as $$
declare a record;
begin
  select * into a from actividades where id = new.actividad_id;
  if a is null or a.docente_id <> new.docente_id then raise exception 'Actividad no válida'; end if;
  if not exists (select 1 from estudiantes where id = new.estudiante_id and curso_id = a.curso_id and docente_id = new.docente_id) then
    raise exception 'Estudiante no válido para esta actividad';
  end if;
  new.curso_id := a.curso_id;
  new.asignatura_id := a.asignatura_id;
  new.descripcion := a.nombre;
  new.actualizado := now();
  return new;
end $$;
drop trigger if exists trg_preparar_calificacion on public.calificaciones;
create trigger trg_preparar_calificacion before insert or update on public.calificaciones
  for each row execute function public.preparar_calificacion();

create or replace function public.validar_actividad() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from cursos where id = new.curso_id and docente_id = new.docente_id)
     or not exists (select 1 from asignaturas where id = new.asignatura_id and docente_id = new.docente_id) then
    raise exception 'Curso o asignatura no válidos';
  end if;
  return new;
end $$;
drop trigger if exists trg_validar_actividad on public.actividades;
create trigger trg_validar_actividad before insert or update on public.actividades
  for each row execute function public.validar_actividad();

-- 4. Alertas de bajo rendimiento ya enviadas (evita repetir el aviso automático)
create table if not exists public.alertas (
  id            uuid primary key default gen_random_uuid(),
  docente_id    uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  asignatura_id uuid not null references public.asignaturas(id) on delete cascade,
  trimestre     int  not null,
  promedio      numeric(5,2),
  canal         text not null default 'correo',
  automatica    boolean not null default false,
  creado        timestamptz not null default now()
);
create index if not exists idx_alertas_est on public.alertas(estudiante_id);

-- 5. Seguridad por fila y permisos (igual que el resto de tablas)
alter table public.actividades enable row level security;
alter table public.alertas     enable row level security;
do $$
declare t text;
begin
  foreach t in array array['actividades','alertas'] loop
    execute format('drop policy if exists %1$s_leer on public.%1$s', t);
    execute format('create policy %1$s_leer on public.%1$s for select using (docente_id = auth.uid())', t);
    execute format('drop policy if exists %1$s_crear on public.%1$s', t);
    execute format('create policy %1$s_crear on public.%1$s for insert with check (docente_id = auth.uid() and public.licencia_vigente())', t);
    execute format('drop policy if exists %1$s_editar on public.%1$s', t);
    execute format('create policy %1$s_editar on public.%1$s for update using (docente_id = auth.uid() and public.licencia_vigente()) with check (docente_id = auth.uid())', t);
    execute format('drop policy if exists %1$s_borrar on public.%1$s', t);
    execute format('create policy %1$s_borrar on public.%1$s for delete using (docente_id = auth.uid() and public.licencia_vigente())', t);
  end loop;
end $$;
grant select, insert, update, delete on public.actividades, public.alertas to authenticated;
grant all on public.actividades, public.alertas to service_role;

-- Un docente no puede cambiarse a sí mismo la licencia (se agregan los campos nuevos como editables)
-- (proteger_perfil ya protege rol, activo, licencia, plan, notas_admin y email)

-- 6. Plantilla «Aviso de bajo rendimiento» (se llena con las notas)
create or replace function public.crear_plantilla_alerta(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from tipos_comunicado where docente_id = uid and clave = 'alerta_notas') then return; end if;
  insert into tipos_comunicado (docente_id, clave, nombre, campos, orden, asunto, cuerpo) values
  (uid, 'alerta_notas', 'Aviso de bajo rendimiento (calificaciones)', '{}', 99,
   'Aviso de bajo rendimiento académico - {estudiante} ({curso})',
$t${institucion}
AVISO DE BAJO RENDIMIENTO ACADÉMICO
Fecha de emisión: {fecha_emision}

Estimado/a: {representante}
Representante legal del estudiante: {estudiante}
Curso: {curso}

Reciba un cordial saludo.

Por medio de la presente, se le informa que su representado/a registra un promedio de {promedio}/10 en {asignatura} durante el {trimestre} trimestre, inferior a la nota mínima de {umbral}/10 requerida para alcanzar los aprendizajes.

Calificaciones registradas:
{notas}

Se solicita su colaboración en el seguimiento del proceso académico de su representado/a. Le invitamos a acercarse a la institución para establecer compromisos que permitan mejorar su desempeño.

Atentamente,
{firma}$t$);
end $$;
revoke all on function public.crear_plantilla_alerta(uuid) from public, anon, authenticated;

create or replace function public.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, email, nombre, correo_respuesta, licencia_hasta)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'nombre', ''),
          coalesce(new.email, ''),
          nullif(new.raw_user_meta_data->>'licencia_hasta','')::date)
  on conflict (id) do nothing;
  perform public.crear_plantillas_base(new.id);
  perform public.crear_plantilla_alerta(new.id);
  return new;
end $$;

create or replace function public.restaurar_plantillas() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.licencia_vigente() then raise exception 'Licencia no vigente'; end if;
  delete from tipos_comunicado where docente_id = auth.uid();
  perform public.crear_plantillas_base(auth.uid());
  perform public.crear_plantilla_alerta(auth.uid());
end $$;
grant execute on function public.restaurar_plantillas() to authenticated;

do $$ declare u record; begin
  for u in select id from public.perfiles loop perform public.crear_plantilla_alerta(u.id); end loop;
end $$;
