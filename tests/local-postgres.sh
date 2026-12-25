#!/bin/bash
# Lokalny, tymczasowy Postgres do testów (katalog /var/tmp/pgtest, tylko gniazdo Unix, bez sieci).
# W GitHub Actions nie jest potrzebny: tam Postgres działa jako usługa workflow.
#   bash tests/local-postgres.sh        uruchom
#   bash tests/local-postgres.sh stop   zatrzymaj
set -e
D=/var/tmp/pgtest
B=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else sh -c "$*"; fi; }
if [ "$1" = stop ]; then run "$B/pg_ctl -D $D/data stop -m fast"; exit; fi
if [ ! -d $D/data ]; then
  mkdir -p $D; [ "$(id -u)" = 0 ] && chown postgres $D
  run "$B/initdb -D $D/data -A trust >/dev/null"
fi
run "$B/pg_ctl -D $D/data -o '-k $D -c listen_addresses=' -l $D/log start" >/dev/null || true
echo "Postgres testowy działa (PGHOST=$D)"
