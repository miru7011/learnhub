---
slug: faq
title: "자주 묻는 질문"
description: "실습 환경, NiFi 개념, 실전 ETL, 운영·배포에 관해 수강생이 자주 묻는 질문 32개와 답"
order: 3
---

## 실습 환경

### Docker로 하는 것과 직접 설치하는 것 중 무엇이 좋나요?
처음에는 [실습 환경 준비](/learn/setup)의 Docker Compose를 권합니다. NiFi·PostgreSQL·Mock API가 한 명령으로 뜨고, 주소와 비밀번호가 강좌 본문과 똑같습니다. 서버에 직접 설치하는 방법(Java 21, 서비스 등록)은 [설치하고 웹 화면에 로그인](/learn/install)에서 다룹니다. 운영 서버를 준비할 사람이라면 두 가지를 모두 해 보세요.

### 노트북 메모리가 8GB인데 실습이 되나요?
됩니다. 실습 compose는 NiFi 힙을 최대 2GB로 잡습니다. 다른 프로그램을 줄이고, 12강의 Prometheus나 11강의 NiFi Registry처럼 선택 실습은 필요할 때만 띄우세요. 실습이 끝나면 `docker compose -f labs/step00/docker-compose.yml stop`으로 멈춰 둡니다.

### 브라우저가 "안전하지 않음" 경고를 띄웁니다.
NiFi 2.x는 첫 기동 때 자체 서명 인증서로 HTTPS를 켭니다. 실습에서는 예외를 허용하고 들어가면 됩니다. 운영에서는 조직 CA 인증서로 바꿉니다([운영](/learn/operations)).

### 로그인 비밀번호를 모르겠습니다.
실습 compose는 `admin` / `nifiStep2026!`로 고정합니다. 직접 설치했다면 첫 기동 때 `logs/nifi-app.log`에 Generated Username/Password가 찍히고, `./bin/nifi.sh set-single-user-credentials <사용자> <비밀번호>`(12자 이상)로 바꿀 수 있습니다.

### Windows에서 bash 스크립트가 안 돌아갑니다.
WSL 2의 Ubuntu 터미널이나 Git Bash에서 실행하세요. Git Bash에서 `docker run -v` 경로가 이상하게 바뀌면 `MSYS_NO_PATHCONV=1`을 앞에 붙이거나 WSL을 씁니다.

### 실습 파일은 어디 있나요?
본문의 코드 블록 첫 줄에 `# 실습 파일: labs/stepNN/...`(SQL은 `--`)이 있거나 코드 위에 "실습 파일:" 문장이 있으면, 같은 내용이 저장소 `NiFiStep/content/labs/` 아래에 있습니다. 명령은 `NiFiStep/content` 폴더에서 실행합니다.

### 8강 실습을 다시 하고 싶은데 inbox가 비어 있어요.
FetchFile이 처리한 파일을 `labs/step08/archive`로 옮겼기 때문입니다. `bash labs/step08/reset-inbox.sh`로 되돌리세요. 이미 적재된 행은 기본키 때문에 failure로 가는 것이 정상입니다.

## NiFi 개념

### NiFi와 Airflow는 무엇이 다른가요?
NiFi는 **데이터 자체를 흘려보내는** 도구이고(큐, Back Pressure, 계보), Airflow는 **작업 실행 순서를 조율**하는 도구입니다. 함께 쓸 때는 Airflow가 NiFi REST API로 흐름을 시작·확인하기도 합니다. 자세한 비교는 [NiFi가 데이터를 옮기는 방식](/learn/overview)에 있습니다.

### FlowFile 내용이 메모리에 올라가나요?
아닙니다. 내용은 Content Repository(디스크)에 있고, FlowFile은 위치만 가리킵니다. 다만 일부 Processor(예: 큰 JSON을 통째로 파싱)는 처리 중에 내용을 메모리로 읽으므로, 큰 데이터는 레코드·스트리밍 방식 Processor를 고르세요.

### 속성(Attribute)과 내용(Content)은 언제 무엇을 쓰나요?
속성은 작은 메타데이터(파일 이름, 상태 코드, 다음 페이지 번호)에, 내용은 실제 데이터에 씁니다. 큰 값을 속성에 넣으면 FlowFile Repository와 메모리 부담이 커집니다. [FlowFile 속성과 Expression Language](/learn/attributes-and-el)를 참고하세요.

### `${…}`와 `#{…}`는 무엇이 다른가요?
`${filename}`은 **Expression Language**로 FlowFile 속성 등을 실행 시점에 계산합니다. `#{db.url}`은 **Parameter Context**의 값을 설정 시점에 끼워 넣습니다. 함께 쓸 수 있고 파라미터가 먼저 치환됩니다. 함수 목록은 [Expression Language 레퍼런스](/guides/expression-language)에 있습니다.

### Controller Service가 Enabling에서 멈춰요.
대개 연결 대상에 접속하지 못하는 경우입니다(DB 주소·포트, 비밀번호, 방화벽, 드라이버 경로). Bulletin과 `logs/nifi-app.log`의 같은 시각 예외를 확인하세요. [DB 연결](/learn/database)의 문제 해결 표를 참고합니다.

### Template 메뉴가 없어요.
NiFi 2.0에서 Template가 제거되었습니다. 흐름 복사는 Process Group 우클릭 → Download Flow Definition, 버전 관리는 Flow Registry를 씁니다. [Parameter Context와 Flow 버전 관리](/learn/parameters-and-versioning)를 보세요.

### Processor가 노란 경고(Invalid)인데 이유를 모르겠어요.
Processor 위 경고 아이콘에 마우스를 올리면 이유가 나옵니다. 흔한 원인은 필수 속성 누락, 연결·종료되지 않은 관계, Disabled 상태의 Controller Service 참조입니다.

## 실전 ETL

### QueryDatabaseTableRecord가 두 번째부터 아무것도 안 가져와요.
정상일 수 있습니다. 상태에 저장된 최대값보다 새 행이 없으면 출력이 없습니다. Processor를 멈추고 우클릭 → View State로 저장값을 확인하고, 처음부터 다시 읽으려면 Clear State를 누릅니다. [실습 A](/learn/db-to-db)를 보세요.

### 삭제된 행은 어떻게 옮기나요?
증분 조회(QueryDatabaseTableRecord)로는 삭제를 알 수 없습니다. 원본에 논리 삭제 열(`deleted_at`)을 두고 그 변경을 옮기거나, DB 로그를 읽는 CDC 방식을 써야 합니다. 정기적으로 전체를 비교(대사)하는 작업을 두는 것도 방법입니다.

### INSERT와 UPSERT 중 무엇을 써야 하나요?
같은 행이 다시 올 수 있으면(재실행, 상태 초기화, API 재조회) UPSERT입니다. 같은 키가 다시 오면 **오류여야** 하는 경우(예: 같은 거래번호 중복 방지)에는 INSERT로 두고 failure를 dead-letter로 보냅니다. PostgreSQL UPSERT는 Database Type을 `PostgreSQL`로 두고 대상 키에 기본키·유니크 제약이 있어야 합니다.

### 대상 표에만 있는 열(loaded_at) 때문에 실패합니다.
PutDatabaseRecord의 Unmatched Column Behavior 기본값이 Fail on Unmatched Columns이기 때문입니다. `Ignore Unmatched Columns`로 바꾸면 DB 기본값이 채웁니다.

### CSV 한 줄이 깨졌다고 파일 전체가 실패해요.
처음부터 숫자 타입 스키마로 읽으면 리더가 파일 전체에서 실패할 수 있습니다. [실습 B](/learn/file-to-db)처럼 모든 필드를 문자열로 읽고 ValidateRecord로 행 단위 판정을 하면 정상 행은 살리고 깨진 행만 분리됩니다.

### 엑셀에서 저장한 CSV의 한글이 깨져요.
엑셀이 CP949로 저장했을 가능성이 큽니다. CSVReader의 Character Set을 `x-windows-949`로 바꾸거나, 원본을 UTF-8로 저장하게 하세요.

### API 응답이 200인데 표가 비어 있어요.
응답 모양이 기대와 다를 수 있습니다(배열이 아니라 `{ "items": [...] }` 같은 래퍼). 큐에서 Response 내용을 직접 열어 보고, Jolt spec을 JoltTransformJSON의 Advanced 화면에서 그 응답으로 테스트하세요. [실습 C](/learn/api-to-db)를 참고합니다.

### Jolt spec의 `&1`, `[&1]`이 헷갈려요.
`&0`은 지금 키, `&1`은 한 단계 위에서 `*`가 맞은 값입니다. 배열 원소를 순회할 때 `[&1]`을 쓰면 "같은 번호의 출력 객체"에 필드를 모읍니다. 중첩이 한 단계 깊어질 때마다 숫자가 1씩 늘어납니다(`pricing.amount`는 `[&2]`).

### SplitJson으로 나누는 게 더 쉬워 보이는데요?
작은 데이터는 괜찮지만, 수천·수만 건이면 FlowFile 수만큼 저장소·Provenance 부담이 커집니다. JsonTreeReader + PutDatabaseRecord처럼 레코드로 처리하면 FlowFile 하나로 배치 INSERT를 합니다.

## 운영과 배포

### failure를 그냥 terminate하면 안 되나요?
데이터가 흔적 없이 사라집니다. 실패는 재시도(횟수 제한) → dead-letter 보관 → 알림 순서로 다루세요. [실패 처리·재시도·Provenance](/learn/error-handling)에 설계 예가 있습니다.

### Back Pressure 임계값을 크게 올리면 해결되지 않나요?
증상을 늦출 뿐입니다. 뒤쪽 Processor가 멈췄거나 외부 시스템이 느린 것이 원인인 경우가 대부분입니다. 원인을 먼저 찾고, 임계값은 메모리·디스크 여유를 보고 마지막에 조정합니다.

### Replay가 안 됩니다.
그 이벤트의 내용이 content 저장소에서 이미 지워졌거나, 입력 큐가 없는 소스 Processor의 이벤트일 수 있습니다. 중간 단계 Processor의 이벤트에서 Replay하세요.

### 개발과 운영의 DB 주소가 달라요. 흐름을 두 벌 만들어야 하나요?
아닙니다. 주소·계정은 Parameter Context로 빼고, **각 NiFi에 이름이 같은 컨텍스트**를 두어 값만 다르게 합니다. 흐름은 Flow Registry로 같은 버전을 옮깁니다.

### 올린 흐름의 DB 연결이 Invalid예요.
비밀번호 같은 민감 값은 Flow Definition과 버전에 들어가지 않습니다. 대상 NiFi의 Parameter Context에 값을 넣고 Controller Service를 Enable하세요.

### Prometheus로 메트릭을 수집하려면?
NiFi 2.x는 `/nifi-api/flow/metrics/prometheus` 경로로 제공하고, 인증을 통과해야 합니다. 1.x의 PrometheusReportingTask는 제거되었습니다. 설정 예는 [운영](/learn/operations)의 `labs/step12/prometheus.yml`에 있습니다.

### 무엇을 백업해야 하나요?
`conf/flow.json.gz`, `nifi.properties`(특히 `nifi.sensitive.props.key`), 보안 설정 파일들, 인증서, `state/`(증분 위치), 드라이버·추가 NAR입니다. 흐름 버전은 Flow Registry에도 남겨 둡니다. 점검 항목은 [운영 점검표](/guides/operations-checklist)를 보세요.

### 단일 노드로 시작했다가 나중에 클러스터로 바꿀 수 있나요?
가능합니다. 다만 Processor 상태가 Local에서 Cluster 범위로 옮겨 가야 하고, 목록·조회 Processor의 Execution을 Primary node로 바꾸며, 부하 분산 연결을 추가해야 합니다. 처음부터 그렇게 설계해 두면(List/Fetch 패턴, Primary node 지정) 전환이 쉽습니다.

### NiFi 공식 자격증이 있나요?
Apache 재단이 운영하는 공식 NiFi 자격증은 없습니다. 상용 배포판 업체가 자체 교육·인증을 운영하기도 하니 필요하면 해당 업체의 최신 안내를 확인하세요. 강좌를 마친 뒤의 학습 방향은 [학습 로드맵](/guides/learning-roadmap)에 정리했습니다.
