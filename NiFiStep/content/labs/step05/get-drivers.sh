# 실습 파일: labs/step05/get-drivers.sh
# JDBC 드라이버를 Maven Central에서 labs/drivers 로 내려받는다 (NiFiStep/content 폴더에서 실행)
# 버전은 예시. https://central.sonatype.com 에서 최신 버전을 확인해 바꿀 수 있다
set -euo pipefail
M2=https://repo1.maven.org/maven2
OUT=labs/drivers
mkdir -p "$OUT"

# PostgreSQL (실습 필수)
curl -fL -o "$OUT/postgresql-42.7.4.jar" "$M2/org/postgresql/postgresql/42.7.4/postgresql-42.7.4.jar"

# 선택: MySQL Connector/J
# curl -fL -o "$OUT/mysql-connector-j-9.1.0.jar" "$M2/com/mysql/mysql-connector-j/9.1.0/mysql-connector-j-9.1.0.jar"
# 선택: Microsoft SQL Server (Java 11+ 빌드)
# curl -fL -o "$OUT/mssql-jdbc-12.8.1.jre11.jar" "$M2/com/microsoft/sqlserver/mssql-jdbc/12.8.1.jre11/mssql-jdbc-12.8.1.jre11.jar"
# 선택: Oracle (Java 11+ 용 ojdbc11)
# curl -fL -o "$OUT/ojdbc11-23.5.0.24.07.jar" "$M2/com/oracle/database/jdbc/ojdbc11/23.5.0.24.07/ojdbc11-23.5.0.24.07.jar"

ls -l "$OUT"
