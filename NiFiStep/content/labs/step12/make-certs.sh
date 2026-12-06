# 실습 파일: labs/step12/make-certs.sh
#!/usr/bin/env bash
# 사설 CA와 NiFi 서버 인증서를 만들고 PKCS12 keystore/truststore로 묶는다 (TLS Toolkit 대체)
#   STORE_PASS='12자이상비밀번호' bash labs/step12/make-certs.sh nifi.example.internal
# 필요: openssl, keytool(JDK 21 또는 nifi 컨테이너 안)
set -euo pipefail
HOST=${1:?서버 DNS 이름을 주세요}
: "${STORE_PASS:?STORE_PASS 환경 변수를 설정하세요}"
OUT=labs/step12/certs; mkdir -p "$OUT"; cd "$OUT"
# 1) 사설 CA (운영에서는 조직 CA를 쓴다)
openssl req -x509 -newkey rsa:3072 -nodes -days 825 -subj "/CN=NiFiStep Lab CA" \
  -keyout ca.key -out ca.crt
# 2) 서버 키와 서명 요청. SAN에 접속할 모든 이름을 넣는다
openssl req -newkey rsa:3072 -nodes -subj "/CN=$HOST" -keyout nifi.key -out nifi.csr
printf "subjectAltName=DNS:%s,DNS:localhost\nextendedKeyUsage=serverAuth,clientAuth\n" "$HOST" > san.ext
openssl x509 -req -in nifi.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 397 \
  -extfile san.ext -out nifi.crt
# 3) keystore: 서버 개인 키 + 인증서 체인
openssl pkcs12 -export -name nifi-key -inkey nifi.key -in nifi.crt -certfile ca.crt \
  -passout "pass:$STORE_PASS" -out keystore.p12
# 4) truststore: 신뢰할 CA (Java가 읽을 수 있게 keytool로 만든다)
keytool -importcert -noprompt -alias nifistep-ca -file ca.crt \
  -keystore truststore.p12 -storetype PKCS12 -storepass "$STORE_PASS"
ls -l keystore.p12 truststore.p12
