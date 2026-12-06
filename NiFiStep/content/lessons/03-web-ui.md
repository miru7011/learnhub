---
step: 3
slug: web-ui
title: "캔버스와 Processor 설정 창"
subtitle: "도구막대·전역 메뉴·팔레트, 그리고 Settings·Scheduling·Properties·Relationships·Comments"
level: "초급"
duration: "80분"
objectives:
  - "캔버스의 도구막대, 전역 메뉴(☰), 검색, Navigate·Operate 팔레트, 상태 표시줄이 각각 무엇을 하는지 설명하고 사용할 수 있다."
  - "Processor 설정 창 다섯 탭(Settings, Scheduling, Properties, Relationships, Comments)의 주요 항목을 상황에 맞게 설정할 수 있다(Timer/CRON, Concurrent Tasks, Run Duration, terminate/retry)."
  - "큐 목록 열기·비우기, Bulletin 확인, Start/Stop/Enable/Disable과 상태 아이콘의 의미를 실습으로 확인할 수 있다."
diagram: "step03-web-ui.svg"
diagramAlt: "Processor 설정 창의 다섯 탭을 펼친 그림. Settings(Name, Penalty Duration 30 sec, Yield Duration 1 sec, Bulletin Level WARN), Scheduling(Timer driven/CRON driven, Concurrent Tasks, Run Schedule, Run Duration), Properties(굵은 글씨 필수 속성, EL 지원 표시, 민감 값), Relationships(terminate, retry, 재시도 횟수와 Back Off), Comments를 각각 설명한다."
diagramCaption: "그림 3-1. Processor 설정 창의 다섯 탭: 이름·벌점(Settings) → 언제(Scheduling) → 무엇을(Properties) → 결과를 어디로(Relationships) → 메모(Comments)"
tags: ["canvas", "processor-config", "scheduling", "cron", "relationships"]
seeFirst:
  - label: "Settings 탭"
    text: "이름, Penalty(실패한 FlowFile을 잠시 쉬게 하는 시간), Yield(Processor가 할 일이 없을 때 쉬는 시간), Bulletin Level을 정합니다."
  - label: "Scheduling 탭"
    text: "Timer driven이면 '몇 초마다', CRON driven이면 '몇 시 몇 분에' 실행합니다. Concurrent Tasks는 동시에 도는 스레드 수입니다."
  - label: "Properties 탭"
    text: "Processor가 실제로 할 일의 값입니다. 굵은 글씨는 필수, (i) 아이콘에서 Expression Language 지원 여부를 봅니다."
  - label: "Relationships 탭"
    text: "연결하지 않을 출구는 terminate, 다시 시도할 출구는 retry에 체크합니다. 둘 다 아니면 반드시 선으로 연결해야 합니다."
quiz:
  - question: "Processor를 매일 새벽 2시 정각에 한 번 실행하는 CRON 식(Quartz 형식)은?"
    options: ["0 2 * * *", "0 0 2 * * ?", "2 0 0 * * ?", "* * 2 * * *"]
    answer: 1
    explanation: "NiFi CRON driven은 Quartz 형식(초 분 시 일 월 요일 [연도])을 씁니다. 일과 요일 중 하나는 ?로 비웁니다. 리눅스 crontab의 5필드 형식과 다릅니다."
  - question: "Relationship이 연결되지도, terminate되지도 않았을 때 Processor 상태는?"
    options: ["Running", "Disabled", "Invalid (노란 경고)", "Stopped (정상)"]
    answer: 2
    explanation: "모든 Relationship은 연결되거나 자동 종료되어야 합니다. 아니면 Invalid로 표시되고 시작할 수 없습니다."
  - question: "Penalty Duration에 대한 설명으로 옳은 것은?"
    options: ["Processor 전체가 쉬는 시간", "Processor가 벌점을 준(penalize) FlowFile이 큐에서 다시 처리되기 전까지 기다리는 시간", "Bulletin을 보관하는 시간", "큐의 FlowFile이 삭제되는 시간"]
    answer: 1
    explanation: "Penalty는 FlowFile 단위입니다. 실패한 FlowFile만 잠시 뒤로 미루고 다른 FlowFile은 계속 처리합니다. Processor 전체가 쉬는 것은 Yield입니다."
  - question: "Relationships 탭에서 retry를 체크했을 때 일어나는 일은?"
    options: ["FlowFile이 즉시 삭제된다", "같은 Processor가 그 FlowFile을 정해진 횟수만큼 다시 처리하고, 그래도 실패하면 원래 Relationship으로 보낸다", "NiFi가 재시작된다", "다음 Processor가 retry 큐를 만든다"]
    answer: 1
    explanation: "Number of Retry Attempts 만큼 재시도하고(대기 방식은 Penalize 또는 Yield), 모두 실패하면 해당 Relationship(연결 또는 terminate)으로 갑니다."
  - question: "큐에 쌓인 FlowFile의 속성과 내용을 확인하려면?"
    options: ["Connection 오른쪽 클릭 → List Queue", "Processor 오른쪽 클릭 → Delete", "전역 메뉴 → About", "Comments 탭"]
    answer: 0
    explanation: "List Queue에서 FlowFile을 골라 Attributes·Details 탭과 View(Content 보기)를 엽니다. 비우려면 Empty Queue를 씁니다."
  - question: "Disabled 상태의 Processor에 대한 설명으로 옳은 것은?"
    options: ["설정을 바꿀 수 없다", "Start할 수 없고 검증도 하지 않는다. 다시 쓰려면 Enable해야 한다", "자동으로 1분 뒤 시작된다", "큐가 자동으로 비워진다"]
    answer: 1
    explanation: "Disable은 '당분간 쓰지 않음' 표시입니다. 실수로 시작되지 않고 검증 경고도 줄어듭니다. Enable하면 Stopped 상태로 돌아옵니다."
---

## 핵심 개념

NiFi의 모든 작업은 웹 화면에서 이루어집니다. 이 단계에서는 화면을 네 구역으로 나눠 익히고, 앞으로 가장 많이 열게 될 **Processor 설정 창**의 다섯 탭을 항목 하나하나 살펴봅니다. NiFi 2.x는 새 웹 프런트엔드를 쓰므로 1.x 시절 자료의 화면과 메뉴 위치가 조금 다를 수 있습니다.

![Processor 설정 창의 다섯 탭](/diagrams/step03-web-ui.svg)
*그림 3-1. Processor 설정 창의 다섯 탭: 이름·벌점(Settings) → 언제(Scheduling) → 무엇을(Properties) → 결과를 어디로(Relationships) → 메모(Comments)*

그림 3-1의 설정 창은 이 단계 4절에서 탭별로 자세히 봅니다. 먼저 로그인 직후 보이는 화면부터 구역별로 살펴봅니다.

![NiFi 웹 화면 지도](/diagrams/nifi-ui.svg)
*그림 3-2. 화면의 네 구역: 위 도구막대, 왼쪽 팔레트, 가운데 캔버스, 설정 창*

### 1) 위쪽: 도구막대·검색·전역 메뉴

도구막대의 아이콘을 **캔버스로 끌어 놓으면** 컴포넌트가 만들어집니다.

| 아이콘 | 만드는 것 | 비고 |
|---|---|---|
| Processor | 일하는 상자 | 놓으면 Add Processor 검색 창이 열림 |
| Input Port / Output Port | Process Group의 입구·출구 | 루트 캔버스의 포트는 Site-to-Site 수신용 |
| Process Group | 하위 캔버스(폴더) | 더블클릭으로 들어가고, 아래 경로 표시(breadcrumb)로 나옴 |
| Remote Process Group | 다른 NiFi로 Site-to-Site 전송 | 12강 |
| Funnel | 여러 Connection을 하나로 모음 | |
| Label | 캔버스 메모 | 흐름 설명을 남기는 습관을 들이세요 |

오른쪽 위에는 **검색칸**(컴포넌트 이름·ID·속성 값으로 찾기)과 **전역 메뉴(☰)**가 있습니다.

| 전역 메뉴 항목 | 용도 |
|---|---|
| Summary | 모든 Processor·Connection·Process Group의 처리량·큐 통계 표 |
| Counters | Processor가 올린 카운터 값 |
| Bulletin Board | 전체 경고·오류 게시판 |
| Data Provenance | FlowFile 이벤트 검색과 계보(10강) |
| Controller Settings | 전역 설정, Reporting Task, Registry Client, 관리 Controller Service |
| Parameter Contexts | 환경별 값 묶음(11강) |
| Flow Configuration History | 누가 언제 무엇을 바꿨는지 변경 이력 |
| Node Status History | JVM 힙·스레드·저장소 사용량 추이 |
| Help / About | 컴포넌트 문서와 버전 정보 |

### 2) 왼쪽: Navigate·Operate 팔레트

- **Navigate**: 확대·축소, 화면 맞춤, 전체 축소 지도(birdseye). 흐름이 커지면 지도로 이동합니다.
- **Operate**: 선택한 컴포넌트에 대한 버튼 모음입니다. 설정(톱니), Enable, Disable, Start, Stop, 복사·붙여넣기, 그룹으로 묶기, 색 바꾸기, 삭제. 아무것도 선택하지 않으면 **현재 Process Group 전체**에 적용됩니다.

같은 기능 대부분은 컴포넌트를 **오른쪽 클릭**한 메뉴에도 있습니다. Processor 메뉴에는 Configure, Start/Stop, **Run Once**(딱 한 번만 실행), View data provenance, View status history, Disable, Delete 등이 있습니다.

### 3) 아래: 상태 표시줄과 상태 아이콘

캔버스 위쪽 띠의 **상태 표시줄**은 현재 Process Group 기준 숫자입니다: 활성 스레드 수, 전체 큐 개수/크기, Remote Process Group 전송 상태, Running/Stopped/Invalid/Disabled 컴포넌트 수, 버전 관리 상태(11강), 마지막 갱신 시각.

| 아이콘 | 상태 | 의미 |
|---|---|---|
| 초록 ▶ | Running | 스케줄에 따라 실행 중 |
| 빨강 ■ | Stopped | 멈춤. 설정 변경 가능 |
| 노랑 ⚠ | Invalid | 필수 속성 누락, 연결 안 된 Relationship 등. 마우스를 올리면 이유가 보임 |
| 번개에 빗금 | Disabled | 쓰지 않음 표시. Start 불가, Enable 해야 다시 Stopped |
| 빙글 도는 표시 | Validating | 설정 검증 중 |
| 오른쪽 위 빨간 사각형 | Bulletin | 최근 5분 안에 경고·오류가 있었음. 마우스를 올리면 문구 표시 |

### 4) Processor 설정 창: 다섯 탭 (그림 3-1)

Processor를 더블클릭(또는 오른쪽 클릭 → Configure)하면 열립니다. **Apply를 눌러야 저장**되며, 대부분의 항목은 Processor가 **멈춘 상태**에서만 바꿀 수 있습니다.

**Settings**

| 항목 | 기본값 | 설명 |
|---|---|---|
| Name | Processor 종류 이름 | `orders 조회`처럼 하는 일을 적습니다. 검색·Provenance에서 이 이름이 보입니다 |
| Id / Type / Bundle | (읽기 전용) | 고유 ID, 클래스 이름, 소속 NAR와 버전 |
| Penalty Duration | `30 sec` | Processor가 **FlowFile에 벌점을 주면** 그 FlowFile은 이 시간 동안 큐에서 꺼내지지 않습니다. 다른 FlowFile은 계속 처리됩니다 |
| Yield Duration | `1 sec` | 외부 시스템이 응답하지 않는 등 **Processor 자체가 일을 못 할 때** 이 시간만큼 쉽니다 |
| Bulletin Level | `WARN` | 이 수준 이상의 로그를 Bulletin으로 화면에 띄움(DEBUG, INFO, WARN, ERROR, NONE) |

**Scheduling**

| 항목 | 기본값 | 설명 |
|---|---|---|
| Scheduling Strategy | Timer driven | **Timer driven**: Run Schedule 간격마다 실행. **CRON driven**: Quartz CRON 식의 시각에 실행 |
| Concurrent Tasks | `1` | 동시에 이 Processor를 실행하는 스레드 수. 늘리면 빨라지지만 순서가 섞이고 DB 연결 등 자원을 더 씀 |
| Run Schedule | `0 sec` | Timer driven의 실행 간격. 0이면 일이 있는 한 쉬지 않고 실행(일이 없으면 Yield). CRON driven이면 여기에 CRON 식 입력 |
| Execution | All nodes | 클러스터에서 모든 노드 또는 **Primary node**만 실행. 원본 DB 조회·목록 조회는 Primary node만 권장(12강) |
| Run Duration | `0ms` | 한 번 스케줄될 때 연속으로 일하는 시간. 길게 하면 처리량↑, 지연↑(0ms는 지연 최소) |

CRON driven은 **Quartz 형식(초 분 시 일 월 요일 [연도])**입니다. 리눅스 crontab(분부터 시작하는 5칸)과 다르니 주의하세요.

```text
# 실습 파일: labs/step03/cron-examples.txt
# NiFi CRON driven = Quartz 형식: 초 분 시 일 월 요일 [연도]
# 일(day-of-month)과 요일(day-of-week) 중 하나는 반드시 ? 로 비운다
0/10 * * * * ?        10초마다 (0, 10, 20 ... 초)
0 0/5 * * * ?         5분마다
0 0 * * * ?           매시 정각
0 0 2 * * ?           매일 02:00
0 30 9 ? * MON-FRI    평일 09:30
0 0 9-18 ? * MON-FRI  평일 09~18시 매시 정각
0 0 0 1 * ?           매월 1일 00:00
0 0 6 L * ?           매월 마지막 날 06:00
```

**Properties**

Processor가 **실제로 할 일**을 정합니다. 화면 규칙을 알아 두면 문서를 덜 뒤져도 됩니다.

- **굵은 글씨 속성 = 필수**입니다. 비어 있으면 Invalid가 됩니다.
- 속성 이름 옆 **(i) 아이콘**에 설명, 기본값, 허용 값, **Expression Language 지원 여부와 범위**(예: FlowFile 속성까지 쓸 수 있는지)가 나옵니다. EL은 4강에서 다룹니다.
- **민감(sensitive) 속성**(Password 등)은 입력 후 `Sensitive value set`으로만 보이고 다시 읽을 수 없습니다. 운영에서는 Parameter로 분리합니다(11강).
- 값 칸에는 `No value set`(미설정)과 `Empty string set`(빈 문자열)이 구분되어 표시됩니다.
- 오른쪽 위 **+** 버튼으로 **동적 속성(dynamic property)**을 추가할 수 있는 Processor가 있습니다(UpdateAttribute, RouteOnAttribute, QueryRecord 등).
- 일부 Processor·Controller Service는 **검증(Verify)** 버튼으로 현재 값으로 실제 접속·파싱이 되는지 미리 시험할 수 있습니다.

**Relationships**

| 체크 | 동작 |
|---|---|
| terminate | 이 Relationship으로 가는 FlowFile을 **버림**(auto-terminate). 연결이 필요 없을 때 |
| retry | 이 Relationship으로 가게 된 FlowFile을 **같은 Processor가 다시 처리**. 아래 값이 함께 나타남 |
| (둘 다 없음) | 캔버스에서 다른 컴포넌트로 **반드시 연결**해야 함 |

| retry 설정 | 기본값 | 설명 |
|---|---|---|
| Number of Retry Attempts | `10` | 재시도 횟수. 모두 실패하면 원래 Relationship(연결 또는 terminate)으로 보냄 |
| Retry Back Off Policy | Penalize | **Penalize**: 그 FlowFile만 벌점 후 재시도(다른 FlowFile은 계속). **Yield**: Processor 전체가 쉼(순서 보장이 필요할 때) |
| Retry Maximum Back Off Period | `10 mins` | 재시도할수록 대기 시간이 늘어날 때의 상한 |

**Comments**: 담당자, 원본 시스템, 장애 시 연락처, 변경 이유 같은 메모를 적습니다. 캔버스에서 Processor에 마우스를 올리면 보입니다.

### 큐 다루기와 Bulletin

- Connection 오른쪽 클릭 → **List Queue**: 큐의 앞쪽 FlowFile 목록(최대 100개). 각 행에서 속성·내용을 보고, 내용을 내려받을 수 있습니다.
- Connection 오른쪽 클릭 → **Empty Queue**: 큐를 비웁니다. **되돌릴 수 없습니다.** 비운 기록은 Provenance에 DROP 이벤트로 남습니다.
- **Bulletin**: Processor 오른쪽 위 빨간 사각형에 마우스를 올리거나, 전역 메뉴 → Bulletin Board에서 전체를 봅니다. Bulletin은 최근 5분만 보이므로 오래된 오류는 `nifi-app.log`를 봅니다.

## 비유로 이해하기

Processor 설정 창은 **공장 기계의 조작 패널**과 같습니다.

- **Settings**는 기계에 붙은 **명판과 안전 규칙**입니다. 이름표를 달고, 불량품(Penalty)은 옆 선반에 30초 두고, 원료가 없으면(Yield) 1초 쉬며, 어느 정도 이상의 이상만 경광등(Bulletin)을 켭니다.
- **Scheduling**은 **가동 시간표**입니다. "5초마다 한 번"(Timer) 또는 "매일 새벽 2시"(CRON), 작업자 몇 명이 동시에 붙을지(Concurrent Tasks).
- **Properties**는 **작업 지시서**입니다. 무엇을 어떤 규격으로 만들지 적습니다. 굵은 칸은 비우면 기계가 켜지지 않습니다.
- **Relationships**는 **출구 컨베이어**입니다. 쓰지 않는 출구는 폐기함(terminate), 다시 넣어 볼 출구는 재투입(retry)으로 표시합니다.
- **Comments**는 기계 옆 **인수인계 메모**입니다.

## 실습

1강에서 만든 GenerateFlowFile → LogAttribute 흐름을 이어서 씁니다.

### 1단계: Process Group으로 정리하기

1. 두 Processor와 Connection을 드래그로 모두 선택합니다(Shift+드래그).
2. 오른쪽 클릭 → **Group**을 누르고 이름 `03-web-ui`를 입력합니다.
3. 생긴 Process Group을 더블클릭해 안으로 들어가고, 아래쪽 경로 표시(`NiFi Flow » 03-web-ui`)를 확인합니다.
4. 도구막대의 **Label**을 끌어 놓고 "3강 실습: 스케줄·재시도·Bulletin"이라고 적습니다.

### 2단계: CRON driven으로 바꾸기

GenerateFlowFile을 멈춘 상태에서 설정 창을 엽니다.

| 탭 | 항목 | 값 | 설명 |
|---|---|---|---|
| Settings | Name | `10초마다 생성` | 하는 일을 이름으로 |
| Scheduling | Scheduling Strategy | `CRON driven` | |
| Scheduling | Run Schedule | `0/10 * * * * ?` | 매분 0·10·20·30·40·50초 |
| Properties | Custom Text | `order-${now():format('HHmmss')}` | 실행 시각이 들어간 내용 (EL 미리보기) |

Start 후 Connection을 오른쪽 클릭 → **List Queue**로 FlowFile이 10초 간격으로 들어온 것(Queued Duration 차이)을 확인합니다. 하나를 열어 **View**로 내용(`order-102030` 형태)을 봅니다.

### 3단계: Bulletin 만들고 수준 바꾸기

1. LogAttribute 설정 → Properties → **Log Level**을 `warn`으로 바꾸고 Start 합니다.
2. 잠시 뒤 LogAttribute 오른쪽 위에 **빨간 Bulletin 표시**가 생깁니다. 마우스를 올려 문구를 봅니다. 전역 메뉴 → **Bulletin Board**에도 같은 내용이 있습니다.
3. LogAttribute를 멈추고 Settings → **Bulletin Level**을 `ERROR`로 바꾼 뒤 다시 Start 합니다. 이제 WARN 로그는 Bulletin으로 뜨지 않습니다.

### 4단계: failure와 retry 체험

읽기 전용으로 마운트된 드라이버 폴더에 파일을 쓰게 해서 일부러 실패를 만듭니다.

| Processor | 속성 | 값 | 설명 |
|---|---|---|---|
| PutFile | Directory | `/opt/nifi/nifi-current/drivers/out` | 읽기 전용(ro) 볼륨이라 쓰기 실패 |
| PutFile | Conflict Resolution Strategy | `replace` | 같은 이름 파일이 있으면 덮어씀 |
| PutFile | Create Missing Directories | `true` | |

1. PutFile을 추가하고 `10초마다 생성`의 success를 PutFile로도 연결합니다(같은 Relationship을 두 곳에 연결하면 FlowFile이 복제되어 양쪽으로 갑니다).
2. PutFile Relationships 탭: `success` → terminate, `failure` → **retry** 체크, Number of Retry Attempts `3`, 그리고 `failure`도 terminate 체크.
3. Start 후 PutFile의 Bulletin과 `nifi-app.log`를 확인합니다. 같은 FlowFile이 3번 재시도된 뒤 failure(terminate)로 버려집니다.

```bash
docker compose -f labs/step00/docker-compose.yml logs nifi --since 2m | grep PutFile | tail -n 3
```

```text
ERROR [Timer-Driven Process Thread-7] o.a.nifi.processors.standard.PutFile PutFile[id=...] Penalizing StandardFlowFileRecord[uuid=...] and transferring to failure due to ... Read-only file system
```

### 5단계: 큐 비우기, Run Once, Disable

1. LogAttribute를 Stop하고 큐가 쌓이면 Connection 오른쪽 클릭 → **Empty Queue** → 확인. 몇 개가 지워졌는지 메시지가 나옵니다.
2. LogAttribute 오른쪽 클릭 → **Run Once**: 큐에서 한 번만 처리하고 다시 Stopped로 돌아옵니다. 디버깅할 때 유용합니다.
3. PutFile 오른쪽 클릭 → **Disable**. 아이콘이 바뀌고 Start 메뉴가 사라집니다. 다시 쓰려면 **Enable**.
4. Process Group 밖으로 나와 Process Group을 오른쪽 클릭 → **Stop**으로 안의 모든 Processor를 멈춥니다.

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| CRON 식 입력 시 `Invalid cron expression` / `Support for specifying both a day-of-week AND a day-of-month parameter is not implemented` | 리눅스 5칸 형식을 넣었거나 일·요일 둘 다 지정 | Quartz 6~7칸 형식, 일·요일 중 하나는 `?` |
| 설정 창 항목이 회색이라 바꿀 수 없음 | Processor가 Running 상태 | Stop 후 수정, Apply |
| 설정을 바꿨는데 반영 안 됨 | Apply 없이 창을 닫음 | 다시 열어 Apply |
| `'Directory' is invalid because Directory is required` | 굵은(필수) 속성이 비어 있음 | 값 입력. (i) 아이콘에서 허용 값 확인 |
| 실패한 FlowFile이 조용히 사라짐 | failure를 terminate하고 retry도 없음 | failure는 연결해 기록하거나(10강) retry 설정 |
| Concurrent Tasks를 늘렸더니 DB 오류 증가 | 스레드 수가 연결 풀 크기(Max Total Connections)를 넘음 | 연결 풀 크기와 함께 조정(5강) |
| Empty Queue를 눌렀더니 데이터 복구 불가 | 큐 비우기는 되돌릴 수 없음 | 운영에서는 먼저 List Queue로 내용 확인, 필요하면 Provenance Replay(10강) |

> [!TIP]
> 흐름이 커지면 Processor 이름을 `[추출] orders`, `[적재] dw.orders`처럼 단계 접두어를 붙여 지으세요. Summary와 Provenance 검색에서 바로 찾을 수 있습니다.

## 정리

- 화면 = **도구막대(끌어 놓기) + 전역 메뉴(☰) + Navigate/Operate 팔레트 + 상태 표시줄**. 오른쪽 클릭 메뉴에 Start/Stop/Run Once/List Queue가 있습니다.
- Processor 설정 창: **Settings**(이름·Penalty 30 sec·Yield 1 sec·Bulletin Level WARN), **Scheduling**(Timer/CRON(Quartz)·Concurrent Tasks·Run Schedule·Run Duration), **Properties**(굵은 글씨 필수·EL·민감 값), **Relationships**(terminate·retry 횟수와 Back Off), **Comments**.
- 큐는 **List Queue**로 보고 **Empty Queue**로 비웁니다(되돌릴 수 없음). 오류는 **Bulletin**과 `nifi-app.log`로 봅니다.
- 다음 단계 [FlowFile 속성과 Expression Language](/learn/attributes-and-el)에서는 방금 쓴 `${now():format(...)}` 같은 식을 제대로 배웁니다.
