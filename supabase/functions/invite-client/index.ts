// Funkcja Supabase: zaproszenie klienta przez stolarza (logika w handler.ts).
// Klucz administratora (SUPABASE_SERVICE_ROLE_KEY) Supabase podaje funkcji sam,
// nie ma go w kodzie strony ani w repozytorium.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle } from './handler.ts';

// Skąd przeglądarka może wywołać funkcję. ALLOWED_ORIGINS (sekret funkcji w Supabase) to lista adresów
// strony po przecinku, np. https://panel.example.pl,https://stolarz-demo.pages.dev.
// Bez tego ustawienia funkcja odpowiada każdej stronie (i tak wymaga zalogowanego stolarza).
const ALLOWED = (Deno.env.get('ALLOWED_ORIGINS') || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const originOk = (o: string) => !ALLOWED.length || ALLOWED.includes(o) || LOCAL.test(o);
const corsFor = (o: string) => ({
  'Access-Control-Allow-Origin': ALLOWED.length ? (originOk(o) ? o : ALLOWED[0]) : '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
});

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin') || '';
  const CORS = corsFor(origin);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  // Wywołanie z obcej strony w przeglądarce (nagłówek Origin spoza listy) jest odrzucane.
  if (origin && !originOk(origin)) return json({ error: 'Niedozwolony adres strony.' }, 403);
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
