-- =====================================================================
-- ZauLink · Informe con el Word de la institución (Plan Pro)
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
-- =====================================================================
create table if not exists public.plantillas_word (
  id         uuid primary key default gen_random_uuid(),
  docente_id uuid not null unique default auth.uid() references public.perfiles(id) on delete cascade,
  nombre     text not null default '',
  archivo    text not null,                      -- el .docx en base64
  activa     boolean not null default true,
  creado     timestamptz not null default now(),
  constraint plantilla_word_tamano check (length(archivo) < 4500000)   -- unos 3 MB
);

alter table public.plantillas_word enable row level security;
drop policy if exists plantillas_word_leer on public.plantillas_word;
create policy plantillas_word_leer on public.plantillas_word for select using (docente_id = auth.uid());
drop policy if exists plantillas_word_crear on public.plantillas_word;
create policy plantillas_word_crear on public.plantillas_word for insert
  with check (docente_id = auth.uid() and public.licencia_vigente() and public.tiene_modulo('word'));
drop policy if exists plantillas_word_editar on public.plantillas_word;
create policy plantillas_word_editar on public.plantillas_word for update
  using (docente_id = auth.uid() and public.licencia_vigente() and public.tiene_modulo('word')) with check (docente_id = auth.uid());
drop policy if exists plantillas_word_borrar on public.plantillas_word;
create policy plantillas_word_borrar on public.plantillas_word for delete using (docente_id = auth.uid());

grant select, insert, update, delete on public.plantillas_word to authenticated;
grant all on public.plantillas_word to service_role;
