#!/usr/bin/env bash
# Estimates the OMDb requests made in the last 24 hours from the saved data.
# Read-only, and makes no request to OMDb.
set -uo pipefail

LIMIT="${OMDB_DAILY_LIMIT:-1000}"
CONTAINER="${OMDB_DB_CONTAINER:-prisma}"

if ! [[ "$LIMIT" =~ ^[1-9][0-9]*$ ]]; then
  echo "status=UNKNOWN reason=OMDB_DAILY_LIMIT must be a positive integer"
  exit 1
fi

# Each stored search page and each collected movie cost one request.
# Prisma saves these timestamps in UTC.
SQL="WITH since AS (SELECT (now() AT TIME ZONE 'UTC') - interval '24 hours' AS t)
SELECT (SELECT count(*) FROM searches, since WHERE fetched_at >= t),
       (SELECT count(*) FROM movies, since WHERE details_fetched_at >= t);"

if ! ROW=$(docker exec "$CONTAINER" psql -U docker -d prisma -At -F' ' -c "$SQL" 2>&1); then
  echo "status=UNKNOWN reason=could not read the database: ${ROW//$'\n'/ }"
  exit 1
fi

read -r SEARCHES DETAILS <<< "$ROW"
USED=$((SEARCHES + DETAILS))
PERCENT=$((USED * 100 / LIMIT))
LEFT=$((LIMIT > USED ? LIMIT - USED : 0))

STATUS=OK
((PERCENT >= 80)) && STATUS=WARNING
((PERCENT >= 95)) && STATUS=CRITICAL

echo "status=$STATUS used_at_least=$USED limit=$LIMIT percent=$PERCENT left_at_most=$LEFT searches=$SEARCHES details=$DETAILS window=24h"
