// Registro propio de docentes con prueba gratis (SQL 22).
// Crea la cuenta sin confirmar y envía por Resend un correo con el enlace para activarla.
// Así se comprueba que el correo es del docente antes de que pueda usar ZauLink
// (evita que alguien use la plataforma para enviar correos desde una cuenta falsa).
import { adminClient, responder, leerCuerpo, correoValido, env } from './_lib.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function correoActivar(nombre, enlace, dias, plan) {
  const t = `Hola ${nombre}:\n\nGracias por registrarte en ZauLink. Para activar tu cuenta abre este enlace:\n${enlace}\n\nTendrás ${dias} días gratis del Plan ${plan}. Si no fuiste tú, ignora este correo.\n\n— ZauLink`;
  const h = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:auto;padding:24px;color:#111">
   <p style="font-size:22px;font-weight:800;margin:0 0 16px">Zau<span style="background:#bbf7d0;padding:0 4px;border-radius:4px">Link</span></p>
   <p>Hola <b>${esc(nombre)}</b>:</p>
   <p>Gracias por registrarte en ZauLink. Toca el botón para activar tu cuenta:</p>
   <p style="margin:24px 0"><a href="${esc(enlace)}" style="background:#111;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700;display:inline-block">Activar mi cuenta</a></p>
   <p>Tendrás <b>${dias} días gratis del Plan ${esc(plan)}</b> para probar todo.</p>
   <p style="color:#666;font-size:13px">Si no fuiste tú, ignora este correo. El enlace vence en 24 horas.</p></div>`;
  return { t, h };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { error: 'Método no permitido' });
  try {
    const b = await leerCuerpo(req);
    if (b.web) return responder(res, 200, { ok: true });            // campo trampa: lo llenan solo los robots
    const nombre = String(b.nombre || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    const email = String(b.email || '').trim().toLowerCase();
    const password = String(b.password || '');
    const institucion = String(b.institucion || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    if (nombre.length < 5) return responder(res, 400, { error: 'Escribe tus nombres y apellidos' });
    if (!correoValido(email)) return responder(res, 400, { error: 'Correo no válido' });
    if (password.length < 8) return responder(res, 400, { error: 'La contraseña debe tener al menos 8 caracteres' });
    if (!b.acepto || !b.autoriza) return responder(res, 400, { error: 'Debes aceptar los Términos y condiciones, la Política de privacidad y la declaración de autorización' });
    const version = /^[0-9A-Za-z.\-]{1,20}$/.test(String(b.version || '')) ? String(b.version) : '';

    const admin = adminClient();
    // El registro solo funciona si ya se ejecutó el SQL 22 (si no, una cuenta nueva quedaría sin vencimiento)
    const { data: conf, error: eConf } = await admin.from('datos_cobro').select('registro_abierto,prueba_dias,prueba_plan').eq('id', 1).maybeSingle();
    if (eConf || !conf) return responder(res, 503, { error: 'El registro aún no está disponible. Comunícate con ZauLink.' });
    if (!conf.registro_abierto) return responder(res, 403, { error: 'El registro está cerrado por ahora. Comunícate con ZauLink para crear tu cuenta.' });

    // Freno contra abusos: máximo 30 registros por hora en todo ZauLink
    const hace1h = new Date(Date.now() - 3600e3).toISOString();
    const { count } = await admin.from('perfiles').select('id', { count: 'exact', head: true }).eq('origen', 'registro').gte('creado', hace1h);
    if ((count || 0) >= 30) return responder(res, 429, { error: 'Hay muchos registros en este momento. Inténtalo en una hora.' });

    const host = req.headers['x-forwarded-host'] || req.headers.host || 'zaulink.com';
    const redirectTo = `https://${host}/?bienvenida=1`;
    let enlace = '', uid = null;
    const r1 = await admin.auth.admin.generateLink({ type: 'signup', email, password, options: { data: { nombre, origen: 'registro' }, redirectTo } });
    if (r1.error) {
      if (!/already|registered|exists/i.test(r1.error.message)) throw r1.error;
      // Ya existe: si nunca confirmó, se le reenvía el enlace (con la contraseña nueva); si ya confirmó, que inicie sesión
      const { data: per } = await admin.from('perfiles').select('id').eq('email', email).maybeSingle();
      const u = per ? (await admin.auth.admin.getUserById(per.id)).data?.user : null;
      if (!u || u.email_confirmed_at) return responder(res, 400, { error: 'Ya existe una cuenta con ese correo. Inicia sesión o usa «Olvidé mi contraseña».' });
      await admin.auth.admin.updateUserById(u.id, { password, user_metadata: { ...u.user_metadata, nombre } });
      const r2 = await admin.auth.admin.generateLink({ type: 'magiclink', email, options: { redirectTo } });
      if (r2.error) throw r2.error;
      enlace = r2.data.properties.action_link;
      uid = u.id;
    } else {
      enlace = r1.data.properties.action_link;
      if (institucion) await admin.from('perfiles').update({ institucion }).eq('id', r1.data.user.id);
      uid = r1.data.user.id;
    }

    // Prueba del consentimiento (SQL 24): versión aceptada, fecha del servidor y declaración de autorización
    if (uid && version) {
      const { error: eAc } = await admin.from('perfiles').update({ terminos_version: version, terminos_aceptados_en: new Date().toISOString(), declara_autorizacion: true }).eq('id', uid);
      if (eAc && !/terminos_version|declara_autorizacion|terminos_aceptados_en/.test(eAc.message || '')) console.error('registro aceptación', eAc);
    }
    const plan = conf.prueba_plan === 'pro' ? 'Pro' : 'Básico';
    const { t, h } = correoActivar(nombre, enlace, conf.prueba_dias, plan);
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `ZauLink <${env('CORREO_REMITENTE', 'avisos@zaulink.com')}>`, to: [email], subject: 'Activa tu cuenta de ZauLink', text: t, html: h }),
    });
    if (!r.ok) { console.error('registro resend', r.status, await r.text().catch(() => '')); return responder(res, 502, { error: 'No pudimos enviar el correo de activación. Inténtalo de nuevo en unos minutos.' }); }
    return responder(res, 200, { ok: true, dias: conf.prueba_dias, plan });
  } catch (e) {
    console.error('registro', e);
    return responder(res, 500, { error: 'No se pudo crear la cuenta. Inténtalo de nuevo.' });
  }
}
