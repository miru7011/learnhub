---
step: 10
slug: error-handling
title: "실패 처리·재시도·Provenance"
subtitle: "관계별 재시도와 백오프, dead-letter 보관, Bulletin, 데이터 계보와 Replay, Back Pressure 대처"
level: "중급"
duration: "130분"
objectives:
  - "일시적 실패와 영구 실패를 구분해 관계(retry·failure)별 재시도(횟수·Penalize/Yield·최대 백오프)와 RetryFlowFile을 설계할 수 있다."
  - "실패 FlowFile을 dead-letter 프로세스 그룹으로 모아 원본은 파일로 보관하고 dw.etl_errors에 이유를 기록할 수 있다."
  - "Bulletin Board와 Data Provenance(검색·계보·Replay)로 실패 원인을 찾고, Connection의 Back Pressure·Expiration·Prioritizer로 적체에 대처할 수 있다."
diagram: "step10-error-handling.svg"
diagramAlt: "PutDatabaseRecord의 retry 관계는 백오프로 재시도하고, success는 다음 단계로, failure와 재시도 소진은 UpdateAttribute를 거쳐 dead-letter 프로세스 그룹의 Input Port, PutFile, PutDatabaseRecord(dw.etl_errors)로 간다. 오른쪽 위에는 Bulletin, 아래에는 Provenance 이벤트 흐름과 Replay가 있다."
diagramCaption: "그림 10-1. 실패 처리의 큰 그림: 재시도 → 보관 → 기록 → 다시 처리"
tags: ["retry", "dead-letter", "bulletin", "provenance", "back-pressure"]
seeFirst:
  - label: "주황 고리 화살표"
    text: "PutDatabaseRecord 위의 고리는 Processor 설정의 관계 재시도입니다. 연결을 따로 그리지 않아도 정해진 횟수만큼 백오프하며 다시 시도합니다."
  - label: "빨간 경로"
    text: "재시도를 다 써도 실패했거나 처음부터 영구 실패인 FlowFile은 UpdateAttribute에서 이유를 붙인 뒤 dead-letter 그룹으로 갑니다."
  - label: "dead-letter 그룹의 세 상자"
    text: "Input Port로 여러 흐름의 실패를 받고, 원본 내용은 파일로 보관하며, dw.etl_errors에는 이유와 보관 경로를 남깁니다."
  - label: "아래 Provenance 띠"
    text: "모든 FlowFile의 사건이 이벤트로 남습니다. 원인을 고친 뒤 원하는 지점의 이벤트에서 Replay하면 그 단계부터 다시 처리됩니다."
quiz:
  - question: "DB가 잠시 재시작되는 동안 PutDatabaseRecord가 실패했다. 알맞은 처리는?"
    options: ["failure를 auto-terminate한다", "retry 관계에 재시도(횟수·백오프)를 설정하고, 소진되면 dead-letter로 보낸다", "failure를 자기 자신에게 무한히 연결한다", "Processor를 지운다"]
    answer: 1
    explanation: "연결 끊김은 일시적 실패라 기다렸다 다시 하면 됩니다. 다만 횟수와 백오프를 제한하고, 끝내 실패하면 보관해야 데이터가 사라지거나 큐가 막히지 않습니다."
  - question: "Retry Back Off Policy를 Penalize로 두었을 때의 동작은?"
    options: ["Processor 전체가 멈춘다", "실패한 FlowFile만 벌점 시간 동안 대기하고, 같은 큐의 다른 FlowFile은 계속 처리된다", "FlowFile이 바로 삭제된다", "재시도하지 않는다"]
    answer: 1
    explanation: "Penalize는 해당 FlowFile에만 대기 시간을 주며 재시도마다 늘어납니다. Yield는 Processor 전체를 쉬게 해 순서를 지키는 대신 처리량이 떨어집니다."
  - question: "RetryFlowFile의 retries_exceeded 관계는 어디에 연결해야 하는가?"
    options: ["재시도할 Processor로 되돌린다", "루프 밖(오류 보관 등)으로 보낸다", "자기 자신으로", "연결하지 않는다"]
    answer: 1
    explanation: "retry는 다시 시도할 Processor로 되돌리는 관계이고, retries_exceeded는 루프를 끝내기 위한 출구입니다."
  - question: "Data Provenance에서 Replay가 되지 않는 경우는?"
    options: ["이벤트의 내용(content)이 이미 content 저장소에서 지워졌을 때", "이벤트 유형이 CONTENT_MODIFIED일 때", "FlowFile 속성이 많을 때", "Processor가 실행 중일 때"]
    answer: 0
    explanation: "Replay는 그 시점의 내용을 다시 큐에 넣는 기능이라 내용이 남아 있어야 합니다. 보관 기간·용량 설정에 따라 오래된 내용은 사라집니다."
  - question: "Connection이 Back Pressure 임계값에 도달했을 때 일어나는 일은?"
    options: ["새 FlowFile이 버려진다", "그 Connection으로 FlowFile을 보내는 앞 Processor의 실행 예약이 멈춘다", "NiFi가 재시작된다", "뒤 Processor가 멈춘다"]
    answer: 1
    explanation: "Back Pressure는 데이터를 버리지 않고 앞 단계를 멈춰 압력을 위로 전달합니다. 원본까지 거슬러 올라가 속도를 맞춥니다."
  - question: "Back Pressure가 걸렸을 때 가장 먼저 할 일은?"
    options: ["임계값을 크게 올린다", "큐를 비운다", "큐 뒤의 Processor가 왜 느리거나 멈췄는지(Bulletin, 실행 상태, 외부 시스템) 확인한다", "NiFi를 재시작한다"]
    answer: 2
    explanation: "Back Pressure는 증상입니다. 원인은 대개 뒤쪽 병목(멈춘 Processor, 느린 DB, 오류 반복)입니다. 원인을 해결한 뒤 필요할 때만 동시 작업 수나 임계값을 조정합니다."
---

## 핵심 개념

7~9강에서는 실패를 일단 Funnel에 모아 두었습니다. 운영에서는 그러면 안 됩니다. 실패는 **반드시 일어나고**, 그때 데이터가 ① 사라지지 않고 ② 흐름을 막지 않으며 ③ 누군가 알게 되어야 합니다. 이번 강의는 그 세 가지를 NiFi 기능으로 설계합니다.

![실패 처리의 큰 그림](/diagrams/step10-error-handling.svg)
*그림 10-1. 실패 처리의 큰 그림: 재시도 → 보관 → 기록 → 다시 처리*

### 1) 실패의 세 종류

| 종류 | 예 | 다시 하면? | 대응 | 받는 관계(예) |
|---|---|---|---|---|
| 일시적(transient) | DB 재시작, 네트워크 끊김, API 5xx, 잠금 대기 | 시간이 지나면 성공 | **재시도 + 백오프** | PutDatabaseRecord `retry`, InvokeHTTP `Retry`·`Failure` |
| 영구적(permanent) | 제약 위반, 잘못된 URL(4xx), 권한 없음 | 계속 실패 | **보관 + 알림**, 사람이 고침 | PutDatabaseRecord `failure`, InvokeHTTP `No Retry` |
| 데이터 오류 | 형식이 깨진 행, 필수 값 누락 | 데이터를 고쳐야 함 | **행 단위 분리 + 기록**(8강) | ValidateRecord `invalid` |

원칙은 세 가지입니다.

- **모든 관계는 연결하거나 의도적으로 종료(terminate)** 합니다. failure를 아무 생각 없이 terminate하면 데이터가 조용히 사라집니다.
- **재시도에는 반드시 횟수와 간격**이 있어야 합니다. 무한 루프는 큐를 막고 외부 시스템을 괴롭힙니다.
- **실패에는 이유를 붙여 보관**합니다. 나중에 "무엇이, 왜, 언제" 실패했는지 답할 수 있어야 합니다.

### 2) 관계별 재시도(Relationships 탭)

Processor 설정 창 **Relationships** 탭에서 관계마다 **terminate**와 **retry**를 체크할 수 있습니다. retry를 체크하면 아래 값이 나타납니다.

| 설정 | 기본값 | 의미 |
|---|---|---|
| Number of Retry Attempts | 10 | 처음 시도 뒤 다시 시도할 횟수 |
| Retry Back Off Policy | Penalize | Penalize: 그 FlowFile만 대기 / Yield: Processor 전체 대기 |
| Retry Maximum Back Off Period | 10 mins | 대기 시간이 늘어나도 이 값을 넘지 않음 |

대기 시간의 출발점은 **Settings** 탭의 **Penalty Duration**(기본 30 sec, Penalize일 때)과 **Yield Duration**(기본 1 sec, Yield일 때)입니다. 재시도 횟수를 다 쓰면 FlowFile은 그 관계에 연결된 Connection으로 갑니다.

![재시도 백오프](/diagrams/retry-backoff.svg)
*그림 10-2. Penalize는 실패한 FlowFile만 점점 길게 기다리게 하고, Yield는 Processor 전체를 쉬게 한다*

> [!NOTE]
> 재시도 기본값(10회 등)은 화면에서 체크할 때 채워지는 값이라 버전에 따라 다를 수 있습니다. 실습에서는 값을 직접 입력하므로 기본값에 기대지 않습니다.

### 3) RetryFlowFile: 여러 단계를 묶어 재시도할 때

관계 재시도는 **한 Processor 안**에서만 돕니다. "InvokeHTTP → 응답 검증 → 실패하면 처음부터 다시"처럼 여러 단계를 묶어 재시도하거나, 재시도 횟수를 속성으로 남겨야 하면 RetryFlowFile을 씁니다.

| 속성 | 기본값 | 설명 |
|---|---|---|
| Retry Attribute | `flowfile.retries` | 횟수를 세는 속성 이름 |
| Maximum Retries | 3 | 최대 재시도 |
| Penalize Retries | true | retry로 보낼 때 벌점 부여 |
| Reuse Mode | Fail on Reuse | 다른 RetryFlowFile이 쓰던 속성을 만나면 어떻게 할지 |

| 관계 | 연결 |
|---|---|
| retry | 다시 시도할 Processor로 **되돌림**(제한된 루프) |
| retries_exceeded | 루프 **밖으로**(dead-letter) |
| failure | 횟수 속성이 숫자가 아닐 때 등 |

### 4) Dead-letter 패턴

재시도로도 안 되는 FlowFile은 한곳에 모읍니다. 이 강좌의 설계는 이렇습니다.

1. 각 흐름의 실패 관계 → **UpdateAttribute**: `error.flow`(어느 흐름), `error.reason`(왜)을 붙입니다. 이유는 Processor가 남긴 속성(`putdatabaserecord.error`, `invokehttp.status.code` 등)에서 가져옵니다.
2. → 흐름의 **Output Port** → 상위 캔버스에서 **dead-letter Process Group**의 Input Port로 연결합니다. 여러 흐름이 같은 그룹을 씁니다.
3. 그룹 안에서 **PutFile**로 원본 내용을 `/data/archive/dead-letter/<흐름>/<uuid>`에 보관합니다(내용이 크거나 바이너리여도 안전).
4. **ReplaceText**로 FlowFile 내용을 `dw.etl_errors` 한 행짜리 JSON으로 바꾸고, **PutDatabaseRecord**로 넣습니다. `payload` 열에는 보관 경로를 적어, 행은 작게 유지하고 원본은 파일에서 찾게 합니다.

### 5) Bulletin과 Bulletin Board

Processor가 WARN·ERROR 로그를 남기면 오른쪽 위에 **빨간 사각형(bulletin)** 이 생기고, 마우스를 올리면 메시지가 보입니다. Bulletin은 약 5분간 화면에 남습니다.

- 전역 메뉴(☰) → **Bulletin Board**: 모든 bulletin을 시간순으로 모아 보고, 소스·메시지로 거릅니다.
- Processor **Settings** 탭의 **Bulletin Level**(기본 WARN): 이 수준 이상만 bulletin으로 올라옵니다.
- 같은 내용은 `logs/nifi-app.log`에도 남습니다. 5분 뒤에도 근거가 필요하면 로그를 봅니다.
- 자동 감시는 REST API `/nifi-api/flow/bulletin-board`로 합니다(12강).

### 6) Data Provenance: 모든 사건의 기록

전역 메뉴 → **Data Provenance**(또는 Processor 우클릭 → View data provenance)에서 이벤트를 검색합니다.

| 이벤트 | 뜻 | 예 |
|---|---|---|
| CREATE | NiFi 안에서 새로 만듦 | GenerateFlowFile |
| RECEIVE / FETCH | 외부에서 받음 / 기존 FlowFile 내용을 외부에서 채움 | QueryDatabaseTableRecord / FetchFile |
| SEND | 외부로 보냄 | PutDatabaseRecord, PutFile |
| CONTENT_MODIFIED / ATTRIBUTES_MODIFIED | 내용 / 속성 변경 | JoltTransformJSON / UpdateAttribute |
| FORK / CLONE / JOIN | 하나에서 여럿 / 복제 / 여럿을 하나로 | ValidateRecord, QueryRecord / 관계를 두 곳에 연결 / MergeRecord |
| ROUTE | 관계로 보냄(사유 기록) | RouteOnAttribute 등 |
| DROP / EXPIRE | 처리 끝 / 만료로 삭제 | terminate / FlowFile Expiration |
| REPLAY | 사람이 다시 흘림 | Replay 버튼 |

![Provenance 계보](/diagrams/provenance-lineage.svg)
*그림 10-3. 이벤트 한 줄에서 Show Lineage를 누르면 부모·자식 FlowFile 관계가 그래프로 보인다*

이벤트 상세 창에는 **DETAILS**(시간, 구성 요소, 관계), **ATTRIBUTES**(이전 값과 바뀐 값), **CONTENT**(입력·출력 내용 보기·내려받기, **Replay**) 탭이 있습니다. Replay는 그 이벤트를 만든 구성 요소 **앞 큐**에 당시 내용을 다시 넣습니다. Processor 우클릭 메뉴의 **Replay last event**도 같은 기능입니다.

보존 기간은 `nifi.properties`의 `nifi.provenance.repository.max.storage.time`(기본 30 days)과 `max.storage.size`(기본 10 GB) 중 먼저 닿는 쪽입니다. 내용 자체는 content 저장소의 보관 설정에 따라 더 빨리 사라질 수 있습니다.

### 7) Connection 설정: 만료·우선순위·Back Pressure

Connection 우클릭 → **Configure**의 **Settings**.

| 설정 | 기본값 | 쓰임 |
|---|---|---|
| FlowFile Expiration | 0 sec(만료 없음) | 오래된 데이터는 의미 없는 경우(실시간 지표). 만료되면 EXPIRE 이벤트와 함께 삭제 |
| Back Pressure Object Threshold | 10000 | 큐의 FlowFile 수가 이 값이면 앞 Processor 예약 중지 |
| Back Pressure Data Size Threshold | 1 GB | 큐 크기 기준 |
| Prioritizers | 없음(사실상 오래된 것 먼저) | FirstInFirstOut, NewestFlowFileFirst, OldestFlowFileFirst, PriorityAttribute |
| Load Balance Strategy | Do not load balance | 클러스터 분산(12강) |

Back Pressure가 걸린 Connection은 큐 막대가 빨갛게 차오릅니다. 대처 순서는 다음과 같습니다.

1. **뒤 Processor 상태**: 멈춤(■), Invalid(⚠), bulletin이 있는지.
2. **외부 시스템**: DB·API가 느리거나 죽었는지(재시도·백오프가 대기 중인지).
3. **원인 해결 후 처리량 조정**: Concurrent Tasks, Run Duration, 배치 크기(12강).
4. **임계값 조정**은 마지막. 올리면 메모리·디스크 부담이 커지고 문제를 늦게 알게 됩니다.
5. 데이터를 버려도 되는 경우에만 Empty Queue 또는 FlowFile Expiration.

## 비유로 이해하기

실패 처리는 **택배 물류센터의 반송 체계**와 같습니다.

- **retry + 백오프 = 부재중 재방문**. 수령인이 없으면(일시적 실패) 30분 뒤, 1시간 뒤, 2시간 뒤로 간격을 늘려 다시 갑니다. 무한정 가지는 않습니다.
- **Penalize vs Yield = 그 집만 미루기 vs 트럭 전체 세우기**. 보통은 그 집만 미루고 다른 집 배송을 계속합니다. 순서가 중요한 화물이면 트럭을 세웁니다.
- **dead-letter = 반송 보관 창고**. 주소가 틀린 물건(영구 실패)은 버리지 않고 사유표(error.reason)를 붙여 보관합니다. 장부(dw.etl_errors)에는 "어느 선반에 있는지"만 적습니다.
- **Bulletin = 센터 전광판**. 지금 문제가 있는 라인을 보여 주지만 몇 분 지나면 지워집니다. 기록은 운영 일지(로그)에 남습니다.
- **Provenance = 송장 추적 이력**. 언제 어디를 거쳤는지 모두 남아 있고, 분류를 잘못한 지점에서 **다시 분류(Replay)** 할 수 있습니다.
- **Back Pressure = 컨베이어 앞 적재함이 꽉 차면 앞 컨베이어가 멈추는 장치**. 물건을 바닥에 버리지 않고 흐름을 늦춥니다.

## 실습

7강의 `07-db-to-db` 흐름과 9강의 `09-api-to-db` 흐름을 그대로 씁니다. 명령은 `NiFiStep/content`에서 실행합니다.

### 1단계: dead-letter Process Group 만들기

최상위 캔버스에 Process Group `dead-letter`를 만들고 안에 다음을 놓습니다.

| 순서 | 구성 요소 | 속성 | 값 |
|---|---|---|---|
| 1 | Input Port | Name | `in` |
| 2 | UpdateAttribute | (동적) `filename` | `${uuid}` (보관 파일 이름을 고유하게) |
| 3 | PutFile | Directory | `/data/archive/dead-letter/${error.flow}` |
| | | Conflict Resolution Strategy | `replace` |
| | | Create Missing Directories | `true` |
| 4 | ReplaceText | Replacement Strategy | `Always Replace` |
| | | Evaluation Mode | `Entire text` |
| | | Replacement Value | 아래 JSON |
| 5 | PutDatabaseRecord | Record Reader | JsonTreeReader(`dlq-json-reader`, Infer Schema) |
| | | Statement Type / Schema / Table | INSERT / `dw` / `etl_errors` |
| | | Unmatched Column Behavior | Ignore Unmatched Columns |

연결 순서는 `in` → UpdateAttribute → PutFile → ReplaceText → PutDatabaseRecord입니다. ReplaceText의 Replacement Value에는 다음을 붙여 넣습니다.

실습 파일: `labs/step10/dead-letter-row.json`

```json
{
  "flow": "${error.flow}",
  "reason": "${error.reason:escapeJson()}",
  "payload": "/data/archive/dead-letter/${error.flow}/${filename}"
}
```

`escapeJson()`은 이유 문장 안의 따옴표·줄바꿈이 JSON을 깨뜨리지 않게 합니다. PutFile·PutDatabaseRecord의 failure는 이 그룹 안의 Funnel로 모으고, 이 Funnel에 쌓이는 것은 **반드시 사람이 봐야 하는** 마지막 경고로 취급합니다.

### 2단계: 07 흐름에 재시도와 dead-letter 연결

`07-db-to-db` 안에서:

1. PutDatabaseRecord 설정 → **Relationships** 탭 → `retry`에 **retry** 체크: Number of Retry Attempts `3`, Retry Back Off Policy `Penalize`, Retry Maximum Back Off Period `10 mins`. Settings 탭의 Penalty Duration은 `30 sec`.
2. UpdateAttribute(`mark-error`)를 놓고 동적 속성 두 개를 넣습니다.

| 속성 | 값 |
|---|---|
| `error.flow` | `db-to-db` |
| `error.reason` | `${putdatabaserecord.error:replaceNull('unknown')}` |

3. PutDatabaseRecord의 `retry`(재시도 소진 후)와 `failure`를 모두 `mark-error`로 연결합니다. 7강에서 만든 Funnel 연결은 지웁니다.
4. Output Port `to-dead-letter`를 놓고 `mark-error` success를 연결합니다.
5. 최상위 캔버스로 나와 `07-db-to-db`의 `to-dead-letter` → `dead-letter`의 `in`을 연결합니다.

### 3단계: 일시적 실패 — DB 재시작

```bash
# 실습 파일: labs/step10/failure-scenarios.sh
#!/usr/bin/env bash
# 실패 시나리오 도우미 (NiFiStep/content 에서 실행)
#   bash labs/step10/failure-scenarios.sh db-down     # PostgreSQL 중지
#   bash labs/step10/failure-scenarios.sh db-up       # PostgreSQL 시작
#   bash labs/step10/failure-scenarios.sh api-down    # Mock API 중지
#   bash labs/step10/failure-scenarios.sh api-up      # Mock API 시작
set -euo pipefail
COMPOSE="docker compose -f labs/step00/docker-compose.yml"
case "${1:-}" in
  db-down)  $COMPOSE stop postgres ;;
  db-up)    $COMPOSE start postgres && $COMPOSE exec -T postgres pg_isready -U nifi -d nifilab ;;
  api-down) $COMPOSE stop mockapi ;;
  api-up)   $COMPOSE start mockapi ;;
  *) echo "사용법: $0 {db-down|db-up|api-down|api-up}"; exit 1 ;;
esac
echo "$(date '+%H:%M:%S') $1 완료"
```

1. `bash labs/step10/failure-scenarios.sh db-down`.
2. src.orders에는 접속할 수 없으니, 대신 QueryDatabaseTableRecord를 Stop → Clear State로 상태를 지우고 **Run Once** 합니다. 원본 DB도 내려가 있으므로 이번에는 QueryDatabaseTableRecord 자신에 bulletin이 뜹니다. 메시지에 `Cannot create PoolableConnectionFactory` 또는 `The connection attempt failed` 같은 문구가 보입니다.
3. `db-up`으로 되살리고 다시 Run Once → 52행이 PutDatabaseRecord 앞 큐에 쌓입니다. 이 상태에서 **곧바로 `db-down`** 하고 PutDatabaseRecord를 Start합니다.
4. PutDatabaseRecord에 bulletin이 뜨고 FlowFile이 재시도 대기에 들어갑니다. 큐를 List Queue로 열면 **Penalized** 표시와 남은 대기 시간이 보입니다.
5. 1분 안에 `db-up` 하면 다음 재시도에서 성공하고 dw.orders가 채워집니다. 재시도 3번(30초 → 1분 → 2분)을 다 기다리면 FlowFile은 `mark-error`를 거쳐 dead-letter로 갑니다.

> [!NOTE]
> DB 연결 자체를 얻지 못할 때 PutDatabaseRecord가 `retry`로 보내는지, FlowFile을 입력 큐에 되돌리고 쉬는지(yield)는 버전·예외 종류에 따라 다를 수 있습니다. 실습에서 어느 쪽으로 동작하는지 bulletin과 큐를 보고 확인해 두세요. 어느 쪽이든 데이터는 사라지지 않습니다.

### 4단계: 영구 실패 — 제약 위반

```sql
-- 실습 파일: labs/step10/make-permanent-failure.sql
-- 대상에 "금액은 0보다 커야 한다" 제약을 추가하고, 이를 어기는 주문을 원본에 넣는다
ALTER TABLE dw.orders
  ADD CONSTRAINT orders_amount_positive CHECK (amount > 0);

INSERT INTO src.orders (order_id, customer_id, amount, status, ordered_at, updated_at)
VALUES (9100, 5, -500.00, 'REFUND', now(), now())
ON CONFLICT (order_id) DO NOTHING;
```

```bash
docker compose -f labs/step00/docker-compose.yml exec -T postgres \
  psql -U nifi -d nifilab < labs/step10/make-permanent-failure.sql
```

QueryDatabaseTableRecord → Run Once. 새 행 1개가 PutDatabaseRecord에서 **failure**로 가고(재시도 없음), dead-letter에 도착합니다.

```sql
-- 실습 파일: labs/step10/verify-errors.sql
-- 흐름별 오류 건수와 최근 오류
SELECT flow, count(*) AS errors, max(created_at) AS last_error
  FROM dw.etl_errors
 GROUP BY flow
 ORDER BY flow;

SELECT id, flow, left(reason, 90) AS reason, payload
  FROM dw.etl_errors
 ORDER BY id DESC
 LIMIT 5;
```

```text
   flow    | errors |          last_error
-----------+--------+-------------------------------
 db-to-db  |      1 | 2026-12-04 14:22:31.512+09
 file-to-db|      3 | 2026-12-04 11:05:10.201+09
(2 rows)

 id |   flow   |                                         reason                                        |                          payload
----+----------+---------------------------------------------------------------------------------------+-----------------------------------------------------------
  4 | db-to-db | ERROR: new row for relation "orders" violates check constraint "orders_amount_positi… | /data/archive/dead-letter/db-to-db/6f0c2c5e-…
```

보관된 원본(Avro)은 `docker compose -f labs/step00/docker-compose.yml exec nifi ls /data/archive/dead-letter/db-to-db`로 확인합니다. 호스트에서는 `labs/step08/archive/dead-letter/db-to-db`에 보입니다.

**고치고 다시 처리하기**: 이 주문은 데이터가 틀린 것이 아니라 규칙이 환불을 몰랐던 경우라고 합시다. 제약을 고친 뒤 원본 행의 `updated_at`을 갱신하면 증분 흐름이 다시 가져갑니다.

```sql
-- 실습 파일: labs/step10/fix-and-reprocess.sql
-- 규칙 수정: 환불(REFUND)은 음수 금액 허용
ALTER TABLE dw.orders DROP CONSTRAINT IF EXISTS orders_amount_positive;
ALTER TABLE dw.orders
  ADD CONSTRAINT orders_amount_positive CHECK (amount > 0 OR status = 'REFUND');

-- updated_at을 갱신해 증분 조회가 이 행을 다시 가져가게 한다
UPDATE src.orders SET updated_at = now() WHERE order_id = 9100;
```

Run Once 후 `SELECT * FROM dw.orders WHERE order_id = 9100;`으로 들어간 것을 확인합니다.

### 5단계: Provenance로 원인 찾고 Replay

9강 흐름에서 **변환 버그**를 일부러 만들고 Replay로 바로잡습니다.

1. `09-api-to-db`의 JoltTransformJSON spec에서 `"title": "[&1].name"`을 `"title": "[&1].nmae"`로 바꿉니다(오타).
2. GenerateFlowFile → Run Once. PutDatabaseRecord는 **성공**합니다. `nmae` 필드는 표에 없어 무시되고(Ignore Unmatched Fields), UPSERT가 name 열을 건드리지 않기 때문입니다. 조용한 버그는 이렇게 숨어 있습니다.
3. 전역 메뉴 → **Data Provenance** → Component Name에 `JoltTransformJSON` 검색 → 최근 CONTENT_MODIFIED 이벤트의 ⓘ → **CONTENT** 탭 → Output **View**: `"nmae"`가 보입니다.
4. 같은 이벤트에서 **Show Lineage**(계보 아이콘): RECEIVE(InvokeHTTP) → CONTENT_MODIFIED(Jolt) → SEND(PutDatabaseRecord) → DROP 순서를 확인합니다.
5. spec을 `"[&1].name"`으로 고치고 Apply. 다시 이벤트 상세 → CONTENT 탭 → **Replay**. 그 페이지의 응답이 JoltTransformJSON 앞 큐에 다시 들어가 고친 spec으로 처리됩니다.
6. Provenance에 **REPLAY** 이벤트가 새로 생긴 것을 확인합니다.

### 6단계: Back Pressure와 만료 체험

1. 빈 Process Group `10-backpressure`에 GenerateFlowFile(Run Schedule `0 sec`, File Size `1 KB`) → LogAttribute를 놓고 **LogAttribute는 멈춘 채로** 둡니다.
2. 둘 사이 Connection Configure → Back Pressure Object Threshold `20`, FlowFile Expiration `1 min`.
3. GenerateFlowFile을 Start합니다. 큐가 **20**에서 멈추고 막대가 빨개지며, GenerateFlowFile은 Running인데도 더 만들지 않습니다.
4. 1분 뒤 큐가 비어 가는 것을 봅니다. Data Provenance에서 이벤트 유형 **EXPIRE**를 검색해 만료 삭제 기록을 확인합니다.
5. 실습이 끝나면 GenerateFlowFile을 멈추고 그룹을 지웁니다.

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| 실패한 데이터가 흔적 없이 사라짐 | failure를 auto-terminate | failure는 dead-letter로. terminate는 "버려도 되는" 관계만 |
| 큐가 같은 FlowFile로 꽉 차고 bulletin 반복 | failure를 자기 자신에게 연결한 무한 루프 | 관계 재시도(횟수 제한) 또는 RetryFlowFile |
| 재시도 중인데 다른 데이터도 전부 멈춤 | Retry Back Off Policy가 Yield | 순서가 중요하지 않으면 Penalize |
| 재시도가 너무 빨리 끝남 | Penalty Duration이 짧고 횟수가 적음 | 외부 시스템 복구 시간(예: DB 재시작 2분)보다 길게 |
| dead-letter의 reason이 비어 있음 | 실패 Processor가 남긴 속성 이름을 잘못 씀 | List Queue에서 실제 속성 확인(`putdatabaserecord.error`, `invokehttp.status.code` 등) |
| ReplaceText 결과가 JSON 파싱 오류 | 이유 문장의 따옴표·줄바꿈 | `escapeJson()` 사용 |
| PutFile `failure`, 디렉터리 없음 | Create Missing Directories false | true로 |
| Replay 버튼이 비활성 또는 `content is no longer available` 류 메시지 | 내용이 content 저장소에서 지워짐, 소스 Processor(입력 큐 없음)의 이벤트 | 보관 설정 확인, 다른 이벤트(중간 Processor)에서 Replay |
| Provenance 검색 결과가 비어 있음 | 시간 범위·구성 요소 이름이 다름, 이벤트 색인 지연 | 시간 범위 넓히기, 잠시 후 다시 검색 |
| Back Pressure가 계속 풀리지 않음 | 뒤 Processor가 Invalid·Stopped, DB 잠금 | Bulletin·상태 확인 후 원인 해결. 임계값 올리기는 마지막 |

## 정리

- 실패는 **일시적(재시도)**, **영구적(보관·알림)**, **데이터 오류(행 분리)** 로 나눠 관계를 설계합니다. 모든 관계는 연결하거나 의도적으로 종료합니다.
- 재시도는 **Relationships 탭의 retry(횟수·Penalize/Yield·최대 백오프)** 가 기본이고, 여러 단계를 묶을 때 **RetryFlowFile**을 씁니다. 무한 루프는 금지입니다.
- **dead-letter 그룹**은 원본을 파일로 보관하고 `dw.etl_errors`에 흐름·이유·보관 경로를 남깁니다.
- **Bulletin Board**로 지금의 오류를, **Data Provenance**(검색·계보·Replay)로 과거의 사건을 봅니다.
- Back Pressure는 **증상**입니다. 뒤쪽 병목부터 찾고, 임계값 조정은 마지막입니다.
- 다음 단계: 흐름을 환경별로 배포하는 [Parameter Context와 Flow 버전 관리·배포](/learn/parameters-and-versioning). 장애 시 점검 순서는 [운영 점검표](/guides/operations-checklist)에 정리했습니다.
