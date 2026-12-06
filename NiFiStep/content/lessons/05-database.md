---
step: 5
slug: database
title: "DB 연결: JDBC 드라이버와 DBCPConnectionPool"
subtitle: "드라이버 jar 배치, Controller Service 만들기·Enable, 연결 확인과 오류 읽기"
level: "중급"
duration: "80분"
objectives:
  - "JDBC 드라이버 jar를 lib가 아닌 별도 폴더에 두고 Database Driver Location(s)로 지정하는 이유를 설명하고, PostgreSQL·MySQL·Oracle·SQL Server의 Driver Class와 URL을 쓸 수 있다."
  - "Process Group에 DBCPConnectionPool Controller Service를 만들고 모든 속성(URL, Driver, User, Password, Max Wait Time, Max Total Connections, Validation query 등)을 채워 Enable할 수 있다."
  - "ExecuteSQL로 select 1과 실습 테이블 조회를 실행해 연결을 확인하고, ClassNotFound·Connection refused·password authentication failed 같은 오류를 원인별로 해결할 수 있다."
diagram: "step05-database.svg"
diagramAlt: "ExecuteSQL과 PutDatabaseRecord Processor가 같은 DBCPConnectionPool Controller Service를 참조하고, DBCPConnectionPool이 Database Driver Location(s)의 postgresql-42.7.4.jar를 별도 클래스로더로 읽어 jdbc:postgresql://postgres:5432/nifilab 의 PostgreSQL에 연결 풀(최대 8개)을 유지하는 구조도. 오류 지점마다 대표 오류 문구가 붙어 있다."
diagramCaption: "그림 5-1. Processor는 연결 풀(Controller Service)을 빌려 쓰고, 풀은 지정된 드라이버 jar로 DB에 접속한다"
tags: ["jdbc", "dbcp", "controller-service", "postgresql", "executesql"]
seeFirst:
  - label: "왼쪽 Processor들"
    text: "ExecuteSQL과 PutDatabaseRecord는 DB 주소를 직접 갖지 않고 'Database Connection Pooling Service' 칸에서 풀 이름만 고릅니다."
  - label: "가운데 DBCPConnectionPool"
    text: "URL·드라이버·계정·풀 크기를 한곳에 둔 Controller Service입니다. Enabled 상태여야 Processor가 씁니다."
  - label: "드라이버 jar 상자"
    text: "lib가 아닌 drivers 폴더의 jar를 Database Driver Location(s)로 지정합니다. 이 서비스만 쓰는 별도 클래스로더로 읽힙니다."
  - label: "빨간 오류 말풍선"
    text: "ClassNotFound는 드라이버, Connection refused는 주소·포트, password authentication failed는 계정 문제입니다. 문구로 구간을 가립니다."
quiz:
  - question: "JDBC 드라이버 jar를 NiFi의 lib 폴더에 넣지 않고 별도 폴더에 두는 가장 큰 이유는?"
    options: ["lib 폴더는 읽기 전용이라서", "lib의 jar는 모든 확장에 공유되어 라이브러리 충돌을 일으킬 수 있고, Driver Location(s)로 지정하면 그 서비스 전용 클래스로더에서만 읽히기 때문", "드라이버는 lib에서 자동으로 지워지기 때문", "속도가 느려서"]
    answer: 1
    explanation: "Database Driver Location(s)에 지정한 jar는 해당 Controller Service의 클래스로더에만 올라갑니다. 버전이 다른 드라이버를 서비스마다 따로 쓸 수 있고 NiFi 본체와 충돌하지 않습니다."
  - question: "0강 Compose 환경에서 NiFi의 DBCPConnectionPool에 넣을 Database Connection URL은?"
    options: ["jdbc:postgresql://localhost:55432/nifilab", "jdbc:postgresql://postgres:5432/nifilab", "postgresql://nifi:nifi_pass@postgres/nifilab", "jdbc:mysql://postgres:5432/nifilab"]
    answer: 1
    explanation: "NiFi 컨테이너 안에서 DB는 서비스 이름 postgres, 내부 포트 5432입니다. 55432는 PC에서 접속할 때의 포트입니다."
  - question: "MySQL 8 이상 Connector/J의 Driver Class Name은?"
    options: ["org.postgresql.Driver", "com.mysql.cj.jdbc.Driver", "oracle.jdbc.OracleDriver", "com.microsoft.sqlserver.jdbc.SQLServerDriver"]
    answer: 1
    explanation: "Connector/J 8 이상은 com.mysql.cj.jdbc.Driver입니다. 예전 com.mysql.jdbc.Driver는 더 이상 쓰지 않습니다."
  - question: "Processor의 Database Connection Pooling Service 목록에 방금 만든 풀이 보이지 않는다. 가장 먼저 확인할 것은?"
    options: ["풀이 그 Processor와 같은(또는 상위) Process Group에 만들어졌는지", "NiFi 버전", "큐의 Back Pressure", "Bulletin Level"]
    answer: 0
    explanation: "Controller Service는 만든 Process Group과 그 하위 그룹에서만 보입니다. 다른 그룹이나 Controller Settings의 관리용 서비스에 만들면 목록에 나타나지 않습니다."
  - question: "로그에 'Cannot get a connection, pool error Timeout waiting for idle object'가 반복된다. 알맞은 조치는?"
    options: ["드라이버 jar를 지운다", "Max Total Connections와 Processor의 Concurrent Tasks 합계를 비교해 풀 크기를 늘리거나 동시 실행 수를 줄인다", "Validation query를 비운다", "NiFi를 재설치한다"]
    answer: 1
    explanation: "풀의 연결이 모두 사용 중이라 Max Wait Time 동안 빈 연결을 얻지 못한 것입니다. 풀을 공유하는 Processor들의 동시 작업 수와 풀 크기를 맞춥니다."
  - question: "DB 비밀번호를 흐름에 저장하는 방법으로 가장 권장되는 것은?"
    options: ["Comments에 적는다", "Database User 칸에 함께 적는다", "Password(민감 속성)에 넣되, 운영에서는 sensitive Parameter로 분리해 참조한다", "URL에 ?password= 로 붙인다"]
    answer: 2
    explanation: "Password는 민감 속성이라 암호화되어 저장되고 화면에 다시 보이지 않습니다. 11강의 sensitive Parameter로 빼면 환경별로 값만 바꿔 배포할 수 있습니다."
---

## 핵심 개념

7~9강의 ETL은 모두 PostgreSQL에 데이터를 넣습니다. 그 전에 **NiFi가 DB에 접속하는 길**을 한 번 제대로 닦아 두는 단계입니다. 길은 세 칸으로 되어 있습니다. **JDBC 드라이버 jar → DBCPConnectionPool(Controller Service) → Processor**. 각 칸이 어떤 값을 갖는지, 어디서 끊기면 어떤 오류가 나는지를 익히면 운영에서 만나는 DB 연결 문제의 대부분을 혼자 풀 수 있습니다.

![DB 연결 구조와 오류 지점](/diagrams/step05-database.svg)
*그림 5-1. Processor는 연결 풀(Controller Service)을 빌려 쓰고, 풀은 지정된 드라이버 jar로 DB에 접속한다*

### 1) JDBC 드라이버 jar는 어디에 두나

**원칙: NiFi의 `lib` 폴더에 넣지 말고, 별도 폴더에 두고 `Database Driver Location(s)`로 지정합니다.**

| 위치 | 결과 |
|---|---|
| `lib/` | NiFi 시작 시 모든 확장(NAR)이 공유하는 클래스로더에 올라감. 다른 NAR의 라이브러리와 충돌할 수 있고, NiFi 업그레이드 때 빠뜨리기 쉬움. **권장하지 않음** |
| 별도 폴더 (`/opt/nifi/drivers`, 컨테이너는 `/opt/nifi/nifi-current/drivers`) | 그 Controller Service **전용 클래스로더**에만 올라감. 서비스마다 다른 버전 사용 가능, NiFi 업그레이드와 무관 |

- `Database Driver Location(s)`에는 **jar 파일 경로**, **폴더 경로**, 또는 쉼표로 구분한 여러 경로를 넣을 수 있습니다. 경로는 **NiFi 서버(컨테이너) 기준 절대 경로**입니다. 브라우저를 쓰는 PC의 경로가 아닙니다.
- NiFi 실행 계정(`nifi`)이 그 파일을 **읽을 수 있어야** 합니다(Linux: `chmod 644`, 폴더 `755`).
- jar를 교체한 뒤에는 서비스를 **Disable → Enable** 해야 새 jar를 다시 읽습니다.

### 2) DB별 Driver Class와 URL

| DB | Maven 좌표(예시 버전) | Database Driver Class Name | Database Connection URL |
|---|---|---|---|
| PostgreSQL | `org.postgresql:postgresql:42.7.4` | `org.postgresql.Driver` | `jdbc:postgresql://호스트:5432/DB이름` |
| MySQL 8+ | `com.mysql:mysql-connector-j` | `com.mysql.cj.jdbc.Driver` | `jdbc:mysql://호스트:3306/DB이름?serverTimezone=Asia/Seoul` |
| MariaDB | `org.mariadb.jdbc:mariadb-java-client` | `org.mariadb.jdbc.Driver` | `jdbc:mariadb://호스트:3306/DB이름` |
| Oracle | `com.oracle.database.jdbc:ojdbc11` | `oracle.jdbc.OracleDriver` | `jdbc:oracle:thin:@//호스트:1521/서비스이름` |
| SQL Server | `com.microsoft.sqlserver:mssql-jdbc` (`.jre11` 계열) | `com.microsoft.sqlserver.jdbc.SQLServerDriver` | `jdbc:sqlserver://호스트:1433;databaseName=DB이름;encrypt=true;trustServerCertificate=true` |

> [!NOTE]
> Oracle URL은 **서비스 이름**이면 `@//호스트:1521/ORCLPDB1`, 예전 **SID**면 `@호스트:1521:ORCL`처럼 모양이 다릅니다. 어느 쪽인지 DBA에게 확인하세요. Java 21에서 돌아가는 NiFi 2.x에는 Java 11 이상용 드라이버(ojdbc11, mssql-jdbc의 jre11 빌드)를 씁니다.

### 3) Controller Service는 어디에 만드나

Controller Service는 **만든 Process Group과 그 하위 그룹**의 컴포넌트만 쓸 수 있습니다.

- **권장**: 흐름이 있는 Process Group 안에서 빈 캔버스를 오른쪽 클릭 → **Controller Services**. (Process Group의 설정 화면에서 여는 Controller Services 목록과 같은 곳입니다.)
- 여러 그룹이 같이 쓰는 풀이면 **상위 Process Group**(또는 루트 `NiFi Flow`)에 만듭니다.
- 전역 메뉴 → Controller Settings의 **Management Controller Services**는 Reporting Task 등 관리용입니다. 여기에 만든 서비스는 캔버스의 Processor 목록에 **나타나지 않습니다.**

### 4) DBCPConnectionPool 속성

| 속성 | 실습 값 | 기본값 | 설명 |
|---|---|---|---|
| **Database Connection URL** | `jdbc:postgresql://postgres:5432/nifilab` | — | 드라이버별 URL. EL·Parameter 사용 가능 |
| **Database Driver Class Name** | `org.postgresql.Driver` | — | jar 안의 클래스 이름(파일 이름 아님) |
| Database Driver Location(s) | `/opt/nifi/nifi-current/drivers/postgresql-42.7.4.jar` | — | jar 또는 폴더, 쉼표로 여러 개 |
| Kerberos User Service | (비움) | — | Kerberos 인증 DB(Hive 등)에서만 |
| Database User | `nifi` | — | DB 계정 |
| Password | `nifi_pass` | — | **민감 속성**. 저장 후 `Sensitive value set`으로만 보임 |
| **Max Wait Time** | `500 millis` | `500 millis` | 풀에서 빈 연결을 기다리는 최대 시간. 넘으면 오류. `-1`은 무한 대기(비권장) |
| **Max Total Connections** | `8` | `8` | 동시에 열 수 있는 최대 연결 수. DB의 `max_connections`를 넘지 않게 |
| Validation query | `SELECT 1` | (비움) | 풀에서 연결을 꺼낼 때 살아 있는지 확인하는 쿼리. Oracle은 `SELECT 1 FROM DUAL` |
| Minimum Idle Connections | `0` | `0` | 항상 열어 둘 최소 유휴 연결 수 |
| Max Idle Connections | `8` | `8` | 유휴 상태로 남겨 둘 최대 연결 수 |
| Max Connection Lifetime | `-1` | `-1` | 연결 최대 수명. 방화벽이 오래된 연결을 끊는 환경이면 `30 mins` 등 |
| Time Between Eviction Runs | `-1` | `-1` | 유휴 연결 정리 작업 주기. `-1`은 정리 안 함 |
| Minimum Evictable Idle Time | `30 mins` | `30 mins` | 이 시간 이상 놀던 연결은 정리 대상 |
| Soft Minimum Evictable Idle Time | `-1` | `-1` | 최소 유휴 수를 남기면서 정리할 기준 시간 |

이 밖에 **+** 버튼으로 추가하는 동적 속성은 JDBC 드라이버 연결 속성으로 전달됩니다(예: PostgreSQL `ApplicationName=nifi`, `sslmode=require`).

> [!TIP]
> 풀을 공유하는 Processor들의 **Concurrent Tasks 합계**가 Max Total Connections보다 크면 연결을 기다리다 타임아웃이 납니다. 처음에는 "Concurrent Tasks 합계 ≤ Max Total Connections"로 맞추세요.

### 5) Enable과 상태

| 상태 | 의미 |
|---|---|
| Disabled | 만들기만 한 상태. 속성 수정 가능, Processor가 쓸 수 없음 |
| Invalid (노란 경고) | 필수 속성 누락, 드라이버 경로 없음 등. 아이콘에 마우스를 올려 이유 확인 |
| Enabling | 켜는 중. 오래 멈춰 있으면 `nifi-app.log` 확인 |
| Enabled (번개 아이콘) | 사용 가능. 이 상태에서는 속성을 바꿀 수 없음(바꾸려면 Disable) |

Enable 창의 **Scope**에서 `Service only`(서비스만) 또는 `Service and referencing components`(이 서비스를 쓰는 Processor까지 함께 시작)를 고릅니다. 실습에서는 `Service only`를 씁니다.

## 비유로 이해하기

DB 연결은 **회사의 법인 차량 관리**와 같습니다.

- **JDBC 드라이버 jar**는 **차량 열쇠 꾸러미**입니다. 열쇠는 공용 서랍(lib)에 섞어 두지 말고, 차량별 열쇠함(별도 폴더 + Driver Location)에 넣어야 다른 차 열쇠와 헷갈리지 않습니다.
- **DBCPConnectionPool**은 **차량 관리 부서**입니다. 차고 주소(URL), 차종(Driver Class), 운전 자격(User/Password), 보유 대수(Max Total Connections)를 관리합니다.
- **Processor**는 차를 **빌려 쓰는 직원**입니다. 직원은 차고 주소를 몰라도 "관리 부서에 요청"만 하면 됩니다. 차가 모두 나가 있으면 정해진 시간(Max Wait Time)만 기다리고 포기합니다.
- **Validation query**는 차를 내주기 전 **시동 한 번 걸어 보기**입니다.

## 실습

### 1단계: 드라이버가 컨테이너에 보이는지 확인

0강에서 받은 jar가 NiFi 컨테이너 안에 보이는지 확인합니다.

```bash
docker compose -f labs/step00/docker-compose.yml exec nifi ls -l /opt/nifi/nifi-current/drivers
```

```text
-rw-r--r-- 1 nifi nifi 1086687 Dec  4 10:00 postgresql-42.7.4.jar
```

다른 DB도 연습하고 싶다면 아래 스크립트로 드라이버를 함께 받을 수 있습니다(버전은 예시이며, Maven Central에서 최신 버전을 확인해 바꿔도 됩니다).

```bash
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
```

### 2단계: Process Group과 DBCPConnectionPool 만들기

1. 루트 캔버스에 Process Group `05-database`를 만들고 들어갑니다.
2. 빈 캔버스를 오른쪽 클릭 → **Controller Services** → 오른쪽 위 **+**.
3. 검색칸에 `DBCPConnectionPool`을 입력하고 선택 → **Add**.
4. 목록의 새 행에서 메뉴(⋮) → **Edit**(설정)을 열고 **Settings** 탭의 Name을 `pg-nifilab`으로 바꿉니다.
5. **Properties** 탭에 아래 값을 넣고 **Apply**.

```properties
# 실습 파일: labs/step05/dbcp-postgres.properties
# DBCPConnectionPool "pg-nifilab" 속성 값 (0강 Compose 환경, NiFi 컨테이너 기준)
Database Connection URL=jdbc:postgresql://postgres:5432/nifilab
Database Driver Class Name=org.postgresql.Driver
Database Driver Location(s)=/opt/nifi/nifi-current/drivers/postgresql-42.7.4.jar
Database User=nifi
# Password 는 민감 속성: 입력 후 다시 볼 수 없다. 11강에서 sensitive Parameter #{pg.password} 로 바꾼다
Password=nifi_pass
Max Wait Time=500 millis
Max Total Connections=8
Validation query=SELECT 1
```

6. 설정 창의 **Verify**(검증) 버튼이 보이면 눌러 봅니다. 드라이버 로드와 실제 연결 시험 결과가 단계별로 표시됩니다.
7. 행 메뉴(⋮) → **Enable** → Scope `Service only` → **Enable**. 상태가 **Enabled**(번개 아이콘)로 바뀌면 성공입니다.

### 3단계: ExecuteSQL로 연결 확인

| Processor | 속성 | 값 | 설명 |
|---|---|---|---|
| ExecuteSQL | Database Connection Pooling Service | `pg-nifilab` | 방금 만든 풀 선택 |
| ExecuteSQL | SQL select query | `select 1 as ok, current_database() as db, version() as ver` | 연결 확인용 |
| ExecuteSQL | Max Wait Time | `30 seconds` | 쿼리 실행 제한 시간 |

1. ExecuteSQL을 추가하고 위 값을 넣습니다. 들어오는 연결이 없으면 Run Schedule 간격으로 쿼리를 실행합니다.
2. `success`는 Funnel로 연결(결과를 큐에 남겨 보기 위해), `failure`는 terminate.
3. ExecuteSQL을 오른쪽 클릭 → **Run Once**. 큐에 FlowFile 1개가 생깁니다.
4. List Queue → 정보(i) → **View**. 결과는 Avro 형식이라, 보기 창 위쪽 표시 방식을 **formatted**로 바꾸면 JSON처럼 읽힙니다.

```text
[ {
  "ok" : 1,
  "db" : "nifilab",
  "ver" : "PostgreSQL 16.x (Debian 16.x-1.pgdg120+1) on x86_64-pc-linux-gnu, ..."
} ]
```

5. **Attributes** 탭에서 `executesql.row.count = 1`, `executesql.query.duration` 등을 확인합니다.

### 4단계: 실습 테이블 읽어 보기

SQL select query를 아래 쿼리 중 하나로 바꾸고 Run Once를 반복합니다.

```sql
-- 실습 파일: labs/step05/verify-connection.sql
-- ExecuteSQL 의 SQL select query 에 한 줄씩 넣어 Run Once 로 확인한다
-- 1) 연결과 버전
select 1 as ok, current_database() as db, version() as ver;
-- 2) 시드 행 수 (customers 20, orders 50)
select (select count(*) from src.customers) as customers, (select count(*) from src.orders) as orders;
-- 3) 등급별 고객 수
select grade, count(*) as cnt from src.customers group by grade order by grade;
-- 4) 상태별 주문 금액 합계
select status, count(*) as cnt, sum(amount) as total from src.orders group by status order by total desc;
-- 5) 현재 이 DB에 열린 연결 (NiFi 풀이 몇 개 열었는지)
select application_name, state, count(*) from pg_stat_activity where datname = 'nifilab' group by 1, 2;
```

5번 쿼리 결과의 연결 수가 Max Total Connections(8)를 넘지 않는지 확인하세요. PC에서 직접 확인하려면 `psql -h localhost -p 55432 -U nifi -d nifilab`으로 같은 쿼리를 실행합니다.

![DB 연결 구조 다시 보기](/diagrams/nifi-db.svg)
*그림 5-2. Processor ↔ DBCPConnectionPool ↔ JDBC 드라이버(.jar) ↔ 대상 DB: 오류가 나면 이 순서로 한 칸씩 확인한다*

### 5단계: 일부러 망가뜨려 오류 읽기

서비스를 **Disable**한 뒤 값 하나씩 바꿔 Enable/Run Once를 해 보고, Bulletin과 `nifi-app.log`의 문구를 확인합니다. 확인 후 원래 값으로 되돌립니다.

| 바꿀 값 | 기대 오류 |
|---|---|
| URL의 `postgres` → `localhost` | `Connection to localhost:5432 refused` |
| Password → `wrong` | `FATAL: password authentication failed for user "nifi"` |
| Driver Class → `org.postgres.Driver` | `ClassNotFoundException: org.postgres.Driver` |
| Driver Location → `/opt/nifi/nifi-current/drivers/none.jar` | 서비스가 Invalid: 지정한 리소스가 없거나 접근할 수 없다는 검증 메시지 |

## 자주 하는 실수

| 증상 (오류 문구) | 원인 | 해결 |
|---|---|---|
| `java.lang.ClassNotFoundException: org.postgresql.Driver` 또는 `No suitable driver` | Driver Location이 비었거나 틀림, Class Name 오타, DB 종류와 jar 불일치, URL 접두어(`jdbc:postgresql:`) 오타 | 컨테이너 안 `ls`로 jar 확인, Class Name·URL 접두어를 표와 대조, Disable → Enable |
| `Connection to localhost:5432 refused. Check that the hostname and port are correct and that the postmaster is accepting TCP/IP connections.` | 컨테이너 안에서 `localhost`(=NiFi 자신)로 접속, 또는 DB가 꺼짐 | Compose 환경은 `postgres:5432`. 외부 DB면 방화벽·`listen_addresses` 확인 |
| `java.net.UnknownHostException: postgres` | NiFi와 DB가 다른 네트워크(직접 설치 NiFi에서 Compose 이름 사용) | 직접 설치 NiFi에서는 `localhost:55432` 사용 |
| `FATAL: password authentication failed for user "nifi"` | 비밀번호 오타, 앞뒤 공백 | Password를 다시 입력(민감 속성은 덮어쓰기), `pg_hba.conf` 인증 방식 확인 |
| 서비스가 Invalid, 드라이버 경로 관련 검증 메시지 | 경로 오타, 브라우저 PC 경로를 넣음, `nifi` 계정 읽기 권한 없음 | 서버 기준 절대 경로, `chmod 644 *.jar` / 폴더 `755` |
| `Cannot get a connection, pool error Timeout waiting for idle object` | 풀 연결이 모두 사용 중 | Max Total Connections ↑ 또는 Concurrent Tasks ↓, 오래 걸리는 쿼리 확인 |
| Processor 목록에 풀이 안 보임 | 다른 Process Group 또는 Management Controller Services에 생성 | 같은(또는 상위) Process Group에 다시 만들기 |
| 서비스가 Enabling에서 멈춤 | DB 응답 없음, 네트워크 지연 | `nifi-app.log` 확인, Disable 후 URL·방화벽 점검 |

> [!WARNING]
> 실습에서는 Password를 속성에 직접 넣었지만, 운영에서는 **sensitive Parameter**로 분리하고 DB 계정에는 필요한 권한(SELECT 또는 INSERT/UPDATE)만 줍니다. 자세한 방법은 [Parameter Context와 Flow 버전 관리·배포](/learn/parameters-and-versioning)에서 다룹니다.

## 정리

- 드라이버 jar는 **lib가 아닌 별도 폴더**에 두고 **Database Driver Location(s)**로 지정합니다(서비스 전용 클래스로더).
- DB별 **Driver Class Name**과 **URL 형식**을 표로 기억하고, 컨테이너 안에서는 `jdbc:postgresql://postgres:5432/nifilab`을 씁니다.
- DBCPConnectionPool은 **Process Group의 Controller Services**에 만들고 **Enable**해야 Processor가 씁니다. Max Total Connections는 Concurrent Tasks 합계와 함께 봅니다.
- 연결 확인은 **ExecuteSQL + Run Once**(`select 1`). 오류 문구로 드라이버·네트워크·계정 문제를 가립니다.
- 다음 단계 [Record Reader/Writer와 스키마](/learn/records)에서 DB 결과와 CSV·JSON을 레코드 단위로 다루는 법을 배웁니다.
