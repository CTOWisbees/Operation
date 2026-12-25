#!/usr/bin/env bash
# Safely copy 100% of data from NeonDB (read-only pg_dump) into local Vultr PostgreSQL.
# NeonDB is never modified or deleted.
set -euo pipefail

NEON_URL="${NEON_DATABASE_URL:-${1:-}}"
VULTR_URL="${VULTR_DATABASE_URL:-${2:-}}"

if [[ -z "$NEON_URL" || -z "$VULTR_URL" ]]; then
  echo "Usage: NEON_DATABASE_URL='postgresql://...' VULTR_DATABASE_URL='postgresql://...' bash $0"
  exit 1
fi

DUMP_FILE="/tmp/neon_ops_backup_$(date +%Y%m%d_%H%M%S).dump"

echo "[1/4] Dumping NeonDB (read-only) to $DUMP_FILE..."
pg_dump "$NEON_URL" \
  --format=custom \
  --no-owner \
  --no-acl \
  --file="$DUMP_FILE"

echo "[2/4] Verifying dump file..."
ls -lh "$DUMP_FILE"

echo "[3/4] Restoring into Vultr PostgreSQL..."
pg_restore \
  --dbname="$VULTR_URL" \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  --exit-on-error \
  "$DUMP_FILE" || pg_restore \
  --dbname="$VULTR_URL" \
  --no-owner \
  --no-acl \
  "$DUMP_FILE"

echo "[4/4] Verifying row counts for EVERY table between NeonDB and Vultr PostgreSQL..."
TABLES=$(psql "$NEON_URL" -tAc "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;")
MISMATCH=0
for tbl in $TABLES; do
  neon_cnt=$(psql "$NEON_URL" -tAc "SELECT COUNT(*) FROM \"${tbl}\";" 2>/dev/null || echo "ERR")
  vultr_cnt=$(psql "$VULTR_URL" -tAc "SELECT COUNT(*) FROM \"${tbl}\";" 2>/dev/null || echo "ERR")
  echo "  Table ${tbl}: NeonDB=${neon_cnt} | Vultr=${vultr_cnt}"
  if [[ "$neon_cnt" != "$vultr_cnt" || "$neon_cnt" == "ERR" ]]; then
    MISMATCH=1
  fi
done

if [[ "$MISMATCH" -ne 0 ]]; then
  echo "ERROR: Row count mismatch detected! Check above output."
  exit 1
fi

echo "Migration complete! All table row counts match 100%. NeonDB remains untouched as backup. Dump kept at $DUMP_FILE"
