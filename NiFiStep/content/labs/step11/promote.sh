# 실습 파일: labs/step11/promote.sh
#!/usr/bin/env bash
# Flow Definition을 REST API로 내려받아 다른 NiFi(또는 같은 NiFi의 다른 위치)에 올린다
#   SRC_PG=<원본 그룹 id> NIFI_PASSWORD='…' bash labs/step11/promote.sh
set -euo pipefail
SRC=${SRC:-https://localhost:8443}       # 원본 NiFi
DST=${DST:-$SRC}                         # 대상 NiFi (실습은 같은 NiFi)
: "${SRC_PG:?원본 Process Group id(SRC_PG)를 주세요}"
: "${NIFI_PASSWORD:?NIFI_PASSWORD 환경 변수를 설정하세요}"
token() { curl -sk -X POST "$1/nifi-api/access/token" \
  --data-urlencode "username=${NIFI_USER:-admin}" --data-urlencode "password=$NIFI_PASSWORD"; }
ST=$(token "$SRC"); DT=$(token "$DST")
OUT=$(mktemp -d)/flow.json
# 1) 내려받기
curl -sk -H "Authorization: Bearer $ST" "$SRC/nifi-api/process-groups/$SRC_PG/download" -o "$OUT"
echo "내려받음: $OUT ($(wc -c < "$OUT") bytes)"
# 2) 대상의 최상위 그룹 id
ROOT=$(curl -sk -H "Authorization: Bearer $DT" "$DST/nifi-api/flow/process-groups/root" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["processGroupFlow"]["id"])')
# 3) 올리기: 새 Process Group으로 만들어진다 (멈춘 상태)
curl -sk -H "Authorization: Bearer $DT" \
  --form-string "groupName=orders-etl-promoted" --form-string "positionX=0" --form-string "positionY=600" \
  --form-string "clientId=nifistep-promote" -F "file=@$OUT" \
  "$DST/nifi-api/process-groups/$ROOT/process-groups/upload" \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); print("생성된 그룹:", d["component"]["name"], d["id"])'
