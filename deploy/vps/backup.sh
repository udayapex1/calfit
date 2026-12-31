#!/bin/sh
# Nightly Postgres dump, kept 14 days. Cron: 30 21 * * * (03:00 IST).
set -eu
dir=/opt/calfit-backups
mkdir -p "$dir"
file="$dir/calfit-$(date -u +%Y%m%d-%H%M).dump"
docker compose -f /opt/calfit/deploy/vps/docker-compose.yml exec -T db pg_dump -U calfit -d calfit -Fc > "$file.part"
mv "$file.part" "$file"
find "$dir" -name 'calfit-*.dump' -mtime +14 -delete
echo "backup ok: $file ($(du -h "$file" | cut -f1))"
