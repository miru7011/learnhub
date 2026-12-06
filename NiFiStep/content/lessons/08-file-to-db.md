---
step: 8
slug: file-to-db
title: "실습 B: CSV 파일 → DB"
subtitle: "ListFile·FetchFile로 파일을 한 번씩만 읽고, ValidateRecord로 깨진 행을 dw.etl_errors에 분리하기"
level: "중급"
duration: "120분"
objectives:
  - "GetFile과 ListFile + FetchFile의 차이(상태, 원본 처리, 클러스터 분산)를 설명하고 운영에 맞는 쪽을 고를 수 있다."
  - "CSVReader(헤더·구분자·인용 문자·날짜 형식)와 ValidateRecord로 CSV를 검증해, 정상 행은 dw.sales_csv에 source_file과 함께 넣고 깨진 행은 dw.etl_errors에 남길 수 있다."
  - "FetchFile의 Completion Strategy와 ListFile 상태, 기본키로 같은 파일의 재처리를 세 겹으로 막고 psql로 확인할 수 있다."
diagram: "step08-file-to-db.svg"
diagramAlt: "/data/inbox의 CSV를 ListFile이 목록으로 만들고 FetchFile이 읽은 뒤 /data/archive로 옮긴다. ValidateRecord가 valid와 invalid로 나누고, valid는 PutDatabaseRecord로 dw.sales_csv에, invalid는 QueryRecord를 거쳐 dw.etl_errors에 들어간다. 아래에는 재처리를 막는 세 장치(ListFile 상태, Move File, 기본키)가 있다."
diagramCaption: "그림 8-1. 실습 B 전체 흐름: 목록과 읽기를 나누고, 깨진 행은 따로 적재한다"
tags: ["listfile", "fetchfile", "csvreader", "validaterecord", "queryrecord"]
seeFirst:
  - label: "ListFile과 FetchFile"
    text: "ListFile은 파일 이름·경로만 담은 빈 FlowFile을 만들고 상태에 마지막 수정 시각을 남깁니다. 실제 내용은 FetchFile이 읽고, 다 읽으면 /data/archive로 옮깁니다."
  - label: "ValidateRecord의 두 갈래"
    text: "초록 valid는 스키마에 맞는 행만, 빨간 invalid는 맞지 않는 행만 모은 FlowFile입니다. 파일 하나가 행 단위로 둘로 나뉩니다."
  - label: "오른쪽 두 PutDatabaseRecord"
    text: "같은 Processor 종류지만 대상 표가 다릅니다. 위는 dw.sales_csv, 아래는 dw.etl_errors입니다."
  - label: "아래 주황 구역"
    text: "같은 파일을 두 번 넣지 않게 하는 장치가 세 겹입니다. 하나가 뚫려도 다음 장치가 막습니다."
quiz:
  - question: "ListFile + FetchFile 조합이 GetFile보다 운영에 알맞은 이유로 옳지 않은 것은?"
    options: ["ListFile이 상태에 마지막 수정 시각을 남겨 같은 파일을 다시 목록에 올리지 않는다", "클러스터에서 Primary Node가 목록을 만들고 부하 분산으로 나눠 읽을 수 있다", "FetchFile이 원본을 그대로 두거나 옮기거나 지우는 것을 고를 수 있다", "ListFile이 파일 내용을 미리 읽어 두므로 더 빠르다"]
    answer: 3
    explanation: "ListFile은 내용을 읽지 않고 경로·이름 같은 속성만 가진 FlowFile을 만듭니다. 내용은 FetchFile이 읽습니다."
  - question: "CSVReader의 Schema Access Strategy를 'Use String Fields From Header'로 두면 어떻게 되는가?"
    options: ["헤더 이름으로 모든 필드를 문자열 타입으로 만든다", "첫 줄을 데이터로 읽는다", "Avro 스키마가 꼭 필요하다", "숫자 열은 자동으로 int가 된다"]
    answer: 0
    explanation: "헤더의 열 이름을 필드 이름으로 쓰고 타입은 모두 string입니다. 타입 검사는 뒤의 ValidateRecord가 스키마로 합니다."
  - question: "ValidateRecord에서 Strict Type Checking을 false로 두면 qty 값 \"3\"과 \"세개\"는 각각 어떻게 되는가?"
    options: ["둘 다 invalid", "\"3\"은 int로 바뀌어 valid, \"세개\"는 invalid", "둘 다 valid", "\"3\"은 invalid, \"세개\"는 valid"]
    answer: 1
    explanation: "false면 바꿀 수 있는 값은 스키마 타입으로 바꿔 통과시키고, 바꿀 수 없는 값만 invalid로 보냅니다. true면 문자열 \"3\"도 타입이 다르다고 invalid가 됩니다."
  - question: "dw.sales_csv의 source_file 열에 원본 파일 이름을 넣으려면?"
    options: ["PutDatabaseRecord의 Table Name에 ${filename}을 쓴다", "QueryRecord에서 '${filename}' AS source_file 열을 레코드에 추가한다", "CSVReader의 Null String에 ${filename}을 쓴다", "ListFile의 File Filter를 바꾼다"]
    answer: 1
    explanation: "PutDatabaseRecord는 레코드의 필드만 열에 넣습니다. FlowFile 속성(filename)은 QueryRecord의 SQL에서 Expression Language로 읽어 새 열로 만들어야 합니다."
  - question: "FetchFile의 Completion Strategy를 Move File로 두었을 때 Move Destination Directory에 같은 이름의 파일이 이미 있으면 기본 동작은?"
    options: ["덮어쓴다", "이름을 바꿔 옮긴다(Rename)", "FlowFile을 지운다", "아무것도 하지 않는다"]
    answer: 1
    explanation: "Move Conflict Strategy의 기본값은 Rename입니다. Replace File, Keep Existing, Fail도 고를 수 있습니다."
  - question: "같은 CSV가 실수로 inbox에 다시 복사되었다. 마지막으로 중복 적재를 막는 장치는?"
    options: ["ListFile의 Minimum File Age", "dw.sales_csv의 sale_id 기본키", "CSVReader의 Trim Fields", "ValidateRecord의 Allow Extra Fields"]
    answer: 1
    explanation: "복사로 수정 시각이 새로워지면 ListFile이 다시 목록에 올립니다. 그때는 DB의 기본키가 중복 행을 거부하고 FlowFile은 failure로 갑니다."
---

## 핵심 개념

7강에서는 원본이 DB였습니다. 이번에는 다른 시스템이 매일 떨궈 주는 **CSV 파일**이 원본입니다. 파일 원본에는 DB에 없던 문제가 두 가지 있습니다. **같은 파일을 두 번 읽지 않아야 하고**, 사람이나 다른 프로그램이 만든 파일이라 **깨진 행이 섞여 옵니다**.

![실습 B 전체 흐름](/diagrams/step08-file-to-db.svg)
*그림 8-1. 실습 B 전체 흐름: 목록과 읽기를 나누고, 깨진 행은 따로 적재한다*

### 1) GetFile과 ListFile + FetchFile

![GetFile과 ListFile + FetchFile 비교](/diagrams/listfile-vs-getfile.svg)
*그림 8-2. 한 상자(GetFile)와 두 상자(ListFile + FetchFile). 운영에서는 두 상자 패턴을 쓴다*

| 항목 | GetFile | ListFile + FetchFile |
|---|---|---|
| 하는 일 | 폴더를 훑고 내용까지 읽음 | ListFile: 목록(속성만), FetchFile: 내용 읽기 |
| 상태 | 없음 | ListFile이 마지막 수정 시각(또는 파일 목록)을 저장 |
| 원본 처리 | Keep Source File 기본 false → 삭제 | Completion Strategy: None(기본) / Move File / Delete File |
| 클러스터 | 모든 노드가 같은 폴더를 훑어 경합 | Primary Node에서 목록 → 부하 분산으로 나눠 Fetch |
| 실패 시 | 이미 지운 원본은 되살리기 어려움 | 원본이 남아 있어 다시 Fetch 가능 |
| 쓰임 | 간단한 단일 노드 실습 | 운영 표준. SFTP·S3·Azure·GCS도 같은 List/Fetch 쌍 |

ListFile이 만드는 FlowFile은 **내용이 0바이트**이고, `filename`, `path`, `absolute.path`, `file.size`, `file.lastModifiedTime` 같은 속성만 가집니다. FetchFile의 File to Fetch 기본값 `${absolute.path}/${filename}`이 그 속성을 그대로 씁니다.

ListFile의 Listing Strategy는 세 가지입니다.

| 값 | 동작 | 언제 |
|---|---|---|
| Tracking Timestamps(기본) | 마지막으로 본 수정 시각보다 새 파일만 | 파일이 새로 생기기만 하는 폴더 |
| Tracking Entities | 파일 이름·크기·시각 목록을 기억 | 수정 시각이 뒤죽박죽 들어오는 폴더 |
| No Tracking | 매번 전부 | 다 읽은 파일을 옮기거나 지우는 경우 |

> [!TIP]
> 파일을 쓰는 중인 다른 프로그램과 겹치지 않도록 **Minimum File Age**를 `10 sec` 이상으로 둡니다. 쓰기가 끝나지 않은 반쪽 파일을 읽는 사고를 막습니다.

### 2) CSVReader 설정

| 속성 | 값(이 실습) | 설명 |
|---|---|---|
| Schema Access Strategy | Use String Fields From Header | 헤더 이름으로 필드를 만들고 **모두 문자열**로 읽음. 타입 검사는 뒤에서 |
| Treat First Line as Header | true | 첫 줄이 열 이름 |
| CSV Format | Custom Format(기본) | RFC 4180, Microsoft Excel, Tab-Delimited 등도 있음 |
| Value Separator | `,` | 탭이면 `\t`, 세미콜론 CSV면 `;` |
| Quote Character | `"` | `"코엑스점, B1"`처럼 값 안의 쉼표를 보호 |
| Escape Character | `\` | |
| Trim Fields | true | 값 앞뒤 공백 제거 |
| Character Set | UTF-8 | 엑셀에서 저장한 CP949 파일이면 `x-windows-949`로 |
| Date Format / Timestamp Format | (비움) | **스키마에 date·timestamp 타입이 있을 때만** 쓰임. 예: `yyyy-MM-dd HH:mm:ss` |

모든 필드를 문자열로 읽는 이유는 깨진 행 때문입니다. 처음부터 int 스키마로 읽으면 `qty=세개` 같은 행에서 **파일 전체**가 읽기 실패로 failure에 갈 수 있습니다. 문자열로 읽은 뒤 ValidateRecord가 **행 단위로** 판정하게 하면 정상 행은 살립니다.

### 3) ValidateRecord: 행 단위 검증

![ValidateRecord 행 분리](/diagrams/csv-validation.svg)
*그림 8-3. 한 파일의 여섯 행 중 세 행만 valid. 나머지는 invalid FlowFile로 모이고 이유는 validation.details 속성에 남는다*

| 속성 | 값 | 설명 |
|---|---|---|
| Record Reader | `sales-csv-reader` | 위의 CSVReader |
| Record Writer | `sales-json-writer` | valid 행을 검증 스키마로 씀 |
| Record Writer for Invalid Records | (비움) | 비우면 Record Writer를 입력 스키마로 사용 |
| Schema Access Strategy | Use 'Schema Text' Property | 아래 Avro 스키마로 검증 |
| Schema Text | `sales.avsc` 내용 | |
| Allow Extra Fields | true | 스키마에 없는 열이 있어도 통과 |
| Strict Type Checking | **false** | `"3"`처럼 바꿀 수 있는 문자열은 int로 바꿔 통과 |
| Validation Details Attribute Name | `validation.details` | 기본값이 없으니 꼭 입력. 이유 문장이 이 속성에 들어감 |

관계는 **valid**, **invalid**, **failure**(파일 자체를 못 읽음) 세 가지이고, 두 출력 모두 `record.count` 속성을 가집니다.

### 4) 속성을 열로: QueryRecord

PutDatabaseRecord는 **레코드의 필드만** 열에 넣습니다. FlowFile 속성인 `filename`을 `source_file` 열에 넣으려면 레코드에 필드를 추가해야 합니다. QueryRecord는 FlowFile의 레코드를 `FLOWFILE`이라는 표로 보고 SQL을 실행하며, SQL 안에서 Expression Language를 쓸 수 있습니다. 동적 속성 이름이 곧 **관계 이름**이 됩니다.

### 5) 같은 파일 재처리 막기: 세 겹

1. **ListFile 상태**: 이미 본 수정 시각 이전 파일은 목록에 다시 올리지 않습니다.
2. **FetchFile Move File**: 읽은 파일을 `/data/archive`로 옮겨 inbox에서 없앱니다.
3. **기본키 sale_id**: 그래도 같은 행이 오면 DB가 `duplicate key`로 거부합니다.

## 비유로 이해하기

파일 적재는 **회사 우편실**과 같습니다.

- **/data/inbox = 우편함**, **ListFile = 접수 대장 담당**. 봉투를 뜯지 않고 "몇 시에 무슨 봉투가 왔는지"만 대장에 적습니다(상태).
- **FetchFile = 개봉 담당**. 대장을 보고 봉투를 뜯어 내용을 꺼낸 뒤, 빈 봉투는 **보관함(/data/archive)** 에 넣습니다. 우편함에 남겨 두면 다음 사람이 또 뜯습니다.
- **GetFile = 혼자 일하는 직원**. 접수와 개봉을 한꺼번에 하고 봉투를 버립니다. 일이 많아져 직원을 늘리면(클러스터) 서로 같은 봉투를 집으려 다툽니다.
- **ValidateRecord = 서류 검수원**. 신청서 묶음에서 칸을 잘못 쓴 장만 빼서 **반려함(dw.etl_errors)** 에 넣고, 나머지는 바로 처리합니다. 한 장이 틀렸다고 묶음 전체를 반려하지 않습니다.
- **sale_id 기본키 = 문서 번호 중복 검사**. 같은 번호 서류가 또 들어오면 등록 시스템이 거부합니다.

## 실습

00강 docker-compose가 `labs/step08/inbox`를 NiFi 안의 `/data/inbox`로, `labs/step08/archive`를 `/data/archive`로 연결해 둡니다. 명령은 `NiFiStep/content`에서 실행합니다.

### 1단계: 샘플 파일 살펴보기

`inbox`에는 정상 파일 2개와 깨진 행이 섞인 파일 1개가 있습니다.

실습 파일: `labs/step08/inbox/sales-2026-12-01.csv`

```csv
sale_id,store,sku,qty,price,sold_at
10001,강남점,SKU-1001,2,15000,2026-12-01 09:05:00
10002,강남점,SKU-2002,1,8900,2026-12-01 09:40:00
10003,홍대점,SKU-1001,1,15000,2026-12-01 10:15:00
10004,홍대점,SKU-3003,3,27000,2026-12-01 11:20:00
10005,부산점,SKU-4004,5,4300,2026-12-01 12:00:00
10006,부산점,SKU-1001,1,15000,2026-12-01 13:45:00
10007,잠실점,SKU-2002,2,8900,2026-12-01 15:30:00
10008,잠실점,SKU-5005,1,129000,2026-12-01 18:10:00
```

실습 파일: `labs/step08/inbox/sales-2026-12-03-broken.csv`

```csv
sale_id,store,sku,qty,price,sold_at
30001,강남점,SKU-1001,2,15000,2026-12-03 09:10:00
30002,홍대점,SKU-2002,세개,8900,2026-12-03 09:20:00
30003,부산점,SKU-3003,1,,2026-12-03 09:35:00
30004,잠실점,SKU-1001,4,15000,2026-12-03 10:05:00
,대전점,SKU-4004,1,4300,2026-12-03 10:40:00
30006,강남점,SKU-2002,3,8900,2026-12-03 11:15:00
```

`sales-2026-12-02.csv`(6행)에는 `"코엑스점, B1"`처럼 쉼표가 들어간 값이 있어 Quote Character 동작을 확인할 수 있습니다. 세 파일을 모두 처리하면 정상 8 + 6 + 3 = **17행**, 오류 **3행**이 기대값입니다.

### 2단계: 검증 스키마

실습 파일: `labs/step08/sales.avsc`

```json
{
  "type": "record",
  "name": "sale",
  "namespace": "nifistep.lab",
  "fields": [
    { "name": "sale_id", "type": "long" },
    { "name": "store", "type": "string" },
    { "name": "sku", "type": "string" },
    { "name": "qty", "type": "int" },
    { "name": "price", "type": { "type": "bytes", "logicalType": "decimal", "precision": 12, "scale": 2 } },
    { "name": "sold_at", "type": "string" }
  ]
}
```

모든 필드가 null을 허용하지 않으므로 빈 값은 invalid입니다. `sold_at`은 문자열로 검증하고, 날짜 변환은 JSON 리더의 Timestamp Format에 맡깁니다.

### 3단계: Process Group과 Controller Service

Process Group `08-file-to-db`를 만들고 Configure → Controller Services에 다음을 추가·Enable합니다.

| 서비스(이름) | 속성 | 값 |
|---|---|---|
| CSVReader (`sales-csv-reader`) | Schema Access Strategy | Use String Fields From Header |
| | Treat First Line as Header | true |
| | Value Separator / Quote Character | `,` / `"` |
| JsonRecordSetWriter (`sales-json-writer`) | Schema Write Strategy | Do Not Write Schema |
| | Output Grouping | Array |
| | Timestamp Format | `yyyy-MM-dd HH:mm:ss` |
| JsonTreeReader (`sales-json-reader`) | Schema Access Strategy | Infer Schema |
| | Timestamp Format | `yyyy-MM-dd HH:mm:ss` |

JsonTreeReader에 Timestamp Format을 주면 `2026-12-01 09:05:00` 같은 문자열을 timestamp 타입으로 추론해 timestamptz 열에 정확히 들어갑니다.

### 4단계: 목록과 읽기

| Processor | 속성 | 값 |
|---|---|---|
| ListFile | Input Directory | `/data/inbox` |
| | File Filter | `sales-.*\.csv` |
| | Recurse Subdirectories | false |
| | Minimum File Age | `10 sec` |
| | Listing Strategy | Tracking Timestamps |
| | Run Schedule(Scheduling 탭) | `30 sec` |
| FetchFile | File to Fetch | `${absolute.path}/${filename}` (기본) |
| | Completion Strategy | Move File |
| | Move Destination Directory | `/data/archive` |
| | Move Conflict Strategy | Rename (기본) |

FetchFile의 not.found, permission.denied, failure는 Funnel로 모아 둡니다. NiFi 컨테이너 사용자가 `labs/step08/archive`에 쓸 수 있어야 하므로 Linux라면 `chmod 777 labs/step08/archive` 같은 권한 조정이 필요할 수 있습니다.

### 5단계: 검증과 분기

ValidateRecord를 3)의 표대로 설정합니다. Schema Text 칸에는 `sales.avsc` 내용을 붙여 넣습니다. 그다음 QueryRecord 두 개를 놓습니다.

정상 행(`QueryRecord - add source_file`): Record Reader `sales-json-reader`, Record Writer `sales-json-writer`, 동적 속성 이름 `sales`, 값은 다음 SQL입니다.

```sql
-- 실습 파일: labs/step08/query-valid.sql
-- QueryRecord 동적 속성 "sales"의 값. 관계 이름도 sales가 된다
SELECT sale_id, store, sku, qty, price, sold_at,
       '${filename}' AS source_file
  FROM FLOWFILE
```

깨진 행(`QueryRecord - to etl_errors`): 같은 리더·라이터, 동적 속성 이름 `errors`.

```sql
-- 실습 파일: labs/step08/query-errors.sql
-- QueryRecord 동적 속성 "errors"의 값. 깨진 행 하나가 dw.etl_errors 한 행이 된다
SELECT 'file-to-db' AS flow,
       '${filename}: ${validation.details:replace("'", "''")}' AS reason,
       COALESCE(CAST(sale_id AS VARCHAR), '') || ',' ||
       COALESCE(CAST(store AS VARCHAR), '')   || ',' ||
       COALESCE(CAST(sku AS VARCHAR), '')     || ',' ||
       COALESCE(CAST(qty AS VARCHAR), '')     || ',' ||
       COALESCE(CAST(price AS VARCHAR), '')   || ',' ||
       COALESCE(CAST(sold_at AS VARCHAR), '') AS payload
  FROM FLOWFILE
```

`replace("'", "''")`는 이유 문장 안의 작은따옴표가 SQL 문자열을 깨뜨리지 않게 두 번 씁니다.

### 6단계: 적재

| Processor | 속성 | 값 |
|---|---|---|
| PutDatabaseRecord (sales) | Record Reader | `sales-json-reader` |
| | Database Type / Statement Type | PostgreSQL / INSERT |
| | Database Connection Pooling Service | `pg-nifilab` |
| | Schema Name / Table Name | `dw` / `sales_csv` |
| | Unmatched Column Behavior | Ignore Unmatched Columns (loaded_at) |
| PutDatabaseRecord (errors) | Schema Name / Table Name | `dw` / `etl_errors` |
| | Statement Type | INSERT |
| | Unmatched Column Behavior | Ignore Unmatched Columns (id, created_at) |

연결: ListFile success → FetchFile success → ValidateRecord. valid → QueryRecord(sales) 의 **sales** → PutDatabaseRecord(sales). invalid → QueryRecord(errors) 의 **errors** → PutDatabaseRecord(errors). 두 QueryRecord의 original은 terminate, failure는 Funnel. PutDatabaseRecord의 success는 terminate, retry·failure는 Funnel.

모두 Start하고 1분쯤 기다리면 inbox가 비고 archive에 세 파일이 옮겨집니다.

```bash
ls labs/step08/inbox labs/step08/archive
docker compose -f labs/step00/docker-compose.yml exec -T postgres \
  psql -U nifi -d nifilab < labs/step08/verify-sales.sql
```

```sql
-- 실습 파일: labs/step08/verify-sales.sql
-- 1) 파일별 적재 행 수 (01: 8, 02: 6, 03-broken: 3)
SELECT source_file, count(*) AS rows, sum(qty) AS total_qty
  FROM dw.sales_csv
 GROUP BY source_file
 ORDER BY source_file;

-- 2) 깨진 행 (3행: 30002, 30003, 빈 sale_id)
SELECT id, flow, left(reason, 60) AS reason, payload
  FROM dw.etl_errors
 WHERE flow = 'file-to-db'
 ORDER BY id;

-- 3) 값 안의 쉼표가 보존되었는지
SELECT sale_id, store FROM dw.sales_csv WHERE store LIKE '%,%';
```

```text
        source_file         | rows | total_qty
----------------------------+------+-----------
 sales-2026-12-01.csv       |    8 |        16
 sales-2026-12-02.csv       |    6 |        14
 sales-2026-12-03-broken.csv|    3 |         9
(3 rows)

 id |    flow    |                 reason                  |                    payload
----+------------+-----------------------------------------+-----------------------------------------------
  1 | file-to-db | sales-2026-12-03-broken.csv: Records in… | 30002,홍대점,SKU-2002,세개,8900,2026-12-03 09:20:00
  2 | file-to-db | sales-2026-12-03-broken.csv: Records in… | 30003,부산점,SKU-3003,1,,2026-12-03 09:35:00
  3 | file-to-db | sales-2026-12-03-broken.csv: Records in… | ,대전점,SKU-4004,1,4300,2026-12-03 10:40:00
(3 rows)
```

`reason`의 문장은 NiFi 버전에 따라 조금 다릅니다. id 값도 이전 실습에 따라 달라질 수 있습니다.

### 7단계: 같은 파일 재처리 방지 확인

1. archive의 파일을 inbox로 되돌립니다. 복사로 수정 시각이 새로워지므로 ListFile이 다시 목록에 올립니다.

```bash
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
```

2. `bash labs/step08/reset-inbox.sh` 후 1분 기다립니다. 이번에는 PutDatabaseRecord(sales)의 **failure** 큐에 FlowFile이 쌓이고, 속성 `putdatabaserecord.error`에 `duplicate key value violates unique constraint "sales_csv_pkey"`가 보입니다. `verify-sales.sql`의 행 수는 그대로 17입니다. 세 번째 방어선이 막은 것입니다.
3. 실제 운영이라면 이 failure는 10강의 dead-letter로 보내 "이미 적재된 파일"로 기록합니다. 실습에서는 큐를 우클릭 → **Empty Queue**로 비웁니다.

> [!NOTE]
> 정말로 파일을 다시 적재해야 한다면(원본 수정본) 대상 행을 먼저 지우거나 Statement Type을 UPSERT(Update Keys `sale_id`)로 바꿉니다. 어느 쪽이 맞는지는 "같은 sale_id가 다시 오면 고침인가, 실수인가"라는 업무 규칙이 정합니다.

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| ListFile이 아무것도 안 내보냄 | File Filter가 파일명과 안 맞음, Minimum File Age 미달, 상태에 더 늦은 시각이 저장됨 | 필터를 `sales-.*\.csv`로, 잠시 대기, Stop → View State → Clear State |
| FetchFile `permission.denied` 또는 bulletin `Permission denied` | 컨테이너 사용자(nifi)가 읽기·쓰기 권한 없음 | 호스트 폴더 권한 조정, Move Destination Directory 쓰기 권한 |
| FetchFile `not.found` | ListFile 후 다른 프로세스가 파일을 옮김, 두 노드가 같은 파일을 Fetch | Primary node에서만 ListFile, 다른 소비자 제거 |
| ValidateRecord failure, 파일 전체가 실패 | 리더가 파일 자체를 못 읽음(인코딩, 헤더 없음, 따옴표 짝 불일치) | Character Set, Treat First Line as Header, Quote Character 확인 |
| 모든 행이 invalid | Strict Type Checking true(문자열 "3"도 거부), 헤더 이름이 스키마와 다름 | Strict Type Checking false, 헤더·스키마 필드 이름 일치 |
| invalid인데 이유를 모름 | Validation Details Attribute Name 미입력 | `validation.details` 입력 후 속성 확인 |
| `Cannot map field 'source_file' to any column` 류 오류 | 대상 표에 없는 필드를 넣음(Unmatched Field Behavior Fail) 또는 표 이름 오타 | 표 열 확인, Ignore Unmatched Fields |
| 한글이 `?`나 깨진 글자로 적재 | CSV가 CP949인데 UTF-8로 읽음 | Character Set을 `x-windows-949`로, 또는 원본을 UTF-8로 |
| sold_at이 9시간 어긋남 | 문자열 시각을 JVM 시간대(UTC)로 해석 | 원본에 시간대를 포함하거나 컨테이너 `TZ=Asia/Seoul` 통일 |
| QueryRecord `Failed to parse SQL` | `${…}` 결과에 작은따옴표가 섞임 | EL `replace("'", "''")`로 이스케이프 |

## 정리

- 운영에서는 **ListFile(목록·상태) + FetchFile(읽기·원본 처리)** 를 씁니다. GetFile은 상태가 없고 클러스터에서 경합합니다.
- CSV는 **문자열로 읽고 ValidateRecord(Schema Text, Strict Type Checking false)로 행 단위 판정**합니다. 깨진 행은 버리지 않고 **dw.etl_errors**에 이유·원문과 함께 남깁니다.
- 속성을 열로 넣을 때는 **QueryRecord의 SQL + Expression Language**(`'${filename}' AS source_file`)를 씁니다.
- 재처리는 **ListFile 상태 · Move File · 기본키** 세 겹으로 막고, psql로 파일별 행 수를 확인합니다.
- 다음 단계: HTTP로 데이터를 받아 오는 [실습 C: REST API(JSON) → DB](/learn/api-to-db). EL 함수(`replace`, `isEmpty` 등)는 [Expression Language 레퍼런스](/guides/expression-language)를 참고하세요.
