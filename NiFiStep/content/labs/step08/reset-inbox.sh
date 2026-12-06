# 실습 파일: labs/step08/reset-inbox.sh
#!/usr/bin/env bash
# archive로 옮겨진 샘플 CSV를 inbox로 되돌린다 (NiFiStep/content 에서 실행)
set -euo pipefail
cd "$(dirname "$0")"
for f in archive/sales-*.csv; do
  [ -e "$f" ] || { echo "archive에 되돌릴 파일이 없습니다"; exit 0; }
  mv "$f" inbox/
  echo "되돌림: $(basename "$f")"
done
