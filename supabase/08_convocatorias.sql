-- =====================================================================
-- ZauLink · Convocatorias por imprimir (formato de la institución)
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
-- =====================================================================

-- ¿El usuario tiene habilitado un formato propio de institución? (lo marca el administrador)
create or replace function public.tiene_formato(f text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and (rol = 'admin' or f = any(modulos)));
$$;
grant execute on function public.tiene_formato(text) to authenticated;

-- Cada convocatoria enviada queda en la lista para imprimir en el formato institucional
create table if not exists public.convocatorias (
  id            uuid primary key default gen_random_uuid(),
  docente_id    uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  tipo_id       uuid references public.tipos_comunicado(id) on delete set null,
  motivo        text not null default 'otros' check (motivo in ('disciplina','academico','otros')),
  asignatura    text not null default '',
  fecha_reunion date,
  hora_reunion  text not null default '',
  emitida       date not null default current_date,
  impresa       boolean not null default false,
  creado        timestamptz not null default now()
);
create index if not exists idx_convocatorias_docente on public.convocatorias(docente_id, impresa);

alter table public.convocatorias enable row level security;
drop policy if exists convocatorias_leer on public.convocatorias;
create policy convocatorias_leer on public.convocatorias for select using (docente_id = auth.uid());
drop policy if exists convocatorias_crear on public.convocatorias;
create policy convocatorias_crear on public.convocatorias for insert
  with check (docente_id = auth.uid() and public.licencia_vigente() and public.tiene_formato('cpp'));
drop policy if exists convocatorias_editar on public.convocatorias;
create policy convocatorias_editar on public.convocatorias for update
  using (docente_id = auth.uid()) with check (docente_id = auth.uid());
drop policy if exists convocatorias_borrar on public.convocatorias;
create policy convocatorias_borrar on public.convocatorias for delete using (docente_id = auth.uid());

grant select, insert, update, delete on public.convocatorias to authenticated;
grant all on public.convocatorias to service_role;

notify pgrst, 'reload schema';

-- Enlace temporal de descarga de cada citación (se envía por WhatsApp)
alter table public.convocatorias add column if not exists token text;
alter table public.convocatorias add column if not exists vence date;
create unique index if not exists idx_convocatorias_token on public.convocatorias(token) where token is not null;

notify pgrst, 'reload schema';
