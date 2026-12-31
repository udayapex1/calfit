# CALFIT API on the VPS

OVH VPS (Mumbai), `ssh ubuntu@148.113.62.138`. Code lives at `/opt/calfit`, this folder at `/opt/calfit/deploy/vps`.

- **Services** (`docker compose ps`): `db` (Postgres 18), `api` (NestJS, migrations run on start), `caddy` (HTTPS for api.calfit.co.in).
- **Secrets**: `/opt/calfit/deploy/vps/.env`. Not in git. Same values as Render had, plus `POSTGRES_PASSWORD`.
- **Deploy** after pushing to main: `/opt/calfit/deploy/vps/deploy.sh`
- **Logs**: `cd /opt/calfit/deploy/vps && docker compose logs -f api`
- **Backups**: nightly at 03:00 IST to `/opt/calfit-backups`, 14 days kept (`backup.sh`, cron).
- **Restore a backup**: `docker compose exec -T db pg_restore -U calfit -d calfit --clean --if-exists --no-owner < /opt/calfit-backups/<file>.dump`
