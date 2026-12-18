// Entrega a la aplicación los datos PÚBLICOS de conexión con Supabase.
import { env, responder, supabaseUrl, clave, tipoClave } from './_lib.js';

export default function handler(req, res) {
  const url = supabaseUrl();
  const anonKey = clave('SUPABASE_ANON_KEY');
  if (!url || !anonKey) return responder(res, 500, { error: 'Falta configurar SUPABASE_URL y SUPABASE_ANON_KEY en Vercel' });
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) return responder(res, 500, { error: 'SUPABASE_URL no es válida. Debe ser como https://abcdxyz.supabase.co (la encuentras en Supabase → Project Settings → Data API).' });
  const tipo = tipoClave(anonKey);
  if (tipo === 'service_role') return responder(res, 500, { error: 'En SUPABASE_ANON_KEY pusiste la clave SECRETA (service_role). Ahí va la clave anon / publishable. Corrígelo en Vercel y vuelve a publicar.' });
  if (tipo !== 'anon') return responder(res, 500, { error: 'SUPABASE_ANON_KEY no parece una clave de Supabase. Copia la clave anon / publishable desde Supabase → Project Settings → API Keys.' });
  const srv = tipoClave(clave('SUPABASE_SERVICE_ROLE_KEY'));
  if (srv !== 'service_role') return responder(res, 500, { error: 'SUPABASE_SERVICE_ROLE_KEY no es la clave secreta (service_role / secret). Revísala en Vercel.' });
  res.setHeader('Cache-Control', 'no-store');
  responder(res, 200, { url, anonKey, marca: env('NOMBRE_MARCA', 'ZauLink') });
}
