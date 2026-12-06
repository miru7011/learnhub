# 실습 파일: labs/step02/download-verify.sh
# NiFi 2.4.0 바이너리를 내려받고 SHA-512로 검증한 뒤 /opt/nifi 에 설치한다 (Ubuntu 기준)
set -euo pipefail
VER=2.4.0
BASE=https://archive.apache.org/dist/nifi/$VER

cd /tmp
curl -fLO "$BASE/nifi-$VER-bin.zip"
curl -fLO "$BASE/nifi-$VER-bin.zip.sha512"

# .sha512 파일에는 해시 값만 들어 있다 → "해시  파일명" 형식으로 맞춰 검증
echo "$(cat nifi-$VER-bin.zip.sha512)  nifi-$VER-bin.zip" | sha512sum -c -

# 전용 사용자와 설치 폴더 (nifi-current 링크로 버전 교체를 쉽게)
sudo useradd --system --home /opt/nifi --shell /usr/sbin/nologin nifi || true
sudo mkdir -p /opt/nifi /opt/nifi/drivers
sudo unzip -q -o nifi-$VER-bin.zip -d /opt/nifi
sudo ln -sfn /opt/nifi/nifi-$VER /opt/nifi/nifi-current
sudo chown -R nifi:nifi /opt/nifi
ls /opt/nifi/nifi-current
