---
slug: glossary
title: "NiFi 용어집"
description: "강좌에 나오는 NiFi 2.x 핵심 용어 80여 개를 주제별 한 줄 정의와 관련 강의 번호로 정리"
order: 2
---

용어는 주제별로 묶었습니다. 괄호 안의 숫자는 자세히 다루는 강의 번호입니다. 화면에 영어로 보이는 이름은 영어 그대로 두었습니다.

## 기본 구성 요소

### Apache NiFi
데이터를 시스템 사이에서 옮기고 바꾸는 흐름(dataflow)을 웹 화면에서 끌어다 놓기로 만들고 실행하는 오픈소스 도구. 미국 NSA에서 시작해 Apache 재단 프로젝트가 되었다. 이 강좌는 2.x 기준이다. (1강)

### 데이터 흐름 (Dataflow)
원본에서 데이터를 받아 바꾸고 목적지로 보내는 일련의 단계. NiFi에서는 Processor와 Connection으로 그린 그래프다. (1강)

### FlowFile
NiFi 안을 흐르는 데이터 한 단위. **속성(attributes)** 과 **내용(content)** 두 부분으로 이루어진다. 파일 하나, DB 조회 결과 묶음, HTTP 응답 하나가 각각 FlowFile이 될 수 있다. (1강)

### 속성 (Attribute)
FlowFile에 붙은 키-값 메타데이터. `filename`, `uuid`, `path`, `mime.type`처럼 기본 속성과 Processor가 덧붙인 속성(`invokehttp.status.code` 등)이 있다. 라우팅·이름 짓기에 쓰인다. (4강)

### 내용 (Content)
FlowFile의 실제 바이트. 메모리가 아니라 Content Repository에 저장되고 FlowFile은 그 위치만 가리킨다. (1강)

### Processor
FlowFile을 만들고, 읽고, 바꾸고, 보내는 작업 상자. NiFi에는 수백 가지가 있다(예: QueryDatabaseTableRecord, InvokeHTTP, PutDatabaseRecord). (3강)

### Relationship (관계)
Processor가 처리 결과를 내보내는 출구 이름. `success`, `failure`, `retry`, `matched`처럼 Processor마다 다르다. 모든 관계는 연결하거나 종료(terminate)해야 Processor가 Valid가 된다. (3강, 10강)

### Connection (연결)
한 구성 요소의 관계를 다음 구성 요소로 잇는 선. 안에 **큐(Queue)** 가 있어 처리 속도 차이를 흡수한다. (3강)

### 큐 (Queue)
Connection 안에서 다음 Processor를 기다리는 FlowFile 목록. List Queue로 내용을 볼 수 있다. (3강)

### Process Group (PG)
Processor와 Connection을 묶은 그룹. 폴더처럼 흐름을 정리하고, 권한·Parameter Context·버전 관리의 단위가 된다. (3강, 11강)

### Input Port / Output Port
Process Group의 입구와 출구. 그룹 밖과 FlowFile을 주고받을 때 쓴다. 10강의 dead-letter 그룹이 Input Port로 여러 흐름의 실패를 받는다. (10강)

### Funnel
여러 Connection을 하나로 모으는 깔때기. 실습에서는 임시로 실패를 모아 두는 데 썼다. (7강)

### Label
캔버스에 붙이는 메모. 흐름 설명을 남긴다. (3강)

### Remote Process Group (RPG)
다른 NiFi 인스턴스로 Site-to-Site 프로토콜을 써서 FlowFile을 보내고 받는 구성 요소. 이 강좌의 실습에서는 쓰지 않는다.

### 캔버스 (Canvas)
Processor를 놓고 연결하는 웹 화면의 작업 공간. (3강)

### 전역 메뉴
NiFi 2.x 화면 오른쪽 위 ☰ 메뉴. Summary, Controller Settings, Parameter Contexts, Bulletin Board, Data Provenance, Flow Configuration History 등이 있다. (3강)

## 실행과 스케줄링

### Run Schedule
Processor를 얼마나 자주 실행할지. Timer driven이면 `30 sec`처럼, CRON driven이면 Quartz CRON 식으로 쓴다. (3강)

### Scheduling Strategy
Processor 실행 방식. 2.x는 Timer driven과 CRON driven을 쓴다. (3강)

### Concurrent Tasks
한 Processor를 동시에 실행할 스레드 수. 병목 Processor에만 조금씩 올린다. (12강)

### Run Duration
Processor가 한 번 실행될 때 일을 계속하는 시간. 길게 하면 여러 FlowFile을 묶어 처리해 처리량이 오르고 지연이 늘어난다. (12강)

### Execution (All nodes / Primary node)
클러스터에서 Processor를 모든 노드에서 실행할지, Primary Node에서만 실행할지. 목록·조회 Processor는 Primary node로 둔다. (7강, 12강)

### Maximum Timer Driven Thread Count
NiFi 전체가 Processor 실행에 쓰는 스레드 풀 크기. Controller Settings → General에 있다. 기본 10. (12강)

### Penalty (벌점)
실패한 FlowFile을 일정 시간 처리하지 않게 표시하는 것. Settings 탭의 Penalty Duration(기본 30 sec). (10강)

### Yield (양보)
Processor가 할 일이 없거나 외부 시스템 문제로 잠시 쉬는 것. Yield Duration(기본 1 sec). (10강)

### Back Pressure
Connection 큐가 임계값(기본 10000개 또는 1 GB)에 닿으면 앞 Processor의 실행 예약을 멈춰 흐름 속도를 맞추는 장치. 데이터를 버리지 않는다. (10강)

### FlowFile Expiration
Connection에 둔 FlowFile이 이 시간보다 오래되면 삭제(EXPIRE)한다. 기본 0(만료 없음). (10강)

### Prioritizer
큐에서 꺼내는 순서 규칙. FirstInFirstOut, NewestFlowFileFirst, OldestFlowFileFirst, PriorityAttribute. (10강)

### Load Balance Strategy
클러스터 노드 사이에 큐의 FlowFile을 나누는 방법. Do not load balance, Round robin, Partition by attribute, Single node. (12강)

### Auto-terminate (terminate)
관계를 연결하지 않고 그 관계로 나온 FlowFile을 처리 끝으로 버리는 설정. 실패 관계에는 함부로 쓰지 않는다. (10강)

### Run Once
Processor를 한 번만 실행하는 우클릭 메뉴. 실습에서 결과를 단계별로 볼 때 쓴다. (7강)

## Controller Service와 레코드

### Controller Service
여러 Processor가 함께 쓰는 공용 설정·자원. DB 연결 풀, Record Reader/Writer, SSL Context 등. Process Group 설정에서 만들고 Enable해야 쓸 수 있다. (5강)

### DBCPConnectionPool
JDBC 연결을 미리 만들어 두고 나눠 쓰는 Controller Service. URL, 드라이버 위치, 사용자, 비밀번호를 가진다. (5강)

### JDBC 드라이버
Java 프로그램이 특정 DB와 대화하는 라이브러리(jar). 실습은 `postgresql-42.7.4.jar`. (5강)

### 레코드 (Record)
필드 이름과 타입이 있는 한 행. NiFi는 FlowFile 하나에 여러 레코드를 담아 행 단위로 처리할 수 있다. (6강)

### Record Reader / Record Writer
FlowFile 내용을 레코드로 읽는 서비스(CSVReader, JsonTreeReader, AvroReader)와 레코드를 형식에 맞게 쓰는 서비스(JsonRecordSetWriter, AvroRecordSetWriter, CSVRecordSetWriter). (6강)

### 스키마 (Schema)
레코드의 필드 이름·타입 목록. 추론하거나, Avro 스키마 텍스트로 주거나, Schema Registry에서 이름으로 찾는다. (6강, 8강)

### Avro
스키마를 함께 담는 이진 데이터 형식. 타입(timestamp, decimal)이 보존되어 DB → DB 적재에 알맞다. (7강)

### Schema Access Strategy
Reader·Writer가 스키마를 얻는 방법. Infer Schema, Use 'Schema Text' Property, Use 'Schema Name' Property, Use Embedded Avro Schema, Use String Fields From Header 등. (6강)

### RecordPath
레코드 안의 필드를 가리키는 경로 문법. `/store`, `//sku`처럼 쓴다. UpdateRecord 등에서 사용한다. (6강)

### QueryRecord
FlowFile의 레코드를 `FLOWFILE` 표로 보고 SQL을 실행하는 Processor. 동적 속성 이름이 관계 이름이 된다. (6강, 8강)

## 속성 언어와 파라미터

### Expression Language (EL)
`${filename:toUpper()}`처럼 속성 값을 읽고 가공하는 NiFi의 식 문법. 속성 칸에 쓸 수 있는지 Processor 문서에 표시되어 있다. (4강)

### Parameter Context
환경마다 달라지는 값(`#{db.url}`)을 모아 둔 이름 있는 묶음. Process Group 하나에 하나를 연결한다. (11강)

### Sensitive Parameter
값이 화면·내보내기·버전에 나오지 않는 파라미터. 민감 속성(Password 등)은 민감 파라미터만 참조할 수 있다. (11강)

### Parameter Context 상속 (Inheritance)
다른 Parameter Context의 파라미터를 물려받는 기능. 직접 정의한 값이 우선한다. (11강)

### Parameter Provider
환경 변수·파일·외부 비밀 저장소에서 파라미터 값을 가져오는 구성 요소. (11강)

### Variable Registry (제거됨)
1.x의 `${변수}` 저장소. 2.0에서 제거되어 Parameter Context로 대체되었다. (11강)

## 저장소와 상태

### FlowFile Repository
FlowFile의 속성과 위치를 기록하는 쓰기 앞 로그(write-ahead log). 재시작해도 큐의 FlowFile이 복구되는 이유다. (1강, 12강)

### Content Repository
FlowFile 내용 바이트를 저장하는 곳. 디스크 I/O가 가장 많다. (1강, 12강)

### Provenance Repository
모든 FlowFile 사건(이벤트)을 기록하는 곳. 기본 보관 30일 또는 10 GB. (10강)

### 상태 (State)
Processor가 실행 사이에 기억하는 값. QueryDatabaseTableRecord의 최대값, ListFile의 마지막 수정 시각 등. View State로 보고 Clear State로 지운다. (7강, 8강)

### State Management (Local / Cluster)
상태를 노드 디스크(Local) 또는 ZooKeeper·Kubernetes(Cluster)에 저장하는 방식. `conf/state-management.xml`. (12강)

### flow.json.gz
캔버스 전체(흐름 정의)를 담은 파일. `conf/` 아래 있으며 백업의 핵심이다. 2.x는 JSON 형식만 쓴다. (12강)

## 관측

### Data Provenance
FlowFile이 언제 어디서 만들어지고 바뀌고 보내졌는지 검색하는 화면. (10강)

### Provenance 이벤트
CREATE, RECEIVE, FETCH, SEND, CONTENT_MODIFIED, ATTRIBUTES_MODIFIED, ROUTE, FORK, CLONE, JOIN, DROP, EXPIRE, REPLAY 등 FlowFile 사건 한 건. (10강)

### 계보 (Lineage)
한 FlowFile과 부모·자식 FlowFile의 관계를 그린 그래프. Show Lineage로 연다. (10강)

### Replay
Provenance 이벤트 시점의 내용을 해당 구성 요소 앞 큐에 다시 넣어 처리하는 기능. 내용이 저장소에 남아 있어야 한다. (10강)

### Bulletin
Processor 등이 WARN·ERROR를 남기면 구성 요소 오른쪽 위에 뜨는 알림. 약 5분 유지된다. (10강)

### Bulletin Board
모든 bulletin을 모아 보는 전역 메뉴 화면. (10강)

### Summary
모든 Processor·Connection·그룹의 처리량과 큐를 표로 보는 화면. 병목 찾기의 출발점. (12강)

### Status History
구성 요소별 처리량·처리 시간·큐를 시간 그래프로 보는 화면. (12강)

### Reporting Task
NiFi 상태·메트릭을 주기적으로 외부로 보내는 구성 요소. 2.x에서 PrometheusReportingTask는 제거되고 REST 엔드포인트로 대체되었다. (12강)

## 배포와 버전 관리

### Flow Definition
Process Group을 내려받은 JSON 파일. 다른 NiFi에 올려 같은 흐름을 만든다. 민감 값은 들어가지 않는다. (11강)

### Template (제거됨)
1.x의 흐름 복사용 XML. 2.0에서 제거되었다. (11강)

### Flow Registry Client
흐름 버전을 저장할 곳에 연결하는 클라이언트. NiFi Registry, GitHub, GitLab용이 있다. (11강)

### NiFi Registry
흐름 버전을 버킷 단위로 저장하는 별도 서버. (11강)

### Bucket
NiFi Registry에서 흐름을 묶는 폴더 같은 단위. (11강)

### 버전 관리 흐름 (Versioned Flow)
Registry에 연결된 Process Group. 최신(✓), 로컬 변경(*), 새 버전 있음(↑) 상태가 표시된다. (11강)

### Change Version
버전 관리 흐름을 다른 버전으로 바꾸는 메뉴. 업그레이드와 롤백에 쓴다. (11강)

## 운영과 보안

### 클러스터 (Cluster)
같은 흐름을 여러 노드가 함께 실행하는 구성. 제로 마스터 구조다. (12강)

### Cluster Coordinator
클러스터에서 노드 연결과 흐름 변경을 조정하도록 선출된 노드. (12강)

### Primary Node
Primary node 전용 Processor를 실행하도록 선출된 노드. (12강)

### ZooKeeper
1.x부터 쓰인 클러스터 선출·상태 저장소. 2.x는 Kubernetes Lease·ConfigMap도 쓸 수 있다. (12강)

### 단일 사용자 인증 (Single User)
사용자 한 명으로 로그인하는 2.x 기본 인증. 실습용이며 운영에서는 LDAP·OIDC로 바꾼다. (2강, 12강)

### Access Policy
누가 어떤 구성 요소를 보고·고치고·운영할 수 있는지 정하는 권한 규칙. (12강)

### keystore / truststore
keystore는 NiFi 자신의 개인 키와 인증서, truststore는 신뢰할 CA 인증서를 담는 파일. (12강)

### nifi.properties
포트, 보안, 저장소 위치, 클러스터 설정 등 NiFi의 주 설정 파일. (2강, 12강)

### bootstrap.conf
NiFi를 띄우는 JVM 설정(힙 등) 파일. (2강, 12강)

### nifi.sensitive.props.key
flow.json.gz 안의 민감 값을 암호화하는 키. 잃으면 복구한 흐름의 비밀번호를 풀 수 없다. (12강)

### NAR (NiFi Archive)
Processor·서비스 묶음을 담은 NiFi 확장 패키지. `lib/` 또는 확장 디렉터리에 둔다. (12강)

### Python Processor
2.x에서 Python으로 작성할 수 있게 된 Processor. Java로 만들기 어려운 데이터 처리를 Python 라이브러리로 붙일 때 쓴다. (참고)

## ETL 패턴

### 증분 적재 (Incremental Load)
지난번 이후 바뀐 행만 옮기는 방식. 기준 열의 최대값을 상태로 기억한다. (7강)

### Maximum-value Columns
증분 적재의 기준 열(예: `updated_at`). QueryDatabaseTableRecord·GenerateTableFetch 속성. (7강)

### UPSERT
키가 있으면 갱신, 없으면 삽입. PostgreSQL은 `INSERT … ON CONFLICT`. 재실행에도 중복이 없다. (7강, 9강)

### CDC (Change Data Capture)
DB 변경 로그를 읽어 삽입·수정·삭제를 실시간으로 옮기는 방식. 증분 적재보다 정확하지만 DB 설정이 필요하다. (7강)

### Dead-letter
재시도로도 처리하지 못한 데이터를 버리지 않고 이유와 함께 모아 두는 곳. 이 강좌는 dead-letter 그룹과 `dw.etl_errors`를 쓴다. (10강)

### Jolt
JSON 구조를 spec으로 바꾸는 변환 언어. shift, default, remove, modify 연산을 Chain으로 잇는다. (9강)

### JsonPath
`$.items[0].title`처럼 JSON 안의 위치를 가리키는 문법. EvaluateJsonPath·SplitJson에서 쓴다. (9강)

### 페이지네이션 (Pagination)
API가 결과를 여러 페이지로 나눠 주는 방식. 응답의 다음 페이지 정보를 따라 반복 요청한다. (9강)

### List/Fetch 패턴
목록을 만드는 Processor(ListFile, ListSFTP …)와 내용을 읽는 Processor(FetchFile, FetchSFTP …)를 나누는 설계. 상태 추적과 클러스터 분산에 유리하다. (8강)
