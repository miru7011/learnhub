# 실습 파일: labs/step12/nifi-api.sh
#!/usr/bin/env bash
# NiFi REST API로 운영 상태를 확인한다 (NiFiStep/content 에서 실행)
#   NIFI_PASSWORD='…' bash labs/step12/nifi-api.sh [status|diag|bulletins|about|token]
set -euo pipefail
NIFI=${NIFI:-https://localhost:8443}
: "${NIFI_PASSWORD:?NIFI_PASSWORD 환경 변수를 설정하세요}"
TOKEN=$(curl -sk -X POST "$NIFI/nifi-api/access/token" \
  --data-urlencode "username=${NIFI_USER:-admin}" --data-urlencode "password=$NIFI_PASSWORD")
api() { curl -sk -H "Authorization: Bearer $TOKEN" "$NIFI/nifi-api/$1"; }
py() { python3 -c "import json,sys; d=json.load(sys.stdin); $1"; }
case "${1:-status}" in
  status)    api flow/status | py 's=d["controllerStatus"]; print("activeThreads", s["activeThreadCount"], "| queued", s["queued"], "| running", s["runningCount"], "| stopped", s["stoppedCount"], "| invalid", s["invalidCount"])' ;;
  diag)      api system-diagnostics | py 's=d["systemDiagnostics"]["aggregateSnapshot"]; print("heap", s["heapUtilization"], "| content repo", [r["utilization"] for r in s["contentRepositoryStorageUsage"]], "| flowfile repo", s["flowFileRepositoryStorageUsage"]["utilization"])' ;;
  bulletins) api flow/bulletin-board | py '[print(b["bulletin"]["timestamp"], b["bulletin"]["level"], b["bulletin"]["sourceName"], "-", b["bulletin"]["message"][:100]) for b in d["bulletinBoard"]["bulletins"]]' ;;
  about)     api flow/about | py 'print(d["about"]["title"], d["about"]["version"])' ;;
  token)     printf '%s' "$TOKEN" ;;
  *) echo "사용법: $0 [status|diag|bulletins|about|token]"; exit 1 ;;
esac
