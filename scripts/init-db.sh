#!/bin/bash
# ==============================================================================
# HIKERS South Africa - Automatic Database & Role Initializer
# Creates role "hikers_user" and database "hikers_db"
# ==============================================================================

set -e

DB_USER="hikers_user"
DB_PASS="hikers_secret_pass"
DB_NAME="hikers_db"

echo "🚕 Initializing HIKERS Database & User..."

# Check 1: Try Docker container hikers_postgres
if docker ps --format '{{.Names}}' 2>/dev/null | grep -q "hikers_postgres"; then
  echo "🐳 Found running Docker container 'hikers_postgres'. Creating role inside Docker..."
  docker exec -i hikers_postgres psql -U postgres -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$DB_USER') THEN CREATE ROLE $DB_USER WITH SUPERUSER LOGIN PASSWORD '$DB_PASS'; END IF; END \$\$;"
  docker exec -i hikers_postgres psql -U postgres -tc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | grep -q 1 || \
    docker exec -i hikers_postgres psql -U postgres -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;"
  docker exec -i hikers_postgres psql -U postgres -d $DB_NAME -c "CREATE EXTENSION IF NOT EXISTS postgis;" 2>/dev/null || true
  echo "✅ Docker PostgreSQL initialized successfully!"
  exit 0
fi

# Check 2: Try local macOS PostgreSQL
echo "🔍 Docker container not detected or not running. Attempting local macOS PostgreSQL..."

if command -v psql >/dev/null 2>&1; then
  # Try connecting as postgres or current user
  if psql -U postgres -c "SELECT 1;" >/dev/null 2>&1; then
    TARGET_CMD="psql -U postgres"
  else
    TARGET_CMD="psql -d postgres"
  fi

  echo "🛠️ Creating role '$DB_USER' via local psql ($TARGET_CMD)..."
  $TARGET_CMD -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$DB_USER') THEN CREATE ROLE $DB_USER WITH SUPERUSER LOGIN PASSWORD '$DB_PASS'; END IF; END \$\$;"
  $TARGET_CMD -tc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | grep -q 1 || \
    $TARGET_CMD -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;"
  echo "✅ Local macOS PostgreSQL initialized successfully!"
  exit 0
fi

echo "❌ Could not find running Docker container 'hikers_postgres' or local 'psql' binary."
echo "👉 Please run: docker compose up -d"
exit 1
