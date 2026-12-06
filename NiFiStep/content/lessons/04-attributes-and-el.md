---
step: 4
slug: attributes-and-el
title: "FlowFile 속성과 Expression Language"
subtitle: "속성 읽고 바꾸기, ${...} 함수 체이닝, UpdateAttribute와 RouteOnAttribute"
level: "초급"
duration: "90분"
objectives:
  - "모든 FlowFile이 가진 핵심 속성(uuid, filename, path, fileSize, entryDate 등)과 Processor가 덧붙이는 속성(mime.type 등)을 구분할 수 있다."
  - "Expression Language ${...}의 주어·함수 체이닝 규칙을 이해하고, 문자열·날짜·숫자·논리 함수(toUpper, substring, replace, format, toDate, now, isEmpty, ifElse, equals, contains, plus, UUID 등)를 조합해 쓸 수 있다."
  - "UpdateAttribute(고급 규칙 포함)로 속성을 만들고 RouteOnAttribute의 라우팅 전략으로 FlowFile을 갈래로 나눌 수 있다."
diagram: "step04-attributes-and-el.svg"
diagramAlt: "Expression Language 식 ${customer.grade:toLower():equals('gold')} 를 분해한 그림. 주어(속성 이름) customer.grade의 값 GOLD가 toLower()를 거쳐 gold, equals('gold')를 거쳐 true가 되는 과정을 왼쪽에서 오른쪽으로 보여 주고, 아래에는 속성 표(uuid, filename, path, fileSize, entryDate, mime.type, customer.grade)가 있다."
diagramCaption: "그림 4-1. EL은 주어(속성 값)에서 출발해 콜론(:)으로 이은 함수를 왼쪽부터 차례로 적용한다"
tags: ["attributes", "expression-language", "updateattribute", "routeonattribute"]
seeFirst:
  - label: "아래 속성 표"
    text: "FlowFile 이름표 목록입니다. uuid·filename·path는 모든 FlowFile에 있고, customer.grade 같은 것은 우리가 만든 속성입니다."
  - label: "${ 와 } 사이"
    text: "맨 앞은 주어(어느 속성 값에서 시작할지), 그 뒤 :함수()가 왼쪽부터 차례로 적용됩니다."
  - label: "화살표 위 값 변화"
    text: "GOLD → gold → true. 각 함수가 앞 결과를 받아 새 값을 돌려줍니다. 마지막 값이 식의 결과입니다."
  - label: "오른쪽 결과의 쓰임"
    text: "true/false 결과는 RouteOnAttribute의 조건으로, 문자열 결과는 UpdateAttribute의 새 속성 값으로 씁니다."
quiz:
  - question: "속성 filename의 값이 orders_2026.csv일 때 ${filename:substringBefore('_'):toUpper()} 의 결과는?"
    options: ["orders", "ORDERS", "ORDERS_2026.CSV", "2026.csv"]
    answer: 1
    explanation: "substringBefore('_')가 orders를 돌려주고, toUpper()가 ORDERS로 바꿉니다. 함수는 왼쪽부터 차례로 적용됩니다."
  - question: "오늘 날짜를 20261204 형식으로 만드는 식은?"
    options: ["${now():format('yyyyMMdd')}", "${date('yyyyMMdd')}", "${now:yyyyMMdd}", "${format(now)}"]
    answer: 0
    explanation: "now()는 현재 시각(날짜)을 돌려주고, format('패턴')이 Java 날짜 패턴으로 문자열을 만듭니다. 시간대를 지정하려면 format('yyyyMMdd', 'Asia/Seoul')."
  - question: "모든 FlowFile이 기본으로 가지는 속성이 아닌 것은?"
    options: ["uuid", "filename", "path", "http.status.code"]
    answer: 3
    explanation: "uuid, filename, path는 모든 FlowFile의 핵심 속성입니다. http.status.code는 InvokeHTTP 같은 특정 Processor가 덧붙이는 속성입니다."
  - question: "RouteOnAttribute의 Routing Strategy가 'Route to Property name'일 때 동작은?"
    options: ["모든 조건이 참일 때만 matched로 보낸다", "참인 조건마다 그 속성 이름과 같은 Relationship으로 보내고, 하나도 참이 아니면 unmatched로 보낸다", "첫 번째 조건만 검사한다", "속성 이름을 바꾼다"]
    answer: 1
    explanation: "동적 속성 하나가 Relationship 하나가 됩니다. 여러 조건이 참이면 FlowFile이 복제되어 각 Relationship으로 갑니다."
  - question: "${order.amount:toNumber():ge(50000)} 처럼 숫자 비교 전에 toNumber()를 쓰는 이유는?"
    options: ["속성 값은 기본적으로 문자열이므로 숫자 비교를 명확히 하려고", "속도를 늦추려고", "EL에는 숫자가 없어서 필요 없다", "속성을 삭제하려고"]
    answer: 0
    explanation: "FlowFile 속성은 모두 문자열로 저장됩니다. toNumber()로 정수로 바꿔 비교하면 의도가 분명하고, 숫자가 아니면 오류로 바로 드러납니다."
  - question: "UpdateAttribute 고급(Advanced) 규칙의 FlowFile Policy가 'use original'일 때는?"
    options: ["규칙마다 FlowFile을 복제한다", "조건이 맞는 모든 규칙의 동작을 원래 FlowFile 하나에 적용한다", "규칙을 무시한다", "FlowFile을 삭제한다"]
    answer: 1
    explanation: "use clone(기본)은 맞는 규칙마다 복제본을 만들고, use original은 원본 하나에 모든 규칙의 Actions를 적용합니다. 같은 속성을 여러 규칙이 정하면 뒤 규칙이 덮어씁니다."
---

## 핵심 개념

1강에서 FlowFile은 Content와 Attributes로 나뉜다고 했습니다. 이 단계는 **Attributes를 읽고, 계산하고, 그 값으로 길을 나누는 방법**을 배웁니다. 그 도구가 NiFi **Expression Language(EL)**입니다. EL은 이후 모든 강의에서 파일 이름 만들기, SQL에 날짜 넣기, 오류 메시지 남기기 등에 쓰입니다.

![Expression Language 식의 평가 순서](/diagrams/step04-attributes-and-el.svg)
*그림 4-1. EL은 주어(속성 값)에서 출발해 콜론(:)으로 이은 함수를 왼쪽부터 차례로 적용한다*

### 핵심 속성

| 속성 | 예시 값 | 설명 |
|---|---|---|
| `uuid` | `5c2f1d1e-8a3b-...` | FlowFile 고유 ID. 복제·분할하면 새 uuid가 생김 |
| `filename` | `orders_20261204.csv` | 파일 이름. GetFile은 원본 파일 이름, GenerateFlowFile은 uuid와 같은 값 |
| `path` | `./` 또는 `sub/dir/` | 상대 경로. PutFile이 하위 폴더를 만들 때 씀 |
| `fileSize` | `10` | Content 바이트 수(EL에서 `${fileSize}`) |
| `entryDate` | `1764811265000` | 이 FlowFile이 현재 NiFi에 들어온 시각(밀리초). `${entryDate:format(...)}`로 표시 |
| `lineageStartDate` | `1764811265000` | 계보의 시작(최초 원본) 시각 |
| `mime.type` | `application/json` | 내용 형식. GenerateFlowFile의 Mime Type, IdentifyMimeType, InvokeHTTP 등이 설정 |

Processor들은 자기 일의 결과를 속성으로 남깁니다. 예: ExecuteSQL은 `executesql.row.count`, InvokeHTTP는 `invokehttp.status.code`, 실패한 Processor 다수는 오류 메시지 속성을 남깁니다. 각 Processor 문서(Help)의 **Writes Attributes** 절에 목록이 있습니다.

> [!NOTE]
> 속성 값은 **항상 문자열**입니다. 숫자·날짜로 계산하려면 `toNumber()`, `toDecimal()`, `toDate()`로 바꾼 뒤 계산합니다.

### EL 문법

```text
${속성이름}                                  속성 값 그대로
${속성이름:함수1():함수2(인자)}              왼쪽부터 차례로 적용 (함수 체이닝)
${함수()}                                    주어 없이 시작하는 함수 (now, UUID, random, literal, hostname)
${'이름에 공백 있는 속성'}                   따옴표로 감싼 속성 이름
${a:equals(${b})}                           식 안에 식 (다른 속성 값을 인자로)
$${filename}                                $를 두 번 쓰면 식이 아니라 글자 그대로 "${filename}"
```

- 식이 아닌 글자와 섞어 쓸 수 있습니다: `order_${order.id}_${now():format('yyyyMMdd')}.json`
- 없는 속성은 빈 문자열입니다. `${없는속성:isEmpty()}`는 `true`.
- 속성 이름 찾는 순서: FlowFile 속성 → (Process Group의) 환경 값 → JVM 시스템 속성 → OS 환경 변수. Parameter는 `#{이름}`으로 따로 씁니다(11강).
- 속성 칸에 EL을 쓸 수 있는지는 Properties 탭 (i) 아이콘의 **Expression Language Scope**로 확인합니다. "Environment variables defined at JVM level and system properties"라고만 되어 있으면 FlowFile 속성(`${filename}`)은 쓸 수 없습니다.

### 자주 쓰는 함수

| 분류 | 함수 | 예시 → 결과 (`filename`=`Orders_2026.CSV`, `amount`=`42500`) |
|---|---|---|
| 대소문자 | `toUpper()`, `toLower()` | `${filename:toLower()}` → `orders_2026.csv` |
| 잘라내기 | `substring(시작, 끝)`, `substringBefore`, `substringAfter`, `substringBeforeLast`, `substringAfterLast` | `${filename:substringBeforeLast('.')}` → `Orders_2026` |
| 바꾸기 | `replace(찾기, 바꿈)`, `replaceAll(정규식, 바꿈)`, `trim()` | `${filename:replaceAll('[^0-9]', '')}` → `2026` |
| 붙이기·길이 | `append`, `prepend`, `length()` | `${amount:prepend('KRW ')}` → `KRW 42500` |
| 비교 | `equals`, `equalsIgnoreCase`, `contains`, `startsWith`, `endsWith`, `matches(정규식)` | `${filename:endsWith('.CSV')}` → `true` |
| 빈 값 | `isEmpty()`, `isNull()`, `notNull()`, `replaceEmpty(기본값)`, `replaceNull(기본값)` | `${grade:replaceEmpty('BRONZE')}` |
| 논리 | `and(...)`, `or(...)`, `not()`, `ifElse(참값, 거짓값)` | `${amount:gt(50000):ifElse('high','normal')}` → `normal` |
| 숫자 | `toNumber`, `toDecimal`, `plus`, `minus`, `multiply`, `divide`, `mod`, `gt`, `ge`, `lt`, `le`, `math(...)` | `${amount:toNumber():multiply(2)}` → `85000` |
| 날짜 | `now()`, `format(패턴[, 시간대])`, `toDate(패턴[, 시간대])`, `toNumber()`(밀리초) | `${now():format('yyyy-MM-dd HH:mm:ss', 'Asia/Seoul')}` |
| 생성 | `UUID()`, `random()`, `nextInt()`, `hostname()`, `literal(값)` | `${UUID()}` → 새 UUID |
| 여러 속성 | `anyAttribute(...)`, `allAttributes(...)`, `anyMatchingAttribute(정규식)` | `${anyAttribute('email','phone'):isEmpty()}` |
| 인코딩 | `urlEncode`, `base64Encode`, `escapeJson`, `escapeCsv`, `jsonPath(경로)` | `${'http.query':urlEncode()}` |

전체 목록과 상세 예시는 [Expression Language 함수 레퍼런스](/guides/expression-language)에 정리되어 있습니다.

### UpdateAttribute

**UpdateAttribute**는 Content는 건드리지 않고 속성만 추가·변경·삭제합니다. Properties 탭의 **+**로 동적 속성을 추가하면 "속성 이름 = EL 결과"가 됩니다.

| 속성 | 설명 |
|---|---|
| (동적 속성) | 이름 = 만들거나 덮어쓸 속성, 값 = EL 식 |
| Delete Attributes Expression | 정규식에 맞는 속성 이름을 삭제 (예: `tmp\..*`) |
| Store State | 실행 간에 값을 기억(카운터 등)할지 여부 |

**고급(Advanced) 규칙**: 설정 창 왼쪽 아래 **Advanced** 버튼을 누르면 규칙 편집기가 열립니다. 규칙 하나 = **Conditions**(모두 참이어야 하는 EL 조건들) + **Actions**(속성 = 값). 예를 들어 "grade가 GOLD이면 discount.rate=0.1", "SILVER이면 0.05"처럼 if-else 표를 만들 수 있습니다. **FlowFile Policy**가 `use clone`(기본)이면 조건이 맞는 규칙마다 복제본이, `use original`이면 원본 하나에 모든 맞는 규칙이 적용됩니다.

### RouteOnAttribute

**RouteOnAttribute**는 EL 조건으로 FlowFile을 갈래로 보냅니다. 동적 속성 하나가 조건 하나입니다.

| Routing Strategy | 동작 | Relationship |
|---|---|---|
| **Route to Property name** (기본) | 참인 조건마다 그 이름의 Relationship으로. 여러 개면 복제 | 동적 속성 이름들 + `unmatched` |
| Route to 'matched' if all match | 모든 조건이 참이면 `matched` | `matched`, `unmatched` |
| Route to 'matched' if any matches | 하나라도 참이면 `matched` | `matched`, `unmatched` |

## 비유로 이해하기

EL은 **우체국의 송장 처리 규칙**과 같습니다.

- **속성**은 택배 상자에 붙은 **송장 칸**(받는 사람, 무게, 접수 시각)입니다. 상자를 열지 않고도 읽을 수 있습니다.
- **EL 식**은 직원에게 주는 **처리 지시 한 줄**입니다. "받는 사람 칸을 읽고(주어) → 대문자로 고치고(toUpper) → '서울'로 시작하는지 본다(startsWith)."
- **UpdateAttribute**는 송장에 **스티커를 덧붙이는 직원**입니다. "빠른배송", "파손주의" 같은 새 칸을 만듭니다.
- **RouteOnAttribute**는 **분류 레인 담당자**입니다. 스티커를 보고 "빠른배송 레인", "일반 레인", "해당 없음 레인"으로 밀어 넣습니다.

## 실습

주문 이벤트를 흉내 낸 FlowFile을 만들고, 속성을 계산해 VIP·취소·일반으로 나눕니다.

![EL 실습 흐름](/diagrams/el-routing-flow.svg)
*그림 4-2. GenerateFlowFile(속성 생성) → UpdateAttribute(계산) → RouteOnAttribute(vip / cancelled / unmatched) → LogAttribute*

### 1단계: Process Group과 GenerateFlowFile

캔버스에 Process Group `04-el`을 만들고 들어갑니다. GenerateFlowFile을 추가하고 Content로 쓸 JSON을 Custom Text에 붙여 넣습니다.

실습 파일: `labs/step04/order-event.json`

```json
{
  "event": "order.created",
  "source": "shop-web",
  "items": [
    { "sku": "SKU-1001", "qty": 2 },
    { "sku": "SKU-2040", "qty": 1 }
  ]
}
```

속성은 Content가 아니라 **동적 속성**으로 만듭니다(GenerateFlowFile의 동적 속성은 생성되는 FlowFile의 속성이 됩니다). Properties 탭의 **+**로 아래를 추가합니다.

```properties
# 실습 파일: labs/step04/generate-attributes.properties
# GenerateFlowFile 설정: Scheduling > Run Schedule = 3 sec
# Properties: Custom Text = labs/step04/order-event.json 내용, Mime Type = application/json
# 아래는 + 버튼으로 추가하는 동적 속성 (이름=값)
order.id=${random():mod(9000):plus(1000)}
order.amount=${random():mod(90):plus(5):multiply(1000)}
order.status=${random():mod(4):equals(0):ifElse('CANCELLED','PAID')}
customer.grade=${random():mod(3):equals(0):ifElse('GOLD','SILVER')}
customer.email=${random():mod(5):equals(0):ifElse('','buyer@example.com')}
```

### 2단계: UpdateAttribute로 계산하기

UpdateAttribute를 추가하고 GenerateFlowFile의 `success`를 연결합니다. 동적 속성을 추가합니다.

```properties
# 실습 파일: labs/step04/update-attribute.properties
# UpdateAttribute 동적 속성 (이름=값). 같은 Processor 안의 속성은 서로를 참조하지 않는다는 점에 주의
filename=order_${order.id}_${now():format('yyyyMMdd_HHmmss', 'Asia/Seoul')}.json
order.amount.label=${order.amount:toNumber():ge(50000):ifElse('HIGH','NORMAL')}
customer.grade.lower=${customer.grade:toLower()}
customer.email=${customer.email:replaceEmpty('unknown@example.com')}
is.vip=${customer.grade:equals('GOLD'):or(${order.amount:toNumber():ge(80000)})}
received.at=${entryDate:format('yyyy-MM-dd HH:mm:ss', 'Asia/Seoul')}
trace.id=${UUID()}
```

> [!WARNING]
> 한 UpdateAttribute 안의 동적 속성들은 **같은 원본 속성**을 보고 동시에 계산됩니다. 위에서 만든 `is.vip`을 같은 Processor의 다른 속성에서 `${is.vip}`으로 읽으면 아직 비어 있습니다. 앞 결과를 써야 하면 UpdateAttribute를 하나 더 둡니다.

### 3단계: RouteOnAttribute로 나누기

RouteOnAttribute를 추가하고 UpdateAttribute의 `success`를 연결합니다. Routing Strategy는 기본값 **Route to Property name**을 그대로 두고 동적 속성 두 개를 추가합니다.

```properties
# 실습 파일: labs/step04/route-on-attribute.properties
# RouteOnAttribute: Routing Strategy = Route to Property name
# 동적 속성 이름이 그대로 Relationship 이름이 된다 (vip, cancelled) + 기본 unmatched
vip=${is.vip:equals('true'):and(${order.status:equals('PAID')})}
cancelled=${order.status:equals('CANCELLED')}
```

| Relationship | 연결 대상 | 설명 |
|---|---|---|
| `vip` | LogAttribute (이름 `VIP 주문`) | GOLD 고객이거나 8만 원 이상인 결제 주문 |
| `cancelled` | LogAttribute (이름 `취소 주문`) | 취소 주문 |
| `unmatched` | LogAttribute (이름 `일반 주문`) | 나머지 |

세 LogAttribute 모두 Relationships 탭에서 `success`를 terminate하고, Properties의 **Attributes to Log by Regular Expression**을 `order\..*|customer\..*|is\.vip|filename`처럼 좁히면 로그를 읽기 쉽습니다(쉼표로 이름을 나열하는 **Attributes to Log**도 있습니다).

### 4단계: 실행과 확인

1. 세 LogAttribute는 멈춘 채로 GenerateFlowFile, UpdateAttribute, RouteOnAttribute만 Start 합니다.
2. 30초 뒤 세 갈래 큐에 FlowFile이 나뉘어 쌓입니다. `vip` 큐를 **List Queue**로 열고 FlowFile 하나의 **Attributes** 탭을 확인합니다.

```text
customer.email        buyer@example.com
customer.grade        GOLD
customer.grade.lower  gold
filename              order_4821_20261204_103015.json
is.vip                true
order.amount          42000
order.amount.label    NORMAL
order.id              4821
order.status          PAID
received.at           2026-12-04 10:30:15
trace.id              0b8f3c6e-2a41-4f0e-b7a2-6d9b1e3c5a77
```

3. `cancelled` 큐의 FlowFile은 `order.status`가 모두 `CANCELLED`인지, `unmatched`는 `is.vip=false`인지 확인합니다.
4. 고급 규칙 연습: UpdateAttribute 설정 → **Advanced** → 규칙 `gold`(Condition `${customer.grade:equals('GOLD')}`, Action `discount.rate` = `0.1`)와 `silver`(Condition `${customer.grade:equals('SILVER')}`, Action `discount.rate` = `0.05`)를 만들고 FlowFile Policy를 `use original`로 둔 뒤 결과 속성에 `discount.rate`가 생기는지 봅니다.
5. 확인이 끝나면 Process Group을 오른쪽 클릭 → **Stop**, 큐를 **Empty Queue**로 비웁니다.

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| 결과가 빈 문자열 | 속성 이름 오타(`${order_id}` vs `${order.id}`), 또는 아직 만들어지지 않은 속성 참조 | List Queue로 실제 속성 이름 확인. 같은 UpdateAttribute 안 참조는 불가 |
| `Invalid Expression: ... Unexpected token` | 괄호·따옴표 짝이 안 맞음, 함수 뒤 `()` 누락(`${filename:toUpper}`) | 함수에는 항상 `()`; 문자열 인자는 작은따옴표 |
| `Cannot parse attribute value as a number` | 숫자가 아닌 값에 `toNumber()` | `${x:isEmpty():ifElse(0, ${x})}` 등으로 기본값 처리, 또는 `matches('[0-9]+')`로 먼저 검사 |
| 날짜가 9시간 어긋남 | 시간대 생략 시 서버(JVM) 시간대 사용 | `format('패턴', 'Asia/Seoul')`처럼 시간대 지정 |
| RouteOnAttribute가 Invalid | 동적 속성(조건)이 하나도 없거나 새 Relationship이 연결 안 됨 | 조건 추가, `vip`·`cancelled`·`unmatched` 모두 연결 또는 terminate |
| 한 FlowFile이 두 갈래로 모두 감 | Route to Property name에서 조건 두 개가 동시에 참 | 조건을 서로 배타적으로 만들거나 any/all match 전략 사용 |
| 속성 칸에 `${filename}`을 넣었는데 적용 안 됨 | 그 속성의 EL 범위가 FlowFile 속성을 지원하지 않음 | (i) 아이콘의 Expression Language Scope 확인 |

> [!TIP]
> 복잡한 식은 UpdateAttribute 하나에 `debug.step1`, `debug.step2`처럼 중간 결과를 속성으로 남겨 List Queue로 확인하면서 만들어 가세요. 다 되면 Delete Attributes Expression `debug\..*`로 지웁니다.

## 정리

- 모든 FlowFile은 `uuid`, `filename`, `path`, `fileSize`, `entryDate`를 가지며, Processor가 `mime.type` 등 속성을 덧붙입니다. **속성 값은 항상 문자열**입니다.
- EL은 `${주어:함수():함수()}`. 왼쪽부터 차례로 적용하고, `now()`·`UUID()`처럼 주어 없이 시작하는 함수도 있습니다.
- **UpdateAttribute**는 속성을 만들고(고급 규칙으로 조건별 값), **RouteOnAttribute**는 조건으로 갈래를 나눕니다(Route to Property name / all match / any match).
- 다음 단계 [DB 연결: JDBC 드라이버와 DBCPConnectionPool](/learn/database)에서 0강의 PostgreSQL에 NiFi를 연결합니다.
