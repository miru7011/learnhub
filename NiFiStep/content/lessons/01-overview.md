---
step: 1
slug: overview
title: "NiFi가 데이터를 옮기는 방식"
subtitle: "FlowFile, Processor, Connection, 그리고 세 개의 저장소"
level: "초급"
duration: "60분"
objectives:
  - "Flow-Based Programming 관점에서 FlowFile(Content·Attributes), Processor, Relationship, Connection의 관계를 설명할 수 있다."
  - "Connection 큐의 Back Pressure(기본 10,000개 / 1 GB), Prioritizer, FlowFile Expiration이 언제 동작하는지 설명할 수 있다."
  - "FlowFile·Content·Provenance 저장소가 각각 무엇을 디스크에 남기는지 말하고, GenerateFlowFile → LogAttribute 흐름에서 큐를 열어 확인할 수 있다."
diagram: "step01-overview.svg"
diagramAlt: "GenerateFlowFile Processor가 FlowFile(Attributes와 Content 포인터)을 만들어 success Relationship으로 Connection 큐에 넣고, LogAttribute가 꺼내 처리한다. 아래에는 FlowFile Repository(속성·상태 WAL), Content Repository(바이트, Content Claim), Provenance Repository(이벤트 기록) 세 저장소가 있다."
diagramCaption: "그림 1-1. FlowFile은 Processor와 Connection 큐를 지나고, 세 저장소가 그 상태·내용·이력을 나눠 기록한다"
tags: ["flowfile", "processor", "connection", "back-pressure", "repository"]
seeFirst:
  - label: "가운데 FlowFile 카드"
    text: "데이터 한 건입니다. 위 칸은 이름표(Attributes), 아래 칸은 실제 바이트(Content)를 가리키는 포인터입니다."
  - label: "Processor와 Relationship"
    text: "상자가 일을 마치면 결과를 success·failure 같은 이름 붙은 출구(Relationship)로 내보냅니다."
  - label: "Connection 큐"
    text: "두 상자 사이의 대기열입니다. 1만 개 또는 1 GB가 차면 앞 상자를 잠시 멈추게 합니다(Back Pressure)."
  - label: "아래 세 저장소"
    text: "FlowFile Repository는 상태, Content Repository는 바이트, Provenance Repository는 지나온 기록을 디스크에 남깁니다."
quiz:
  - question: "FlowFile을 이루는 두 부분은?"
    options: ["Schema와 Record", "Content와 Attributes", "Processor와 Connection", "Header와 Footer"]
    answer: 1
    explanation: "Content는 실제 바이트이고 Attributes는 filename, uuid 같은 키-값 이름표입니다. 많은 Processor는 Content를 열지 않고 Attributes만으로 판단합니다."
  - question: "Connection의 Back Pressure 기본 한도는?"
    options: ["1,000개 / 100 MB", "10,000개 / 1 GB", "100,000개 / 10 GB", "한도 없음"]
    answer: 1
    explanation: "새 Connection의 기본값은 Back Pressure Object Threshold 10000, Size Threshold 1 GB입니다. nifi.properties에서 기본값을 바꿀 수 있습니다."
  - question: "Back Pressure가 걸렸을 때 일어나는 일은?"
    options: ["큐의 FlowFile이 삭제된다", "NiFi가 재시작된다", "큐에 넣는 쪽(앞) Processor가 더 이상 스케줄되지 않는다", "뒤 Processor가 멈춘다"]
    answer: 2
    explanation: "한도를 넘으면 그 Connection을 출력으로 쓰는 앞 Processor가 실행되지 않습니다. 데이터는 버려지지 않고, 뒤 Processor가 큐를 비우면 자동으로 다시 돕니다."
  - question: "'이 FlowFile이 언제 어느 Processor를 지났는가'를 보관하는 저장소는?"
    options: ["FlowFile Repository", "Content Repository", "Provenance Repository", "Database Repository"]
    answer: 2
    explanation: "Provenance Repository가 CREATE, ROUTE, SEND, DROP 같은 이벤트를 남깁니다. 10강에서 이 기록으로 데이터를 추적하고 재처리(Replay)합니다."
  - question: "여러 Processor가 함께 쓰는 DB 연결 풀이나 Record Reader 같은 공유 설정 컴포넌트는?"
    options: ["Funnel", "Controller Service", "Reporting Task", "Input Port"]
    answer: 1
    explanation: "Controller Service는 한 번 만들어 Enable하면 여러 Processor가 참조합니다. DBCPConnectionPool, CSVReader가 대표적입니다."
  - question: "NiFi와 Apache Airflow의 차이로 가장 알맞은 것은?"
    options: ["NiFi는 Python DAG로 작업 순서만 정하고 데이터는 옮기지 않는다", "Airflow는 큐와 Back Pressure로 데이터를 스트리밍한다", "NiFi는 데이터 자체를 흘려보내며 큐·계보를 관리하고, Airflow는 작업 실행 순서를 조율한다", "둘은 같은 제품이다"]
    answer: 2
    explanation: "Airflow는 작업(Task)의 실행 순서·스케줄을 조율하는 오케스트레이터이고, NiFi는 데이터 한 건 한 건을 실제로 받아 옮기는 데이터 흐름 엔진입니다."
---

## 핵심 개념

0강에서 띄운 NiFi는 아직 빈 캔버스입니다. 이 단계에서는 캔버스에 무엇을 놓게 되는지, 그 뒤에서 NiFi가 데이터를 어떻게 보관하는지를 먼저 이해합니다. 이후 모든 강의는 이 단계의 용어 위에서 진행됩니다.

![FlowFile이 Processor와 Connection을 지나고 세 저장소에 기록되는 구조](/diagrams/step01-overview.svg)
*그림 1-1. FlowFile은 Processor와 Connection 큐를 지나고, 세 저장소가 그 상태·내용·이력을 나눠 기록한다*

### Flow-Based Programming

Apache NiFi는 **Flow-Based Programming(FBP)** 방식의 데이터 흐름 도구입니다. 프로그램을 한 줄씩 순서대로 쓰는 대신, **"일을 하는 상자"를 놓고 "데이터가 흐르는 선"으로 잇습니다.** 상자는 서로를 모르고, 선(큐)을 통해 데이터만 주고받습니다. 그래서 상자 하나를 바꾸거나 멈춰도 나머지는 그대로입니다.

| FBP 용어 | NiFi 이름 | 설명 |
|---|---|---|
| Information Packet | **FlowFile** | 흐르는 데이터 한 건 |
| Black Box | **Processor** | FlowFile에 일을 하는 상자 (300개 이상 내장) |
| Bounded Buffer | **Connection** | 상자 사이의 크기 제한이 있는 큐 |
| Port | **Relationship** / Input·Output Port | 상자의 출구 / 그룹의 입출구 |
| Subnet | **Process Group** | 상자 묶음(폴더) |
| Scheduler | **Flow Controller** | 어떤 상자를 언제 몇 개 스레드로 돌릴지 결정 |

### FlowFile: Content와 Attributes

FlowFile은 두 부분으로 나뉩니다.

- **Content**: 실제 데이터 바이트입니다. CSV 파일 전체, JSON 응답 본문, DB 조회 결과(Avro) 등. 크기는 0바이트부터 수 GB까지 가능합니다.
- **Attributes**: 문자열 키-값 이름표입니다. 모든 FlowFile은 `uuid`, `filename`, `path`를 기본으로 가지며, Processor가 `mime.type`, `http.status.code`, `executesql.row.count` 같은 속성을 덧붙입니다.

Attributes는 메모리에 올려 빠르게 읽고, Content는 필요할 때만 디스크에서 엽니다. 그래서 "파일 이름이 `orders_`로 시작하면 A로 보낸다" 같은 판단은 Content를 열지 않고 Attributes만으로 아주 빠르게 할 수 있습니다(4강).

### Processor와 Relationship

**Processor**는 FlowFile을 만들거나(GenerateFlowFile, GetFile, QueryDatabaseTableRecord), 바꾸거나(UpdateAttribute, ConvertRecord), 내보냅니다(PutFile, PutDatabaseRecord). 일을 마친 Processor는 FlowFile을 이름 붙은 출구인 **Relationship**으로 보냅니다.

| 흔한 Relationship | 의미 |
|---|---|
| `success` | 정상 처리 |
| `failure` | 처리 실패 (형식 오류, 연결 실패 등) |
| `original` | 변환 전 원본 (변환 결과와 별도로 내보낼 때) |
| `retry` | 잠시 뒤 다시 시도하면 될 수도 있는 실패 (PutDatabaseRecord 등) |
| `matched` / `unmatched` | 조건 일치 여부 (RouteOnAttribute 등) |

**모든 Relationship은 어딘가로 연결되거나, 자동 종료(auto-terminate)되어야 합니다.** 그렇지 않으면 Processor가 Invalid(노란 경고) 상태가 되어 시작되지 않습니다.

### Connection: 큐, Back Pressure, Prioritizer, Expiration

![Connection 큐의 Back Pressure와 Prioritizer 동작](/diagrams/queue-backpressure.svg)
*그림 1-2. 큐가 한도(10,000개 또는 1 GB)를 넘으면 앞 Processor가 멈추고, Prioritizer가 꺼내는 순서를 정한다*

**Connection**은 한 Processor의 Relationship과 다음 컴포넌트를 잇는 **큐**입니다. Connection 설정 창의 주요 항목은 다음과 같습니다.

| 설정 | 기본값 | 의미 |
|---|---|---|
| Back Pressure Object Threshold | `10000` | 큐에 FlowFile이 이 개수 이상이면 앞 Processor를 멈춤 |
| Size Threshold | `1 GB` | 큐의 Content 총량이 이 크기 이상이면 앞 Processor를 멈춤 |
| FlowFile Expiration | `0 sec` (만료 없음) | 큐에 이 시간보다 오래 머문 FlowFile을 버림 |
| Prioritizers | 없음 | 큐에서 꺼낼 순서 규칙 |
| Load Balance Strategy | Do not load balance | 클러스터에서 노드 간 분배 방식(12강) |

- **Back Pressure**는 "뒤가 느린데 앞이 계속 넣어서 디스크가 가득 차는" 사고를 막는 안전장치입니다. 둘 중 하나라도 넘으면 큐 막대가 빨갛게 바뀌고, 앞 Processor는 큐가 줄어들 때까지 실행되지 않습니다. **데이터는 버려지지 않습니다.**
- **Prioritizer**는 큐 순서를 정합니다. `FirstInFirstOutPrioritizer`(먼저 들어온 것 먼저), `OldestFlowFileFirstPrioritizer`(흐름에 처음 들어온 시각이 오래된 것 먼저), `NewestFlowFileFirstPrioritizer`(최신 먼저), `PriorityAttributePrioritizer`(`priority` 속성 값 순)가 있습니다.
- **FlowFile Expiration**은 "10분 지난 시세 데이터는 의미 없다" 같은 경우에만 씁니다. 실수로 켜면 데이터가 **조용히 사라지므로** 주의하세요.

> [!NOTE]
> 큐에 FlowFile이 아주 많이 쌓이면(기본 20,000개 초과) NiFi는 일부 FlowFile 정보를 메모리에서 디스크로 내리는 **스왑(swap)**을 합니다. 그래서 큐가 커도 메모리가 바로 터지지는 않지만, 처리 속도는 떨어집니다.

### 그 밖의 캔버스 컴포넌트

| 컴포넌트 | 하는 일 | 처음 쓰는 강의 |
|---|---|---|
| **Process Group** | 여러 컴포넌트를 묶는 폴더. 자기만의 Controller Service·Parameter Context를 가짐 | 3강, 11강 |
| **Input / Output Port** | Process Group 안팎으로 FlowFile을 주고받는 입구·출구 | 10강 |
| **Funnel** | 여러 Connection을 하나로 모으는 깔때기. 실패 경로를 한곳에 모을 때 유용 | 10강 |
| **Controller Service** | 여러 Processor가 공유하는 설정·자원(DB 연결 풀, Record Reader/Writer, SSL Context) | 5·6강 |
| **Reporting Task** | 흐름 바깥에서 주기적으로 통계·상태를 외부로 보고(예: Prometheus 지표) | 12강 |
| **Label** | 캔버스에 붙이는 메모 | 3강 |

### 세 개의 저장소

![NiFi 아키텍처: 저장소와 Processor](/diagrams/nifi-architecture.svg)
*그림 1-3. FlowFile이 Processor와 Connection을 지날 때 세 저장소가 각각 무엇을 기록하는지 다시 보기*

| 저장소 | 기본 폴더 | 무엇을 저장 | 특징 |
|---|---|---|---|
| **FlowFile Repository** | `flowfile_repository` | 살아 있는 FlowFile의 Attributes와 "Content가 어디 있는지" 포인터, 어느 큐에 있는지 | **Write-Ahead Log(WAL)**. 변경을 먼저 로그에 쓰고 반영하므로 정전 뒤에도 마지막 상태로 복구 |
| **Content Repository** | `content_repository` | 실제 바이트 | **Content Claim** 단위. 여러 작은 FlowFile을 한 파일에 이어 쓰고 (파일, 오프셋, 길이)로 가리킴. 한 번 쓴 내용은 바꾸지 않음(copy-on-write) |
| **Provenance Repository** | `provenance_repository` | 이벤트 기록(CREATE, RECEIVE, ROUTE, ATTRIBUTES_MODIFIED, CONTENT_MODIFIED, SEND, DROP 등) | 보관 기간·용량 한도(nifi.properties)를 넘으면 오래된 것부터 삭제 |

FlowFile을 "복제"해도 Content는 복사하지 않고 같은 Content Claim을 함께 가리킵니다. Content를 바꾸는 Processor만 새 Claim을 씁니다. 이 구조 덕분에 NiFi는 큰 파일을 여러 갈래로 보내도 디스크를 아낍니다.

### NiFi는 무엇이고, 무엇이 아닌가

| 도구 | 주 용도 | 정의 방식 | 데이터를 직접 옮기나 | NiFi와 함께 쓰는 예 |
|---|---|---|---|---|
| **Apache NiFi** | 시스템 간 데이터 수집·라우팅·가벼운 변환 | 웹 캔버스(GUI) | 예 (큐·Back Pressure·계보) | — |
| **Apache Airflow** | 작업(Task) 실행 순서·스케줄 조율 | Python DAG | 보통 아니오 (다른 도구를 호출) | Airflow가 NiFi REST API로 흐름 시작 |
| **Kafka Connect** | Kafka 토픽과 외부 시스템 사이 연결 | 커넥터 설정(JSON) | 예 (Kafka 중심) | NiFi가 수집 → Kafka → Connect가 싱크 |
| **Apache Spark** | 대용량 분산 계산(조인·집계·ML) | 코드(Scala/Python/SQL) | 계산 대상 데이터를 읽고 씀 | NiFi가 원본을 모아 두면 Spark가 대량 집계 |

NiFi는 **"여러 곳에서 받아, 모양을 맞추고, 여러 곳으로 안전하게 보내는 일"**에 강합니다. 수십억 행을 조인하는 무거운 계산은 Spark나 DB에 맡기는 것이 좋습니다.

## 비유로 이해하기

NiFi를 **택배 물류 센터**로 생각해 봅시다.

- **FlowFile = 택배 상자**. 상자 안의 물건이 **Content**, 상자에 붙은 송장이 **Attributes**입니다. 분류 직원은 상자를 뜯지 않고 송장만 보고 어느 레인으로 보낼지 정합니다.
- **Processor = 작업대**. 포장, 분류, 검수, 상차 같은 한 가지 일만 합니다.
- **Relationship = 작업대의 출구 레인**. "정상" 레인과 "파손" 레인이 따로 있습니다.
- **Connection = 컨베이어 벨트**. 벨트에 상자가 너무 많이 쌓이면(Back Pressure) 앞 작업대에 "잠깐 멈춰요" 신호가 갑니다. 상자를 버리지는 않습니다.
- **FlowFile Repository = 센터의 위치 장부**, **Content Repository = 실제 창고 선반**, **Provenance Repository = CCTV 녹화본**입니다. 정전이 나도 장부(WAL)를 보고 모든 상자의 위치를 되찾고, 문제가 생기면 녹화본으로 상자가 지나온 길을 되돌려 봅니다.

## 실습

0강 환경(https://localhost:8443/nifi)에 로그인한 상태에서 시작합니다. 화면의 세부 메뉴는 3강에서 자세히 다루므로, 여기서는 따라 하기만 하세요.

### 1단계: GenerateFlowFile 놓기

1. 위쪽 도구막대 맨 왼쪽의 **Processor 아이콘**을 캔버스로 끌어 놓습니다.
2. **Add Processor** 창 검색칸에 `GenerateFlowFile`을 입력하고 선택한 뒤 **Add**를 누릅니다.
3. 생긴 상자를 더블클릭해 설정 창을 열고 아래 값을 넣은 뒤 **Apply**를 누릅니다.

| 탭 | 속성 | 값 | 설명 |
|---|---|---|---|
| Scheduling | Run Schedule | `5 sec` | 5초마다 한 번 실행 (기본 0 sec는 쉬지 않고 실행) |
| Properties | Custom Text | `hello nifi` | 만들 FlowFile의 Content |
| Properties | Batch Size | `1` | 한 번 실행에 만들 FlowFile 수 |

### 2단계: LogAttribute 놓고 연결하기

1. 같은 방법으로 `LogAttribute`를 추가합니다.
2. GenerateFlowFile 상자에 마우스를 올리면 가운데에 나타나는 **화살표 아이콘**을 LogAttribute 상자까지 끌어 놓습니다.
3. **Create Connection** 창에서 Relationship `success`에 체크하고 **Add**를 누릅니다.
4. LogAttribute를 더블클릭 → **Relationships** 탭에서 `success`의 **terminate**에 체크 → Apply. (나가는 곳이 없으므로 자동 종료)

### 3단계: 큐에 쌓아 보고 열어 보기

1. GenerateFlowFile만 선택하고 마우스 오른쪽 메뉴 **Start**를 누릅니다. LogAttribute는 멈춘 상태로 둡니다.
2. 30초쯤 기다리면 Connection 라벨에 `Queued 6 (60 bytes)`처럼 개수가 늘어납니다.
3. Connection을 오른쪽 클릭 → **List Queue**를 누르면 FlowFile 목록이 나옵니다.
4. 한 행 왼쪽의 정보(i) 아이콘을 누르면 **FlowFile 상세 창**이 열립니다. **Attributes** 탭에서 `filename`, `path`, `uuid`를, **Details** 탭에서 크기와 큐 진입 시각을 봅니다. **View** 버튼으로 Content(`hello nifi`)를 봅니다.

```text
Attributes
  filename   5c2f1d1e-8a3b-4b8e-9d55-1f0c6a7e3b21
  path       ./
  uuid       5c2f1d1e-8a3b-4b8e-9d55-1f0c6a7e3b21
Details
  File Size  10 bytes
  Queue Position  1
```

### 4단계: REST API로 큐 상태 보기 (선택)

화면의 상태 표시줄 숫자는 NiFi REST API에서 옵니다. 같은 값을 터미널에서 확인해 봅니다.

```bash
# 실습 파일: labs/step01/flow-status.sh
# NiFi REST API로 전체 흐름 상태(큐에 쌓인 개수, 실행 중 Processor 수)를 확인한다.
# 사용: bash labs/step01/flow-status.sh   (0강 Compose 환경 기준)
set -euo pipefail
NIFI=https://localhost:8443/nifi-api

# 1) 단일 사용자 계정으로 접근 토큰(JWT) 발급 (-k: 자체 서명 인증서 허용, 실습 전용)
TOKEN=$(curl -sk -X POST "$NIFI/access/token" \
  --data-urlencode 'username=admin' \
  --data-urlencode 'password=nifiStep2026!')

# 2) 루트 흐름 상태 조회
curl -sk -H "Authorization: Bearer $TOKEN" "$NIFI/flow/status"
echo
```

```text
{"controllerStatus":{"activeThreadCount":0,"terminatedThreadCount":0,"queued":"6 / 60 bytes","flowFilesQueued":6,"bytesQueued":60,"runningCount":1,"stoppedCount":1,"invalidCount":0,"disabledCount":0, ...}}
```

### 5단계: 소비하고 로그 확인

1. LogAttribute도 **Start** 합니다. 큐가 0으로 줄어듭니다.
2. LogAttribute는 속성을 `nifi-app.log`에 씁니다. Compose 환경에서는 컨테이너 로그로 볼 수 있습니다.

```bash
docker compose -f labs/step00/docker-compose.yml logs nifi | grep -A 14 "Standard FlowFile Attributes" | tail -n 15
```

```text
Standard FlowFile Attributes
Key: 'entryDate'
	Value: 'Thu Dec 04 10:21:05 KST 2026'
Key: 'lineageStartDate'
	Value: 'Thu Dec 04 10:21:05 KST 2026'
Key: 'fileSize'
	Value: '10'
FlowFile Attribute Map Content
Key: 'filename'
	Value: '5c2f1d1e-8a3b-4b8e-9d55-1f0c6a7e3b21'
Key: 'path'
	Value: './'
Key: 'uuid'
	Value: '5c2f1d1e-8a3b-4b8e-9d55-1f0c6a7e3b21'
```

3. 두 Processor를 모두 **Stop** 합니다. 흐름은 지우지 말고 3강에서 다시 씁니다.

> [!TIP]
> Back Pressure를 눈으로 보고 싶다면 Connection을 더블클릭해 **Back Pressure Object Threshold**를 `5`로 바꾸고, LogAttribute를 멈춘 채 GenerateFlowFile만 돌려 보세요. 5개가 쌓이면 큐가 빨개지고 GenerateFlowFile이 더 이상 FlowFile을 만들지 않습니다. 확인 후 `10000`으로 되돌립니다.

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| Processor에 노란 경고 아이콘, Start가 회색 | `'Relationship success' is invalid because Relationship 'success' is not connected to any component and is not auto-terminated` | 그 Relationship을 다음 컴포넌트에 연결하거나 Relationships 탭에서 terminate 체크 |
| 큐가 빨갛고 앞 Processor가 아무 일도 안 함 | Back Pressure. 뒤 Processor가 멈췄거나 느림 | 뒤 Processor 상태 확인 → 원인 해결. 한도부터 올리지 말 것 |
| 데이터가 어디론가 사라짐 | Connection의 FlowFile Expiration이 켜져 있음, 또는 failure를 auto-terminate | Connection 설정에서 Expiration `0 sec` 확인, failure는 10강처럼 별도 경로로 |
| GenerateFlowFile이 순식간에 수만 개 생성 | Run Schedule이 기본값 `0 sec` | 실습에서는 `5 sec` 이상으로 설정 |
| `flow-status.sh`가 빈 토큰으로 401 | 비밀번호 오타 또는 NiFi 기동 전 | 0강 계정 확인, 로그에 started 문구가 나온 뒤 실행 |

## 정리

- **FlowFile = Content(바이트) + Attributes(이름표)**. Processor는 FlowFile을 처리해 **Relationship**으로 내보내고, **Connection 큐**가 다음 상자까지 실어 나릅니다.
- Connection은 **Back Pressure(10,000개 / 1 GB)**로 앞 단계를 멈춰 시스템을 보호하며, Prioritizer와 Expiration으로 순서와 수명을 정합니다.
- **FlowFile Repository(WAL)**, **Content Repository(Content Claim)**, **Provenance Repository(이벤트)**가 상태·바이트·이력을 나눠 보관합니다.
- 다음 단계 [설치하고 웹 화면에 로그인](/learn/install)에서는 Docker 없이 서버에 NiFi를 직접 설치하며 이 저장소들이 어디에 생기는지 확인합니다. 용어가 헷갈리면 [용어집](/guides/glossary)을 펼쳐 두세요.
