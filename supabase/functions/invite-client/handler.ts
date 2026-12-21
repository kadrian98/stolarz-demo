// Logika funkcji invite-client. Plik nie używa niczego z Deno,
// dzięki czemu da się go przetestować poza Supabase.
//
// Wywołuje ją tylko zalogowany stolarz. Dla podanego e-maila klienta:
//  - konta nie ma: zakłada konto z rolą „klient” i zwraca link zaproszenia,
//  - konto czeka na zaproszenie: zwraca nowy link zaproszenia,
//  - konto jest aktywne: zwraca dane konta, a przy reset=true link
//    do ustawienia nowego hasła.
// Funkcja niczego nie wysyła mailem: link przekazuje klientowi stolarz.

type Result = { status: number; body: Record<string, unknown> };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PROFILE = 'id, role, full_name, email, joined_at, created_at';

const fail = (status: number, error: string): Result => ({ status, body: { error } });

// deno-lint-ignore no-explicit-any
export async function handle(admin: any, authHeader: string | null, input: any): Promise<Result> {
  const jwt = (authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!jwt) return fail(401, 'Zaloguj się ponownie.');
  const { data: ud, error: ue } = await admin.auth.getUser(jwt);
  if (ue || !ud || !ud.user) return fail(401, 'Sesja wygasła. Zaloguj się ponownie.');

  const { data: me, error: meErr } = await admin.from('profiles').select('role').eq('id', ud.user.id).maybeSingle();
  if (meErr) return fail(500, 'Nie udało się sprawdzić uprawnień.');
  if (!me || me.role !== 'stolarz') return fail(403, 'Tylko stolarz może zapraszać klientów.');

  const email = String((input && input.email) || '').trim().toLowerCase();
  const name = String((input && input.name) || '').trim().slice(0, 120);
  const reset = !!(input && input.reset);
  if (email.length > 254 || !EMAIL.test(email)) return fail(400, 'Wpisz poprawny adres e-mail klienta.');

  const read = (col: string, val: string) => admin.from('profiles').select(PROFILE).eq(col, val).maybeSingle();
  let { data: prof, error: pe } = await read('email', email);
  if (pe) return fail(500, 'Nie udało się sprawdzić konta klienta.');
  if (prof && prof.role !== 'klient') return fail(409, 'Ten adres należy do konta stolarza. Podaj e-mail klienta.');
  const existing = !!prof;

  // Konto niepotwierdzone dostaje nowe zaproszenie, potwierdzone: link do zmiany hasła.
  const type = !prof || !prof.joined_at ? 'invite' : reset ? 'recovery' : null;
  let link = null;
  if (type) {
    const options = type === 'invite' && name ? { data: { full_name: name } } : undefined;
    const { data: gl, error: ge } = await admin.auth.admin.generateLink({ type, email, options });
    if (ge || !gl || !gl.properties) {
      const msg = ge && /already been registered|email_exists/i.test(ge.message || ge.code || '')
        ? 'Konto z tym e-mailem już istnieje i jest aktywne.'
        : 'Nie udało się utworzyć linku' + (ge && ge.message ? ': ' + ge.message : '.');
      return fail(ge && ge.status === 429 ? 429 : 500, msg);
    }
    link = { token_hash: gl.properties.hashed_token, type };
    if (!prof && gl.user) ({ data: prof } = await read('id', gl.user.id));
  }
  if (!prof) return fail(500, 'Konto zostało utworzone, ale nie udało się odczytać jego profilu. Odśwież stronę.');

  // Imię i nazwisko podane przez stolarza, jeśli konto jeszcze go nie ma.
  if (name && !prof.full_name) {
    const { error } = await admin.from('profiles').update({ full_name: name }).eq('id', prof.id);
    if (!error) prof.full_name = name;
  }

  return {
    status: 200,
    body: {
      client: { id: prof.id, name: prof.full_name || '', email: prof.email || email, joined: !!prof.joined_at, created: prof.created_at },
      link,
      existing,
    },
  };
}
