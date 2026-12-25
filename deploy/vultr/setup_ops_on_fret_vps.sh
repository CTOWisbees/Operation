#!/usr/bin/env bash
# Deploy WisBees Operations Portal alongside FRET on the same Vultr Ubuntu VPS.
# Completely isolated from FRET: separate DB (ops_db), folder (/var/www/operations_portal),
# ports (8001/3001), systemd services (ops-backend/ops-frontend), and Nginx vhost (ops).
#
# Run as root on Ubuntu 22.04 / 24.04:
#   NEON_DATABASE_URL="postgresql://..." DOMAIN="ops.wisbees.com" API_DOMAIN="ops.backend.wisbees.com" bash setup_ops_on_fret_vps.sh
set -euo pipefail

APP_DIR="/var/www/operations_portal"
REPO_URL="${REPO_URL:-https://github.com/CTOWisbees/Operation.git}"
BRANCH="${BRANCH:-main}"
DOMAIN="${DOMAIN:-ops.wisbees.com}"
API_DOMAIN="${API_DOMAIN:-ops.backend.wisbees.com}"
DB_NAME="${DB_NAME:-ops_db}"
DB_USER="${DB_USER:-ops_user}"
DB_PASS="${DB_PASS:-$(openssl rand -hex 20)}"
SECRET_KEY_VAL="${DJANGO_SECRET_KEY:-$(openssl rand -hex 32)}"
BACKEND_PORT="${BACKEND_PORT:-8001}"
FRONTEND_PORT="${FRONTEND_PORT:-3001}"
NEON_DATABASE_URL="${NEON_DATABASE_URL:-}"
VULTR_DATABASE_URL="postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:5432/${DB_NAME}?sslmode=disable"

echo "=== [1/7] Checking system packages ==="
if ! command -v psql >/dev/null 2>&1 || ! command -v nginx >/dev/null 2>&1 || ! command -v python3 >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y git curl ca-certificates gnupg lsb-release build-essential python3 python3-venv python3-dev libpq-dev \
    nginx certbot python3-certbot-nginx openssl
fi

if ! dpkg -s postgresql-18 >/dev/null 2>&1; then
  install -d /usr/share/postgresql-common/pgdg
  curl -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc --fail https://www.postgresql.org/media/keys/ACCC4CF8.asc
  echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" > /etc/apt/sources.list.d/pgdg.list
  apt-get update -y
  apt-get install -y postgresql-18 postgresql-client-18
fi

if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

echo "=== [2/7] Configuring isolated PostgreSQL database (${DB_NAME}) ==="
systemctl enable --now postgresql
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'" | grep -q 1 || \
  sudo -u postgres psql -c "CREATE USER ${DB_USER} WITH PASSWORD '${DB_PASS}';"
sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1 || \
  sudo -u postgres psql -c "CREATE DATABASE ${DB_NAME} OWNER ${DB_USER};"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};"
sudo -u postgres psql -d "${DB_NAME}" -c "GRANT ALL ON SCHEMA public TO ${DB_USER};"

echo "=== [3/7] Cloning / updating repository ==="
if [[ ! -d "$APP_DIR/.git" ]]; then
  mkdir -p "$(dirname "$APP_DIR")"
  git clone -b "$BRANCH" "$REPO_URL" "$APP_DIR"
else
  git -C "$APP_DIR" fetch origin
  git -C "$APP_DIR" checkout "$BRANCH"
  git -C "$APP_DIR" pull origin "$BRANCH"
fi

if [[ -n "$NEON_DATABASE_URL" ]]; then
  echo "=== [3b] Copying 100% of data from NeonDB to Vultr PostgreSQL (${DB_NAME}) ==="
  NEON_DATABASE_URL="$NEON_DATABASE_URL" VULTR_DATABASE_URL="$VULTR_DATABASE_URL" \
    bash "$APP_DIR/deploy/vultr/migrate_neon_to_vultr.sh"
fi

echo "=== [4/7] Setting up Django backend ==="
cd "$APP_DIR/backend"
python3 -m venv venv
./venv/bin/pip install --upgrade pip
./venv/bin/pip install -r requirements.txt

if [[ ! -f "$APP_DIR/backend/.env" || "${FORCE_ENV:-0}" == "1" ]]; then
  cat > "$APP_DIR/backend/.env" <<EOF
DEBUG=False
USE_LOCAL_DB=False
DJANGO_SECRET_KEY=${SECRET_KEY_VAL}
DATABASE_URL=${VULTR_DATABASE_URL}
FRONTEND_URL=https://${DOMAIN}
EMAIL_HOST=${EMAIL_HOST:-smtp.gmail.com}
EMAIL_PORT=${EMAIL_PORT:-587}
EMAIL_USE_TLS=${EMAIL_USE_TLS:-True}
EMAIL_HOST_USER=${EMAIL_HOST_USER:-}
EMAIL_HOST_PASSWORD=${EMAIL_HOST_PASSWORD:-}
SMTP_HOST=${SMTP_HOST:-smtp.gmail.com}
SMTP_PORT=${SMTP_PORT:-587}
SMTP_USER=${SMTP_USER:-}
SMTP_PASS=${SMTP_PASS:-}
SENDER_NAME=${SENDER_NAME:-WisBees Operations}
DEFAULT_FROM_EMAIL=${DEFAULT_FROM_EMAIL:-WisBees Operations <info@wisbees.com>}
REDIS_URL=${REDIS_URL:-}
GHOST_URL=${GHOST_URL:-https://www.wisbees.com}
GHOST_CONTENT_API_KEY=${GHOST_CONTENT_API_KEY:-}
GHOST_NEWSLETTER_TAG=${GHOST_NEWSLETTER_TAG:-newsletter}
GROQ_API_KEY=${GROQ_API_KEY:-}
AZURE_TENANT_ID=${AZURE_TENANT_ID:-}
AZURE_CLIENT_ID=${AZURE_CLIENT_ID:-}
AZURE_CLIENT_SECRET=${AZURE_CLIENT_SECRET:-}
AZURE_SENDER_EMAIL=${AZURE_SENDER_EMAIL:-info@wisbees.com}
AZURE_NOTIFICATION_EMAIL=${AZURE_NOTIFICATION_EMAIL:-info@wisbees.com}
NEWSLETTER_CLIENT_ID=${NEWSLETTER_CLIENT_ID:-}
NEWSLETTER_CLIENT_SECRET=${NEWSLETTER_CLIENT_SECRET:-}
NEWSLETTER_TENANT_ID=${NEWSLETTER_TENANT_ID:-}
NEWSLETTER_SENDER_EMAIL=${NEWSLETTER_SENDER_EMAIL:-info@wisbees.com}
EOF
  chmod 600 "$APP_DIR/backend/.env"
fi

./venv/bin/python manage.py migrate --noinput
./venv/bin/python manage.py collectstatic --noinput

echo "=== [5/7] Setting up Next.js frontend ==="
cd "$APP_DIR/frontend"
cat > "$APP_DIR/frontend/.env.local" <<EOF
NEXT_PUBLIC_OPS_API_URL=https://${API_DOMAIN}/api
EOF
npm ci
npm run build

echo "=== [6/7] Creating systemd services ==="
cat > /etc/systemd/system/ops-backend.service <<EOF
[Unit]
Description=WisBees Operations Portal Django Backend (Gunicorn)
After=network.target postgresql.service

[Service]
User=root
WorkingDirectory=${APP_DIR}/backend
EnvironmentFile=${APP_DIR}/backend/.env
ExecStart=${APP_DIR}/backend/venv/bin/gunicorn ops_project.wsgi:application --bind 127.0.0.1:${BACKEND_PORT} --workers 3 --timeout 120
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

cat > /etc/systemd/system/ops-frontend.service <<EOF
[Unit]
Description=WisBees Operations Portal Next.js Frontend
After=network.target ops-backend.service

[Service]
User=root
WorkingDirectory=${APP_DIR}/frontend
Environment=NODE_ENV=production
Environment=PORT=${FRONTEND_PORT}
ExecStart=/usr/bin/npx next start -p ${FRONTEND_PORT}
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now ops-backend ops-frontend

echo "=== [7/7] Configuring Nginx (preserving existing FRET config) ==="
cat > /etc/nginx/sites-available/ops <<EOF
server {
    listen 80;
    server_name ${DOMAIN};

    client_max_body_size 25M;

    location / {
        proxy_pass http://127.0.0.1:${FRONTEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}

server {
    listen 80;
    server_name ${API_DOMAIN};

    client_max_body_size 25M;

    location /static/ {
        alias ${APP_DIR}/backend/staticfiles/;
    }

    location / {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }
}
EOF

ln -sf /etc/nginx/sites-available/ops /etc/nginx/sites-enabled/ops
nginx -t
systemctl reload nginx

echo ""
echo "============================================================"
echo "Operations Portal Vultr setup complete!"
echo "  Frontend: http://${DOMAIN} (run: certbot --nginx -d ${DOMAIN} -d ${API_DOMAIN})"
echo "  Backend : http://${API_DOMAIN}"
echo "  Postgres: ${VULTR_DATABASE_URL}"
echo "============================================================"
