#!/bin/sh
# Pull main and rebuild the API. Migrations run when the container starts.
set -eu
cd /opt/calfit
git pull --ff-only
cd deploy/vps
docker compose up -d --build api
docker image prune -f >/dev/null
sleep 5
docker compose ps
