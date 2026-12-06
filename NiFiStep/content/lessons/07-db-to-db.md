---
step: 7
slug: db-to-db
title: "실습 A: DB → DB 증분 적재"
subtitle: "QueryDatabaseTableRecord의 상태로 바뀐 행만 읽고, PutDatabaseRecord UPSERT로 중복 없이 넣기"
level: "중급"
duration: "120분"
objectives:
  - "QueryDatabaseTableRecord의 Maximum-value Columns와 상태(State)로 증분 조회가 어떻게 이어지는지 설명하고, 상태를 확인·초기화할 수 있다."
  - "PutDatabaseRecord의 Statement Type·Update Keys·Unmatched Column Behavior를 설정해 src.orders를 dw.orders에 UPSERT로 적재할 수 있다."
  - "psql로 원본과 대상을 비교해 재실행·상태 초기화 후에도 중복이 생기지 않음을 검증하고, 대용량 표에는 GenerateTableFetch + ExecuteSQLRecord를 고를 수 있다."
diagram: "step07-db-to-db.svg"
diagramAlt: "src.orders에서 QueryDatabaseTableRecord가 updated_at 최대값 상태를 기준으로 새 행만 읽고, PutDatabaseRecord가 UPSERT로 dw.orders에 넣는 흐름. retry와 failure는 오류 처리로 빠지고, 아래에는 대용량 표를 위한 GenerateTableFetch와 ExecuteSQLRecord 경로가 있다."
diagramCaption: "그림 7-1. 실습 A 전체 흐름: 상태로 새 행만 읽고, UPSERT로 중복 없이 넣는다"
tags: ["querydatabasetablerecord", "putdatabaserecord", "incremental", "upsert", "state"]
seeFirst:
  - label: "왼쪽 두 상자"
    text: "src.orders를 읽는 QueryDatabaseTableRecord 아래에 노란 '상태' 상자가 붙어 있습니다. 이 상자가 updated_at 최대값을 기억하기 때문에 다음 실행은 새로 바뀐 행만 읽습니다."
  - label: "오른쪽 PutDatabaseRecord"
    text: "Statement Type이 UPSERT이고 Update Keys가 order_id입니다. 같은 주문이 두 번 와도 행이 늘지 않고 값만 바뀝니다."
  - label: "빨간 화살표"
    text: "retry와 failure는 버리지 않고 오류 처리로 보냅니다. 자세한 설계는 10강에서 다룹니다."
  - label: "아래 회색 구역"
    text: "수백만 행짜리 표는 GenerateTableFetch가 SQL을 여러 개 만들고 ExecuteSQLRecord가 나눠 실행합니다. 이번 실습의 선택 과제입니다."
quiz:
  - question: "QueryDatabaseTableRecord에서 Maximum-value Columns를 updated_at으로 두었을 때 두 번째 실행에서 읽는 행은?"
    options: ["표 전체", "updated_at이 상태에 저장된 최대값보다 큰 행", "order_id가 가장 큰 행 하나", "지난 실행 이후 삭제된 행"]
    answer: 1
    explanation: "Processor는 실행이 끝날 때 최대값을 상태에 저장하고, 다음 실행에서 WHERE updated_at > 저장값 조건을 붙입니다. 삭제된 행은 남아 있지 않으므로 이 방식으로는 잡히지 않습니다."
  - question: "dw.orders에 loaded_at 열이 더 있는데 레코드에는 없다. PutDatabaseRecord를 기본값으로 두면 어떻게 되는가?"
    options: ["loaded_at에 null이 들어간다", "Unmatched Column Behavior 기본값이 Fail on Unmatched Columns라서 failure로 간다", "자동으로 now()가 들어가고 성공한다", "Processor가 Invalid 상태가 된다"]
    answer: 1
    explanation: "기본값은 Fail on Unmatched Columns입니다. 표에만 있는 열(loaded_at)을 DB 기본값에 맡기려면 Ignore Unmatched Columns로 바꿉니다."
  - question: "같은 주문이 다시 와도 행이 늘지 않게 하려면 PutDatabaseRecord를 어떻게 설정해야 하는가?"
    options: ["Statement Type INSERT, Update Keys order_id", "Statement Type UPSERT, Update Keys order_id, Database Type PostgreSQL", "Statement Type DELETE", "Translate Field Names false"]
    answer: 1
    explanation: "UPSERT는 키가 같으면 갱신, 없으면 삽입합니다. PostgreSQL에서는 ON CONFLICT 문을 만들어야 하므로 Database Type을 PostgreSQL로 지정하고, 대상 표의 order_id에 기본키(또는 유니크 제약)가 있어야 합니다."
  - question: "QueryDatabaseTableRecord가 아무 행도 내보내지 않는다. 원본에는 데이터가 있다. 가장 먼저 확인할 것은?"
    options: ["JDBC 드라이버 버전", "View State에 이미 최대값이 저장되어 있는지", "Back Pressure 임계값", "Bulletin Level"]
    answer: 1
    explanation: "이전 실행이 최대값을 저장했다면 그보다 큰 updated_at이 없을 때 0행이 정상입니다. 처음부터 다시 읽으려면 Processor를 멈추고 Clear State를 누릅니다."
  - question: "GenerateTableFetch가 만드는 FlowFile의 내용은?"
    options: ["표의 행 데이터", "LIMIT/OFFSET 등이 들어간 SELECT 문", "Avro 스키마", "Parameter Context"]
    answer: 1
    explanation: "GenerateTableFetch는 페이지 단위 SELECT 문을 FlowFile 내용으로 만들고, ExecuteSQLRecord가 SQL Query 속성을 비워 두면 그 내용을 실행합니다."
  - question: "src.orders의 행을 UPDATE했는데 증분 조회에 잡히지 않았다. 원인으로 가장 그럴듯한 것은?"
    options: ["UPDATE 문에서 updated_at을 함께 바꾸지 않았다", "Fetch Size가 0이다", "Record Writer가 Avro다", "Max Rows Per FlowFile이 0이다"]
    answer: 0
    explanation: "증분 기준 열이 바뀌지 않으면 Processor는 변경을 알 수 없습니다. 응용 프로그램이나 트리거가 수정 시마다 updated_at을 갱신해야 합니다."
---

## 핵심 개념

5강에서 DB 연결(DBCPConnectionPool), 6강에서 레코드(Record Reader/Writer)를 준비했습니다. 이번 강의는 그 둘을 합쳐 **원본 DB의 표를 대상 DB의 표로 옮기는 ETL**을 만듭니다. 핵심은 "매번 전부 옮기지 않고, **바뀐 것만** 옮긴다"는 **증분 적재(incremental load)** 입니다.

![실습 A 전체 흐름](/diagrams/step07-db-to-db.svg)
*그림 7-1. 실습 A 전체 흐름: 상태로 새 행만 읽고, UPSERT로 중복 없이 넣는다*

### 1) 적재 방식 세 가지

| 방식 | 읽는 범위 | 장점 | 한계 | NiFi 구성 |
|---|---|---|---|---|
| 전체 적재(full) | 매번 표 전체 | 단순, 삭제도 반영(대상 비우고 다시) | 표가 크면 느리고 원본 DB 부담 | ExecuteSQLRecord + 대상 TRUNCATE |
| **증분 적재(incremental)** | 기준 열이 커진 행만 | 빠르고 원본 부담 적음 | 삭제를 못 잡음, 기준 열 관리 필요 | **QueryDatabaseTableRecord** |
| 변경 데이터 캡처(CDC) | DB 로그(WAL·binlog)의 변경 | 삭제까지 실시간 | DB 설정·권한 필요 | 별도 CDC 도구·Processor |

이 강의는 가운데 방식을 다룹니다. 기준 열은 **수정될 때마다 커지는 값**이어야 합니다. 실습 표 `src.orders`의 `updated_at`이 그 역할입니다.

### 2) QueryDatabaseTableRecord가 하는 일

QueryDatabaseTableRecord는 실행될 때마다 다음 순서로 움직입니다.

1. 자기 **상태(State)** 에서 지난번 최대값을 읽습니다. 처음이면 비어 있습니다.
2. `SELECT * FROM src.orders WHERE updated_at > '지난 최대값'` 같은 SQL을 만들어 실행합니다.
3. 결과 행을 Record Writer로 FlowFile에 씁니다.
4. 이번에 본 행 중 `updated_at`의 최대값을 상태에 저장합니다.

![증분 조회 진행 과정](/diagrams/incremental-state.svg)
*그림 7-2. 1회차는 전체 50행, 2회차는 바뀐 3행, 3회차는 0행. 상태에 남긴 최대값이 다음 실행의 WHERE가 된다*

주요 속성은 다음과 같습니다(NiFi 2.x 문서 기준 표시 이름).

| 속성 | 의미 | 이 실습의 값 |
|---|---|---|
| Database Connection Pooling Service | 5강에서 만든 연결 풀 | `pg-nifilab` |
| Database Type | SQL 방언(LIMIT 문법 등) | `PostgreSQL` |
| Table Name | 읽을 표. 스키마를 붙여 써도 된다 | `src.orders` |
| Columns to Return | 비우면 모든 열(`*`) | (비움) |
| Additional WHERE Clause | 항상 붙일 조건 | (비움) |
| Maximum-value Columns | 증분 기준 열. 쉼표로 여러 개 가능 | `updated_at` |
| Fetch Size | JDBC 드라이버가 한 번에 가져오는 행 수 힌트 | `1000` |
| Max Rows Per FlowFile | FlowFile 하나에 담을 최대 행. 0이면 전부 한 FlowFile | `10000` |
| Output Batch Size | 이 개수만큼 FlowFile이 쌓이면 바로 내보냄. 0이면 끝나고 한꺼번에 | `0` |
| Use Avro Logical Types | 날짜·decimal을 논리 타입으로 유지 | `true` |
| Record Writer | 결과를 쓸 형식 | `AvroRecordSetWriter` |

> [!NOTE]
> 상태는 클러스터 범위(CLUSTER)로 저장됩니다. 클러스터에서는 **Primary Node에서만** 실행되도록 Scheduling 탭의 Execution을 `Primary node`로 두어야 같은 행을 여러 노드가 중복 조회하지 않습니다. 단일 노드 실습에서는 기본값 그대로 둡니다.

첫 실행에서 어디부터 읽을지는 동적 속성 `initial.maxvalue.updated_at`(값 예: `2026-12-01 00:00:00`)으로 정할 수 있습니다. 이 값은 **상태가 비어 있을 때 한 번만** 쓰입니다. 최근 버전에는 Initial Load Strategy 속성(처음부터 / 현재 최대값부터)도 있으니 사용하는 버전의 문서에서 확인하세요.

### 3) 상태 보기와 초기화

- Processor를 **멈춘 뒤** 우클릭 → **View State**: 저장된 키(`src.orders@!@updated_at` 같은 형식)와 값을 봅니다.
- 같은 창의 **Clear State**: 상태를 지웁니다. 다음 실행은 처음부터 전체를 다시 읽습니다.
- 실행 중에는 Clear State가 비활성입니다. 반드시 Stop 후에 누릅니다.

상태를 지우면 같은 행이 **다시** 대상으로 갑니다. 그래서 대상 쪽은 "같은 행이 두 번 와도 괜찮은" 방식, 즉 **UPSERT**로 넣는 것이 안전합니다.

### 4) 기준 열을 고를 때의 주의점

| 주의점 | 설명 | 대응 |
|---|---|---|
| 수정 시 갱신 | UPDATE에서 `updated_at`을 안 바꾸면 변경을 못 잡는다 | 앱 규칙 또는 트리거로 항상 갱신 |
| 같은 시각 커밋 지연 | 긴 트랜잭션이 과거 시각으로 늦게 커밋되면 놓칠 수 있다 | Additional WHERE Clause로 최근 몇 초를 제외하거나, 정기 전체 대사 |
| 삭제 | 사라진 행은 조회되지 않는다 | 논리 삭제 열(`deleted_at`) 사용 또는 CDC |
| 인덱스 | 기준 열에 인덱스가 없으면 매번 전체 스캔 | `CREATE INDEX ON src.orders(updated_at)` |
| 정밀도 | timestamptz는 마이크로초, Avro timestamp-millis는 밀리초 | 비교할 때 `date_trunc('milliseconds', …)` 사용 |

### 5) 큰 표: GenerateTableFetch + ExecuteSQLRecord

QueryDatabaseTableRecord는 조회와 실행을 한 Processor가 모두 합니다. 수백만 행을 처음 적재할 때는 한 스레드가 오래 붙잡혀 있게 됩니다. 이때는 역할을 나눕니다.

![GenerateTableFetch와 ExecuteSQLRecord](/diagrams/generate-table-fetch.svg)
*그림 7-3. GenerateTableFetch가 페이지 단위 SQL을 만들고, ExecuteSQLRecord가 여러 스레드·노드에서 나눠 실행한다*

| Processor | 핵심 속성 | 설명 |
|---|---|---|
| GenerateTableFetch | Table Name, Maximum-value Columns, Partition Size(기본 10000) | 행 수 ÷ Partition Size만큼 SELECT 문 FlowFile을 만든다. 증분 상태도 직접 관리한다 |
| ExecuteSQLRecord | SQL Query(비움), Record Writer, Max Rows Per FlowFile | SQL Query가 비어 있으면 들어온 FlowFile **내용**을 SQL로 실행한다 |

GenerateTableFetch는 Primary Node에서만 실행하고, 둘 사이 Connection에 부하 분산(Round robin)을 켜면 ExecuteSQLRecord가 모든 노드에서 동시에 돕니다(12강).

### 6) PutDatabaseRecord: 레코드를 표에 넣기

| 속성 | 선택지 | 설명 |
|---|---|---|
| Statement Type | INSERT, UPDATE, UPSERT, INSERT_IGNORE, DELETE, Use statement.type Attribute, Use Record Path | 레코드마다 만들 SQL 종류 |
| Update Keys | 열 이름(쉼표 구분) | UPDATE·UPSERT에서 같은 행을 찾는 키. 비우면 기본키 |
| Database Type | Generic, PostgreSQL, MySQL, Oracle … | UPSERT 같은 방언 SQL 생성에 필요 |
| Translate Field Names | true(기본) / false | true면 대소문자·밑줄을 무시하고 필드↔열을 맞춘다 |
| Unmatched Field Behavior | Ignore(기본) / Fail on Unmatched Fields | 레코드에만 있는 필드 처리 |
| Unmatched Column Behavior | Ignore / Warn / **Fail on Unmatched Columns(기본)** | 표에만 있는 열 처리 |
| Rollback On Failure | false(기본) / true | true면 실패 FlowFile을 입력 큐에 남겨 계속 재시도 |
| Maximum Batch Size | 기본 1000 | 한 배치로 보낼 SQL 수 |

관계는 **success**, **retry**(연결 끊김처럼 나중에 될 수 있는 오류), **failure**(제약 위반처럼 다시 해도 안 되는 오류) 세 가지입니다. 실패 이유는 `putdatabaserecord.error` 속성에 기록됩니다.

> [!WARNING]
> `dw.orders`에는 레코드에 없는 `loaded_at` 열이 있습니다. Unmatched Column Behavior를 기본값(Fail)으로 두면 모든 FlowFile이 failure로 갑니다. **Ignore Unmatched Columns**로 바꿔 DB 기본값 `now()`가 채우게 합니다.

## 비유로 이해하기

증분 적재는 **택배 기사의 배송 장부**와 같습니다.

- **src.orders = 물류 창고**, **dw.orders = 고객 집**입니다.
- **상태(State) = 장부의 마지막 기록 시각**. 기사는 "지난번에 오후 3시 물건까지 실어 갔다"고 적어 두고, 다음에는 3시 이후 들어온 물건만 싣습니다.
- **Clear State = 장부 분실**. 처음부터 다시 실어야 합니다. 이때 고객이 "같은 물건이 또 왔네" 하고 그냥 덮어 두면(UPSERT) 문제가 없지만, 받는 대로 쌓아 두면(INSERT) 집이 중복 물건으로 가득 찹니다.
- **updated_at을 안 바꾼 UPDATE = 입고 시각을 안 찍은 반품 물건**. 장부에 안 잡히니 영원히 배송되지 않습니다.
- **GenerateTableFetch = 배차 담당자**. 거대한 물량을 트럭 여러 대(ExecuteSQLRecord)에 나눠 싣도록 배차표(SQL)만 씁니다.

## 실습

00강의 실습 환경(NiFi `https://localhost:8443/nifi`, PostgreSQL `localhost:55432`)이 떠 있고, 5강의 DBCPConnectionPool이 준비되어 있다고 가정합니다. 이 강의에서는 그 풀을 `pg-nifilab`라고 부릅니다. 명령은 저장소의 `NiFiStep/content` 폴더에서 실행합니다.

### 1단계: 원본과 대상 확인

```sql
-- 실습 파일: labs/step07/check-source.sql
-- 원본 행 수와 updated_at 범위
SELECT count(*) AS src_rows,
       min(updated_at) AS first_updated,
       max(updated_at) AS last_updated
  FROM src.orders;

-- 대상은 비어 있어야 한다 (처음 실습할 때)
SELECT count(*) AS dw_rows FROM dw.orders;

-- UPSERT에 필요한 기본키가 대상에 있는지 확인
SELECT conname, pg_get_constraintdef(oid) AS definition
  FROM pg_constraint
 WHERE conrelid = 'dw.orders'::regclass AND contype IN ('p', 'u');
```

```bash
docker compose -f labs/step00/docker-compose.yml exec -T postgres \
  psql -U nifi -d nifilab < labs/step07/check-source.sql
```

```text
 src_rows |     first_updated      |      last_updated
----------+------------------------+------------------------
       50 | 2026-11-01 09:00:00+09 | 2026-11-25 18:37:00+09
(1 row)

 dw_rows
---------
       0
(1 row)

    conname    |      definition
---------------+-----------------------
 orders_pkey   | PRIMARY KEY (order_id)
(1 row)
```

시드 주문은 order_id 1001~1050입니다. 마지막 결과가 비어 있다면 대상에 키가 없어 UPSERT를 쓸 수 없습니다. 00강의 `init.sql`을 다시 확인하세요.

### 2단계: Process Group과 레코드 서비스 만들기

1. 캔버스에 Process Group을 끌어다 놓고 이름을 `07-db-to-db`로 짓습니다. 더블클릭해 들어갑니다.
2. 빈 캔버스 우클릭 → **Configure** → **Controller Services** 탭 → **+** 로 두 서비스를 추가합니다.

| 서비스 | 속성 | 값 |
|---|---|---|
| AvroRecordSetWriter (`orders-avro-writer`) | Schema Write Strategy | Embed Avro Schema (기본) |
| | Schema Access Strategy | Inherit Record Schema (기본) |
| AvroReader (`orders-avro-reader`) | Schema Access Strategy | Use Embedded Avro Schema (기본) |

3. 두 서비스를 모두 **Enable**합니다(번개 아이콘). 상위 그룹의 `pg-nifilab`도 Enabled인지 확인합니다.

Avro를 쓰는 이유는 timestamptz와 numeric(12,2)의 **타입이 그대로 보존**되기 때문입니다. JSON으로 바꾸면 날짜 형식을 양쪽에서 맞춰야 합니다.

### 3단계: QueryDatabaseTableRecord 설정

Processor 추가(+) → `QueryDatabaseTableRecord` 검색 → 더블클릭해 설정합니다.

| 탭 | 속성 | 값 |
|---|---|---|
| Properties | Database Connection Pooling Service | `pg-nifilab` |
| | Database Type | `PostgreSQL` |
| | Table Name | `src.orders` |
| | Maximum-value Columns | `updated_at` |
| | Fetch Size | `1000` |
| | Max Rows Per FlowFile | `10000` |
| | Use Avro Logical Types | `true` |
| | Record Writer | `orders-avro-writer` |
| Scheduling | Run Schedule | `1 min` |
| | Execution | All nodes (단일 노드) / 클러스터라면 Primary node |

### 4단계: PutDatabaseRecord 설정

| 속성 | 값 | 이유 |
|---|---|---|
| Record Reader | `orders-avro-reader` | 앞 단계 Avro를 읽는다 |
| Database Type | `PostgreSQL` | `INSERT … ON CONFLICT … DO UPDATE` 생성 |
| Statement Type | `UPSERT` | 같은 order_id는 갱신 |
| Database Connection Pooling Service | `pg-nifilab` | 같은 DB의 dw 스키마 |
| Schema Name | `dw` | 대상 스키마 |
| Table Name | `orders` | 대상 표 |
| Update Keys | `order_id` | 충돌 판단 키 |
| Translate Field Names | `true` | 필드와 열 이름 자동 대응 |
| Unmatched Field Behavior | `Ignore Unmatched Fields` | |
| Unmatched Column Behavior | `Ignore Unmatched Columns` | loaded_at은 DB 기본값 |
| Rollback On Failure | `false` | 실패는 관계로 내보낸다 |

연결은 이렇게 합니다.

- QueryDatabaseTableRecord **success** → PutDatabaseRecord.
- PutDatabaseRecord **success**: Relationships 탭에서 **terminate**에 체크(이번 실습의 끝).
- PutDatabaseRecord **retry**, **failure**: 캔버스에 Funnel을 하나 놓고 연결해 둡니다. 큐에 쌓인 것을 눈으로 확인하고, 10강에서 오류 처리로 바꿉니다.

### 5단계: 한 번 실행하고 결과 보기

1. QueryDatabaseTableRecord 우클릭 → **Run Once**. success 큐에 FlowFile 1개(50행)가 생깁니다.
2. 큐 우클릭 → **List Queue** → 눈 아이콘으로 내용을 봅니다. Avro는 formatted 보기로 JSON처럼 읽힙니다. 속성 `record.count`가 `50`인지 확인합니다.
3. PutDatabaseRecord를 **Start**합니다. 큐가 비고 success 쪽 처리 건수가 올라갑니다.

```sql
-- 실습 파일: labs/step07/verify-orders.sql
-- 1) 원본과 대상 행 수 (같아야 한다)
SELECT (SELECT count(*) FROM src.orders) AS src_rows,
       (SELECT count(*) FROM dw.orders)  AS dw_rows;

-- 2) 같은 order_id가 두 번 이상 들어간 행 (0행이어야 한다)
SELECT order_id, count(*) AS copies
  FROM dw.orders
 GROUP BY order_id
HAVING count(*) > 1;

-- 3) 원본과 값이 다른 행 수 (0이어야 한다)
--    Avro timestamp-millis는 밀리초까지만 담으므로 밀리초로 잘라 비교한다
SELECT count(*) AS mismatched FROM (
  SELECT order_id, customer_id, amount, status,
         date_trunc('milliseconds', ordered_at), date_trunc('milliseconds', updated_at)
    FROM src.orders
  EXCEPT
  SELECT order_id, customer_id, amount, status,
         date_trunc('milliseconds', ordered_at), date_trunc('milliseconds', updated_at)
    FROM dw.orders
) AS diff;

-- 4) 방금 적재된 행 수
SELECT count(*) FILTER (WHERE loaded_at > now() - interval '10 minutes') AS loaded_recently,
       max(loaded_at) AS last_loaded
  FROM dw.orders;
```

```bash
docker compose -f labs/step00/docker-compose.yml exec -T postgres \
  psql -U nifi -d nifilab < labs/step07/verify-orders.sql
```

```text
 src_rows | dw_rows
----------+---------
       50 |      50
(1 row)

 order_id | copies
----------+--------
(0 rows)

 mismatched
------------
          0
(1 row)
```

### 6단계: 증분 확인 — 새 행 2개, 수정 1개

QueryDatabaseTableRecord를 **멈추고** 우클릭 → **View State**를 열어 `updated_at` 최대값이 저장된 것을 확인합니다. 이제 원본을 바꿉니다.

```sql
-- 실습 파일: labs/step07/incremental-changes.sql
-- 새 주문 2건: 시드(1001~1050)와 겹치지 않는 9001, 9002
INSERT INTO src.orders (order_id, customer_id, amount, status, ordered_at, updated_at)
VALUES (9001, 3, 45000.00, 'NEW', now(), now()),
       (9002, 7, 12500.50, 'NEW', now(), now())
ON CONFLICT (order_id) DO NOTHING;

-- 기존 주문 1건 수정: updated_at도 함께 바꿔야 증분 조회에 잡힌다
UPDATE src.orders
   SET status = 'SHIPPED', updated_at = now()
 WHERE order_id = (SELECT min(order_id) FROM src.orders);

-- 방금 바뀐 행 확인
SELECT order_id, status, updated_at
  FROM src.orders
 ORDER BY updated_at DESC
 LIMIT 3;
```

```bash
docker compose -f labs/step00/docker-compose.yml exec -T postgres \
  psql -U nifi -d nifilab < labs/step07/incremental-changes.sql
```

QueryDatabaseTableRecord → **Run Once**. 이번 FlowFile의 `record.count`는 **3**입니다. 다시 `verify-orders.sql`을 실행하면 `src_rows`와 `dw_rows`가 모두 **52**, 중복 0행, 불일치 0이 나와야 합니다. 수정한 주문의 status가 dw.orders에서도 `SHIPPED`로 바뀐 것이 UPSERT의 결과입니다.

### 7단계: 재실행과 상태 초기화 — 중복이 생기지 않는지

1. 바로 한 번 더 **Run Once**: 바뀐 행이 없으므로 FlowFile이 생기지 않습니다(정상).
2. Processor Stop → View State → **Clear State** → Run Once: 52행 전체가 다시 나옵니다.
3. PutDatabaseRecord가 처리한 뒤 `verify-orders.sql`: 여전히 52행, 중복 0행입니다.

Statement Type을 `INSERT`로 바꿔 2번을 반복해 보면 failure 큐로 FlowFile이 가고, 속성 `putdatabaserecord.error`에 PostgreSQL의 `duplicate key value violates unique constraint "orders_pkey"`가 보입니다. 확인했으면 다시 `UPSERT`로 돌려 놓습니다.

### 8단계(선택): GenerateTableFetch로 나눠 읽기

```sql
-- 실습 파일: labs/step07/reset-target.sql
-- 대상 비우기: 처음부터 다시 적재해 볼 때만 실행한다
TRUNCATE TABLE dw.orders;
SELECT count(*) AS dw_rows FROM dw.orders;
```

대상을 비운 뒤, 새 Process Group `07-gtf`에 GenerateTableFetch(Database Connection Pooling Service `pg-nifilab`, Database Type `PostgreSQL`, Table Name `src.orders`, Maximum-value Columns `updated_at`, Partition Size `10`) → ExecuteSQLRecord(SQL Query 비움, Record Writer `orders-avro-writer`) → 4단계와 같은 PutDatabaseRecord를 연결합니다. GenerateTableFetch를 Run Once 하면 SELECT 문 FlowFile **6개**(52행 ÷ 10)가 생기고, 큐에서 내용을 열면 `LIMIT 10 OFFSET 20` 같은 SQL이 보입니다.

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| PutDatabaseRecord failure, 속성에 `Record does not have a value for the Required column 'loaded_at'` 류의 메시지 | Unmatched Column Behavior가 기본값 Fail | `Ignore Unmatched Columns`로 바꾼다 |
| `None of the fields in the record map to the columns defined by the orders table` | Schema Name·Table Name 오타, 다른 스키마의 같은 이름 표, 필드 이름이 전혀 다름 | Schema Name `dw`, Table Name `orders` 확인. 필드 이름은 Translate Field Names로 맞추거나 앞 단계에서 바꾼다 |
| `ERROR: relation "orders" does not exist` | Table Name에만 `orders`를 쓰고 Schema Name을 비움 → public.orders를 찾음 | Schema Name에 `dw` 입력 |
| failure, `duplicate key value violates unique constraint "orders_pkey"` | INSERT로 같은 키를 다시 넣음(상태 초기화·재실행) | UPSERT + Update Keys `order_id` |
| UPSERT가 지원되지 않는다는 오류로 실패 | Database Type이 Generic | Database Type `PostgreSQL` |
| QueryDatabaseTableRecord가 아무것도 안 내보냄 | 상태에 최대값이 이미 있음(정상), 또는 Run Schedule이 길다 | View State 확인. 처음부터 읽으려면 Stop → Clear State |
| 원본을 고쳤는데 대상이 안 바뀜 | UPDATE에서 updated_at을 안 바꿈 | 수정 시 updated_at 갱신을 규칙화(트리거) |
| 같은 행이 두 번씩 조회됨(클러스터) | 모든 노드에서 실행 | Execution을 Primary node로 |
| 시각이 9시간 어긋나 보임 | JVM 시간대와 psql 세션 시간대가 다름 | 저장값은 같은 순간이다. `SET TIME ZONE 'Asia/Seoul'`로 보거나 컨테이너 `TZ` 통일 |
| 한 FlowFile이 수 GB, 힙 부족 | Max Rows Per FlowFile이 0이고 표가 큼 | Max Rows Per FlowFile·Output Batch Size 지정, 큰 표는 GenerateTableFetch |

## 정리

- 증분 적재는 **기준 열(updated_at)의 최대값을 상태에 저장**하고 다음 실행에 `WHERE 기준열 > 저장값`을 붙이는 방식입니다. 상태는 **View State**로 보고 Stop 후 **Clear State**로 지웁니다.
- 대상은 **UPSERT + Update Keys + Database Type PostgreSQL**로 넣어야 재실행·상태 초기화에도 중복이 없습니다. 표에만 있는 열이 있으면 **Ignore Unmatched Columns**.
- psql로 **행 수 · 중복 키 · EXCEPT 불일치** 세 가지를 확인하는 것이 검증의 기본입니다.
- 큰 표는 **GenerateTableFetch(SQL 생성) + ExecuteSQLRecord(실행)** 로 나눠 병렬화합니다.
- 다음 단계: 파일을 원본으로 하는 [실습 B: CSV 파일 → DB](/learn/file-to-db). 실패 FlowFile을 제대로 다루는 방법은 [실패 처리·재시도·Provenance](/learn/error-handling)에서, 속성 이름은 [Processor 치트시트](/guides/processor-cheatsheet)에서 찾아보세요.
