#!/usr/bin/env bash
# One-time AWS Lightsail helper to enable Nginx Brotli/Gzip, PM2 cluster mode,
# and local cron jobs (1-min background queue worker + nightly DB backup).
set -euo pipefail

APP_DIR="${APP_DIR:-/home/ubuntu/campuscore}"
cd "$APP_DIR"

echo "1) Installing local crontab entries for jobs & nightly backup..."
CRON_JOB_WORKER="* * * * * cd $APP_DIR && /usr/bin/env npm run jobs:process >> /tmp/campuscore-jobs.log 2>&1"
CRON_DB_BACKUP="0 21 * * * cd $APP_DIR && /usr/bin/env npm run db:backup >> /home/ubuntu/campuscore-backups/cron.log 2>&1"

(crontab -l 2>/dev/null | grep -v "jobs:process" | grep -v "db:backup"; echo "$CRON_JOB_WORKER"; echo "$CRON_DB_BACKUP") | crontab -
echo "   Crontab configured."

if command -v nginx >/dev/null 2>&1; then
  echo "2) Nginx detected. Review deploy/nginx-loadbalancer.conf to enable brotli + least_conn pool."
fi

echo "3) To run multi-core PM2 cluster mode on 2+ vCPU instances:"
echo "   PM2_INSTANCES=max pm2 startOrReload ecosystem.config.cjs --update-env"
