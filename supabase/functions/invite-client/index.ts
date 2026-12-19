// Funkcja Supabase: zaproszenie klienta przez stolarza (logika w handler.ts).
// Klucz administratora (SUPABASE_SERVICE_ROLE_KEY) Supabase podaje funkcji sam,
// nie ma go w kodzie strony ani w repozytorium.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle } from './handler.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Dozwolone tylko POST.' }, 405);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let input = {};
  try { input = await req.json(); } catch (_e) { /* puste body */ }
  try {
    const r = await handle(admin, req.headers.get('Authorization'), input);
    return json(r.body, r.status);
  } catch (e) {
    console.error(e);
    return json({ error: 'Błąd funkcji zaproszeń. Spróbuj ponownie.' }, 500);
  }
});
