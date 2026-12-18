// Entrega a la aplicación los datos PÚBLICOS de conexión con Supabase.
import { env, responder } from './_lib.js';

export default function handler(req, res) {
  const url = env('SUPABASE_URL');
  const anonKey = env('SUPABASE_ANON_KEY');
  if (!url || !anonKey) return responder(res, 500, { error: 'Falta configurar SUPABASE_URL y SUPABASE_ANON_KEY en Vercel' });
  res.setHeader('Cache-Control', 'public, max-age=300');
  responder(res, 200, { url, anonKey, marca: env('NOMBRE_MARCA', 'ZauLink') });
}
