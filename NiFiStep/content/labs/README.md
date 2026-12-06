# NiFiStep 실습 파일

강의 본문의 코드 블록 중 첫 줄이 `# 실습 파일: labs/...`(SQL은 `-- 실습 파일: ...`)이거나 바로 위에 "실습 파일: `labs/...`"라고 적힌 블록은 이 폴더의 파일과 내용이 같습니다. 명령은 모두 `NiFiStep/content` 폴더에서 실행합니다.

## JDBC 드라이버 받기

`drivers/` 폴더는 비어 있는 채로 저장소에 들어 있습니다(jar는 용량·라이선스 때문에 커밋하지 않음). 0강을 시작하기 전에 PostgreSQL 드라이버를 받으세요. macOS·Linux·Git Bash는 `curl -fL -o labs/drivers/postgresql-42.7.4.jar https://repo1.maven.org/maven2/org/postgresql/postgresql/42.7.4/postgresql-42.7.4.jar`, Windows PowerShell은 `Invoke-WebRequest -Uri "https://repo1.maven.org/maven2/org/postgresql/postgresql/42.7.4/postgresql-42.7.4.jar" -OutFile "labs\drivers\postgresql-42.7.4.jar"` 입니다. MySQL·SQL Server·Oracle 드라이버는 `step05/get-drivers.sh`를 참고하세요. Compose 환경에서 이 폴더는 NiFi 컨테이너의 `/opt/nifi/nifi-current/drivers`(읽기 전용)로 보입니다.

## 폴더 설명

| 폴더 | 강의 | 내용 |
|---|---|---|
| `drivers/` | 0·5강 | JDBC 드라이버 jar (직접 받음) |
| `step00/` | 0강 실습 환경 | `docker-compose.yml`(NiFi 2.4.0·PostgreSQL 16·nginx Mock API), `init.sql`(src·dw 스키마, customers 20행·orders 50행) |
| `step01/` | 1강 개요 | `flow-status.sh` — REST API로 큐·실행 상태 확인 |
| `step02/` | 2강 직접 설치 | 내려받기·SHA-512 검증 스크립트, `nifi.properties`·`bootstrap.conf` 수정 예시, systemd 유닛 |
| `step03/` | 3강 웹 화면 | Quartz CRON 식 예시 |
| `step04/` | 4강 속성과 EL | 주문 이벤트 JSON, GenerateFlowFile·UpdateAttribute·RouteOnAttribute 속성 값 |
| `step05/` | 5강 DB 연결 | DBCPConnectionPool 속성 값, 연결 확인 SQL, 드라이버 일괄 받기 스크립트 |
| `step06/` | 6강 Record | 판매 CSV 샘플, Avro 스키마, Reader/Writer 설정, QueryRecord SQL |
| `step07/` 이후 | 7~12강 | ETL 실습(DB→DB, CSV→DB, API→DB), 실패 처리, 파라미터·버전 관리, 운영 파일. `step08/inbox`·`step08/archive`·`step09/api`는 Compose가 NiFi·Mock API 컨테이너에 연결 |
