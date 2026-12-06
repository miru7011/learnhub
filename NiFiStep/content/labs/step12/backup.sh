# 실습 파일: labs/step12/backup.sh
#!/usr/bin/env bash
# NiFi 설정(conf)과 상태(state) 볼륨을 tar.gz로 백업한다 (NiFiStep/content 에서 실행)
# Windows Git Bash에서는 경로 변환 문제로 MSYS_NO_PATHCONV=1 이 필요할 수 있다 (WSL 권장)
set -euo pipefail
COMPOSE="docker compose -f labs/step00/docker-compose.yml"
DEST="$(pwd)/labs/step12/backup/nifi-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DEST"
echo "NiFi 중지 (일관된 백업을 위해)"; $COMPOSE stop nifi
for v in nifi-conf nifi-state; do
  docker run --rm -v "nifistep_${v}:/src:ro" -v "$DEST:/dst" alpine:3.20 \
    tar czf "/dst/${v}.tar.gz" -C /src .
done
echo "NiFi 시작"; $COMPOSE start nifi
ls -lh "$DEST"
