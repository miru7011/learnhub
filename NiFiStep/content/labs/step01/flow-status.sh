# 실습 파일: labs/step01/flow-status.sh
# NiFi REST API로 전체 흐름 상태(큐에 쌓인 개수, 실행 중 Processor 수)를 확인한다.
# 사용: bash labs/step01/flow-status.sh   (0강 Compose 환경 기준)
set -euo pipefail
NIFI=https://localhost:8443/nifi-api

# 1) 단일 사용자 계정으로 접근 토큰(JWT) 발급 (-k: 자체 서명 인증서 허용, 실습 전용)
TOKEN=$(curl -sk -X POST "$NIFI/access/token" \
  --data-urlencode 'username=admin' \
  --data-urlencode 'password=nifiStep2026!')

# 2) 루트 흐름 상태 조회
curl -sk -H "Authorization: Bearer $TOKEN" "$NIFI/flow/status"
echo
