-- =====================================================================
-- ZauLink · Pago «en 2 cuotas»: el precio anual se paga en 2 meses
-- Ejecutar UNA vez en: Supabase → SQL Editor → New query → pegar → Run
-- Requiere el 21 y el 22. Es seguro volver a ejecutarlo.
--
-- 1.ª cuota: al aprobarla, el docente tiene 1 mes de acceso (prórroga).
-- 2.ª cuota: al aprobarla, se le completa el año.
-- (Internamente el periodo se sigue llamando 'semestral' para no cambiar los datos ya guardados.)
-- =====================================================================
alter table public.pagos add column if not exists cuota smallint;
alter table public.pagos drop constraint if exists pagos_cuota_chk;
alter table public.pagos add constraint pagos_cuota_chk check (cuota is null or (periodo = 'semestral' and cuota in (1, 2)));

notify pgrst, 'reload schema';
