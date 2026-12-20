// Conexión del Gmail del docente (OAuth de Google, permiso único: enviar correos).
//   POST /api/gmail { accion: 'estado' | 'conectar' | 'pausar' | 'desconectar' }  (con sesión)
//   GET  /api/gmail?code=…&state=…   ← Google vuelve aquí después de que el docente da el permiso
import { adminClient, env, responder, leerCuerpo, usuarioActual, cifrar, descifrar, firmar, verificarFirma } from './_lib.js';

export const ALCANCE = 'https://www.googleapis.com/auth/gmail.send';
const redirectUri = () => env('GOOGLE_REDIRECT_URI', 'https://www.zaulink.com/api/gmail');
export const gmailDisponible = () => !!(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET'));

async function tokenGoogle(params) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET'), ...params }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error_description || j.error || 'Google rechazó la solicitud'), { codigo: j.error });
  return j;
}

// Pide a Google un permiso de acceso de corta duración a partir del guardado
export async function accesoGmail(cuenta) {
  const j = await tokenGoogle({ grant_type: 'refresh_token', refresh_token: descifrar(cuenta.token_enc) });
  return j.access_token;
}

const escH = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const volver = (res, estado, msg, enApp) => {
  if (enApp) {   // se conectó desde la app de Android: Google abrió el navegador, hay que volver a la app
    const ok = estado === 'ok';
    res.statusCode = 200; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
    return res.end(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ZauLink</title></head>
<body style="margin:0;font-family:system-ui,sans-serif;background:#b8f5d0;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center">
<div style="background:#fff;padding:28px 22px;border-radius:16px;max-width:360px;margin:16px"><h2 style="margin:0 0 10px">${ok ? '✓ Gmail conectado' : 'No se conectó Gmail'}</h2>
<p>${escH(ok ? `Tus comunicados saldrán desde ${msg}.` : msg)}</p><p><b>Ya puedes cerrar esta ventana y volver a la app de ZauLink.</b></p></div></body></html>`);
  }
  res.statusCode = 302;
  res.setHeader('Location', `/?correo=${estado}${msg ? '&m=' + encodeURIComponent(msg) : ''}`);
  res.setHeader('Cache-Control', 'no-store');
  res.end();
};

export default async function handler(req, res) {
  const admin = adminClient();
  try {
    // ---- Regreso desde Google ----
    if (req.method === 'GET') {
      const { code, state, error } = req.query || {};
      const st = verificarFirma(state);
      if (error) return volver(res, 'cancelado', error === 'access_denied' ? 'No se dio el permiso.' : String(error), st?.a);
      if (!st || !st.u || st.e < Date.now()) return volver(res, 'error', 'El enlace de conexión venció. Inténtalo de nuevo.', st?.a);
      const t = await tokenGoogle({ grant_type: 'authorization_code', code: String(code || ''), redirect_uri: redirectUri() });
      if (!String(t.scope || '').split(' ').includes(ALCANCE)) return volver(res, 'error', 'Falta marcar la casilla «Enviar correo electrónico en tu nombre». Conéctalo otra vez y márcala.', st.a);
      if (!t.refresh_token) return volver(res, 'error', 'Google no entregó el permiso permanente. Quita ZauLink en myaccount.google.com/permissions y conéctalo otra vez.', st.a);
      let email = '';
      try { email = JSON.parse(Buffer.from(String(t.id_token).split('.')[1], 'base64url').toString('utf8')).email || ''; } catch {}
      if (!email) return volver(res, 'error', 'No se pudo leer tu dirección de Gmail.', st.a);
      const { error: e } = await admin.from('cuentas_correo').upsert({ docente_id: st.u, proveedor: 'google', email, token_enc: cifrar(t.refresh_token), activo: true, error: null, actualizado: new Date().toISOString() });
      if (e) throw e;
      return volver(res, 'ok', email, st.a);
    }

    // ---- Acciones del docente ----
    if (req.method !== 'POST') return responder(res, 405, { error: 'Método no permitido' });
    const { user } = await usuarioActual(req, admin);
    const b = await leerCuerpo(req);
    const disponible = gmailDisponible();
    if (b.accion === 'estado') {
      if (!disponible) return responder(res, 200, { disponible: false });
      const { data, error } = await admin.from('cuentas_correo').select('email,activo,error').eq('docente_id', user.id).maybeSingle();
      if (error) return responder(res, 200, { disponible: true, falta_sql: true });
      return responder(res, 200, { disponible: true, conectado: !!data, email: data?.email || '', activo: !!data?.activo, error: data?.error || '' });
    }
    if (!disponible) return responder(res, 400, { error: 'El envío desde Gmail todavía no está configurado en ZauLink.' });
    if (b.accion === 'conectar') {
      const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
        client_id: env('GOOGLE_CLIENT_ID'), redirect_uri: redirectUri(), response_type: 'code',
        scope: 'openid email ' + ALCANCE, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true',
        state: firmar({ u: user.id, e: Date.now() + 15 * 60 * 1000, a: !!b.app }),
      });
      return responder(res, 200, { url });
    }
    if (b.accion === 'pausar') {
      await admin.from('cuentas_correo').update({ activo: !!b.activo, error: null, actualizado: new Date().toISOString() }).eq('docente_id', user.id);
      return responder(res, 200, { ok: true });
    }
    if (b.accion === 'desconectar') {
      const { data } = await admin.from('cuentas_correo').select('token_enc').eq('docente_id', user.id).maybeSingle();
      if (data) { try { await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(descifrar(data.token_enc)), { method: 'POST' }); } catch {} }
      await admin.from('cuentas_correo').delete().eq('docente_id', user.id);
      return responder(res, 200, { ok: true });
    }
    return responder(res, 400, { error: 'Acción desconocida' });
  } catch (err) {
    console.error(err);
    if (req.method === 'GET') return volver(res, 'error', /cuentas_correo|schema cache/i.test(err.message) ? 'Falta ejecutar 10_correo_propio.sql en Supabase.' : 'No se pudo conectar Gmail: ' + err.message);
    responder(res, err.status || 500, { error: err.message || 'Error del servidor' });
  }
}
