# 실습 파일: labs/step10/failure-scenarios.sh
#!/usr/bin/env bash
# 실패 시나리오 도우미 (NiFiStep/content 에서 실행)
#   bash labs/step10/failure-scenarios.sh db-down     # PostgreSQL 중지
#   bash labs/step10/failure-scenarios.sh db-up       # PostgreSQL 시작
#   bash labs/step10/failure-scenarios.sh api-down    # Mock API 중지
#   bash labs/step10/failure-scenarios.sh api-up      # Mock API 시작
set -euo pipefail
COMPOSE="docker compose -f labs/step00/docker-compose.yml"
case "${1:-}" in
  db-down)  $COMPOSE stop postgres ;;
  db-up)    $COMPOSE start postgres && $COMPOSE exec -T postgres pg_isready -U nifi -d nifilab ;;
  api-down) $COMPOSE stop mockapi ;;
  api-up)   $COMPOSE start mockapi ;;
  *) echo "사용법: $0 {db-down|db-up|api-down|api-up}"; exit 1 ;;
esac
echo "$(date '+%H:%M:%S') $1 완료"
