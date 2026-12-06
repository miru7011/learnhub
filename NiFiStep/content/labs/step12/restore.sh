# 실습 파일: labs/step12/restore.sh
#!/usr/bin/env bash
# backup.sh로 만든 백업을 볼륨에 되돌린다. 현재 conf·state는 지워진다
#   bash labs/step12/restore.sh labs/step12/backup/nifi-20261204-150200
set -euo pipefail
SRC="$(cd "${1:?백업 폴더를 주세요}" && pwd)"
COMPOSE="docker compose -f labs/step00/docker-compose.yml"
$COMPOSE stop nifi
for v in nifi-conf nifi-state; do
  [ -f "$SRC/${v}.tar.gz" ] || { echo "없음: $SRC/${v}.tar.gz"; exit 1; }
  docker run --rm -v "nifistep_${v}:/dst" -v "$SRC:/src:ro" alpine:3.20 \
    sh -c "find /dst -mindepth 1 -delete && tar xzf /src/${v}.tar.gz -C /dst"
done
$COMPOSE start nifi
echo "복구 완료: 1~2분 뒤 https://localhost:8443/nifi 에 접속해 확인"
