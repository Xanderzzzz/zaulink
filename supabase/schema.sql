-- =====================================================================
-- ZauLink · Esquema de base de datos (Supabase / PostgreSQL)
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo: no borra datos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PERFILES (uno por docente; se crea solo al crear el usuario)
-- ---------------------------------------------------------------------
create table if not exists public.perfiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  email            text,
  nombre           text not null default '',
  firma            text not null default '',
  institucion      text not null default '',
  lugar            text not null default '',
  correo_respuesta text not null default '',
  pais             text not null default '593',
  rol              text not null default 'docente' check (rol in ('docente','admin')),
  activo           boolean not null default true,
  licencia_hasta   date,
  plan             text not null default 'basico',
  notas_admin      text not null default '',
  creado           timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. DATOS ACADÉMICOS (cada fila pertenece a un docente)
--    Preparado para crecer: periodos, asignaturas y calificaciones.
-- ---------------------------------------------------------------------
create table if not exists public.periodos (
  id         uuid primary key default gen_random_uuid(),
  docente_id uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  nombre     text not null,                 -- ej. "2026-2027 Sierra"
  activo     boolean not null default true,
  creado     timestamptz not null default now()
);

create table if not exists public.cursos (
  id         uuid primary key default gen_random_uuid(),
  docente_id uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  periodo_id uuid references public.periodos(id) on delete set null,
  nombre     text not null,                 -- ej. "1ro Electrónica A"
  orden      int not null default 0,
  creado     timestamptz not null default now()
);

create table if not exists public.asignaturas (
  id         uuid primary key default gen_random_uuid(),
  docente_id uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  nombre     text not null,
  orden      int not null default 0,
  creado     timestamptz not null default now()
);

create table if not exists public.estudiantes (
  id            uuid primary key default gen_random_uuid(),
  docente_id    uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  curso_id      uuid not null references public.cursos(id) on delete cascade,
  nombre        text not null,
  representante text not null default '',
  correo        text not null default '',
  telefono      text not null default '',
  activo        boolean not null default true,
  creado        timestamptz not null default now()
);

create table if not exists public.tipos_comunicado (
  id         uuid primary key default gen_random_uuid(),
  docente_id uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  clave      text not null default '',      -- identificador interno (celular, faltas...)
  nombre     text not null,
  asunto     text not null default '',
  cuerpo     text not null default '',
  campos     text[] not null default '{}',  -- fecha_reunion, hora_reunion, asignatura, horas
  orden      int not null default 0,
  activo     boolean not null default true,
  creado     timestamptz not null default now()
);

create table if not exists public.comunicados (
  id            uuid primary key default gen_random_uuid(),
  docente_id    uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  estudiante_id uuid references public.estudiantes(id) on delete set null,
  curso_id      uuid references public.cursos(id) on delete set null,
  tipo_id       uuid references public.tipos_comunicado(id) on delete set null,
  tipo_nombre   text not null default '',
  asunto        text not null default '',
  cuerpo        text not null default '',
  canal         text not null default 'correo' check (canal in ('correo','whatsapp')),
  destino       text not null default '',
  estado        text not null default 'enviado',
  creado        timestamptz not null default now()
);

-- Para el futuro: calificaciones y alertas de bajo rendimiento
create table if not exists public.calificaciones (
  id            uuid primary key default gen_random_uuid(),
  docente_id    uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  asignatura_id uuid references public.asignaturas(id) on delete set null,
  periodo_id    uuid references public.periodos(id) on delete set null,
  descripcion   text not null default '',   -- ej. "Parcial 1 - Lección"
  nota          numeric(5,2),
  nota_maxima   numeric(5,2) not null default 10,
  fecha         date not null default current_date,
  creado        timestamptz not null default now()
);

create index if not exists idx_cursos_doc on public.cursos(docente_id);
create index if not exists idx_est_curso on public.estudiantes(curso_id);
create index if not exists idx_est_doc on public.estudiantes(docente_id);
create index if not exists idx_tipos_doc on public.tipos_comunicado(docente_id);
create index if not exists idx_com_doc on public.comunicados(docente_id, creado desc);
create index if not exists idx_com_est on public.comunicados(estudiante_id);
create index if not exists idx_cal_est on public.calificaciones(estudiante_id);

-- ---------------------------------------------------------------------
-- 3. FUNCIONES DE SEGURIDAD
-- ---------------------------------------------------------------------
-- ¿El usuario actual tiene licencia vigente?
create or replace function public.licencia_vigente() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles
    where id = auth.uid() and activo
      and (licencia_hasta is null or licencia_hasta >= current_date)
  );
$$;

-- ¿El usuario actual es administrador?
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and rol = 'admin');
$$;

-- ---------------------------------------------------------------------
-- 4. SEGURIDAD POR FILA: cada docente ve y modifica SOLO lo suyo.
--    Si la licencia vence, puede ver sus datos pero no modificarlos.
-- ---------------------------------------------------------------------
alter table public.perfiles         enable row level security;
alter table public.periodos         enable row level security;
alter table public.cursos           enable row level security;
alter table public.asignaturas      enable row level security;
alter table public.estudiantes      enable row level security;
alter table public.tipos_comunicado enable row level security;
alter table public.comunicados      enable row level security;
alter table public.calificaciones   enable row level security;

drop policy if exists perfil_leer on public.perfiles;
create policy perfil_leer on public.perfiles for select
  using (id = auth.uid() or public.es_admin());

drop policy if exists perfil_editar on public.perfiles;
create policy perfil_editar on public.perfiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- Evita que un docente se cambie a sí mismo el rol, la licencia o el estado
create or replace function public.proteger_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.es_admin() then
    new.rol            := old.rol;
    new.activo         := old.activo;
    new.licencia_hasta := old.licencia_hasta;
    new.plan           := old.plan;
    new.notas_admin    := old.notas_admin;
    new.email          := old.email;
  end if;
  return new;
end $$;
drop trigger if exists trg_proteger_perfil on public.perfiles;
create trigger trg_proteger_perfil before update on public.perfiles
  for each row execute function public.proteger_perfil();

do $$
declare t text;
begin
  foreach t in array array['periodos','cursos','asignaturas','estudiantes','tipos_comunicado','comunicados','calificaciones'] loop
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

-- Un estudiante solo puede ir en un curso del mismo docente
create or replace function public.validar_estudiante() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from cursos where id = new.curso_id and docente_id = new.docente_id) then
    raise exception 'Curso no válido';
  end if;
  return new;
end $$;
drop trigger if exists trg_validar_estudiante on public.estudiantes;
create trigger trg_validar_estudiante before insert or update on public.estudiantes
  for each row execute function public.validar_estudiante();

-- ---------------------------------------------------------------------
-- 5. PLANTILLAS BASE: se copian a cada docente nuevo
-- ---------------------------------------------------------------------
create or replace function public.crear_plantillas_base(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from tipos_comunicado where docente_id = uid) then return; end if;

  insert into tipos_comunicado (docente_id, clave, nombre, campos, orden, asunto, cuerpo) values
  (uid,'celular','Uso frecuente de celular','{}',1,
   'Comunicado preventivo: uso no autorizado de teléfono celular - {estudiante} ({curso})',
$t$Estimado/a {representante}:

Reciba un cordial saludo. La presente tiene como finalidad informarle que, en reiteradas ocasiones, se ha evidenciado que su representado/a, {estudiante}, del curso {curso}, hace uso del teléfono celular durante el desarrollo de las clases, sin autorización del docente y para actividades ajenas al proceso pedagógico.

El uso del teléfono celular durante las clases sin autorización del docente es contrario a las disposiciones establecidas para el normal desarrollo de las actividades educativas.

El presente mensaje se emite con carácter informativo y como llamado de atención preventivo, con la finalidad de solicitar su colaboración para conversar con su representado/a y evitar que esta situación vuelva a repetirse. En caso de persistir esta conducta, se procederá a realizar la convocatoria formal al representante legal.

Agradezco de antemano su atención y colaboración.

Atentamente,
{firma}$t$),

  (uid,'indisciplina','Indisciplina recurrente en clase','{fecha_reunion,hora_reunion}',2,
   'Convocatoria a reunión: indisciplina recurrente - {estudiante} ({curso})',
$t$Estimado/a {representante}:

Reciba un cordial saludo.

Por medio de la presente, me permito convocarle a una reunión con la finalidad de tratar situaciones recurrentes de indisciplina presentadas por su representado/a, {estudiante}, del {curso}, durante el desarrollo de las clases.

Pese a los llamados de atención y orientaciones realizadas previamente, se han continuado presentando conductas que afectan el normal desarrollo de las actividades académicas. Por tal motivo, se considera necesario mantener una reunión con usted, a fin de analizar conjuntamente la situación y establecer los respectivos acuerdos y compromisos.

La reunión se llevará a cabo:
Fecha: {fecha_reunion}
Hora: {hora_reunion}
Lugar: {lugar}

Agradezco de antemano su atención, colaboración y puntual asistencia.

Atentamente,
{firma}$t$),

  (uid,'rendimiento','Convocatoria por bajo rendimiento','{fecha_reunion,hora_reunion}',3,
   'Convocatoria a representante legal - {estudiante} ({curso})',
$t$CONVOCATORIA A REPRESENTANTE LEGAL
Fecha de emisión: {fecha_emision}

Estimado/a: {representante}
Representante legal del estudiante: {estudiante}
Curso: {curso}

Reciba un cordial saludo.

Por medio de la presente, se le convoca a una reunión con la finalidad de tratar el bajo rendimiento académico de su representado/a, analizar su situación académica y establecer compromisos y estrategias conjuntas que permitan mejorar su desempeño escolar, en cumplimiento del principio de corresponsabilidad entre la institución educativa y la familia.

Fecha de la reunión: {fecha_reunion}
Hora: {hora_reunion}
Lugar: {lugar}

Agradecemos su puntual asistencia y compromiso con el proceso educativo de su representado/a.

Atentamente,
{firma}$t$),

  (uid,'faltas','Faltas injustificadas a clase','{asignatura,horas}',4,
   'Notificación de inasistencias injustificadas - {estudiante} ({curso})',
$t${institucion}
NOTIFICACIÓN DE INASISTENCIAS INJUSTIFICADAS
Fecha de emisión: {fecha_emision}

Estimado/a: {representante}
Representante legal del estudiante: {estudiante}
Curso: {curso}
Asignatura: {asignatura}

Reciba un cordial saludo.

Por medio de la presente, se le notifica que su representado/a registra inasistencias injustificadas en la asignatura de {asignatura} durante las horas de clase a mi cargo, conforme al registro de asistencia docente.

Se solicita presentar la respectiva justificación por los canales establecidos por la institución.

REGISTRO DE INASISTENCIAS POR HORA CLASE
Fecha: {fecha_emision}
Hora: {horas}

Agradezco su atención y colaboración.

Atentamente,
{firma}$t$),

  (uid,'tareas','No realiza las tareas enviadas a casa','{asignatura}',5,
   'Notificación de no presentación de tareas - {estudiante} ({curso})',
$t${institucion}
NOTIFICACIÓN DE NO PRESENTACIÓN DE TAREAS
Fecha de emisión: {fecha_emision}

Estimado/a: {representante}
Representante legal del estudiante: {estudiante}
Curso: {curso}

Reciba un cordial saludo.

Por medio de la presente, se informa que su representado/a no ha cumplido con la presentación de las tareas asignadas en {asignatura}, situación que afecta directamente a su rendimiento académico. Se solicita su colaboración en el seguimiento y control del cumplimiento de las responsabilidades académicas de su representado/a. Asimismo, se recuerda que no se receptarán tareas atrasadas, salvo que exista una justificación debidamente emitida por la institución.

Atentamente,
{firma}$t$),

  (uid,'actividades','No realiza las actividades en clase','{asignatura}',6,
   'Notificación de no realización de actividades en clase - {estudiante} ({curso})',
$t${institucion}
NOTIFICACIÓN DE NO REALIZACIÓN DE LAS ACTIVIDADES EN CLASE
Fecha de emisión: {fecha_emision}

Estimado/a: {representante}
Representante legal del estudiante: {estudiante}
Curso: {curso}

Reciba un cordial saludo.

Por medio de la presente, se informa que su representado/a no está cumpliendo con las actividades académicas asignadas durante las horas de clase de {asignatura}, situación que afecta directamente a su proceso de aprendizaje y rendimiento académico. Se solicita su colaboración dialogando con su representado/a y reforzando el compromiso y la responsabilidad en las actividades desarrolladas en clase.

Atentamente,
{firma}$t$),

  (uid,'conducta','Tareas de otras asignaturas o consumo de alimentos','{}',7,
   'Comunicado preventivo: novedad de conducta en clase - {estudiante} ({curso})',
$t$Estimado/a {representante}:

Reciba un cordial saludo.

Por medio del presente, se le informa que el/la estudiante {estudiante}, del {curso}, ha presentado la siguiente conducta durante el desarrollo de las clases: CONSUMO DE ALIMENTOS DURANTE LA CLASE Y/O REALIZACIÓN DE TAREAS CORRESPONDIENTES A OTRAS ASIGNATURAS.

Esta comunicación tiene carácter preventivo y formativo, con el propósito de promover el cumplimiento de los acuerdos de convivencia y la participación responsable en las actividades académicas.

Se solicita cordialmente que, desde el hogar, se mantenga un diálogo reflexivo con el/la estudiante sobre lo sucedido.

Atentamente,
{firma}$t$);
end $$;

-- Permite al docente restaurar sus plantillas (borra las suyas y copia las base)
create or replace function public.restaurar_plantillas() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.licencia_vigente() then raise exception 'Licencia no vigente'; end if;
  delete from tipos_comunicado where docente_id = auth.uid();
  perform public.crear_plantillas_base(auth.uid());
end $$;

-- ---------------------------------------------------------------------
-- 6. AL CREAR UN USUARIO: crear su perfil y sus plantillas
-- ---------------------------------------------------------------------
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
  return new;
end $$;

drop trigger if exists trg_nuevo_usuario on auth.users;
create trigger trg_nuevo_usuario after insert on auth.users
  for each row execute function public.nuevo_usuario();

-- Usuarios creados antes de ejecutar este script
insert into public.perfiles (id, email, correo_respuesta)
  select id, email, coalesce(email,'') from auth.users
  on conflict (id) do nothing;
do $$ declare u record; begin
  for u in select id from public.perfiles loop perform public.crear_plantillas_base(u.id); end loop;
end $$;

-- Permisos de acceso a las tablas (los proyectos nuevos de Supabase no los dan solos).
-- La seguridad por fila (RLS) sigue decidiendo qué filas ve cada docente.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;

-- Funciones que puede llamar la aplicación
revoke all on function public.crear_plantillas_base(uuid) from public, anon, authenticated;
grant execute on function public.restaurar_plantillas() to authenticated;
grant execute on function public.licencia_vigente() to authenticated;
grant execute on function public.es_admin() to authenticated;

-- =====================================================================
-- 7. HACERTE ADMINISTRADOR (ejecutar después de crear tu usuario,
--    cambiando el correo por el tuyo):
--
--    update public.perfiles set rol = 'admin', licencia_hasta = null
--    where email = 'TU_CORREO@gmail.com';
-- =====================================================================
