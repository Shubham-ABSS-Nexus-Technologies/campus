# CampusCore Horizontal Scale & Multi-Server Runbook

All scale-stage primitives are already wired into the codebase with automatic zero-config single-server fallbacks. To go from 1 Lightsail instance to a multi-server cluster:

## 1. Environment Variables (Stateless Multi-Node Shared State)
Set these in `.env` on every app server:
- `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (enables shared tenant cache + distributed rate limiting across all servers)
- `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL` (moves file uploads off local disk to shared S3 / Cloudflare R2)
- `AUTH_SECRET` (identical secret on every app node so stateless JWT cookies verify everywhere)
- `CRON_SECRET` (shared bearer secret for `/api/cron/backup`, `/api/cron/process-jobs`, and `/api/cron/daily-alerts`)

## 2. PM2 Cluster Mode (Multi-Core Scaling per Node)
```bash
PM2_INSTANCES=max pm2 startOrReload ecosystem.config.cjs --update-env
```

## 3. Load Balancer & Brotli Compression
Use `deploy/nginx-loadbalancer.conf` (or AWS Lightsail Load Balancer / Cloudflare Proxy) pointing to `/api/health` (`200 operational`) across multiple `10.0.x.x:3000` nodes.

## 4. Background Job Worker & Automated Backups (Crontab)
Add on one worker/primary server:
```cron
# Process background queue every minute
* * * * * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/process-jobs >/dev/null 2>&1

# Compressed PostgreSQL / snapshot backup daily at 2:30 AM IST (21:00 UTC)
0 21 * * * cd /home/ubuntu/campuscore && npm run db:backup >> /home/ubuntu/campuscore-backups/cron.log 2>&1
```
