// Tarea programada (Vercel Cron, cada mañana): envía a los docentes Pro que lo activaron
// un correo con los representantes que tienen cita hoy. Protegida con CRON_SECRET.
import { adminClient, env, responder } from './_lib.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Fecha de hoy en Ecuador (AAAA-MM-DD)
const hoyEcuador = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export default async function handler(req, res) {
  const secreto = env('CRON_SECRET');
  const h = req.headers.authorization || req.headers.Authorization || '';
  if (!secreto || h !== `Bearer ${secreto}`) return responder(res, 401, { error: 'No autorizado' });
  try {
    const admin = adminClient(), hoy = hoyEcuador();
    const { data: perfiles, error: e1 } = await admin.from('perfiles').select('id,nombre,email,plan,rol,activo,licencia_hasta,resumen_citas').eq('resumen_citas', true).eq('activo', true);
    if (e1) throw e1;
    const docentes = (perfiles || []).filter(p => (p.plan === 'pro' || p.rol === 'admin') && (!p.licencia_hasta || p.licencia_hasta >= hoy) && p.email);
    let enviados = 0;
    for (const p of docentes) {
      const { data: citas } = await admin.from('citas').select('hora,motivo,asignatura,estudiantes(nombre,representante),cursos(nombre)').eq('docente_id', p.id).eq('fecha', hoy).eq('estado', 'pendiente').order('hora');
      if (!citas?.length) continue;
      const filas = citas.map(c => `${c.hora || '—'} · ${c.estudiantes?.nombre || ''} (${c.cursos?.nombre || ''}) · Representante: ${c.estudiantes?.representante || 'sin registrar'} · ${c.motivo || ''}`);
      const texto = `Buenos días${p.nombre ? ', ' + p.nombre : ''}.\n\nHoy te visitan ${citas.length} representante${citas.length > 1 ? 's' : ''}:\n\n${filas.map(f => '- ' + f).join('\n')}\n\nDespués de cada cita, marca en ZauLink si el representante asistió: https://zaulink.com\n\nZauLink`;
      const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111"><p>Buenos días${p.nombre ? ', ' + esc(p.nombre) : ''}.</p><p><b>Hoy te visitan ${citas.length} representante${citas.length > 1 ? 's' : ''}:</b></p><ul>${citas.map(c => `<li><b>${esc(c.hora || '—')}</b> · ${esc(c.estudiantes?.nombre || '')} (${esc(c.cursos?.nombre || '')}) · Representante: ${esc(c.estudiantes?.representante || 'sin registrar')} · ${esc(c.motivo || '')}</li>`).join('')}</ul><p>Después de cada cita, marca en <a href="https://zaulink.com">ZauLink</a> si el representante asistió.</p><p style="color:#666;font-size:13px">Recibes este correo porque lo activaste en Mi perfil de ZauLink.</p></div>`;
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: `ZauLink <${env('CORREO_REMITENTE', 'avisos@zaulink.com')}>`, to: [p.email], subject: `Hoy te visitan ${citas.length} representante${citas.length > 1 ? 's' : ''}`, text: texto, html }),
      });
      if (r.ok) enviados++; else console.error('Resend', r.status, await r.text().catch(() => ''));
    }
    responder(res, 200, { ok: true, fecha: hoy, docentes: docentes.length, enviados });
  } catch (err) {
    console.error(err);
    responder(res, 500, { error: err.message || 'Error' });
  }
}
