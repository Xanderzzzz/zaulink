// Entrega a la aplicación los datos PÚBLICOS de conexión con Supabase.
import { env, responder, supabaseUrl, clave, tipoClave, claveRecortada, adminClient } from './_lib.js';

export default async function handler(req, res) {
  const url = supabaseUrl();
  const anonKey = clave('SUPABASE_ANON_KEY');
  if (!url || !anonKey) return responder(res, 500, { error: 'Falta configurar SUPABASE_URL y SUPABASE_ANON_KEY en Vercel' });
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) return responder(res, 500, { error: 'SUPABASE_URL no es válida. Debe ser como https://abcdxyz.supabase.co (la encuentras en Supabase → Project Settings → Data API).' });
  for (const k of ['SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'])
    if (claveRecortada(k)) return responder(res, 500, { error: `La clave ${k} está incompleta o tiene caracteres extraños (por ejemplo «…»). En Supabase → Project Settings → API Keys usa el botón «Copy» (no copies el texto que se ve en pantalla), pégala de nuevo en Vercel y vuelve a publicar.` });
  const tipo = tipoClave(anonKey);
  if (tipo === 'service_role') return responder(res, 500, { error: 'En SUPABASE_ANON_KEY pusiste la clave SECRETA (service_role). Ahí va la clave anon / publishable. Corrígelo en Vercel y vuelve a publicar.' });
  if (tipo !== 'anon') return responder(res, 500, { error: 'SUPABASE_ANON_KEY no parece una clave de Supabase. Copia la clave anon / publishable desde Supabase → Project Settings → API Keys.' });
  const srv = tipoClave(clave('SUPABASE_SERVICE_ROLE_KEY'));
  if (srv !== 'service_role') return responder(res, 500, { error: 'SUPABASE_SERVICE_ROLE_KEY no es la clave secreta (service_role / secret). Revísala en Vercel.' });
  res.setHeader('Cache-Control', 'no-store');
  // Contacto de soporte (lo ven los docentes para pedir el Plan Pro o ayuda).
  // Correo fijo de la marca; el WhatsApp sale de TELEFONO_SOPORTE o del perfil de la cuenta de soporte.
  const correoSoporte = env('CORREO_SOPORTE', 'soporte@zaulink.com').toLowerCase();
  let telefono = env('TELEFONO_SOPORTE', '');
  if (!telefono) {
    try {
      const { data } = await adminClient().from('perfiles').select('telefono').eq('rol', 'admin').ilike('email', correoSoporte).limit(1);
      telefono = data?.[0]?.telefono || '';
    } catch {}
  }
  const contacto = { nombre: env('NOMBRE_MARCA', 'ZauLink'), correo: correoSoporte, telefono };
  const limites = { basico: parseInt(env('LIMITE_BASICO', '25'), 10) || 25, pro: parseInt(env('LIMITE_DIARIO', '80'), 10) || 80, gmail: parseInt(env('LIMITE_GMAIL', '150'), 10) || 150 };
  responder(res, 200, { url, anonKey, marca: env('NOMBRE_MARCA', 'ZauLink'), contacto, limites, gmail: !!(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET')),
    beta: !/^(no|false|0)$/i.test(env('MODO_BETA', 'si')) });   // MODO_BETA=no en Vercel el día que empiece a cobrar
}
