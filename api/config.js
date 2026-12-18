// Entrega a la aplicación los datos PÚBLICOS de conexión con Supabase.
import { env, responder, supabaseUrl } from './_lib.js';

export default function handler(req, res) {
  const url = supabaseUrl();
  const anonKey = env('SUPABASE_ANON_KEY');
  if (!url || !anonKey) return responder(res, 500, { error: 'Falta configurar SUPABASE_URL y SUPABASE_ANON_KEY en Vercel' });
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) return responder(res, 500, { error: 'SUPABASE_URL no es válida. Debe ser como https://abcdxyz.supabase.co (la encuentras en Supabase → Project Settings → Data API).' });
  res.setHeader('Cache-Control', 'public, max-age=300');
  responder(res, 200, { url, anonKey, marca: env('NOMBRE_MARCA', 'ZauLink') });
}
