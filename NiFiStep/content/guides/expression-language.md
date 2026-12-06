---
slug: expression-language
title: "Expression Language 레퍼런스"
description: "NiFi Expression Language 문법과 자주 쓰는 함수(문자열·검사·논리·숫자·날짜·인코딩·다중 속성)를 표와 예시로 정리"
order: 4
---

Expression Language(EL)는 `${…}` 안에서 FlowFile 속성을 읽고 가공하는 NiFi의 식 문법입니다. 개념과 첫 실습은 [FlowFile 속성과 Expression Language](/learn/attributes-and-el)에서 다룹니다. 이 문서는 찾아보기용입니다.

> [!NOTE]
> 모든 속성 칸이 EL을 지원하지는 않습니다. Processor 설정 창에서 속성 이름 옆 정보 아이콘을 눌러 "Expression Language Scope"를 확인하세요. `Environment variables and FlowFile Attributes`면 FlowFile 속성까지, `Environment variables`만이면 FlowFile 속성은 쓸 수 없습니다.

## 문법 한눈에 보기

| 형태 | 예 | 뜻 |
|---|---|---|
| 속성 읽기 | `${filename}` | filename 속성 값 |
| 공백·특수문자 이름 | `${'my attr'}` | 따옴표로 감싼다 |
| 함수 연결 | `${filename:toUpper():append('.bak')}` | 왼쪽 결과가 오른쪽 함수의 주어(subject) |
| 주어 없는 함수 | `${now()}`, `${UUID()}`, `${hostname()}` | 속성 없이 값 생성 |
| 문자열 인자 | `${filename:replace('.csv', '.json')}` | 작은따옴표 또는 큰따옴표 |
| 식 안의 식 | `${filename:startsWith(${prefix})}` | 인자에 다른 속성 사용 |
| 글자 그대로 | `$${filename}` | `$`를 두 번 쓰면 계산하지 않음 |
| 파라미터와 함께 | `#{inbox.dir}/${filename}` | 파라미터가 먼저 치환된 뒤 EL 계산 |

## 자주 쓰는 속성

| 속성 | 뜻 | 누가 만드나 |
|---|---|---|
| `uuid` | FlowFile 고유 ID | 모든 FlowFile |
| `filename` | 파일 이름 | 기본(없으면 UUID 비슷한 값) |
| `path`, `absolute.path` | 파일 경로 | ListFile, GetFile |
| `file.size`, `file.lastModifiedTime` | 크기·수정 시각 | ListFile |
| `mime.type` | 내용 형식 | Record Writer, InvokeHTTP 등 |
| `record.count` | 레코드 수 | 레코드 Processor |
| `fragment.identifier`, `fragment.index`, `fragment.count` | 나눈 조각 정보 | Split 계열, GenerateTableFetch |
| `invokehttp.status.code` | HTTP 상태 코드 | InvokeHTTP |
| `putdatabaserecord.error` | DB 적재 오류 이유 | PutDatabaseRecord |

## 문자열 함수

| 함수 | 예 | 결과(`filename = sales-2026-12-01.csv`) |
|---|---|---|
| `toUpper()` / `toLower()` | `${filename:toUpper()}` | `SALES-2026-12-01.CSV` |
| `trim()` | `${name:trim()}` | 앞뒤 공백 제거 |
| `length()` | `${filename:length()}` | `20` |
| `substring(시작, 끝)` | `${filename:substring(0, 5)}` | `sales` |
| `substringBefore(s)` / `substringAfter(s)` | `${filename:substringBefore('.')}` | `sales-2026-12-01` |
| `substringBeforeLast(s)` / `substringAfterLast(s)` | `${filename:substringAfterLast('.')}` | `csv` |
| `getDelimitedField(번호, 구분자)` | `${line:getDelimitedField(2, ',')}` | 두 번째 칸(1부터 셈) |
| `append(s)` / `prepend(s)` | `${filename:prepend('done-')}` | `done-sales-2026-12-01.csv` |
| `replace(찾을, 바꿀)` | `${filename:replace('-', '_')}` | 모든 `-`를 `_`로 |
| `replaceFirst(정규식, 바꿀)` | `${filename:replaceFirst('\d+', 'N')}` | 첫 숫자 덩어리만 |
| `replaceAll(정규식, 바꿀)` | `${filename:replaceAll('^sales-(.*)\.csv$', '$1')}` | `2026-12-01` |
| `replaceNull(값)` | `${error.reason:replaceNull('unknown')}` | 속성이 없으면 대체 |
| `replaceEmpty(값)` | `${next.page:replaceEmpty('0')}` | 없거나 빈 값이면 대체 |
| `padLeft(길이, 문자)` | `${page:padLeft(3, '0')}` | `001` |
| `repeat(횟수)` | `${literal('-'):repeat(10)}` | `----------` |

## 검사 함수 (참·거짓 반환)

| 함수 | 예 | 설명 |
|---|---|---|
| `isNull()` / `notNull()` | `${error.reason:isNull()}` | 속성이 없는지 |
| `isEmpty()` | `${next.page:isEmpty()}` | 없거나 빈 문자열·공백뿐인지 |
| `equals(s)` / `equalsIgnoreCase(s)` | `${status:equals('PAID')}` | 같은지 |
| `startsWith(s)` / `endsWith(s)` | `${filename:endsWith('.csv')}` | 앞·뒤 일치 |
| `contains(s)` | `${filename:contains('broken')}` | 포함 |
| `in(a, b, …)` | `${status:in('PAID', 'SHIPPED')}` | 목록 중 하나 |
| `matches(정규식)` | `${filename:matches('sales-\d{4}-\d{2}-\d{2}\.csv')}` | 전체가 정규식에 맞는지 |
| `find(정규식)` | `${filename:find('\d{4}')}` | 일부라도 맞는지 |
| `indexOf(s)` / `lastIndexOf(s)` | `${filename:indexOf('-')}` | 위치(없으면 -1) |
| `jsonPath(경로)` | `${body:jsonPath('$.nextPage')}` | 속성에 든 JSON에서 값 꺼내기 |

## 논리·비교 함수

| 함수 | 예 | 설명 |
|---|---|---|
| `and(식)` / `or(식)` | `${a:equals('1'):and(${b:equals('2')})}` | 그리고·또는 |
| `not()` | `${next.page:isEmpty():not()}` | 부정 |
| `ifElse(참, 거짓)` | `${retry:gt(3):ifElse('give-up', 'retry')}` | 조건 분기 |
| `gt(n)` / `ge(n)` / `lt(n)` / `le(n)` | `${page:toNumber():le(20)}` | 크다·크거나 같다·작다·작거나 같다 |

9강의 페이지 루프 조건이 이 조합입니다.

```text
${next.page:isEmpty():not():and(${next.page:toNumber():le(20)})}
```

## 숫자 함수

| 함수 | 예 | 결과 |
|---|---|---|
| `toNumber()` | `${page:toNumber()}` | 정수로 |
| `toDecimal()` | `${price:toDecimal()}` | 소수로 |
| `plus(n)` / `minus(n)` | `${page:toNumber():plus(1)}` | 더하기·빼기 |
| `multiply(n)` / `divide(n)` / `mod(n)` | `${file.size:divide(1024)}` | 곱·나누기·나머지 |
| `math(함수)` | `${amount:toDecimal():math("abs")}` | Java Math 함수 호출 |
| `toRadix(진법)` | `${n:toNumber():toRadix(16)}` | 진법 변환 |
| `random()` | `${random():mod(100)}` | 무작위 수 |

## 날짜·시간 함수

| 함수 | 예 | 설명 |
|---|---|---|
| `now()` | `${now()}` | 현재 시각 |
| `format(패턴, [시간대])` | `${now():format('yyyy-MM-dd HH:mm:ss', 'Asia/Seoul')}` | 문자열로 |
| `toDate(패턴, [시간대])` | `${sold_at:toDate('yyyy-MM-dd HH:mm:ss', 'Asia/Seoul')}` | 문자열 → 날짜 |
| `toNumber()` (날짜에) | `${now():toNumber()}` | epoch 밀리초 |
| 날짜 계산 | `${now():toNumber():minus(86400000):format('yyyy-MM-dd')}` | 어제 날짜 |

패턴은 Java `DateTimeFormatter`·`SimpleDateFormat` 규칙(`yyyy` 연, `MM` 월, `dd` 일, `HH` 24시, `mm` 분, `ss` 초, `SSS` 밀리초, `XXX` 시간대)을 따릅니다.

```text
# 날짜별 보관 폴더
/data/archive/${now():format('yyyy/MM/dd', 'Asia/Seoul')}/${filename}
```

## 인코딩·변환 함수

| 함수 | 예 | 쓰임 |
|---|---|---|
| `escapeJson()` / `unescapeJson()` | `"${error.reason:escapeJson()}"` | JSON 문자열 안에 값 넣기(10강) |
| `escapeCsv()` | `${note:escapeCsv()}` | CSV 칸 |
| `escapeXml()` / `escapeHtml4()` | `${title:escapeXml()}` | XML·HTML |
| `urlEncode()` / `urlDecode()` | `?q=${keyword:urlEncode()}` | URL 쿼리 문자열 |
| `base64Encode()` / `base64Decode()` | `${user:append(':'):append(${pass}):base64Encode()}` | Basic 인증 헤더 등 |
| `hash(알고리즘)` | `${email:hash('SHA-256')}` | 개인정보 가명 처리 키 |

## 주어 없는 함수

| 함수 | 설명 |
|---|---|
| `UUID()` | 새 UUID |
| `hostname()` / `ip()` | 이 노드의 호스트 이름 / IP |
| `now()` | 현재 시각 |
| `nextInt()` | NiFi 안에서 1씩 증가하는 수 |
| `literal(값)` | 값을 그대로 주어로 만듦: `${literal(3):plus(4)}` |
| `thread()` | 현재 스레드 이름 |

## 여러 속성을 한꺼번에 검사

| 함수 | 예 | 설명 |
|---|---|---|
| `anyAttribute(이름들…)` | `${anyAttribute('a', 'b'):isEmpty()}` | 하나라도 |
| `allAttributes(이름들…)` | `${allAttributes('a', 'b'):notNull()}` | 모두 |
| `anyMatchingAttribute(정규식)` | `${anyMatchingAttribute('error\..*'):notNull()}` | 이름이 맞는 속성 중 하나라도 |
| `allMatchingAttributes(정규식)` | `${allMatchingAttributes('http\..*'):isEmpty():not()}` | 모두 |
| `anyDelineatedValue(값, 구분자)` | `${anyDelineatedValue(${tags}, ','):equals('urgent')}` | 구분된 값 중 하나라도 |
| `join(구분자)` | `${allAttributes('a', 'b'):join(',')}` | 결과를 이어 붙임 |
| `count()` | `${anyMatchingAttribute('error.*'):count()}` | 개수 |

## 강좌에서 쓴 식 모음

| 강의 | 위치 | 식 |
|---|---|---|
| 8강 | QueryRecord SQL | `'${filename}' AS source_file` |
| 8강 | QueryRecord SQL | `'${filename}: ${validation.details:replace("'", "''")}' AS reason` |
| 9강 | InvokeHTTP URL | `http://mockapi/products-page-${page}.json` |
| 9강 | RouteOnAttribute | `${next.page:isEmpty():not():and(${next.page:toNumber():le(20)})}` |
| 9강 | UpdateAttribute | `page = ${next.page}` |
| 10강 | UpdateAttribute | `error.reason = ${putdatabaserecord.error:replaceNull('unknown')}` |
| 10강 | PutFile Directory | `/data/archive/dead-letter/${error.flow}` |
| 10강 | ReplaceText | `"reason": "${error.reason:escapeJson()}"` |

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| 값이 `${filename}` 글자 그대로 나옴 | 그 속성 칸이 EL을 지원하지 않음 | 속성 설명의 Expression Language Scope 확인 |
| 값이 비어 있음 | 속성 이름 오타, 대소문자 차이 | List Queue → Attributes 탭에서 정확한 이름 확인 |
| `Invalid Expression` 검증 오류 | 괄호·따옴표 짝, 함수 이름 오타 | 짧은 식부터 단계적으로 늘리기 |
| 비교가 늘 거짓 | 문자열과 숫자 비교 | `toNumber()`로 바꾼 뒤 `gt`·`le` |
| 시간이 9시간 다름 | 시간대 생략(JVM 기본 시간대 사용) | `format(…, 'Asia/Seoul')`처럼 시간대 지정 |
