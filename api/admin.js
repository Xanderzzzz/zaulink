// Panel de administrador: crear docentes, licencias, contraseñas.
import { adminClient, responder, leerCuerpo, usuarioActual, correoValido } from './_lib.js';

const MODULOS = ['calificaciones', 'cpp', 'sucre', 'amazonas', 'bolanos'];
// Formatos propios de una institución que el administrador habilita por docente (se conservan al cambiar de plan)
const FORMATOS = ['cpp', 'sucre', 'amazonas', 'bolanos'];
const PLANES = ['basico', 'pro'];
const fecha = s => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
// Actualiza el perfil quitando la marca de prueba; si aún no existe esa columna (falta el SQL 22), lo hace sin ella.
async function guardarPerfil(admin, id, cambios) {
  let { error } = await admin.from('perfiles').update({ ...cambios, en_prueba: false }).eq('id', id);
  if (error && /en_prueba/.test(error.message || '')) ({ error } = await admin.from('perfiles').update(cambios).eq('id', id));
  if (error) throw error;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { error: 'Método no permitido' });
  try {
    const admin = adminClient();
    const { perfil } = await usuarioActual(req, admin);
    if (perfil.rol !== 'admin') return responder(res, 403, { error: 'Solo el administrador puede hacer esto' });
    const b = await leerCuerpo(req);

    if (b.accion === 'listar') {
      const { data: perfiles, error } = await admin.from('perfiles')
        .select('*').order('creado', { ascending: false });
      if (error) throw error;
      const hace30 = new Date(Date.now() - 30 * 864e5).toISOString();
      const filas = await Promise.all(perfiles.map(async p => {
        const [{ count: est }, { count: com }] = await Promise.all([
          admin.from('estudiantes').select('id', { count: 'exact', head: true }).eq('docente_id', p.id),
          admin.from('comunicados').select('id', { count: 'exact', head: true }).eq('docente_id', p.id).gte('creado', hace30),
        ]);
        return { ...p, estudiantes: est || 0, comunicados30: com || 0 };
      }));
      return responder(res, 200, { ok: true, docentes: filas });
    }

    if (b.accion === 'crear') {
      const email = String(b.email || '').trim().toLowerCase();
      const password = String(b.password || '');
      if (!correoValido(email)) return responder(res, 400, { error: 'Correo no válido' });
      if (password.length < 8) return responder(res, 400, { error: 'La contraseña debe tener al menos 8 caracteres' });
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { nombre: String(b.nombre || '').slice(0, 120), licencia_hasta: fecha(b.licencia_hasta) || '' },
      });
      if (error) return responder(res, 400, { error: error.message.includes('already') ? 'Ya existe un usuario con ese correo' : error.message });
      // La licencia la pone siempre el administrador (la base de datos ya no la toma de los datos del registro)
      const extra = { licencia_hasta: fecha(b.licencia_hasta) }; if (PLANES.includes(b.plan)) extra.plan = b.plan;
      if (Array.isArray(b.modulos)) extra.modulos = b.modulos.filter(m => MODULOS.includes(m));
      await guardarPerfil(admin, data.user.id, extra);
      return responder(res, 200, { ok: true, id: data.user.id });
    }

    if (b.accion === 'actualizar') {
      if (!b.id) return responder(res, 400, { error: 'Falta el docente' });
      const cambios = {};
      if ('activo' in b) cambios.activo = !!b.activo;
      if ('licencia_hasta' in b) cambios.licencia_hasta = fecha(b.licencia_hasta);
      if ('plan' in b) {
        if (!PLANES.includes(b.plan)) return responder(res, 400, { error: 'Plan no válido' });
        cambios.plan = b.plan;
        const { data: actual } = await admin.from('perfiles').select('modulos').eq('id', b.id).single();
        cambios.modulos = (actual?.modulos || []).filter(m => FORMATOS.includes(m));
      }
      if ('notas_admin' in b) cambios.notas_admin = String(b.notas_admin || '').slice(0, 1000);
      if ('modulos' in b) cambios.modulos = (Array.isArray(b.modulos) ? b.modulos : []).filter(m => MODULOS.includes(m));
      if ('licencia_hasta' in cambios || 'plan' in cambios) await guardarPerfil(admin, b.id, cambios);
      else { const { error } = await admin.from('perfiles').update(cambios).eq('id', b.id); if (error) throw error; }
      return responder(res, 200, { ok: true });
    }

    // ---- Plan Institucional (SQL 19) ----
    if (b.accion === 'inst_listar') {
      const [{ data: insts, error }, { data: miembros }] = await Promise.all([
        admin.from('instituciones').select('*').order('nombre'), admin.from('inst_miembros').select('*')]);
      if (error) throw error;
      return responder(res, 200, { ok: true, instituciones: insts || [], miembros: miembros || [] });
    }
    if (b.accion === 'inst_crear') {
      const nombre = String(b.nombre || '').trim().slice(0, 160);
      if (!nombre) return responder(res, 400, { error: 'Escribe el nombre de la institución' });
      const { data, error } = await admin.from('instituciones').insert({ nombre, amie: String(b.amie || '').trim().slice(0, 20) }).select().single();
      if (error) throw error;
      return responder(res, 200, { ok: true, institucion: data });
    }
    if (b.accion === 'inst_asignar') {
      if (!b.id) return responder(res, 400, { error: 'Falta el docente' });
      if (!b.institucion_id) {
        await admin.from('inst_cursos').update({ tutor_id: null }).eq('tutor_id', b.id);
        await admin.from('cursos').update({ inst_curso_id: null }).eq('docente_id', b.id).not('inst_curso_id', 'is', null);
        const { error } = await admin.from('inst_miembros').delete().eq('docente_id', b.id);
        if (error) throw error;
        return responder(res, 200, { ok: true });
      }
      const rol = b.rol === 'coordinador' ? 'coordinador' : 'docente';
      const { data: antes } = await admin.from('inst_miembros').select('institucion_id').eq('docente_id', b.id).maybeSingle();
      if (antes && antes.institucion_id !== b.institucion_id) {
        await admin.from('inst_cursos').update({ tutor_id: null }).eq('tutor_id', b.id);
        await admin.from('cursos').update({ inst_curso_id: null }).eq('docente_id', b.id).not('inst_curso_id', 'is', null);
      }
      const { error } = await admin.from('inst_miembros').upsert({ docente_id: b.id, institucion_id: b.institucion_id, rol }, { onConflict: 'docente_id' });
      if (error) throw error;
      return responder(res, 200, { ok: true });
    }

    // ---- Pagos reportados por los docentes (SQL 21) ----
    if (b.accion === 'pagos_listar') {
      const { data, error } = await admin.from('pagos').select('*').order('creado', { ascending: false }).limit(60);
      if (error) throw error;
      const ids = [...new Set(data.map(x => x.docente_id))];
      const { data: per } = ids.length ? await admin.from('perfiles').select('id,nombre,email,plan,licencia_hasta').in('id', ids) : { data: [] };
      const m = Object.fromEntries((per || []).map(x => [x.id, x]));
      return responder(res, 200, { ok: true, pagos: data.map(x => ({ ...x, docente: m[x.docente_id] || null })) });
    }

    if (b.accion === 'pago_resolver') {
      if (!b.id) return responder(res, 400, { error: 'Falta el pago' });
      const { data: pago, error: e1 } = await admin.from('pagos').select('*').eq('id', b.id).single();
      if (e1) throw e1;
      if (pago.estado !== 'pendiente') return responder(res, 400, { error: 'Este pago ya fue revisado' });
      const nota = String(b.nota || '').slice(0, 300);
      if (!b.aprobar) {
        const { error } = await admin.from('pagos').update({ estado: 'rechazado', nota_admin: nota, revisado: new Date().toISOString() }).eq('id', b.id);
        if (error) throw error;
        return responder(res, 200, { ok: true });
      }
      const { data: doc, error: e2 } = await admin.from('perfiles').select('plan,licencia_hasta,modulos').eq('id', pago.docente_id).single();
      if (e2) throw e2;
      // Mismo plan: se suma desde el vencimiento (si aún no vence). Cambio de plan: empieza hoy.
      const hoy = new Date().toISOString().slice(0, 10);
      const base = doc.plan === pago.plan && doc.licencia_hasta && doc.licencia_hasta > hoy ? doc.licencia_hasta : hoy;
      const d = new Date(base + 'T12:00:00Z');
      // «En 2 cuotas» (periodo 'semestral'): la 1.ª da 1 mes de prórroga; la 2.ª completa el año
      // (se suman 11 meses a la fecha que dejó la 1.ª, aunque haya pagado tarde).
      const cuota2 = pago.periodo === 'semestral' && pago.cuota === 2 && doc.plan === pago.plan && doc.licencia_hasta;
      if (cuota2) { d.setTime(new Date(doc.licencia_hasta + 'T12:00:00Z').getTime()); d.setUTCMonth(d.getUTCMonth() + 11); }
      else if (pago.periodo === 'anual') d.setUTCFullYear(d.getUTCFullYear() + 1);
      else d.setUTCMonth(d.getUTCMonth() + 1);   // mensual o 1.ª cuota
      const hasta = d.toISOString().slice(0, 10);
      const cambios = { plan: pago.plan, licencia_hasta: hasta, activo: true };
      if (doc.plan !== pago.plan) cambios.modulos = (doc.modulos || []).filter(m => FORMATOS.includes(m));
      await guardarPerfil(admin, pago.docente_id, cambios);
      const { error: e4 } = await admin.from('pagos').update({ estado: 'aprobado', nota_admin: nota, revisado: new Date().toISOString() }).eq('id', b.id);
      if (e4) throw e4;
      return responder(res, 200, { ok: true, hasta });
    }

    if (b.accion === 'clave') {
      const password = String(b.password || '');
      if (!b.id || password.length < 8) return responder(res, 400, { error: 'La contraseña debe tener al menos 8 caracteres' });
      const { error } = await admin.auth.admin.updateUserById(b.id, { password });
      if (error) throw error;
      return responder(res, 200, { ok: true });
    }

    responder(res, 400, { error: 'Acción desconocida' });
  } catch (err) {
    console.error(err);
    const m = String(err.message || '');
    const col = m.match(/'(\w+)' column/);
    if (/'?pagos'?|datos_cobro/.test(m) && /does not exist|schema cache|not find/i.test(m)) return responder(res, 500, { error: 'Falta crear las tablas de pagos: ejecuta en Supabase el archivo supabase/21_pagos.sql.' });
    if (/instituciones|inst_miembros|inst_cursos/.test(m) && /does not exist|schema cache|not find/i.test(m)) return responder(res, 500, { error: 'Falta crear las tablas del Plan Institucional: ejecuta en Supabase el archivo 19_plan_institucional.sql.' });
    if (/schema cache/i.test(m) && col) return responder(res, 500, { error: `Falta actualizar la base de datos (columna «${col[1]}»). Ejecuta en Supabase el archivo SQL más reciente de la carpeta supabase y, si persiste: notify pgrst, 'reload schema';` });
    responder(res, err.status || 500, { error: m || 'Error del servidor' });
  }
}
