#!/usr/bin/env bash
set -euo pipefail

# Endpoint checks only: this does not submit code, infer a model, or log credentials.
metrics_dir='/var/lib/spm-observability/metrics'
mkdir -p "$metrics_dir"
temporary="$(mktemp "$metrics_dir/.health.XXXXXX")"
trap 'rm -f "$temporary"' EXIT
printf '# HELP spm_service_up Successful HTTP health response (1=yes, 0=no).\n# TYPE spm_service_up gauge\n' > "$temporary"
while read -r service environment url; do
  result="$(curl --silent --output /dev/null --max-time 3 --write-out '%{http_code} %{time_total}' "$url" || true)"
  read -r code duration <<< "$result"
  up=0
  if [[ "$code" == 200 ]]; then up=1; fi
  printf 'spm_service_up{service="%s",environment="%s"} %s\n' "$service" "$environment" "$up" >> "$temporary"
  printf 'spm_health_http_status{service="%s",environment="%s"} %s\n' "$service" "$environment" "${code:-0}" >> "$temporary"
  printf 'spm_health_duration_seconds{service="%s",environment="%s"} %s\n' "$service" "$environment" "${duration:-0}" >> "$temporary"
done <<'ENDPOINTS'
backend staging http://127.0.0.1:4011/api/health
backend production http://127.0.0.1:4000/api/health
nginx staging http://127.0.0.1:18080/api/health
nginx production http://127.0.0.1/api/health
gitea shared http://127.0.0.1:8211/api/v1/version
grafana shared http://127.0.0.1:3101/api/health
ollama shared http://127.0.0.1:11434/api/tags
ENDPOINTS
printf 'spm_health_last_collection_timestamp_seconds %s\n' "$(date +%s)" >> "$temporary"
chmod 0644 "$temporary"
mv -f "$temporary" "$metrics_dir/health.prom"
