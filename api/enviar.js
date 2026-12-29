// Envía un comunicado por correo desde el servidor (Resend) y lo registra.
import { adminClient, env, responder, leerCuerpo, usuarioActual, licenciaVigente, correoValido } from './_lib.js';
import { accesoGmail, gmailDisponible } from './gmail.js';

// Convierte el texto del comunicado en un correo HTML sencillo y limpio (sin enlaces ni imágenes)
const escHtml = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Encabezados con tildes y eñes (RFC 2047) y mensaje MIME para la API de Gmail
const enc = t => '=?UTF-8?B?' + Buffer.from(String(t), 'utf8').toString('base64') + '?=';
const b64lineas = t => Buffer.from(String(t), 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n');
function mimeGmail({ nombre, email, destino, asunto, texto, html }) {
  const lim = 'zl' + Date.now().toString(36) + Math.random().toString(36).slice(2);
  return [
    `From: ${enc(nombre)} <${email}>`, `To: ${destino}`, `Subject: ${enc(asunto)}`, 'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${lim}"`, '',
    `--${lim}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64lineas(texto),
    `--${lim}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64lineas(html),
    `--${lim}--`, '',
  ].join('\r\n');
}
async function enviarPorGmail(cuenta, datos) {
  const acceso = await accesoGmail(cuenta);
  const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST', headers: { Authorization: `Bearer ${acceso}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: Buffer.from(mimeGmail(datos), 'utf8').toString('base64url') }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error?.message || 'Gmail rechazó el envío'), { http: r.status });
  return j;
}

function htmlCorreo(cuerpo, pie, enlace) {
  const parrafos = String(cuerpo).split(/\n{2,}/).map(p => `<p style="margin:0 0 14px">${escHtml(p).replace(/\n/g, '<br>')}</p>`).join('')
    + (enlace ? `<p style="margin:22px 0 6px;text-align:center"><a href="${escHtml(enlace)}" style="display:inline-block;background:#1e8e4f;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 22px;border-radius:10px">Ver la citación y confirmar que la recibí</a></p><p style="margin:0;text-align:center;font-size:12px;color:#777">Por favor, toque el botón para confirmar al docente que recibió esta convocatoria.</p>` : '');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f4"><div style="max-width:620px;margin:0 auto;padding:24px 16px">
<div style="background:#ffffff;border-radius:10px;padding:28px 24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1a1a1a">${parrafos}</div>
<p style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#777;margin:14px 4px 0">${escHtml(pie)}</p>
</div></body></html>`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { error: 'Método no permitido' });
  try {
    const admin = adminClient();
    const { user, perfil } = await usuarioActual(req, admin);
    if (!licenciaVigente(perfil)) return responder(res, 403, { error: 'Tu licencia no está activa. Comunícate con el administrador.' });

    const b = await leerCuerpo(req);
    const asunto = String(b.asunto || '').slice(0, 300).replace(/[\r\n]+/g, ' ').trim();
    const cuerpo = String(b.cuerpo || '').slice(0, 20000).trim();
    if (!b.estudiante_id || !asunto || !cuerpo) return responder(res, 400, { error: 'Faltan datos del comunicado' });
    // Convocatoria con citación en línea: botón para ver la citación y confirmar la recepción
    const host = String(req.headers?.['x-forwarded-host'] || req.headers?.host || 'zaulink.com').replace(/[^A-Za-z0-9.:\-]/g, '');
    const enlace = /^[A-Za-z0-9]{16,40}$/.test(String(b.conv_token || '')) ? `https://${host}/c/${b.conv_token}?v=correo` : '';
    const textoEnlace = enlace ? `\n\nVea la citación y confirme que la recibió: ${enlace}` : '';

    const { data: est, error: e1 } = await admin.from('estudiantes')
      .select('id, nombre, correo, curso_id').eq('id', b.estudiante_id).eq('docente_id', user.id).single();
    if (e1 || !est) return responder(res, 404, { error: 'Estudiante no encontrado' });
    const destino = String(est.correo || '').trim();
    if (!correoValido(destino)) return responder(res, 400, { error: 'El representante no tiene un correo válido' });

    let tipo = null;
    if (b.tipo_id) {
      const { data } = await admin.from('tipos_comunicado').select('id, nombre').eq('id', b.tipo_id).eq('docente_id', user.id).single();
      tipo = data || null;
    }

    // Evita envíos repetidos por doble toque (mismo mensaje en los últimos 10 minutos)
    const hace10 = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: rep } = await admin.from('comunicados').select('id')
      .eq('docente_id', user.id).eq('estudiante_id', est.id).eq('canal', 'correo')
      .eq('asunto', asunto).eq('cuerpo', cuerpo).gte('creado', hace10).limit(1);
    if (rep && rep.length) return responder(res, 200, { ok: true, repetido: true, destino });

    // ¿El docente conectó su Gmail? Entonces el correo sale desde su cuenta (y queda en sus «Enviados»)
    let cuenta = null;
    if (gmailDisponible()) {
      const { data } = await admin.from('cuentas_correo').select('*').eq('docente_id', user.id).eq('activo', true).maybeSingle();
      cuenta = data || null;
    }
    const inicioDia = new Date(); inicioDia.setUTCHours(5, 0, 0, 0); // medianoche en Ecuador (UTC-5)
    if (inicioDia > new Date()) inicioDia.setUTCDate(inicioDia.getUTCDate() - 1);
    const contarHoy = async via => {
      let qy = admin.from('comunicados').select('id', { count: 'exact', head: true }).eq('docente_id', user.id).eq('canal', 'correo').gte('creado', inicioDia.toISOString());
      if (via) qy = qy.eq('via', via);
      const { count, error } = await qy; return error ? null : (count || 0);
    };
    const nombre = (perfil.nombre || 'Docente').replace(/[<>"\r\n]/g, '').slice(0, 80);
    const institucion = perfil.institucion ? ' · ' + perfil.institucion.replace(/[\r\n]/g, ' ') : '';
    let via = 'resend', aviso = '', hoy = 0, limite = 0;

    if (cuenta) {
      limite = parseInt(env('LIMITE_GMAIL', '150'), 10) || 150;
      hoy = await contarHoy('gmail');
      if (hoy >= limite) return responder(res, 429, { error: `Llegaste al límite de ${limite} correos de hoy desde tu Gmail. Puedes seguir usando WhatsApp.` });
      const pie = `Mensaje enviado por ${nombre}${institucion} mediante ZauLink.`;
      try {
        await enviarPorGmail(cuenta, { nombre, email: cuenta.email, destino, asunto, texto: cuerpo + textoEnlace + `\n\n--\n${pie}`, html: htmlCorreo(cuerpo, pie, enlace) });
        via = 'gmail';
      } catch (err) {
        console.error('Gmail', err.http, err.codigo, err.message);
        const perdido = err.codigo === 'invalid_grant' || err.http === 401 || err.http === 403;
        if (perdido) await admin.from('cuentas_correo').update({ activo: false, error: 'Google retiró el permiso. Vuelve a conectar tu Gmail.', actualizado: new Date().toISOString() }).eq('docente_id', user.id);
        aviso = perdido ? 'Tu Gmail se desconectó; este correo salió desde ZauLink. Vuelve a conectarlo en «Mi perfil».' : 'Gmail no respondió; este correo salió desde ZauLink.';
      }
    }

    if (via === 'resend') {
      // Límite diario por docente (protege la cuota de correos de ZauLink)
      const esPro = perfil.rol === 'admin' || perfil.plan === 'pro';
      limite = esPro ? (parseInt(env('LIMITE_DIARIO', '150'), 10) || 150) : (parseInt(env('LIMITE_BASICO', '50'), 10) || 50);
      const enPrueba = perfil.en_prueba && perfil.rol !== 'admin';
      if (enPrueba) limite = Math.min(limite, parseInt(env('LIMITE_PRUEBA', '10'), 10) || 10);
      hoy = (await contarHoy('resend')) ?? (await contarHoy());
      if (enPrueba && hoy >= limite) return responder(res, 429, { error: `Durante la prueba gratis puedes enviar ${limite} correos al día. Puedes seguir por WhatsApp o elegir tu plan en «Mi perfil».` });
      if (hoy >= limite) return responder(res, 429, { error: esPro
        ? `Llegaste al límite de ${limite} correos de hoy. Puedes seguir usando WhatsApp.`
        : `Llegaste al límite de ${limite} correos de hoy de tu plan Básico. Puedes seguir por WhatsApp o pasar al plan Pro.` });

      const remitente = env('CORREO_REMITENTE', 'avisos@zaulink.com');
      const pie = `Mensaje enviado por ${nombre}${institucion}. Para responder, use la opción «Responder» de su correo.`;
      const envio = {
        from: `${nombre} <${remitente}>`,
        to: [destino],
        subject: asunto,
        text: cuerpo + textoEnlace + `\n\n--\n${pie}`,
        html: htmlCorreo(cuerpo, pie, enlace),   // versión con formato además del texto: mejora la entrega
      };
      if (correoValido(perfil.correo_respuesta)) envio.reply_to = perfil.correo_respuesta.trim();

      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(envio),
      });
      const rj = await r.json().catch(() => ({}));
      if (!r.ok) {
        console.error('Resend', r.status, rj);
        return responder(res, 502, { error: 'No se pudo enviar el correo: ' + (rj.message || r.status) });
      }
    }

    const fila = {
      docente_id: user.id, estudiante_id: est.id, curso_id: est.curso_id,
      tipo_id: tipo?.id || null, tipo_nombre: tipo?.nombre || String(b.tipo_nombre || '').slice(0, 120),
      asunto, cuerpo, canal: 'correo', destino, estado: 'enviado',
    };
    let ins = await admin.from('comunicados').insert({ ...fila, via }).select('id').single();
    if (ins.error && /via/.test(ins.error.message || '')) ins = await admin.from('comunicados').insert(fila).select('id').single();

    responder(res, 200, { ok: true, id: ins.data?.id || null, destino, via, desde: via === 'gmail' ? cuenta.email : '', aviso, usados: hoy + 1, limite });
  } catch (err) {
    console.error(err);
    responder(res, err.status || 500, { error: err.message || 'Error del servidor' });
  }
}
