---
step: 9
slug: api-to-db
title: "실습 C: REST API(JSON) → DB"
subtitle: "InvokeHTTP로 페이지를 차례로 받고, EvaluateJsonPath·JoltTransformJSON으로 표 모양을 맞춰 UPSERT하기"
level: "중급"
duration: "130분"
objectives:
  - "InvokeHTTP의 URL·타임아웃 설정과 Response·Original·Retry·No Retry·Failure 다섯 관계를 구분해 연결할 수 있다."
  - "EvaluateJsonPath(속성/내용)와 RouteOnAttribute·UpdateAttribute로 응답의 nextPage를 따라가는 페이지네이션 루프를 만들 수 있다."
  - "JoltTransformJSON의 default·shift spec으로 중첩 JSON을 표 열 모양으로 바꾸고, JsonTreeReader + PutDatabaseRecord UPSERT로 dw.products_api에 적재할 수 있다."
diagram: "step09-api-to-db.svg"
diagramAlt: "GenerateFlowFile이 page=1로 시작해 InvokeHTTP가 mockapi의 products-page-${page}.json을 부르고, EvaluateJsonPath가 next.page 속성을 뽑는다. 한 갈래는 JoltTransformJSON과 PutDatabaseRecord로 dw.products_api에 UPSERT하고, 다른 갈래는 RouteOnAttribute와 UpdateAttribute를 거쳐 다음 페이지를 다시 요청한다. 아래에는 InvokeHTTP의 다섯 관계가 있다."
diagramCaption: "그림 9-1. 실습 C 전체 흐름: 응답이 다음 요청을 정하고, 본문은 Jolt로 표 모양이 된다"
tags: ["invokehttp", "evaluatejsonpath", "jolt", "pagination", "jsontreereader"]
seeFirst:
  - label: "가운데 루프"
    text: "EvaluateJsonPath 아래로 내려간 초록 화살표가 RouteOnAttribute → UpdateAttribute를 거쳐 InvokeHTTP로 돌아갑니다. 응답 안의 nextPage가 있는 동안 이 루프가 돕니다."
  - label: "matched가 두 갈래"
    text: "EvaluateJsonPath의 matched 관계를 두 곳에 연결하면 FlowFile이 복제되어 양쪽으로 갑니다. 한쪽은 적재, 한쪽은 다음 페이지 요청입니다."
  - label: "JoltTransformJSON"
    text: "응답의 items 배열을 id·name·price·category 네 필드짜리 객체 배열로 바꿉니다. 이 모양이어야 PutDatabaseRecord가 열에 맞춰 넣습니다."
  - label: "아래 다섯 상자"
    text: "InvokeHTTP는 결과를 HTTP 상태 코드에 따라 다섯 관계로 나눕니다. 2xx 본문은 Response, 5xx는 Retry, 4xx는 No Retry, 연결 오류는 Failure입니다."
quiz:
  - question: "InvokeHTTP가 404 응답을 받았을 때 요청 FlowFile이 가는 관계는?"
    options: ["Response", "Retry", "No Retry", "Failure"]
    answer: 2
    explanation: "4xx는 요청 자체가 잘못된 경우라 다시 보내도 같은 결과이므로 No Retry로 갑니다. 5xx는 Retry, 연결·DNS·타임아웃 같은 소켓 오류는 Failure입니다."
  - question: "EvaluateJsonPath의 Destination을 flowfile-attribute로 두면?"
    options: ["본문이 JsonPath 결과로 바뀐다", "결과가 동적 속성 이름의 FlowFile 속성에 들어가고 본문은 그대로다", "JsonPath를 하나만 쓸 수 있다", "항상 unmatched로 간다"]
    answer: 1
    explanation: "attribute 모드는 여러 JsonPath를 각각 속성으로 뽑고 내용은 바꾸지 않습니다. flowfile-content 모드는 JsonPath 하나의 결과로 본문을 바꿉니다."
  - question: "Jolt shift spec에서 \"items\": {\"*\": {\"title\": \"[&1].name\"}}의 &1이 가리키는 것은?"
    options: ["title이라는 키 이름", "한 단계 위 *에 맞은 값, 즉 배열 번호", "items 배열 전체", "출력의 첫 번째 원소"]
    answer: 1
    explanation: "&0은 현재 키(title), &1은 한 단계 위에서 *가 맞은 값(배열 번호 0, 1, 2…)입니다. 번호를 유지해야 같은 상품의 필드가 같은 출력 객체에 모입니다."
  - question: "페이지네이션 루프에서 RouteOnAttribute 조건에 최대 페이지 수를 함께 거는 이유는?"
    options: ["속도를 높이려고", "API가 잘못된 nextPage를 계속 돌려줄 때 무한 루프를 막으려고", "Jolt가 요구해서", "UPSERT 키 때문에"]
    answer: 1
    explanation: "응답에 끝 표시가 없거나 같은 페이지를 반복해 주면 루프가 끝나지 않아 큐와 API를 모두 괴롭힙니다. 안전 상한을 둡니다."
  - question: "SplitJson으로 상품마다 FlowFile을 나누는 것보다 레코드 처리(JsonTreeReader + PutDatabaseRecord)가 나은 이유는?"
    options: ["SplitJson은 NiFi 2.x에 없다", "FlowFile 수가 적어 저장소·Provenance 부담이 작고 배치로 넣을 수 있다", "레코드 처리는 스키마가 필요 없다", "SplitJson은 JSON을 못 읽는다"]
    answer: 1
    explanation: "FlowFile 하나에 여러 레코드를 담으면 이벤트·메타데이터가 적고 DB에 배치 INSERT를 합니다. 건별 라우팅이 꼭 필요할 때만 Split을 씁니다."
  - question: "UPSERT로 dw.products_api를 다시 적재했는데 fetched_at이 첫 적재 시각에 머물러 있다. 이유는?"
    options: ["UPSERT가 실패했다", "fetched_at은 DB 기본값이라 삽입 때만 채워지고, 갱신 시에는 레코드에 없는 열이라 그대로다", "Jolt가 fetched_at을 지웠다", "타임아웃 때문"]
    answer: 1
    explanation: "DEFAULT now()는 INSERT 때만 적용됩니다. 갱신 시각을 남기려면 레코드에 fetched_at 필드를 넣어야 합니다(예: QueryRecord로 CURRENT_TIMESTAMP 추가)."
---

## 핵심 개념

세 번째 원본은 **HTTP API**입니다. API는 DB나 파일과 달리 ① 한 번에 다 주지 않고 **페이지로 나눠** 주고, ② 응답 모양이 **중첩 JSON**이라 표와 맞지 않으며, ③ 네트워크·서버 사정으로 **일시적으로 실패**합니다. 이번 강의는 이 세 가지를 차례로 풉니다.

![실습 C 전체 흐름](/diagrams/step09-api-to-db.svg)
*그림 9-1. 실습 C 전체 흐름: 응답이 다음 요청을 정하고, 본문은 Jolt로 표 모양이 된다*

### 1) InvokeHTTP 기본 설정

| 속성 | 기본값 | 이 실습의 값 | 설명 |
|---|---|---|---|
| HTTP Method | GET | GET | POST·PUT이면 FlowFile 내용이 요청 본문 |
| HTTP URL | (필수) | `http://mockapi/products-page-${page}.json` | EL로 속성을 넣을 수 있다 |
| Connection Timeout | 5 secs | 5 secs | 연결 수립 대기 |
| Socket Read Timeout | 15 secs | 15 secs | 응답 읽기 대기. 느린 API면 늘린다 |
| Request Failure Penalization Enabled | false | true | Retry·No Retry로 갈 때 벌점(penalty)을 줘서 바로 재요청하지 않게 |
| Response Generation Required | false | false | true면 2xx가 아니어도 Response를 만든다 |
| Response Body Attribute Name | (없음) | (비움) | 지정하면 응답 본문을 속성으로(작은 응답만) |
| Request Header Attributes Pattern | (없음) | (비움) | 정규식에 맞는 속성을 요청 헤더로 보냄 |

인증이 필요한 API는 동적 속성(이름이 헤더 이름, 예: `Authorization` = `Bearer #{api.token}`)이나 Request OAuth2 Access Token Provider 서비스로 처리합니다. 토큰은 11강의 sensitive 파라미터로 둡니다.

### 2) 다섯 관계와 기록되는 속성

| 관계 | 언제 | 무엇이 | 보통의 연결 |
|---|---|---|---|
| **Response** | 2xx | **응답 본문**을 담은 새 FlowFile | 다음 처리 |
| **Original** | 2xx | 요청에 쓴 원래 FlowFile | terminate |
| **Retry** | 5xx | 요청 FlowFile | 재시도(횟수 제한) |
| **No Retry** | 4xx | 요청 FlowFile | 오류 보관(요청을 고쳐야 함) |
| **Failure** | 소켓 오류(연결 거부, DNS, 타임아웃) | 요청 FlowFile | 재시도 또는 오류 보관 |

응답·요청 FlowFile에는 `invokehttp.status.code`, `invokehttp.status.message`, `invokehttp.request.url`, `invokehttp.request.duration`이 붙고, 2xx가 아니면 `invokehttp.response.body`, 예외면 `invokehttp.java.exception.class`·`invokehttp.java.exception.message`가 붙습니다. 오류 보관 때 이유로 쓰기 좋습니다.

> [!WARNING]
> "HTTP 200이면 성공"이 아닙니다. 어떤 API는 200과 함께 `{"error": "..."}`를 줍니다. Response 뒤에서 EvaluateJsonPath로 오류 필드를 확인하는 단계를 두세요.

### 3) 페이지네이션

![페이지네이션](/diagrams/api-pagination.svg)
*그림 9-2. 세 페이지 응답이 nextPage로 이어지고, null이 나오면 루프가 끝난다*

| API 방식 | 응답에 있는 것 | NiFi 구성 |
|---|---|---|
| 페이지 번호 + 다음 번호(이 실습) | `page`, `nextPage` | EvaluateJsonPath → RouteOnAttribute → UpdateAttribute → InvokeHTTP 루프 |
| 전체 페이지 수 | `totalPages` | 첫 응답에서 N을 읽고 page 1..N FlowFile을 만든다 |
| 커서·토큰 | `next_cursor` | 루프는 같고 URL에 `cursor=${next.cursor:urlEncode()}` |
| Link 헤더 | `Link: <…>; rel="next"` | 응답 헤더를 속성으로 받아 ExtractText 등으로 URL 추출 |

### 4) EvaluateJsonPath: 속성으로 뽑을까, 내용을 바꿀까

| Destination | 동작 | JsonPath 개수 | 이 실습 |
|---|---|---|---|
| flowfile-attribute | 결과를 FlowFile **속성**으로. 내용은 그대로 | 여러 개 | `next.page = $.nextPage` |
| flowfile-content(기본) | 결과로 **내용을 교체** | 하나(속성 이름은 무시) | 쓰지 않음 |

Return Type은 auto-detect(기본)·json·scalar, Path Not Found Behavior는 attribute 모드에서 ignore(기본)·warn·skip입니다. 값이 null이면 Null Value Representation 기본값에 따라 **빈 문자열**이 됩니다. 마지막 페이지의 `"nextPage": null`이 빈 문자열이 되는 덕분에 `isEmpty()`로 끝을 판단할 수 있습니다.

### 5) JoltTransformJSON: 모양 바꾸기

![Jolt default와 shift](/diagrams/jolt-shift.svg)
*그림 9-3. default로 빈 category를 채우고, shift로 items의 각 원소를 최상위 배열의 객체로 옮긴다*

| 연산 | 하는 일 | 예 |
|---|---|---|
| shift | 입력 위치의 값을 출력 위치로 **옮김**. spec에 없는 필드는 버림 | `productId` → `id` |
| default | 없는 필드에 **기본값을 채움** | category 없으면 `uncategorized` |
| remove | 필드 삭제 | `stock` 제거 |
| modify-overwrite-beta | 함수로 값 계산 | `=toUpper`, `=concat` |
| Chain | 여러 연산을 순서대로 | 이 실습: default → shift |

shift의 와일드카드: `*`는 아무 키(배열이면 번호), `&0`은 지금 키, `&1`은 한 단계 위에서 `*`가 맞은 값, `[&1]`은 그 값을 **배열 번호로** 쓰라는 뜻입니다.

JoltTransformJSON 설정 창의 **Advanced** 버튼을 누르면 spec과 예시 입력을 넣고 결과를 바로 확인하는 테스트 화면이 열립니다. spec을 Processor에 넣기 전에 여기서 먼저 돌려 보세요.

### 6) SplitJson인가, 레코드인가

| 방법 | 흐름 | 장점 | 단점 |
|---|---|---|---|
| SplitJson + 건별 처리 | `$.items` → 상품마다 FlowFile | 건별 라우팅·속성 처리 쉬움 | FlowFile 수 폭증, Provenance·저장소 부담, 건별 INSERT |
| **레코드(이 실습)** | Jolt로 배열 → JsonTreeReader → PutDatabaseRecord | FlowFile 하나에 여러 행, 배치 INSERT | 건별 분기는 QueryRecord·PartitionRecord로 |
| JsonTreeReader 직접 | Starting Field Strategy = Nested Field, Starting Field Name = `items` | Jolt 없이 배열만 읽음 | 이름 바꾸기·중첩 필드 평탄화는 못 함 |

## 비유로 이해하기

API 적재는 **도서관 상호대차로 책을 빌려 오는 일**과 같습니다.

- **InvokeHTTP = 상호대차 신청서**. 다른 도서관(API)에 "목록 1쪽 주세요"라고 보냅니다.
- **페이지네이션 = 목록 뒷면의 "다음 쪽 있음" 표시**. 표시가 있으면 다음 쪽을 또 신청하고, 없으면 그만둡니다. 표시를 무시하고 계속 신청하면(끝 조건 없는 루프) 상대 도서관이 화를 냅니다.
- **관계 다섯 개 = 회신 봉투 종류**. 책이 오면 Response, "잠시 후 다시"(5xx)면 Retry, "그런 책 없음"(4xx)이면 No Retry, 우체국 사고(연결 실패)면 Failure입니다.
- **Jolt = 대출 카드 옮겨 적기**. 상대 도서관 양식(productId, title, pricing.amount)을 우리 도서관 장부 칸(id, name, price)에 옮겨 적고, 비어 있는 분류 칸에는 "미분류"를 씁니다.
- **UPSERT = 장부에 이미 있는 책이면 정보만 고치기**. 같은 책을 두 줄로 적지 않습니다.

## 실습

00강 docker-compose의 `mockapi`(nginx)가 `labs/step09/api` 폴더를 그대로 서비스합니다. NiFi 안에서는 `http://mockapi/…`, 호스트에서는 `http://localhost:18080/…`입니다.

### 1단계: API 응답 확인

```bash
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
```

```text
== products-page-1.json
page 1 nextPage 2 items 4
== products-page-2.json
page 2 nextPage 3 items 4
== products-page-3.json
page 3 nextPage None items 2
missing.json -> HTTP 404
```

1쪽 응답은 다음과 같습니다(2·3쪽도 같은 모양).

실습 파일: `labs/step09/api/products-page-1.json`

```json
{
  "page": 1,
  "pageSize": 4,
  "totalPages": 3,
  "nextPage": 2,
  "items": [
    { "productId": 101, "title": "무선 마우스", "pricing": { "amount": 19900, "currency": "KRW" }, "category": "accessory", "stock": 120 },
    { "productId": 102, "title": "기계식 키보드", "pricing": { "amount": 89000, "currency": "KRW" }, "category": "accessory", "stock": 45 },
    { "productId": 103, "title": "27인치 모니터", "pricing": { "amount": 329000, "currency": "KRW" }, "category": "monitor", "stock": 12 },
    { "productId": 104, "title": "모니터 받침대", "pricing": { "amount": 32000, "currency": "KRW" }, "stock": 30 }
  ]
}
```

104번에는 `category`가 없습니다. Jolt default가 채울 대상입니다.

### 2단계: Jolt spec과 기대 결과

실습 파일: `labs/step09/jolt-products.json`

```json
[
  {
    "operation": "default",
    "spec": {
      "items[]": {
        "*": {
          "category": "uncategorized"
        }
      }
    }
  },
  {
    "operation": "shift",
    "spec": {
      "items": {
        "*": {
          "productId": "[&1].id",
          "title": "[&1].name",
          "pricing": {
            "amount": "[&2].price"
          },
          "category": "[&1].category"
        }
      }
    }
  }
]
```

1쪽 입력에 이 spec을 적용하면 다음이 나와야 합니다. `page`, `nextPage`, `currency`, `stock`은 shift spec에 없으므로 사라집니다.

실습 파일: `labs/step09/jolt-output-page-1.json`

```json
[
  { "id": 101, "name": "무선 마우스", "price": 19900, "category": "accessory" },
  { "id": 102, "name": "기계식 키보드", "price": 89000, "category": "accessory" },
  { "id": 103, "name": "27인치 모니터", "price": 329000, "category": "monitor" },
  { "id": 104, "name": "모니터 받침대", "price": 32000, "category": "uncategorized" }
]
```

JoltTransformJSON의 **Advanced** 화면에 spec과 1쪽 JSON을 붙여 넣고 Transform을 눌러 위 결과와 같은지 먼저 확인합니다.

### 3단계: Process Group과 서비스

Process Group `09-api-to-db`, Controller Service는 JsonTreeReader(`products-json-reader`, Schema Access Strategy: Infer Schema) 하나입니다. Enable합니다.

### 4단계: 루프 만들기

| Processor | 속성 | 값 |
|---|---|---|
| GenerateFlowFile | (동적 속성) `page` | `1` |
| | Scheduling → Run Schedule | `1 day` (실습은 Run Once로 시작) |
| InvokeHTTP | HTTP Method | `GET` |
| | HTTP URL | `http://mockapi/products-page-${page}.json` |
| | Socket Read Timeout | `15 secs` |
| | Request Failure Penalization Enabled | `true` |
| EvaluateJsonPath | Destination | `flowfile-attribute` |
| | (동적) `next.page` | `$.nextPage` |
| | (동적) `api.page` | `$.page` |
| RouteOnAttribute | Routing Strategy | Route to Property name |
| | (동적) `has.next` | `${next.page:isEmpty():not():and(${next.page:toNumber():le(20)})}` |
| UpdateAttribute | (동적) `page` | `${next.page}` |

`le(20)`은 "최대 20쪽까지만"이라는 안전 상한입니다.

연결:

- GenerateFlowFile success → InvokeHTTP.
- InvokeHTTP **Response** → EvaluateJsonPath. **Original** → terminate.
- InvokeHTTP **Retry** → Relationships 탭에서 retry 체크(Number of Retry Attempts `3`, Retry Back Off Policy `Penalize`)한 뒤 Funnel로. **No Retry**, **Failure** → Funnel(10강에서 dead-letter로 바꿈).
- EvaluateJsonPath **matched** → JoltTransformJSON, 그리고 **같은 matched를 한 번 더** RouteOnAttribute로 연결. **unmatched**, **failure** → Funnel.
- RouteOnAttribute **has.next** → UpdateAttribute → InvokeHTTP. **unmatched** → terminate(루프 끝).

### 5단계: 변환과 적재

| Processor | 속성 | 값 |
|---|---|---|
| JoltTransformJSON | Jolt Transform | Chain |
| | Jolt Specification | `jolt-products.json` 내용 |
| PutDatabaseRecord | Record Reader | `products-json-reader` |
| | Database Type / Statement Type | PostgreSQL / UPSERT |
| | Database Connection Pooling Service | `pg-nifilab` |
| | Schema Name / Table Name | `dw` / `products_api` |
| | Update Keys | `id` |
| | Unmatched Column Behavior | Ignore Unmatched Columns (fetched_at) |

JoltTransformJSON failure와 PutDatabaseRecord retry·failure는 Funnel, success는 terminate입니다.

### 6단계: 실행과 확인

GenerateFlowFile을 **제외한** 모든 Processor를 Start하고, GenerateFlowFile만 우클릭 → **Run Once**. InvokeHTTP의 처리 건수가 **3**(1·2·3쪽), PutDatabaseRecord가 **3**이 되면 끝입니다. 어느 큐든 List Queue로 열어 `invokehttp.status.code = 200`, `next.page` 값(2, 3, 빈 값)을 확인해 보세요.

```sql
-- 실습 파일: labs/step09/verify-products.sql
-- 1) 상품 수 10, 가격 합계 1406900
SELECT count(*) AS products, sum(price) AS total_price FROM dw.products_api;

-- 2) default가 채운 분류 (104, 106)
SELECT id, name, category FROM dw.products_api
 WHERE category = 'uncategorized' ORDER BY id;

-- 3) 분류별 개수
SELECT category, count(*) FROM dw.products_api GROUP BY category ORDER BY category;
```

```bash
docker compose -f labs/step00/docker-compose.yml exec -T postgres \
  psql -U nifi -d nifilab < labs/step09/verify-products.sql
```

```text
 products | total_price
----------+-------------
       10 |  1406900.00
(1 row)

 id  |      name       |   category
-----+-----------------+---------------
 104 | 모니터 받침대   | uncategorized
 106 | 노트북 거치대   | uncategorized
(2 rows)

   category    | count
---------------+-------
 accessory     |     3
 audio         |     2
 camera        |     1
 monitor       |     2
 uncategorized |     2
(5 rows)
```

### 7단계: UPSERT와 오류 관계 확인

1. GenerateFlowFile을 다시 Run Once 합니다. 처리 건수는 늘지만 `products`는 여전히 **10**입니다(UPSERT).
2. `labs/step09/api/products-page-2.json`에서 105번의 `amount`를 `45000` → `43000`으로 고치고 다시 Run Once 합니다. `SELECT price FROM dw.products_api WHERE id = 105;`가 `43000.00`이면 갱신된 것입니다. 확인 후 `git checkout labs/step09/api/products-page-2.json`으로 되돌립니다.
3. GenerateFlowFile의 `page`를 `9`로 바꿔 Run Once: `products-page-9.json`이 없어 **404 → No Retry** 큐로 갑니다. 속성 `invokehttp.status.code = 404`를 확인하고 `page`를 `1`로 되돌립니다.
4. `docker compose -f labs/step00/docker-compose.yml stop mockapi` 후 Run Once: 이름 풀이 실패로 **Failure** 큐로 가고 `invokehttp.java.exception.class`에 `java.net.UnknownHostException`류가 보입니다. `start mockapi`로 되돌립니다.

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| Failure, `java.net.UnknownHostException: mockapi` | NiFi와 mockapi가 같은 Compose 네트워크가 아님, 컨테이너 중지 | `docker compose ps`, 서비스 이름 확인. 호스트 주소(localhost:18080)를 NiFi 안에서 쓰지 않기 |
| Failure, `java.net.SocketTimeoutException: timeout` 류 | Socket Read Timeout보다 응답이 느림 | 타임아웃 늘리기, API 쪽 페이지 크기 줄이기 |
| No Retry, status 401/403 | 인증 헤더 누락·만료 | 동적 속성 `Authorization`, 토큰 파라미터 갱신 |
| 루프가 끝나지 않고 큐가 빨개짐 | 끝 조건이 틀림(`nextPage`가 빈 값이 아님), 상한 없음 | Null Value Representation 확인, `le(20)` 같은 상한 |
| 첫 페이지만 적재됨 | matched를 Jolt 쪽에만 연결 | matched를 RouteOnAttribute에도 연결 |
| JoltTransformJSON 결과가 `null`이나 빈 배열 | spec 경로 오타(`item` vs `items`), `&` 단계 수 틀림 | Advanced 화면에서 1쪽으로 테스트 |
| 가격이 null로 적재 | `pricing.amount`의 `&2`를 `&1`로 씀 → 다른 객체로 감 | 중첩 깊이만큼 `&` 숫자 증가 |
| PutDatabaseRecord `None of the fields in the record map to the columns defined by the products_api table` | Jolt를 거치지 않은 원본(page, items…)이 들어옴 | 연결 순서 확인 |
| fetched_at이 갱신되지 않음 | DEFAULT는 INSERT에만 적용 | 레코드에 fetched_at 필드 추가 |
| EvaluateJsonPath failure | 응답이 JSON이 아님(HTML 오류 페이지) | `mime.type`·본문 확인, 응답 검증 단계 추가 |

## 정리

- InvokeHTTP는 **Response(2xx 본문) · Original · Retry(5xx) · No Retry(4xx) · Failure(소켓 오류)** 로 나눕니다. 4xx와 5xx는 다르게 다룹니다.
- 페이지네이션은 **EvaluateJsonPath(속성) → RouteOnAttribute(끝 조건 + 상한) → UpdateAttribute → InvokeHTTP** 루프로 만듭니다.
- 중첩 JSON은 **Jolt Chain(default → shift)** 으로 표 모양 배열로 만들고, **Advanced** 화면에서 먼저 검증합니다.
- 건별 Split보다 **JsonTreeReader + PutDatabaseRecord UPSERT** 레코드 처리가 효율적입니다.
- 다음 단계: 지금까지 Funnel에 모아 둔 실패를 제대로 다루는 [실패 처리·재시도·Provenance](/learn/error-handling). 용어가 헷갈리면 [용어집](/guides/glossary)을 보세요.
