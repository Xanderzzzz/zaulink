-- =====================================================================
-- ZauLink · Enviar los comunicados desde el Gmail del propio docente
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Es seguro volver a ejecutarlo.
-- =====================================================================

-- Cuenta de correo conectada por cada docente. El permiso de Google se guarda CIFRADO
-- y solo lo puede leer el servidor de ZauLink (no hay acceso desde el navegador).
create table if not exists public.cuentas_correo (
  docente_id  uuid primary key references public.perfiles(id) on delete cascade,
  proveedor   text not null default 'google' check (proveedor in ('google')),
  email       text not null,
  token_enc   text not null,
  activo      boolean not null default true,
  error       text,
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
alter table public.cuentas_correo enable row level security;   -- sin políticas: solo el servidor
revoke all on public.cuentas_correo from anon, authenticated;
grant all on public.cuentas_correo to service_role;

-- Por dónde salió cada correo (para contar el límite de cada vía)
alter table public.comunicados add column if not exists via text not null default 'resend';

notify pgrst, 'reload schema';
