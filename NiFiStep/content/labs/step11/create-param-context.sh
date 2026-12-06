# 실습 파일: labs/step11/create-param-context.sh
#!/usr/bin/env bash
# Parameter Context를 REST API로 만든다 (NiFiStep/content 에서 실행)
#   NIFI_PASSWORD='…' bash labs/step11/create-param-context.sh labs/step11/parameter-context-common.json
set -euo pipefail
NIFI=${NIFI:-https://localhost:8443}
BODY=${1:?JSON 파일 경로를 주세요}
: "${NIFI_PASSWORD:?NIFI_PASSWORD 환경 변수를 설정하세요}"
# 단일 사용자 로그인으로 토큰(JWT) 받기. -k는 실습용 자체 서명 인증서 때문
TOKEN=$(curl -sk -X POST "$NIFI/nifi-api/access/token" \
  --data-urlencode "username=${NIFI_USER:-admin}" --data-urlencode "password=$NIFI_PASSWORD")
curl -sk -X POST "$NIFI/nifi-api/parameter-contexts" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  --data @"$BODY" | python3 -c 'import json,sys; d=json.load(sys.stdin); print("생성:", d["component"]["name"], d["id"])'
