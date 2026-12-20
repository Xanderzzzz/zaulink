// Utilidades compartidas por las funciones del servidor (no es un endpoint).
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

export const env = (k, def = '') => (process.env[k] ?? def).toString().trim().replace(/^["']+|["']+$/g, '').trim();

// Acepta la URL de Supabase aunque venga con espacios, barra final, /rest/v1 o solo el ID del proyecto.
export function supabaseUrl() {
  let u = env('SUPABASE_URL');
  const panel = u.match(/supabase\.com\/dashboard\/project\/([a-z0-9]{15,})/i);
  if (panel) return `https://${panel[1]}.supabase.co`;
  if (/^[a-z0-9]{15,}$/i.test(u)) return `https://${u}.supabase.co`;
  if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
  return u.replace(/\/(rest|auth)\/v1.*$/i, '').replace(/\/+$/, '');
}

// Las claves nunca llevan espacios: se quitan por si se copiaron con saltos de línea.
export const clave = k => env(k).replace(/[\s\u200B-\u200D\uFEFF]+/g, '');
export const claveRecortada = k => /[^A-Za-z0-9._\-]/.test(clave(k));

// Revisa qué tipo de clave es: 'anon', 'service_role' o '' si no se reconoce.
export function tipoClave(k) {
  if (/^sb_publishable_/.test(k)) return 'anon';
  if (/^sb_secret_/.test(k)) return 'service_role';
  const partes = k.split('.');
  if (partes.length === 3) {
    try { return JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8')).role || ''; } catch { return ''; }
  }
  return '';
}

export function adminClient() {
  const url = supabaseUrl();
  const key = clave('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en Vercel');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function responder(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export async function leerCuerpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  const partes = [];
  for await (const p of req) partes.push(p);
  try { return JSON.parse(Buffer.concat(partes).toString('utf8') || '{}'); } catch { return {}; }
}

// Devuelve { user, perfil } del docente que hace la petición, o lanza error.
export async function usuarioActual(req, admin) {
  const h = req.headers.authorization || req.headers.Authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) throw Object.assign(new Error('Inicia sesión de nuevo'), { status: 401 });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) throw Object.assign(new Error('Sesión vencida, vuelve a iniciar sesión'), { status: 401 });
  const { data: perfil, error: e2 } = await admin.from('perfiles').select('*').eq('id', data.user.id).single();
  if (e2 || !perfil) throw Object.assign(new Error('Perfil no encontrado'), { status: 403 });
  return { user: data.user, perfil };
}

export function licenciaVigente(perfil) {
  if (!perfil.activo) return false;
  if (!perfil.licencia_hasta) return true;
  const hoy = new Date().toISOString().slice(0, 10);
  return perfil.licencia_hasta >= hoy;
}

export const correoValido = s => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(String(s || '').trim());

// ---- Cifrado de los permisos de correo (AES-256-GCM). La clave se deriva de la clave secreta de Supabase. ----
const llave = etiqueta => crypto.createHash('sha256').update('zaulink|' + etiqueta + '|' + clave('SUPABASE_SERVICE_ROLE_KEY')).digest();
export function cifrar(texto) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', llave('correo'), iv);
  const enc = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map(b => b.toString('base64url')).join('.');
}
export function descifrar(s) {
  const [iv, tag, enc] = String(s).split('.').map(x => Buffer.from(x, 'base64url'));
  const d = crypto.createDecipheriv('aes-256-gcm', llave('correo'), iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}
// Estado firmado para el viaje de ida y vuelta a Google (evita que alguien conecte su Gmail a otra cuenta)
export function firmar(obj) {
  const p = Buffer.from(JSON.stringify(obj)).toString('base64url');
  return p + '.' + crypto.createHmac('sha256', llave('estado')).update(p).digest('base64url');
}
export function verificarFirma(s) {
  const [p, f] = String(s || '').split('.');
  if (!p || !f) return null;
  const ok = crypto.createHmac('sha256', llave('estado')).update(p).digest('base64url');
  if (f.length !== ok.length || !crypto.timingSafeEqual(Buffer.from(f), Buffer.from(ok))) return null;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString('utf8')); } catch { return null; }
}
