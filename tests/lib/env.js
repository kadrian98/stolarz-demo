// Połączenie z testowym Postgresem: zmienne PG* (jak psql). Domyślnie lokalny serwer
// z tests/local-postgres.sh. W GitHub Actions ustawia je workflow (.github/workflows/testy.yml).
// Testy pracują na osobnej bazie stolarz_test i nigdy nie łączą się z Supabase.
process.env.PGHOST = process.env.PGHOST || '/var/tmp/pgtest';
process.env.PGUSER = process.env.PGUSER || 'postgres';
process.env.PGDATABASE = process.env.PGDATABASE || 'stolarz_test';
if (/supabase\.(co|com)/i.test(process.env.PGHOST)) throw new Error('Testy nie mogą działać na bazie Supabase.');
