# 실습 파일: labs/step09/check-api.sh
#!/usr/bin/env bash
# 호스트에서 Mock API 세 페이지와 404 응답을 확인한다 (python3 필요)
set -euo pipefail
for p in 1 2 3; do
  echo "== products-page-$p.json"
  curl -s "http://localhost:18080/products-page-$p.json" \
    | python3 -c 'import json,sys; d=json.load(sys.stdin); print("page", d["page"], "nextPage", d["nextPage"], "items", len(d["items"]))'
done
curl -s -o /dev/null -w "missing.json -> HTTP %{http_code}\n" http://localhost:18080/missing.json
