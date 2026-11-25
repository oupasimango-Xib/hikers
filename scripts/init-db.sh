#!/bin/bash
# ==============================================================================
# HIKERS South Africa - Automatic Database & Role Initializer
# ==============================================================================

set -e

echo "🚕 Diagnosing & Fixing HIKERS Database..."

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

# 1. Handle Docker container hikers_postgres
if docker ps --format '{{.Names}}' 2>/dev/null | grep -q "hikers_postgres"; then
  echo "🐳 Found Docker container 'hikers_postgres'."

  C_USER=$(docker exec hikers_postgres printenv POSTGRES_USER 2>/dev/null || echo "hikers_user")
  C_DB=$(docker exec hikers_postgres printenv POSTGRES_DB 2>/dev/null || echo "hikers_db")
  echo "   Container Env -> USER: '$C_USER', DB: '$C_DB'"

  # Try connecting inside container to template1 using candidate usernames
  SUCCESS=false
  for u in "$C_USER" "hikers_user" "postgres"; do
    if [ -n "$u" ] && docker exec -i hikers_postgres psql -U "$u" -d template1 -c "SELECT 1;" >/dev/null 2>&1; then
      echo "   ✅ Successfully connected to container as '$u'!"
      ADMIN_USER="$u"
      SUCCESS=true
      break
    fi
  done

  if [ "$SUCCESS" = "true" ]; then
    echo "   🛠️ Ensuring role 'hikers_user' and database 'hikers_db' exist inside container..."
    docker exec -i hikers_postgres psql -U "$ADMIN_USER" -d template1 -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'hikers_user') THEN CREATE ROLE hikers_user WITH SUPERUSER LOGIN PASSWORD 'hikers_secret_pass'; ELSE ALTER ROLE hikers_user WITH SUPERUSER LOGIN PASSWORD 'hikers_secret_pass'; END IF; END \$\$;"
    docker exec -i hikers_postgres psql -U "$ADMIN_USER" -d template1 -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'postgres') THEN CREATE ROLE postgres WITH SUPERUSER LOGIN PASSWORD 'hikers_secret_pass'; END IF; END \$\$;"
    docker exec -i hikers_postgres psql -U "$ADMIN_USER" -d template1 -tc "SELECT 1 FROM pg_database WHERE datname = 'hikers_db'" | grep -q 1 || \
      docker exec -i hikers_postgres psql -U "$ADMIN_USER" -d template1 -c "CREATE DATABASE hikers_db OWNER hikers_user;"
    echo "   ✅ Container database & roles ready!"
  else
    echo "   ⚠️ Container volume state is incompatible with expected users."
    echo "   🔄 Resetting Docker volume with fresh PostGIS initialization..."
    (cd "$ROOT_DIR" && docker compose down -v && docker compose up -d)
    echo "   ⏳ Waiting 5 seconds for PostgreSQL to initialize..."
    sleep 5
  fi
fi

# 2. Check local macOS PostgreSQL (in case port 5432 connects to native Mac PostgreSQL)
if command -v psql >/dev/null 2>&1; then
  for psql_cmd in "psql -U $(whoami) -d postgres" "psql -U oupa -d postgres" "psql -U postgres -d postgres" "psql -d postgres"; do
    if $psql_cmd -c "SELECT 1;" >/dev/null 2>&1; then
      echo "🍎 Detected active local macOS PostgreSQL ($psql_cmd). Ensuring role 'hikers_user' exists..."
      $psql_cmd -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'hikers_user') THEN CREATE ROLE hikers_user WITH SUPERUSER LOGIN PASSWORD 'hikers_secret_pass'; ELSE ALTER ROLE hikers_user WITH SUPERUSER LOGIN PASSWORD 'hikers_secret_pass'; END IF; END \$\$;" 2>/dev/null || true
      $psql_cmd -tc "SELECT 1 FROM pg_database WHERE datname = 'hikers_db'" 2>/dev/null | grep -q 1 || \
        $psql_cmd -c "CREATE DATABASE hikers_db OWNER hikers_user;" 2>/dev/null || true
      echo "   ✅ Local macOS PostgreSQL role created!"
      break
    fi
  done
fi

echo "🌱 Running database seed..."
cd "$ROOT_DIR/backend"
npm run seed
