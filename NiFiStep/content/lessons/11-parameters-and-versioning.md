---
step: 11
slug: parameters-and-versioning
title: "Parameter Context와 Flow 버전 관리·배포"
subtitle: "환경별 값을 파라미터로 빼고, Flow Definition과 Flow Registry(NiFi Registry·GitHub·GitLab)로 버전을 관리해 dev → prod로 승격하기"
level: "고급"
duration: "120분"
objectives:
  - "Parameter Context를 만들고 #{…} 문법·sensitive 파라미터·상속으로 흐름 안의 환경별 값을 분리할 수 있다."
  - "Flow Definition(JSON)을 내려받고 올리며, 무엇이 들어가고 무엇이 빠지는지(민감 값, 외부 서비스) 설명할 수 있다."
  - "Flow Registry Client(NiFi Registry, GitHub, GitLab)로 버전 관리를 시작하고 commit·변경 확인·revert·버전 변경으로 환경 승격과 되돌리기를 할 수 있다."
diagram: "step11-parameters-and-versioning.svg"
diagramAlt: "개발 NiFi의 Process Group은 #{db.url} 같은 파라미터 참조만 갖고, 그 NiFi의 orders 컨텍스트가 개발용 값을 가진다. 흐름은 Flow Registry에 v1, v2, v3으로 커밋되고, 운영 NiFi는 같은 버전을 받아 같은 이름(orders)이지만 운영 값을 가진 컨텍스트로 실행한다. 두 환경의 orders는 orders-common을 상속한다."
diagramCaption: "그림 11-1. 흐름은 버전으로, 값은 환경별 파라미터로: 같은 흐름이 다른 환경에서 돈다"
tags: ["parameter-context", "flow-definition", "nifi-registry", "github", "deployment"]
seeFirst:
  - label: "왼쪽과 오른쪽의 같은 PG"
    text: "개발과 운영 NiFi에 같은 orders-etl 흐름이 있습니다. Processor 속성에는 실제 주소 대신 #{db.url} 같은 참조만 있습니다."
  - label: "Parameter Context 상자"
    text: "두 NiFi에 이름이 같은 orders 컨텍스트가 있고, 값만 환경마다 다릅니다. 비밀번호는 sensitive라 화면과 내보내기에 나오지 않습니다."
  - label: "가운데 Flow Registry"
    text: "흐름 구조와 파라미터 이름이 v1, v2, v3으로 저장됩니다. 빨간 글씨처럼 민감 값·실행 상태·큐 데이터는 저장되지 않습니다."
  - label: "점선 상속"
    text: "두 환경이 같이 쓰는 값은 orders-common에 한 번만 두고 상속합니다."
quiz:
  - question: "NiFi 2.x에서 1.x의 Template와 Variable Registry를 대신하는 것은?"
    options: ["Funnel과 Label", "Flow Definition(JSON)·Flow Registry와 Parameter Context", "Remote Process Group", "Reporting Task"]
    answer: 1
    explanation: "2.0에서 Template와 Variable Registry가 제거되었습니다. 흐름은 Flow Definition JSON이나 Flow Registry로, 환경별 값은 Parameter Context로 다룹니다."
  - question: "Password처럼 sensitive 속성에 파라미터를 쓰려면?"
    options: ["아무 파라미터나 참조하면 된다", "sensitive로 만든 파라미터만 참조할 수 있다", "${db.password} EL을 쓴다", "파라미터를 쓸 수 없다"]
    answer: 1
    explanation: "sensitive 속성은 sensitive 파라미터만, 일반 속성은 일반 파라미터만 참조할 수 있습니다. 파라미터의 sensitive 여부는 만든 뒤 바꿀 수 없습니다."
  - question: "Process Group에 연결된 컨텍스트와 상속한 컨텍스트에 같은 이름의 파라미터가 있으면?"
    options: ["오류가 난다", "직접 정의한 값이 우선한다", "상속한 값이 우선한다", "무작위로 고른다"]
    answer: 1
    explanation: "직접 정의한 파라미터가 가장 우선이고, 그다음은 Inheritance 목록에서 위에 있는 컨텍스트입니다."
  - question: "Flow Definition을 내려받아 다른 NiFi에 올렸더니 DBCPConnectionPool이 Invalid다. 가장 그럴듯한 이유는?"
    options: ["JSON이 깨졌다", "비밀번호 같은 민감 값은 내보내기에 포함되지 않아 다시 입력해야 한다", "NiFi 버전이 같아서", "Back Pressure 때문"]
    answer: 1
    explanation: "민감 속성·민감 파라미터 값은 Flow Definition과 버전에 저장되지 않습니다. 대상 환경의 Parameter Context에 값을 넣어야 합니다."
  - question: "버전 관리 중인 Process Group 아이콘에 '로컬 변경(*)'이 표시되었다. 변경 내용을 확인하는 메뉴는?"
    options: ["Version → Show local changes", "Download flow definition", "Empty all queues", "View state"]
    answer: 0
    explanation: "Show local changes는 마지막 버전 이후 바뀐 구성 요소를 보여 줍니다. 마음에 들면 Commit local changes, 버리려면 Revert local changes입니다."
  - question: "운영에 v3을 올린 뒤 문제가 생겼다. 가장 빠르고 안전한 되돌리기는?"
    options: ["운영 캔버스에서 손으로 고친다", "Version → Change version으로 v2를 고른다", "flow.json.gz를 지운다", "Parameter Context를 삭제한다"]
    answer: 1
    explanation: "Change version은 저장소의 이전 버전으로 흐름을 바꿉니다. 손으로 고치면 버전과 어긋난 로컬 변경이 생겨 다음 승격이 어려워집니다."
---

## 핵심 개념

7~10강에서 만든 흐름에는 `jdbc:postgresql://postgres:5432/nifilab`, `/data/inbox`, `http://mockapi` 같은 **환경에 묶인 값**이 박혀 있습니다. 이대로는 운영 NiFi로 옮길 때마다 손으로 고쳐야 하고, 누가 언제 무엇을 바꿨는지도 남지 않습니다. 이번 강의는 **값은 파라미터로, 흐름은 버전으로** 나누는 방법입니다.

![Parameter Context와 Flow Registry](/diagrams/step11-parameters-and-versioning.svg)
*그림 11-1. 흐름은 버전으로, 값은 환경별 파라미터로: 같은 흐름이 다른 환경에서 돈다*

### 1) 1.x에서 2.x로 바뀐 것

| 1.x | 2.x | 비고 |
|---|---|---|
| Template(XML) | **Flow Definition(JSON)** 내려받기·올리기 | 2.0에서 Template 제거. 메뉴를 찾아도 없다 |
| Variable Registry(`${var}`) | **Parameter Context**(`#{param}`) | 변수 레지스트리 제거 |
| NiFi Registry만 | **Flow Registry Client**: NiFi Registry, GitHub, GitLab 등 | Git 저장소에 직접 버전 저장 |

### 2) Parameter Context

전역 메뉴(☰) → **Parameter Contexts** → **+** 로 만듭니다. 파라미터마다 이름, 값, **Sensitive** 여부, 설명이 있습니다.

| 규칙 | 설명 |
|---|---|
| 참조 문법 | `#{db.url}`. 이름에 공백·특수문자가 있으면 `#{'db url'}` |
| 이름에 쓸 수 있는 문자 | 영문·숫자·공백·`-`·`.`·`_` |
| 연결 | Process Group 설정 → General → **Parameter Context**. 그룹 하나에 컨텍스트 하나 |
| 하위 그룹 | 자동 상속되지 않는다. 연결할 때 "Apply recursively" 선택지로 하위 그룹에 함께 지정 |
| EL과 섞기 | `#{inbox.dir}/${filename}`처럼 함께 쓸 수 있다. 파라미터가 먼저 치환된다 |
| sensitive | 민감 속성 ↔ 민감 파라미터만 서로 참조. 만든 뒤 sensitive 여부 변경 불가 |
| 값 변경 | 저장하면 NiFi가 참조하는 Processor를 멈추고 Controller Service를 끈 뒤 값을 바꾸고 **다시 켠다** |

### 3) 상속

Inheritance 탭에서 다른 컨텍스트를 목록으로 상속합니다. 같은 이름이 여러 곳에 있으면 **직접 정의한 값 → 목록 위쪽 컨텍스트** 순서로 정해집니다.

![Parameter Context 상속](/diagrams/parameter-inheritance.svg)
*그림 11-2. 직접 정의한 값이 가장 우선이고, 공통 값은 상속으로 한곳에 둔다*

이 강좌의 설계는 다음과 같습니다. 핵심은 **환경마다 같은 이름의 컨텍스트(`orders`)를 두고 값만 다르게** 하는 것입니다. 버전에는 "이 그룹은 `orders` 컨텍스트를 쓴다"는 이름이 저장되므로, 이름이 같으면 어느 NiFi에 올려도 그곳의 값으로 바로 연결됩니다.

| 컨텍스트 | 파라미터 | 개발 NiFi의 값 | 운영 NiFi의 값(예시) |
|---|---|---|---|
| `orders-common` | `source.table` | `src.orders` | `src.orders` |
| | `target.schema` / `target.table` | `dw` / `orders` | `dw` / `orders` |
| | `driver.location` | `/opt/nifi/nifi-current/drivers/postgresql-42.7.4.jar` | 같음 |
| `orders` (상속: `orders-common`) | `db.url` | `jdbc:postgresql://postgres:5432/nifilab` | `jdbc:postgresql://prod-db.internal:5432/dw` |
| | `db.user` | `nifi` | `etl_writer` |
| | `db.password` (sensitive) | `nifi_pass` | (운영자가 그 NiFi에서 입력) |

### 4) Parameter Provider: 값을 바깥에서 가져오기

비밀번호를 NiFi 화면에 직접 넣지 않고 외부 비밀 저장소에서 가져오려면 **Parameter Provider**를 씁니다. 전역 메뉴 → Controller Settings → **Parameter Providers**에서 추가하고, **Fetch Parameters**로 값을 읽어 Parameter Context를 만들거나 갱신합니다.

| Provider 예 | 값의 출처 |
|---|---|
| EnvironmentVariableParameterProvider | NiFi 프로세스의 환경 변수 |
| FileParameterProvider | 디렉터리의 파일(파일 이름 = 파라미터 이름, 내용 = 값). Kubernetes Secret 마운트와 잘 맞는다 |
| 클라우드·Vault용 Provider | AWS Secrets Manager, Azure Key Vault, GCP Secret Manager, HashiCorp Vault 등(번들 포함 여부는 버전 확인) |

### 5) Flow Definition(JSON)

Process Group 우클릭 → **Download Flow Definition** → `Without external services` 또는 `With external services`. 올릴 때는 캔버스에 Process Group을 끌어다 놓고 이름 칸 옆의 **업로드(Browse)** 버튼으로 JSON 파일을 고릅니다.

| 들어가는 것 | 빠지는 것 |
|---|---|
| 그룹 안 Processor·Connection·Port·Funnel·Label·하위 그룹 | 큐에 있는 FlowFile, 실행 상태(멈춤으로 올라감) |
| 그룹 안 Controller Service | 민감 속성 값, 민감 파라미터 값 |
| 참조하는 Parameter Context(이름·일반 값·상속 관계) | 그룹 **밖**의 Controller Service(With external services를 고르면 포함) |
| 스케줄·재시도·Back Pressure 설정 | Processor 상태(State: 증분 최대값 등) |

Flow Definition은 **일회성 복사·백업**에 좋습니다. 누가 언제 무엇을 바꿨는지 이력을 남기려면 Flow Registry를 씁니다.

### 6) Flow Registry Client와 버전 관리

전역 메뉴 → Controller Settings → **Registry Clients** → **+** 에서 종류를 고릅니다.

| 클라이언트 | 저장 위치 | 주요 설정 |
|---|---|---|
| NifiRegistryFlowRegistryClient | NiFi Registry 서버의 Bucket | URL(`http://nifi-registry:18080`), SSL Context Service |
| GitHubFlowRegistryClient | GitHub 저장소의 파일 | GitHub API URL, Repository Owner, Repository Name, Authentication Type(Personal Access Token 등), Default Branch(`main`), Repository Path, Parameter Context Values(Retain/Remove/Ignore Changes) |
| GitLabFlowRegistryClient | GitLab 저장소 | GitHub와 비슷(프로젝트, 토큰, 브랜치) |

Process Group 우클릭 → **Version** 메뉴:

| 메뉴 | 하는 일 |
|---|---|
| Start version control | 레지스트리·버킷(또는 브랜치·폴더)·흐름 이름·커밋 메시지를 정하고 v1 저장 |
| Commit local changes | 바뀐 내용을 새 버전으로 저장 |
| Show local changes | 마지막 버전 이후 바뀐 구성 요소 목록 |
| Revert local changes | 로컬 변경을 버리고 마지막 버전으로 |
| Change version | 다른 버전(이전·최신)으로 바꿈 → **업그레이드·롤백** |
| Stop version control | 버전 관리 끊기 |

그룹 이름 옆 아이콘이 상태를 알려 줍니다: ✓ 최신, `*` 로컬 변경 있음, ↑ 더 새 버전 있음, 둘 다면 충돌 가능, ! 동기화 실패.

### 7) 환경 승격 절차

![환경 승격](/diagrams/env-promotion.svg)
*그림 11-3. 같은 버전을 dev → stage → prod로 옮기고, 바뀌는 것은 Parameter Context뿐이어야 한다*

1. **개발**: 흐름 수정 → Show local changes로 검토 → Commit(메시지에 변경 이유).
2. **검증**: stage NiFi에서 Change version으로 새 버전 → 그 NiFi의 `orders` 컨텍스트에 새 파라미터가 생겼다면 값 채우기 → 테스트 데이터 흘리고 psql 확인.
3. **운영**: 처리 중인 데이터가 적을 때, 그룹 Stop → 큐 처리 완료 확인 → Change version → sensitive 값·서비스 Enable 확인 → Start → Summary·Bulletin 감시.
4. **문제 시**: Change version으로 이전 버전. dead-letter에 쌓인 것은 원인 수정 후 재처리.

## 비유로 이해하기

파라미터와 버전 관리는 **프랜차이즈 식당의 레시피와 지점 설정**과 같습니다.

- **흐름 = 본사 레시피**. "육수 X리터에 면 Y그램"처럼 절차가 같습니다.
- **Parameter Context = 지점별 설정표**. 강남점은 가스레인지 3번, 부산점은 5번처럼 지점마다 다른 값만 적습니다. 레시피에 "강남점 3번 화구"라고 박아 두면 부산점에서는 쓸 수 없습니다.
- **sensitive 파라미터 = 금고 비밀번호**. 설정표에 칸은 있지만 값은 지점장만 압니다. 레시피를 복사해도 비밀번호는 따라가지 않습니다.
- **상속 = 본사 공통 설정표 + 지점 추가 설정표**. 공통표를 먼저 깔고 지점표가 덮어씁니다.
- **Flow Registry = 레시피 개정 이력 대장**. v1, v2, v3이 남아 있어 신메뉴(v3)가 실패하면 v2로 바로 되돌립니다.
- **Template = 폐기된 옛 레시피 카드 양식**. 2.x 주방에는 더 이상 없습니다.

## 실습

### 1단계: Parameter Context 만들기

전역 메뉴 → Parameter Contexts → + 로 `orders-common`을 만들고 3)의 표 값을 넣습니다. 이어서 `orders`를 만들어 `db.url`, `db.user`, `db.password`(**Sensitive value: Yes**)를 넣고 **Inheritance** 탭에서 `orders-common`을 오른쪽 목록으로 옮깁니다.

REST API로 만들 수도 있습니다. 민감 값은 파일에 두지 않고 화면에서 추가합니다.

실습 파일: `labs/step11/parameter-context-common.json`

```json
{
  "revision": { "version": 0 },
  "component": {
    "name": "orders-common",
    "description": "NiFiStep 7강 주문 적재 흐름의 공통 값",
    "parameters": [
      { "parameter": { "name": "source.table", "sensitive": false, "value": "src.orders", "description": "증분 조회할 원본 표" } },
      { "parameter": { "name": "target.schema", "sensitive": false, "value": "dw", "description": "대상 스키마" } },
      { "parameter": { "name": "target.table", "sensitive": false, "value": "orders", "description": "대상 표" } },
      { "parameter": { "name": "driver.location", "sensitive": false, "value": "/opt/nifi/nifi-current/drivers/postgresql-42.7.4.jar", "description": "JDBC 드라이버 jar" } }
    ]
  }
}
```

```bash
# 실습 파일: labs/step11/create-param-context.sh
#!/usr/bin/env bash
# Parameter Context를 REST API로 만든다 (NiFiStep/content 에서 실행)
#   NIFI_PASSWORD='…' bash labs/step11/create-param-context.sh labs/step11/parameter-context-common.json
set -euo pipefail
NIFI=${NIFI:-https://localhost:8443}
BODY=${1:?JSON 파일 경로를 주세요}
: "${NIFI_PASSWORD:?NIFI_PASSWORD 환경 변수를 설정하세요}"
# 단일 사용자 로그인으로 토큰(JWT) 받기. -k는 실습용 자체 서명 인증서 때문
TOKEN=$(curl -sk -X POST "$NIFI/nifi-api/access/token" \
  --data-urlencode "username=${NIFI_USER:-admin}" --data-urlencode "password=$NIFI_PASSWORD")
curl -sk -X POST "$NIFI/nifi-api/parameter-contexts" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  --data @"$BODY" | python3 -c 'import json,sys; d=json.load(sys.stdin); print("생성:", d["component"]["name"], d["id"])'
```

```text
생성: orders-common 3f1c9a7e-0193-1000-8a2b-5d1c0e9f4b21
```

### 2단계: 흐름의 하드코딩 값을 파라미터로

1. `07-db-to-db` 그룹 Configure → General → Parameter Context: `orders` → Apply.
2. 그룹의 Controller Services(5강 풀을 이 그룹에 복사했거나 상위에 있다면 상위 그룹도 같은 컨텍스트 연결)에서 값을 바꿉니다.

| 구성 요소 | 속성 | 바꿀 값 |
|---|---|---|
| DBCPConnectionPool | Database Connection URL | `#{db.url}` |
| | Database User | `#{db.user}` |
| | Password | `#{db.password}` |
| | Database Driver Location(s) | `#{driver.location}` |
| QueryDatabaseTableRecord | Table Name | `#{source.table}` |
| PutDatabaseRecord | Schema Name / Table Name | `#{target.schema}` / `#{target.table}` |

속성 칸에서 `#{`를 입력하면 쓸 수 있는 파라미터 목록이 나옵니다. 저장 후 Run Once로 7강과 똑같이 동작하는지 확인합니다.

### 3단계: Flow Definition 내려받기·살펴보기

`07-db-to-db` 우클릭 → **Download Flow Definition** → Without external services. 받은 파일의 큰 구조는 다음과 같습니다(값은 단순화한 발췌).

실습 파일: `labs/step11/flow-definition-excerpt.json`

```json
{
  "flowContents": {
    "identifier": "b6a1d2c4-5e6f-3a7b-9c8d-0e1f2a3b4c5d",
    "name": "07-db-to-db",
    "componentType": "PROCESS_GROUP",
    "parameterContextName": "orders",
    "processors": [
      {
        "identifier": "1d2e3f40-5a6b-3c7d-8e9f-0a1b2c3d4e5f",
        "name": "QueryDatabaseTableRecord",
        "type": "org.apache.nifi.processors.standard.QueryDatabaseTableRecord",
        "bundle": { "group": "org.apache.nifi", "artifact": "nifi-standard-nar", "version": "2.4.0" },
        "properties": {
          "Table Name": "#{source.table}",
          "Maximum-value Columns": "updated_at"
        },
        "schedulingPeriod": "1 min",
        "schedulingStrategy": "TIMER_DRIVEN",
        "executionNode": "ALL",
        "componentType": "PROCESSOR"
      }
    ],
    "controllerServices": [],
    "connections": [],
    "processGroups": []
  },
  "parameterContexts": {
    "orders": {
      "name": "orders",
      "parameters": [
        { "name": "db.url", "sensitive": false, "value": "jdbc:postgresql://postgres:5432/nifilab" },
        { "name": "db.password", "sensitive": true }
      ],
      "inheritedParameterContexts": ["orders-common"]
    }
  },
  "externalControllerServices": {},
  "flowEncodingVersion": "1.0"
}
```

`db.password`에는 **값이 없습니다**. 이 파일을 다른 NiFi에 올리면 DBCPConnectionPool이 Invalid로 보이고, 대상 환경 컨텍스트에서 비밀번호를 넣어야 Valid가 됩니다. 확인해 보세요: 캔버스에 새 Process Group을 놓고 업로드 버튼으로 이 JSON(실제로 받은 파일)을 올리면 `07-db-to-db (2)`가 생기고, 같은 이름의 컨텍스트가 이미 있으므로 기존 `orders`를 그대로 씁니다.

REST API로 내려받기·올리기를 자동화할 수도 있습니다.

```bash
# 실습 파일: labs/step11/promote.sh
#!/usr/bin/env bash
# Flow Definition을 REST API로 내려받아 다른 NiFi(또는 같은 NiFi의 다른 위치)에 올린다
#   SRC_PG=<원본 그룹 id> NIFI_PASSWORD='…' bash labs/step11/promote.sh
set -euo pipefail
SRC=${SRC:-https://localhost:8443}       # 원본 NiFi
DST=${DST:-$SRC}                         # 대상 NiFi (실습은 같은 NiFi)
: "${SRC_PG:?원본 Process Group id(SRC_PG)를 주세요}"
: "${NIFI_PASSWORD:?NIFI_PASSWORD 환경 변수를 설정하세요}"
token() { curl -sk -X POST "$1/nifi-api/access/token" \
  --data-urlencode "username=${NIFI_USER:-admin}" --data-urlencode "password=$NIFI_PASSWORD"; }
ST=$(token "$SRC"); DT=$(token "$DST")
OUT=$(mktemp -d)/flow.json
# 1) 내려받기
curl -sk -H "Authorization: Bearer $ST" "$SRC/nifi-api/process-groups/$SRC_PG/download" -o "$OUT"
echo "내려받음: $OUT ($(wc -c < "$OUT") bytes)"
# 2) 대상의 최상위 그룹 id
ROOT=$(curl -sk -H "Authorization: Bearer $DT" "$DST/nifi-api/flow/process-groups/root" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["processGroupFlow"]["id"])')
# 3) 올리기: 새 Process Group으로 만들어진다 (멈춘 상태)
curl -sk -H "Authorization: Bearer $DT" \
  --form-string "groupName=orders-etl-promoted" --form-string "positionX=0" --form-string "positionY=600" \
  --form-string "clientId=nifistep-promote" -F "file=@$OUT" \
  "$DST/nifi-api/process-groups/$ROOT/process-groups/upload" \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); print("생성된 그룹:", d["component"]["name"], d["id"])'
```

그룹 id는 그룹을 선택했을 때 왼쪽 Operate 패널이나 브라우저 주소창(`…/process-groups/<id>`)에서 확인합니다.

### 4단계: NiFi Registry로 버전 관리

GitHub 저장소와 토큰이 있다면 GitHubFlowRegistryClient를 써도 됩니다. 여기서는 로컬에서 바로 되는 NiFi Registry를 띄웁니다.

```yaml
# 실습 파일: labs/step11/registry-compose.yml
# 00강 compose에 NiFi Registry를 덧붙인다 (NiFiStep/content 에서 실행):
#   docker compose -f labs/step00/docker-compose.yml -f labs/step11/registry-compose.yml up -d nifi-registry
# 웹 화면: http://localhost:18081/nifi-registry  (실습용: 인증 없음)
services:
  nifi-registry:
    image: apache/nifi-registry:2.4.0
    container_name: nifistep-registry
    ports:
      - "18081:18080"          # 18080은 mockapi가 쓰므로 호스트는 18081
    environment:
      NIFI_REGISTRY_WEB_HTTP_PORT: "18080"
    restart: unless-stopped
```

1. `http://localhost:18081/nifi-registry` → 오른쪽 위 렌치(설정) → **New Bucket** → `nifistep`.
2. NiFi: 전역 메뉴 → Controller Settings → **Registry Clients** → + → `NifiRegistryFlowRegistryClient`, 이름 `local-registry`, URL `http://nifi-registry:18080`.
3. `07-db-to-db` 우클릭 → Version → **Start version control** → Registry `local-registry`, Bucket `nifistep`, Flow Name `orders-etl`, Comment `v1: 7강 증분 적재`. 그룹에 ✓ 표시가 붙습니다.
4. PutDatabaseRecord의 Maximum Batch Size를 `500`으로 바꿉니다. 그룹에 `*`가 붙습니다. Version → **Show local changes**에서 바뀐 속성을 확인하고 → **Commit local changes**(`v2: 배치 크기 500`).
5. 다시 아무 값이나 바꾼 뒤 Version → **Revert local changes**: 변경이 사라지고 ✓로 돌아옵니다.
6. Version → **Change version** → v1을 고르면 배치 크기가 1000으로 돌아갑니다(롤백). 다시 v2로 올립니다.

### 5단계: 운영 환경 흉내 — 같은 버전을 import하기

실습 NiFi는 하나뿐이므로 "같은 버전을 다른 곳에 올리는" 동작만 확인합니다.

1. 툴바의 **Import from Registry** 아이콘을 캔버스에 끌어다 놓고 `local-registry` / `nifistep` / `orders-etl` / 최신 버전을 고릅니다.
2. 새 그룹이 멈춘 상태로 생기고, 이름이 같은 `orders` 컨텍스트에 자동으로 연결된 것을 Configure에서 확인합니다. 운영 NiFi였다면 그곳의 `orders` 값(운영 DB 주소)이 쓰였을 것입니다.
3. 새 그룹의 Controller Service를 Enable하고 ✓(최신) 표시를 확인합니다.
4. 비교 실험: 새 그룹의 Parameter Context를 다른 컨텍스트(예: `orders-common`)로 바꾸고 Version → **Show local changes**를 열어 컨텍스트 변경이 로컬 변경으로 잡히는지 봅니다. 잡힌다면 바로 그 이유로 **환경마다 컨텍스트 이름을 같게** 두는 것입니다. 확인 후 Revert local changes로 되돌리고, 실습 그룹은 지웁니다.

> [!WARNING]
> 운영 그룹에서 Processor 속성을 직접 고치면 로컬 변경이 생기고, 다음 Change version 때 충돌합니다. 고칠 것이 있으면 **개발에서 고쳐 커밋하고 운영은 버전만 올리는** 규칙을 지키세요.

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| 메뉴에서 Template·Variables를 못 찾음 | 2.x에서 제거됨 | Flow Definition·Flow Registry, Parameter Context 사용 |
| 속성 칸에 `#{db.password}`를 넣으니 Invalid | 일반 파라미터를 민감 속성에서 참조, 또는 그 반대 | 파라미터를 sensitive로 다시 만들기(변경 불가라 삭제 후 생성) |
| `Parameter 'db.url' not found` 류의 검증 오류 | 그룹에 컨텍스트를 연결하지 않음, 하위 그룹은 연결 안 됨 | 그룹 Configure에서 연결, Apply recursively |
| 운영에 올린 그룹에 바로 `*`(로컬 변경)가 붙음 | 환경마다 컨텍스트 이름이 달라 연결을 바꿈 | 모든 환경에서 같은 컨텍스트 이름, 값만 다르게 |
| 파라미터 값을 바꾸자 Processor가 잠깐 멈췄다 켜짐 | 정상 동작(참조 구성 요소 재시작) | 운영 중 변경은 처리량이 적을 때 |
| 올린 Flow Definition의 서비스가 Invalid | 민감 값 미포함, 그룹 밖 서비스 미포함 | 대상 컨텍스트에 비밀번호 입력, With external services로 다시 내려받기 |
| Start version control에서 버킷이 안 보임 | NiFi가 Registry에 접속 못 함(URL, 네트워크), 권한 | `http://nifi-registry:18080`(컨테이너 이름) 사용, Registry 로그 확인 |
| GitHub 클라이언트 오류 `401 Bad credentials` 류 | 토큰 만료·권한 부족 | contents 쓰기 권한이 있는 토큰으로 교체(sensitive) |
| Change version이 거부됨 | 로컬 변경 있음, 큐에 데이터가 남은 Connection을 지우는 변경 | Revert 또는 Commit 후, 큐를 비우고 다시 |
| 운영 반영 후 증분 흐름이 처음부터 다시 읽음 | Processor 상태(State)는 버전에 포함되지 않음, 새 그룹은 상태가 비어 있음 | 새 그룹으로 import한 경우 `initial.maxvalue.*`로 시작점 지정, 기존 그룹은 Change version으로 상태 유지 |

## 정리

- NiFi 2.x에는 **Template와 Variable Registry가 없습니다**. 값은 **Parameter Context(`#{…}`)**, 흐름은 **Flow Definition·Flow Registry**로 다룹니다.
- 민감 값은 **sensitive 파라미터**로 두면 화면·내보내기·버전에서 빠집니다. 공통 값은 **상속**으로 한곳에 둡니다. 외부 비밀 저장소는 **Parameter Provider**로 연결합니다.
- **Registry Client**(NiFi Registry·GitHub·GitLab)로 **Start version control → Commit → Show/Revert local changes → Change version**을 씁니다.
- 승격은 "**같은 버전 + 환경마다 같은 이름·다른 값의 컨텍스트**"이고, 되돌리기는 **Change version**입니다. 운영 캔버스에서 직접 고치지 않습니다.
- 다음 단계: 보안·모니터링·성능·클러스터·백업을 다루는 [운영: 보안·모니터링·성능 튜닝·클러스터·백업](/learn/operations). 배포 전 점검 항목은 [운영 점검표](/guides/operations-checklist)에 있습니다.
