---
step: 6
slug: records
title: "Record Reader/Writer와 스키마"
subtitle: "한 FlowFile 안의 여러 레코드: CSVReader·JsonTreeReader·Writer, ConvertRecord·QueryRecord·UpdateRecord"
level: "중급"
duration: "90분"
objectives:
  - "Record 기반 처리(한 FlowFile 안 여러 레코드)가 FlowFile을 한 줄씩 쪼개는 방식보다 유리한 이유를 설명할 수 있다."
  - "CSVReader, JsonTreeReader, AvroReader, JsonRecordSetWriter, CSVRecordSetWriter의 주요 속성과 스키마 전략(Infer, Schema Text, Schema Registry)을 상황에 맞게 고르고, Avro 스키마를 작성할 수 있다."
  - "ConvertRecord로 CSV를 JSON으로 바꾸고, QueryRecord로 SQL 필터·집계를, UpdateRecord(RecordPath)로 필드 값을 고칠 수 있다."
diagram: "step06-records.svg"
diagramAlt: "CSV 12행이 든 FlowFile 하나가 CSVReader(스키마 sale)에 의해 레코드 12개로 읽히고, ConvertRecord가 JsonRecordSetWriter로 JSON 배열을 쓰고, QueryRecord가 SQL로 big_sales와 by_store 두 결과 FlowFile을 만드는 흐름. 위쪽에 스키마(sale_id long, store string, sku string, qty int, price decimal, sold_at timestamp)가 Reader와 Writer를 잇는다."
diagramCaption: "그림 6-1. Reader가 바이트를 레코드로 읽고, Processor가 레코드를 다루고, Writer가 다시 바이트로 쓴다. 그 사이를 스키마가 잇는다"
tags: ["record", "schema", "csvreader", "jsonrecordsetwriter", "queryrecord"]
seeFirst:
  - label: "왼쪽 FlowFile 하나"
    text: "CSV 12줄이 든 FlowFile 한 개입니다. 줄마다 FlowFile을 만들지 않고 이 안의 12개 레코드를 한꺼번에 다룹니다."
  - label: "Reader와 Writer"
    text: "Reader(CSVReader 등)는 바이트를 레코드로, Writer(JsonRecordSetWriter 등)는 레코드를 다시 바이트로 바꿉니다. 둘 다 Controller Service입니다."
  - label: "위쪽 스키마 띠"
    text: "필드 이름과 타입 목록입니다. 추론(Infer)하거나, 직접 써 주거나(Schema Text), 레지스트리에서 이름으로 찾습니다."
  - label: "오른쪽 QueryRecord 출구"
    text: "SQL 한 개가 Relationship 하나가 됩니다. big_sales는 필터, by_store는 집계 결과입니다."
quiz:
  - question: "Record 기반 처리의 가장 큰 장점은?"
    options: ["FlowFile을 줄마다 쪼개 병렬성을 높인다", "한 FlowFile 안의 여러 레코드를 한 번에 처리해 FlowFile·Provenance 오버헤드를 줄인다", "스키마가 필요 없다", "Content Repository를 쓰지 않는다"]
    answer: 1
    explanation: "레코드 10만 개를 FlowFile 10만 개로 쪼개면 저장소·큐·계보 기록이 그만큼 늘어납니다. Record Processor는 FlowFile 하나로 처리해 훨씬 가볍습니다."
  - question: "CSV 첫 줄이 헤더이고, 열 이름과 타입을 직접 지정하고 싶다. CSVReader 설정으로 알맞은 것은?"
    options: ["Schema Access Strategy = Use 'Schema Text' Property, Treat First Line as Header = true", "Schema Access Strategy = Use Embedded Avro Schema", "Treat First Line as Header = false만 설정", "Value Separator = ;"]
    answer: 0
    explanation: "Schema Text에 Avro 스키마를 넣으면 타입이 정확해지고, Treat First Line as Header=true로 헤더 줄을 데이터로 읽지 않습니다."
  - question: "QueryRecord에서 SQL의 테이블 이름으로 쓰는 것은?"
    options: ["RECORDS", "INPUT", "FLOWFILE", "TABLE1"]
    answer: 2
    explanation: "QueryRecord는 들어온 FlowFile의 레코드를 FLOWFILE이라는 테이블로 보고 SQL을 실행합니다. 동적 속성 이름이 결과 Relationship 이름이 됩니다."
  - question: "JsonRecordSetWriter의 Schema Access Strategy 기본값 'Inherit Record Schema'의 의미는?"
    options: ["스키마 레지스트리에서 가져온다", "Reader가 읽은(또는 Processor가 만든) 레코드의 스키마를 그대로 쓴다", "스키마 없이 문자열로 쓴다", "Avro 파일 안의 스키마를 쓴다"]
    answer: 1
    explanation: "Writer는 대개 따로 스키마를 지정하지 않고 레코드가 가진 스키마를 이어받습니다. 출력 형식을 바꾸고 싶을 때만 Writer에 별도 스키마를 줍니다."
  - question: "UpdateRecord에서 /store 필드 값을 대문자로 바꾸는 설정은? (Replacement Value Strategy = Literal Value)"
    options: ["동적 속성 /store = ${field.value:toUpper()}", "동적 속성 store = UPPER", "동적 속성 /store = toUpper()", "Record Writer에 toUpper 지정"]
    answer: 0
    explanation: "UpdateRecord의 동적 속성 이름은 RecordPath, 값은 새 값입니다. Literal Value 전략에서는 EL의 field.value 변수로 원래 값을 참조할 수 있습니다."
  - question: "SplitRecord를 써야 하는 경우로 가장 알맞은 것은?"
    options: ["모든 레코드 처리에 항상", "대상 시스템이 한 번에 받을 수 있는 크기가 제한되어 레코드 묶음 크기를 나눠야 할 때", "CSV를 JSON으로 바꿀 때", "SQL로 필터할 때"]
    answer: 1
    explanation: "변환·필터·적재는 Record Processor가 FlowFile 하나로 처리합니다. SplitRecord는 '1,000건씩 나눠 보내야 한다' 같은 묶음 크기 요구가 있을 때만 씁니다."
---

## 핵심 개념

4강까지는 FlowFile 하나를 "파일 하나"로 다뤘습니다. 하지만 ETL 데이터의 대부분은 **표**입니다. CSV 1만 줄, DB 조회 결과 5만 행, API 응답 배열 100개. NiFi의 **Record** 기능은 FlowFile 하나 안에 든 여러 행을 **레코드 목록**으로 읽어, 형식 변환·SQL 필터·필드 수정을 FlowFile을 쪼개지 않고 한 번에 합니다. 7~9강의 ETL은 모두 이 방식으로 만듭니다.

![Record Reader·Processor·Writer와 스키마](/diagrams/step06-records.svg)
*그림 6-1. Reader가 바이트를 레코드로 읽고, Processor가 레코드를 다루고, Writer가 다시 바이트로 쓴다. 그 사이를 스키마가 잇는다*

### 1) 왜 레코드 단위인가

| 방식 | 10만 행 CSV를 처리하면 | 문제 |
|---|---|---|
| 쪼개기 (SplitText → 행마다 처리) | FlowFile 10만 개, Provenance 이벤트 수십만 건 | 저장소·큐·메모리 부담, 느림, 큐 Back Pressure |
| **레코드 단위** (ConvertRecord 등) | FlowFile 1개 안에 레코드 10만 개 | 스트리밍으로 읽고 쓰므로 가볍고 빠름 |

Record Processor는 형식과 무관하게 동작합니다. **Reader**가 어떤 형식이든 레코드로 읽고, **Writer**가 원하는 형식으로 씁니다. 그래서 `ConvertRecord` 하나로 CSV→JSON, JSON→Avro, Avro→CSV가 모두 됩니다.

### 2) Reader와 Writer (Controller Service)

| 서비스 | 주요 속성 | 설명 |
|---|---|---|
| **CSVReader** | Schema Access Strategy, Schema Text, CSV Format, Value Separator(`,`), **Treat First Line as Header**, Quote Character(`"`), Null String, Trim Fields, Date/Time/Timestamp Format, Character Set | CSV 읽기. 헤더 줄 사용 여부와 날짜 형식을 꼭 확인 |
| **JsonTreeReader** | Schema Access Strategy, Starting Field Strategy(Root Node / Nested Field), Starting Field Name, Date/Time/Timestamp Format | JSON 객체 하나 또는 배열 읽기. `{"data":[...]}`처럼 감싼 응답은 Nested Field로 `data`부터 |
| **AvroReader** | Schema Access Strategy (기본: Use Embedded Avro Schema) | ExecuteSQL 결과처럼 스키마가 내장된 Avro 읽기 |
| **JsonRecordSetWriter** | Schema Write Strategy, Schema Access Strategy(기본 Inherit Record Schema), Pretty Print JSON, Suppress Null Values, **Output Grouping**(Array / One Line Per Object), Date/Time/Timestamp Format | JSON 배열 또는 줄마다 객체 하나(JSON Lines) |
| **CSVRecordSetWriter** | Schema Access Strategy, **Include Header Line**, CSV Format, Value Separator, Quote Mode, Null String, Date/Time/Timestamp Format | CSV 쓰기 |

> [!NOTE]
> Writer의 **Timestamp Format**을 비워 두면 타임스탬프 필드가 밀리초 숫자(`1764811265000`)로 써집니다. 사람이 읽을 출력이면 `yyyy-MM-dd HH:mm:ss`처럼 지정하세요.

### 3) 스키마 전략

![스키마 전략 세 가지 비교](/diagrams/record-schema-strategies.svg)
*그림 6-2. 스키마를 얻는 세 가지 길: 추론(Infer), 속성에 직접(Schema Text), 레지스트리에서 이름으로(Schema Name)*

| Schema Access Strategy | 스키마를 얻는 곳 | 장점 | 주의 |
|---|---|---|---|
| **Infer Schema** | 데이터를 보고 추론 | 설정이 가장 쉬움 | 값에 따라 타입이 달라질 수 있음(우편번호 `01234`가 숫자로 등) |
| **Use 'Schema Text' Property** | Reader 속성 Schema Text에 Avro 스키마 직접 입력(EL 가능) | 타입이 정확, 버전 관리 쉬움 | 스키마가 여러 Reader에 흩어지면 관리 부담 |
| **Use 'Schema Name' Property** | FlowFile 속성 `schema.name`의 이름으로 **Schema Registry**에서 조회 | 한곳에서 스키마 관리, 여러 흐름이 공유 | `AvroSchemaRegistry`(NiFi 안) 또는 `ConfluentSchemaRegistry` 서비스 필요 |
| Use String Fields From Header (CSV) | 헤더 이름, 모든 타입은 문자열 | 빠르게 훑어볼 때 | 숫자 계산·적재 전에 타입 변환 필요 |
| Use Embedded Avro Schema (Avro) | Avro 파일 머리말 | ExecuteSQL 결과에 그대로 사용 | Avro 전용 |

NiFi의 스키마는 **Avro 스키마(JSON)** 문법으로 씁니다. 이 강의 실습의 스키마입니다.

실습 파일: `labs/step06/sale.avsc`

```json
{
  "type": "record",
  "name": "sale",
  "namespace": "nifistep",
  "fields": [
    { "name": "sale_id", "type": "long" },
    { "name": "store",   "type": "string" },
    { "name": "sku",     "type": "string" },
    { "name": "qty",     "type": "int" },
    { "name": "price",   "type": { "type": "bytes", "logicalType": "decimal", "precision": 12, "scale": 2 } },
    { "name": "sold_at", "type": { "type": "long", "logicalType": "timestamp-millis" } }
  ]
}
```

- 값이 비어 있을 수 있는 필드는 `"type": ["null", "string"]`처럼 **null과의 union**으로 씁니다.
- 금액은 `double`보다 `decimal` 논리 타입이 정확합니다(DB의 `numeric(12,2)`와 대응).
- 날짜·시각은 `int`+`date`, `long`+`timestamp-millis` 논리 타입을 씁니다.

### 4) 레코드 Processor

| Processor | 하는 일 | 핵심 속성 |
|---|---|---|
| **ConvertRecord** | Reader 형식 → Writer 형식 변환 | Record Reader, Record Writer, Include Zero Record FlowFiles |
| **QueryRecord** | 레코드에 SQL(Apache Calcite) 실행. **동적 속성 하나 = SQL 하나 = Relationship 하나** | Record Reader/Writer, 동적 속성 `이름 = SELECT ... FROM FLOWFILE ...`. 기본 Relationship `original`, `failure` |
| **UpdateRecord** | RecordPath로 필드 값 변경 | Replacement Value Strategy(**Literal Value** / **Record Path Value**), 동적 속성 `RecordPath = 값` |
| **SplitRecord** | 레코드 N개씩 FlowFile을 나눔 | Records Per Split |
| PutDatabaseRecord | 레코드를 DB에 INSERT/UPDATE/UPSERT (7~9강) | Record Reader, Statement Type, Table Name |

**RecordPath**는 레코드 안의 필드를 가리키는 경로입니다.

| RecordPath | 뜻 |
|---|---|
| `/store` | 최상위 필드 store |
| `/customer/email` | 중첩 레코드 안의 필드 |
| `/items[0]/sku`, `/items[*]/sku` | 배열 첫 원소 / 모든 원소의 sku |
| `//sku` | 깊이와 관계없이 이름이 sku인 모든 필드 |
| `toUpperCase(/store)`, `substringAfter(/sku, '-')`, `concat(/store, '-', /sku)`, `coalesce(/email, 'n/a')` | RecordPath 함수 (Record Path Value 전략에서 사용) |

## 비유로 이해하기

Record 처리는 **엑셀 파일을 다루는 사무실**과 같습니다.

- **쪼개기 방식**은 엑셀 1만 행을 **종이 1만 장으로 출력**해 한 장씩 결재 받는 것입니다. 결재함(큐)과 기록부(Provenance)가 금방 넘칩니다.
- **레코드 방식**은 **파일 하나를 열어 놓고** 필터·정렬·수식을 한 번에 적용하는 것입니다.
- **Reader**는 "이 파일은 쉼표로 구분된 CSV이고 첫 줄은 제목"이라고 알아보는 **파일 열기 대화상자**, **Writer**는 "JSON으로 저장" 같은 **다른 이름으로 저장**입니다.
- **스키마**는 엑셀의 **열 서식**(숫자·날짜·텍스트)입니다. 서식을 정해 두지 않으면(Infer) 엑셀이 알아서 추측하다가 `01234`를 `1234`로 바꿔 버리기도 합니다.
- **QueryRecord**는 **필터·피벗 테이블**, **UpdateRecord**는 **찾아 바꾸기**입니다.

## 실습

판매 CSV 12행을 JSON으로 바꾸고, SQL로 큰 판매만 걸러 내고, 매장별로 집계합니다.

### 1단계: 샘플 데이터 준비

실습 파일: `labs/step06/sales-sample.csv`

```csv
sale_id,store,sku,qty,price,sold_at
5001,gangnam,SKU-1001,2,12000.00,2026-11-20 10:15:00
5002,gangnam,SKU-2040,1,89000.00,2026-11-20 10:42:00
5003,hongdae,SKU-1001,5,12000.00,2026-11-20 11:03:00
5004,jamsil,SKU-3300,3,45000.00,2026-11-20 11:20:00
5005,hongdae,SKU-2040,2,89000.00,2026-11-20 12:05:00
5006,jamsil,SKU-1001,1,12000.00,2026-11-20 12:31:00
5007,gangnam,SKU-3300,4,45000.00,2026-11-20 13:10:00
5008,hongdae,SKU-5500,10,3500.00,2026-11-20 13:44:00
5009,jamsil,SKU-2040,1,89000.00,2026-11-20 14:02:00
5010,gangnam,SKU-5500,6,3500.00,2026-11-20 14:37:00
5011,jamsil,SKU-3300,2,45000.00,2026-11-20 15:18:00
5012,hongdae,SKU-1001,3,12000.00,2026-11-20 15:55:00
```

Process Group `06-records`를 만들고 들어가 GenerateFlowFile을 추가합니다.

| 속성 | 값 | 설명 |
|---|---|---|
| Custom Text | 위 CSV 전체 붙여 넣기 | 실습 데이터 |
| Mime Type | `text/csv` | |
| (동적 속성) filename | `sales-sample.csv` | 파일 이름 속성 |
| Run Schedule (Scheduling) | `1 min` | 실습 중에는 Run Once로 한 번씩 실행 |

### 2단계: Reader·Writer 서비스 만들기

빈 캔버스 오른쪽 클릭 → **Controller Services** → **+**로 세 서비스를 만들고 값을 넣은 뒤 모두 **Enable** 합니다.

```properties
# 실습 파일: labs/step06/record-services.properties
# 06-records Process Group 의 Controller Service 설정 값

# [CSVReader] 이름: sales-csv-reader
Schema Access Strategy=Use 'Schema Text' Property
Schema Text=(labs/step06/sale.avsc 내용 붙여 넣기)
CSV Format=Custom Format
Value Separator=,
Treat First Line as Header=true
Timestamp Format=yyyy-MM-dd HH:mm:ss

# [JsonRecordSetWriter] 이름: json-writer
Schema Write Strategy=Do Not Write Schema
Schema Access Strategy=Inherit Record Schema
Pretty Print JSON=true
Output Grouping=Array
Timestamp Format=yyyy-MM-dd HH:mm:ss

# [JsonTreeReader] 이름: json-reader
Schema Access Strategy=Infer Schema
Starting Field Strategy=Root Node
```

### 3단계: ConvertRecord (CSV → JSON)

| 속성 | 값 |
|---|---|
| Record Reader | `sales-csv-reader` |
| Record Writer | `json-writer` |
| Include Zero Record FlowFiles | `false` |

GenerateFlowFile `success` → ConvertRecord. ConvertRecord의 `failure`는 Funnel로 연결해 둡니다(실패한 FlowFile을 확인하기 위해). GenerateFlowFile을 **Run Once** 하고 ConvertRecord를 Start 합니다. 결과 큐의 FlowFile을 열면 `record.count = 12`, `mime.type = application/json` 속성과 아래 Content가 보입니다.

```text
[ {
  "sale_id" : 5001,
  "store" : "gangnam",
  "sku" : "SKU-1001",
  "qty" : 2,
  "price" : 12000.00,
  "sold_at" : "2026-11-20 10:15:00"
}, {
  "sale_id" : 5002,
  ...
} ]
```

### 4단계: QueryRecord (SQL 필터·집계)

QueryRecord를 추가하고 ConvertRecord의 `success`를 연결합니다. Record Reader `json-reader`, Record Writer `json-writer`. 동적 속성 두 개를 추가합니다.

```sql
-- 실습 파일: labs/step06/query-record.sql
-- QueryRecord 동적 속성 두 개. 속성 이름이 Relationship 이름이 된다. 테이블 이름은 FLOWFILE
-- [big_sales] 금액(qty * price)이 10만 원 이상인 판매
SELECT sale_id, store, sku, qty, price, qty * price AS amount
FROM FLOWFILE
WHERE qty * price >= 100000
-- [by_store] 매장별 판매 건수·수량·매출
SELECT store, COUNT(*) AS cnt, SUM(qty) AS total_qty, SUM(qty * price) AS revenue
FROM FLOWFILE
GROUP BY store
ORDER BY revenue DESC
```

| Relationship | 연결 | 기대 결과 |
|---|---|---|
| `big_sales` | Funnel (결과 확인용) | 3개 레코드(5004, 5005, 5007) |
| `by_store` | UpdateRecord (5단계) | 3개 레코드(매장 3곳) |
| `original` | terminate | 입력 원본 |
| `failure` | Funnel | SQL 오류 시 |

QueryRecord를 Start하고 `by_store` 큐를 열어 봅니다.

```text
[ {
  "store" : "jamsil",
  "cnt" : 4,
  "total_qty" : 7,
  "revenue" : 326000.00
}, {
  "store" : "gangnam",
  "cnt" : 4,
  "total_qty" : 13,
  "revenue" : 314000.00
}, {
  "store" : "hongdae",
  "cnt" : 4,
  "total_qty" : 20,
  "revenue" : 309000.00
} ]
```

손으로 검산해 보세요. jamsil은 135,000 + 12,000 + 89,000 + 90,000 = 326,000원입니다. `big_sales` 큐에는 5004(135,000), 5005(178,000), 5007(180,000) 세 건이 들어 있어야 합니다.

> [!WARNING]
> JsonTreeReader를 **Infer Schema**로 두면 숫자 모양 값도 데이터에 따라 다른 타입으로 추론될 수 있습니다. 정렬·합계가 중요한 흐름(특히 DB 적재 전)에서는 Reader에도 **Schema Text**로 타입을 고정하세요.

### 5단계: UpdateRecord (필드 값 고치기)

UpdateRecord를 추가하고 `by_store`를 연결합니다.

| 속성 | 값 | 설명 |
|---|---|---|
| Record Reader / Writer | `json-reader` / `json-writer` | |
| Replacement Value Strategy | `Literal Value` | 값 칸을 EL이 들어간 글자로 해석 |
| (동적 속성) `/store` | `${field.value:toUpper()}` | 원래 값(field.value)을 대문자로 |

`success`를 Funnel로 연결하고 Start 합니다. 결과에서 `"store" : "JAMSIL"`처럼 바뀐 것을 확인합니다. Replacement Value Strategy를 `Record Path Value`로 바꾸면 값 칸에 `toUpperCase(/store)`처럼 RecordPath 함수를 씁니다.

## 자주 하는 실수

| 증상 (오류 문구) | 원인 | 해결 |
|---|---|---|
| 첫 레코드가 `sale_id = "sale_id"` 같은 헤더 값 / `For input string: "sale_id"` | Treat First Line as Header = false | CSVReader에서 true |
| `Could not parse ... as timestamp` 또는 날짜가 숫자로 나옴 | Reader의 Timestamp Format이 데이터와 다름 / Writer의 Timestamp Format 비어 있음 | 데이터와 같은 패턴(`yyyy-MM-dd HH:mm:ss`)을 Reader와 Writer 모두에 |
| `Schema Text ... is invalid` / `Failed to parse Avro schema` | 스키마 JSON 문법 오류(쉼표, 따옴표) | JSON 검사기로 확인, `type`·`name`·`fields` 필수 |
| QueryRecord `failure`로 가고 `Column 'STORE' not found` 류 오류 | 열 이름 오타, 대소문자·예약어 문제 | 결과 큐의 실제 필드 이름 확인, 필요하면 큰따옴표로 감싸기(`"store"`) |
| 숫자 필드가 문자열로 나옴, 정렬이 이상함 | Infer Schema가 문자열로 추론 | Schema Text로 타입 지정 |
| 빈 결과 FlowFile이 계속 생김 | Include Zero Record FlowFiles = true | false로 |
| 레코드 몇 개만 잘못됐는데 전체가 failure | Record Processor는 FlowFile 단위로 성공/실패 | 데이터 정제 후 재처리, 또는 10강의 실패 레코드 분리 패턴 |
| 처리량이 떨어지고 큐에 FlowFile 수만 개 | SplitText/SplitRecord로 1행씩 쪼갬 | 쪼개지 말고 레코드 단위 Processor 사용 |

> [!TIP]
> Controller Service 설정 창에서 Reader를 고친 뒤에는 **Disable → Apply → Enable**을 해야 합니다. Reader를 쓰는 Processor가 실행 중이면 먼저 멈춰야 Disable할 수 있습니다.

## 정리

- **Record = FlowFile 하나 안의 여러 행**. Reader(CSV/JSON/Avro) → 레코드 → Writer(JSON/CSV/Avro)로, 쪼개지 않고 한 번에 처리합니다.
- 스키마는 **Infer**(쉬움), **Schema Text**(정확), **Schema Registry + schema.name**(공유) 중에서 고르고, Avro 스키마 문법(`decimal`, `timestamp-millis`, null union)으로 씁니다.
- **ConvertRecord**는 형식 변환, **QueryRecord**는 SQL(`FROM FLOWFILE`, 동적 속성 = Relationship), **UpdateRecord**는 RecordPath로 필드 수정, **SplitRecord**는 묶음 크기가 필요할 때만.
- 이제 ETL을 위한 재료가 모두 갖춰졌습니다. 다음 단계 [실습 A: DB → DB 증분 적재](/learn/db-to-db)에서 5강의 연결 풀과 이 강의의 Reader/Writer로 `src.orders`를 `dw.orders`로 옮깁니다.
