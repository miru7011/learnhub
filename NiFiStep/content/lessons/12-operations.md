---
step: 12
slug: operations
title: "운영: 보안·모니터링·성능 튜닝·클러스터·백업"
subtitle: "TLS와 사용자 인증·권한, REST API와 Prometheus 메트릭, 스레드·힙·저장소 튜닝, 클러스터 역할, 백업·복구·업그레이드 절차"
level: "고급"
duration: "150분"
objectives:
  - "TLS keystore/truststore, 단일 사용자에서 LDAP·OIDC로의 전환, Access Policies로 NiFi를 운영 수준으로 보호하는 구성을 설명하고 설정 위치를 찾을 수 있다."
  - "Summary·Status History·REST API(/nifi-api/flow/status 등)·Prometheus 메트릭 엔드포인트로 NiFi를 관측하고, Concurrent Tasks·Run Duration·스레드 풀·힙·저장소·Back Pressure를 근거를 갖고 조정할 수 있다."
  - "클러스터의 Cluster Coordinator·Primary Node·부하 분산 연결을 설명하고, flow.json.gz·설정·상태를 백업·복구하며 업그레이드 절차를 계획할 수 있다."
diagram: "step12-operations.svg"
diagramAlt: "NiFi 운영의 네 영역. 보안(TLS keystore·truststore, LDAP·OIDC 인증, Access Policies, 민감 속성 키), 모니터링(Summary, Status History, Bulletin Board, REST API, Prometheus 엔드포인트), 성능 튜닝(Concurrent Tasks, Run Duration, 스레드 풀, 힙, 저장소 분리, Back Pressure), 클러스터·백업·업그레이드(Coordinator·Primary Node, ZooKeeper 또는 Kubernetes, 부하 분산, flow.json.gz 백업)."
diagramCaption: "그림 12-1. NiFi 운영의 네 영역: 보안 → 관측 → 튜닝 → 확장·복구"
tags: ["security", "monitoring", "prometheus", "tuning", "cluster", "backup"]
seeFirst:
  - label: "왼쪽 위 보안"
    text: "TLS로 통신을 암호화하고, 누가 로그인하는지(인증)와 무엇을 할 수 있는지(인가)를 나눕니다. 실습 환경의 단일 사용자는 운영용이 아닙니다."
  - label: "오른쪽 위 모니터링"
    text: "같은 정보를 사람은 화면(Summary·Status History)으로, 기계는 REST API와 Prometheus 엔드포인트로 봅니다."
  - label: "왼쪽 아래 성능"
    text: "Processor 단위(Concurrent Tasks·Run Duration), NiFi 전체(스레드 풀), JVM(힙), 디스크(저장소) 네 층에서 조정합니다."
  - label: "오른쪽 아래 클러스터·백업"
    text: "역할은 선출로 정해지고, 백업의 핵심은 conf/flow.json.gz와 설정 파일, 그리고 증분 상태입니다."
quiz:
  - question: "NiFi 2.x에서 Prometheus 메트릭을 수집하는 기본 경로는?"
    options: ["PrometheusReportingTask를 추가한 뒤 9092 포트", "/nifi-api/flow/metrics/prometheus (인증 필요)", "/metrics (인증 없음)", "nifi-app.log를 파싱"]
    answer: 1
    explanation: "2.x에서 PrometheusReportingTask가 제거되고 REST API 엔드포인트로 제공됩니다. 인증이 켜진 NiFi에서는 Bearer 토큰이나 클라이언트 인증서로 접근해야 합니다."
  - question: "truststore의 역할로 옳은 것은?"
    options: ["NiFi 서버 자신의 개인 키와 인증서를 담는다", "NiFi가 신뢰할 상대(CA) 인증서를 담는다", "민감 속성을 암호화한다", "사용자 비밀번호를 담는다"]
    answer: 1
    explanation: "keystore는 '내가 누구인지'(서버 인증서·개인 키), truststore는 '누구를 믿을지'(CA 인증서)입니다."
  - question: "Back Pressure가 자주 걸리는데 CPU는 20%만 쓴다. 병목 Processor를 찾았다면 먼저 시도할 것은?"
    options: ["힙을 두 배로", "그 Processor의 Concurrent Tasks를 조금 늘리거나 Run Duration을 늘려 배치 처리", "Back Pressure 임계값을 10배로", "모든 Processor의 Concurrent Tasks를 10으로"]
    answer: 1
    explanation: "CPU 여유가 있고 병목이 한 곳이면 그 Processor의 병렬도·배치를 먼저 조정합니다. 전체를 올리면 스레드 경쟁만 늘고, 임계값 상향은 문제를 늦게 알게 만듭니다."
  - question: "클러스터에서 ListFile·GenerateTableFetch 같은 Processor의 Execution을 Primary node로 두는 이유는?"
    options: ["더 빨라서", "여러 노드가 같은 목록·같은 SQL을 중복으로 만들지 않게 하려고", "Primary Node만 DB에 접속할 수 있어서", "라이선스 때문"]
    answer: 1
    explanation: "목록·조회 계획을 만드는 일은 한 노드만 해야 중복이 없습니다. 실제 읽기·실행은 부하 분산 연결로 모든 노드에 나눕니다."
  - question: "NiFi 설정을 다른 서버로 옮겨 복구했더니 Processor의 비밀번호 속성이 모두 비어 Invalid다. 가장 그럴듯한 원인은?"
    options: ["flow.json.gz가 깨졌다", "nifi.sensitive.props.key가 원래 서버와 달라 암호화된 민감 값을 풀지 못했다", "힙이 작다", "truststore가 없다"]
    answer: 1
    explanation: "flow.json.gz의 민감 값은 nifi.sensitive.props.key로 암호화됩니다. 백업에는 이 키가 들어 있는 nifi.properties도 함께 보관해야 합니다."
  - question: "NiFi 1.x에서 2.x로 올릴 때 먼저 할 일로 알맞지 않은 것은?"
    options: ["최신 1.x로 먼저 올리고 지원 중단(deprecation) 경고를 정리한다", "Template를 Flow Definition·Registry로 옮긴다", "Variable Registry 값을 Parameter Context로 옮긴다", "flow.xml.gz를 그대로 두고 2.x에서 Template로 다시 가져온다"]
    answer: 3
    explanation: "2.x에는 Template가 없습니다. 1.x에서 제거될 기능을 미리 정리하고, 백업을 만든 뒤 올립니다."
---

## 핵심 개념

0~11강으로 흐름을 만들고 배포하는 법을 익혔습니다. 마지막 강의는 그 흐름이 **몇 달 동안 안전하게 돌게 하는 일**, 즉 운영입니다. 네 영역으로 나눠 봅니다.

![NiFi 운영의 네 영역](/diagrams/step12-operations.svg)
*그림 12-1. NiFi 운영의 네 영역: 보안 → 관측 → 튜닝 → 확장·복구*

### 1) 보안: TLS · 인증 · 인가

**TLS.** NiFi 2.x는 기본이 HTTPS(8443)이고, 첫 기동 때 자체 서명 인증서를 만들어 씁니다(그래서 브라우저 경고가 뜹니다). 운영에서는 조직 CA가 서명한 인증서로 바꿉니다.

| 파일 | 담는 것 | `nifi.properties` 키 |
|---|---|---|
| keystore(PKCS12) | NiFi 서버의 개인 키 + 인증서(SAN에 접속 주소) | `nifi.security.keystore`, `…keystoreType`, `…keystorePasswd`, `…keyPasswd` |
| truststore(PKCS12) | 신뢰할 CA 인증서(클라이언트 인증서·다른 노드 검증) | `nifi.security.truststore`, `…truststoreType`, `…truststorePasswd` |

> [!NOTE]
> 1.x의 TLS Toolkit은 2.x에서 제거되었습니다. 인증서는 `openssl`·`keytool` 같은 표준 도구나 조직 PKI(사내 CA, cert-manager 등)로 만듭니다. 이 강의의 `labs/step12/make-certs.sh`가 그 예입니다.

**인증(누구인가).** `nifi.properties`의 `nifi.security.user.login.identity.provider`와 `conf/login-identity-providers.xml`이 정합니다.

| 방식 | 설정 | 쓰임 |
|---|---|---|
| 단일 사용자(기본) | `single-user-provider` + `single-user-authorizer` | 실습·개인. 사용자 한 명, 권한 구분 없음 |
| LDAP·AD | `ldap-provider`(Url, User Search Base, User Search Filter, Manager DN …) | 사내 디렉터리 계정 |
| OIDC(SSO) | `nifi.security.user.oidc.discovery.url`, `…client.id`, `…client.secret`, `…claim.identifying.user` | Keycloak, Entra ID, Okta 등 |
| 클라이언트 인증서(mTLS) | truststore에 클라이언트 CA | 자동화 도구, 노드 간 통신 |

**인가(무엇을 할 수 있나).** 단일 사용자에서 벗어나면 `conf/authorizers.xml`을 `managed-authorizer`(사용자·그룹 제공자 + 정책 제공자)로 바꾸고, **Initial Admin Identity**에 첫 관리자를 지정합니다. 이후 전역 메뉴 → **Users**, **Policies**에서 권한을 줍니다.

| 범위 | 정책 예 |
|---|---|
| 전역 | view the user interface, access the controller, query provenance, access restricted components, access all policies, access users/user groups, view system diagnostics |
| 구성 요소(그룹·Processor) | view the component, modify the component, operate the component, view the data, modify the data, view provenance |

권한은 **그룹 단위로** 주고 하위 그룹이 상속하게 하는 것이 관리하기 쉽습니다. 예: `etl-operators` 그룹은 운영 PG에 operate·view, `etl-developers`는 개발 NiFi에만 modify.

**민감 속성 키.** `nifi.sensitive.props.key`가 flow.json.gz 안의 비밀번호를 암호화합니다. 이 키를 잃으면 복구한 흐름의 비밀번호를 풀 수 없습니다(실습 compose의 `NIFI_SENSITIVE_PROPS_KEY`). 바꿀 때는 `./bin/nifi.sh set-sensitive-properties-key <새 키>`를 씁니다.

### 2) 모니터링: 화면 · REST API · Prometheus

![NiFi 모니터링 구성](/diagrams/nifi-monitoring.svg)
*그림 12-2. 사람은 화면으로, 스크립트는 REST API로, Prometheus는 메트릭 엔드포인트로 같은 정보를 본다*

| 도구 | 위치 | 보는 것 |
|---|---|---|
| Summary | 전역 메뉴 → Summary | 모든 Processor·Connection·그룹의 In/Out/Read/Write, 큐, 스레드. 정렬해 병목 찾기 |
| Status History | 구성 요소 우클릭 → View Status History | 시간별 처리량·처리 시간·큐 그래프 |
| Bulletin Board | 전역 메뉴 → Bulletin Board | 최근 경고·오류(10강) |
| Cluster | 전역 메뉴 → Cluster | 노드 상태·힙·스레드·큐(클러스터일 때) |
| `/nifi-api/flow/status` | REST | 활성 스레드, 큐 FlowFile 수·크기, 실행·중지·Invalid 개수 |
| `/nifi-api/system-diagnostics` | REST | 힙 사용률, 저장소 디스크 사용률, 프로세서 부하 |
| `/nifi-api/flow/bulletin-board` | REST | bulletin 목록 |
| `/nifi-api/flow/metrics/prometheus` | REST | Prometheus 텍스트 형식 메트릭 |

> [!WARNING]
> 1.x의 PrometheusReportingTask(별도 포트, 인증 없음)는 2.x에서 제거되었습니다. 메트릭은 REST API 경로로 제공되고 **NiFi 인증을 통과해야** 읽을 수 있습니다. 실습에서는 단일 사용자 토큰을, 운영에서는 권한을 제한한 클라이언트 인증서나 서비스 계정을 씁니다.

알림으로 걸 만한 것: 큐가 Back Pressure 임계값의 80% 이상인 Connection, 단위 시간당 bulletin(ERROR) 수, 힙 사용률 80% 초과, 저장소 디스크 85% 초과, Invalid·Stopped 구성 요소 수 변화, 노드 Disconnected.

### 3) 성능 튜닝

먼저 **측정**합니다. Summary에서 큐가 쌓이는 Connection 바로 뒤 Processor가 병목입니다. 그다음 아래 층 순서대로 조정합니다.

| 층 | 설정 | 위치 | 원칙 |
|---|---|---|---|
| Processor | Concurrent Tasks | Scheduling 탭 | 병목 하나만 1→2→4로. 외부 DB·API 동시 접속 한도를 넘지 않게 |
| | Run Duration | Scheduling 탭(지원하는 Processor) | 0ms는 지연 최소, 25ms~2s는 한 번에 여러 FlowFile 처리로 처리량↑ |
| | Run Schedule | Scheduling 탭 | 원본 조회형(QueryDatabaseTableRecord)은 필요한 주기만큼만 |
| | 배치 크기 | Max Rows Per FlowFile, Maximum Batch Size | 레코드 처리로 FlowFile 수 줄이기 |
| NiFi 전체 | Maximum Timer Driven Thread Count(기본 10) | 전역 메뉴 → Controller Settings → General | 보통 코어 수의 2~4배에서 시작해 측정하며 조정 |
| JVM | 힙 `-Xms`·`-Xmx` | `conf/bootstrap.conf`의 `java.arg.2`·`java.arg.3` (Docker: `NIFI_JVM_HEAP_INIT`·`NIFI_JVM_HEAP_MAX`) | 같은 값으로, 서버 메모리의 절반 이하. 무작정 키우면 GC 정지 시간↑ |
| 디스크 | 저장소 위치 | `nifi.flowfile.repository.directory`, `nifi.content.repository.directory.default`, `nifi.provenance.repository.directory.default` | 세 저장소를 **서로 다른 디스크**에. 특히 content·provenance는 I/O가 크다 |
| 큐 | Back Pressure 기본값 | `nifi.queue.backpressure.count`(10000), `nifi.queue.backpressure.size`(1 GB) | 임계값은 메모리·디스크 여유와 지연 허용치로 정한다 |

> [!TIP]
> 가장 효과가 큰 튜닝은 대개 설정값이 아니라 **설계**입니다. Split으로 FlowFile을 수만 개 만들지 말고 레코드로 묶기, 불필요한 Provenance 이벤트를 만드는 Processor 줄이기, 같은 DB에 대한 병렬도를 DB가 감당할 만큼만 두기.

### 4) 클러스터

![NiFi 클러스터](/diagrams/nifi-cluster.svg)
*그림 12-3. 모든 노드가 같은 흐름을 실행하고, 역할은 선출로 정해지며, 데이터는 부하 분산 연결로 나눈다*

| 개념 | 설명 |
|---|---|
| 제로 마스터 | 모든 노드가 같은 흐름(flow.json.gz)을 실행. 어느 노드 UI로 접속해도 클러스터 전체를 조작 |
| Cluster Coordinator | 노드 연결·끊김을 관리하고 흐름 변경을 모든 노드에 퍼뜨림(선출) |
| Primary Node | Execution이 `Primary node`인 Processor를 실행하는 노드(선출). 바뀔 수 있으니 상태는 클러스터 범위로 저장 |
| 선출·상태 저장 | ZooKeeper(`nifi.zookeeper.connect.string`, `conf/state-management.xml`) 또는 2.x의 Kubernetes(`nifi.cluster.leader.election.implementation=KubernetesLeaderElectionManager`, Lease·ConfigMap) |
| 부하 분산 연결 | Connection의 Load Balance Strategy: Do not load balance, Round robin, Partition by attribute, Single node |

대표 패턴은 **Primary에서 목록 → Round robin → 모든 노드가 처리**입니다(ListFile → FetchFile, GenerateTableFetch → ExecuteSQLRecord). 같은 키의 순서가 중요하면 Partition by attribute로 같은 노드에 모읍니다. 노드를 빼야 할 때는 전역 메뉴 → Cluster에서 **Disconnect → Offload**(큐 데이터를 다른 노드로 넘김) → 제거 순서를 따릅니다.

### 5) 백업과 복구

| 대상 | 경로(컨테이너 기준) | 왜 |
|---|---|---|
| 흐름 정의 | `conf/flow.json.gz` (+ 자동 보관본 `conf/archive/`) | 캔버스 전체. 가장 중요 |
| 설정 | `conf/nifi.properties`, `bootstrap.conf`, `authorizers.xml`, `login-identity-providers.xml`, `state-management.xml` | 포트·보안·저장소 위치·**민감 속성 키** |
| 사용자·권한 | `conf/users.xml`, `conf/authorizations.xml` | 관리형 인가 사용 시 |
| 인증서 | keystore·truststore 파일 | TLS |
| 로컬 상태 | `state/local` | ListFile·QueryDatabaseTableRecord의 증분 위치(단일 노드) |
| 저장소 | flowfile·content·provenance | 처리 중 데이터. NiFi를 멈춘 상태에서만 일관된 복사 가능 |
| 드라이버·확장 | `drivers/`, 추가 NAR | 같은 버전이 있어야 흐름이 Valid |

흐름은 별도로 **Flow Registry**(11강)에 버전으로 남아 있어야 합니다. 백업 파일은 "어제 상태 그대로 되살리기", Registry는 "원하는 버전으로 되돌리기"를 맡습니다.

### 6) 업그레이드

1. 릴리스 노트와 마이그레이션 가이드에서 제거·변경된 구성 요소를 확인합니다(1.x → 2.x는 Java 21, Template·Variable Registry 제거 등 변화가 큼. 최신 1.x에서 지원 중단 경고를 먼저 정리).
2. 백업(5)을 만들고, 개발 환경에서 먼저 올려 흐름이 Valid인지 확인합니다.
3. 큐를 비우거나 줄이고 NiFi를 멈춥니다.
4. 새 버전을 **새 디렉터리**에 풀고, `conf`의 변경 사항을 새 기본 파일과 비교해 옮깁니다(덮어쓰기 금지). 드라이버·NAR·저장소 위치를 맞춥니다. Docker라면 이미지 태그만 바꾸고 볼륨은 그대로 씁니다.
5. 시작 후 `logs/nifi-app.log` 오류, Invalid 구성 요소, Controller Service 상태, 지원 중단 경고 로그를 확인합니다.
6. 문제가 있으면 이전 디렉터리(이미지 태그)와 백업으로 되돌립니다.

## 비유로 이해하기

NiFi 운영은 **공장 관리**와 같습니다.

- **TLS = 공장 출입 보안 통로**. keystore는 공장이 보여 주는 사업자 등록증, truststore는 "이 기관이 발급한 출입증만 믿는다"는 목록입니다.
- **인증과 인가 = 출입증과 구역 권한**. 출입증(LDAP·OIDC)으로 누구인지 확인하고, 구역 권한(Access Policies)으로 생산 라인을 만질 수 있는지 정합니다. 단일 사용자는 "공장장 열쇠 하나로 모두 출입"하는 소규모 작업장입니다.
- **모니터링 = 상황실 계기판**. 사람은 화면을 보고, 자동 경보기(Prometheus·Alertmanager)는 같은 계기를 주기적으로 읽어 이상하면 울립니다.
- **튜닝 = 라인 증설**. 병목 공정 하나에만 작업자(Concurrent Tasks)를 더 붙이고, 공장 전체 인원(스레드 풀)과 창고(디스크) 크기를 함께 봅니다. 모든 공정에 사람을 늘리면 통로만 붐빕니다.
- **클러스터 = 같은 설계도의 공장 여러 개**. 공장장(Coordinator)과 원자재 발주 담당(Primary Node)은 투표로 정하고, 원자재는 컨베이어(부하 분산)로 나눠 보냅니다.
- **백업 = 설계도·금고 비밀번호·재고 장부 사본**. 설계도(flow.json.gz)만 있고 금고 비밀번호(민감 속성 키)가 없으면 공장을 다시 돌릴 수 없습니다.

## 실습

00강 환경에서 진행합니다. 명령은 `NiFiStep/content`에서 실행하고, 토큰·백업이 저장소에 커밋되지 않도록 `labs/step12/.gitignore`가 `nifi-token`과 `backup/`을 제외합니다.

### 1단계: REST API로 상태 보기

```bash
# 실습 파일: labs/step12/nifi-api.sh
#!/usr/bin/env bash
# NiFi REST API로 운영 상태를 확인한다 (NiFiStep/content 에서 실행)
#   NIFI_PASSWORD='…' bash labs/step12/nifi-api.sh [status|diag|bulletins|about|token]
set -euo pipefail
NIFI=${NIFI:-https://localhost:8443}
: "${NIFI_PASSWORD:?NIFI_PASSWORD 환경 변수를 설정하세요}"
TOKEN=$(curl -sk -X POST "$NIFI/nifi-api/access/token" \
  --data-urlencode "username=${NIFI_USER:-admin}" --data-urlencode "password=$NIFI_PASSWORD")
api() { curl -sk -H "Authorization: Bearer $TOKEN" "$NIFI/nifi-api/$1"; }
py() { python3 -c "import json,sys; d=json.load(sys.stdin); $1"; }
case "${1:-status}" in
  status)    api flow/status | py 's=d["controllerStatus"]; print("activeThreads", s["activeThreadCount"], "| queued", s["queued"], "| running", s["runningCount"], "| stopped", s["stoppedCount"], "| invalid", s["invalidCount"])' ;;
  diag)      api system-diagnostics | py 's=d["systemDiagnostics"]["aggregateSnapshot"]; print("heap", s["heapUtilization"], "| content repo", [r["utilization"] for r in s["contentRepositoryStorageUsage"]], "| flowfile repo", s["flowFileRepositoryStorageUsage"]["utilization"])' ;;
  bulletins) api flow/bulletin-board | py '[print(b["bulletin"]["timestamp"], b["bulletin"]["level"], b["bulletin"]["sourceName"], "-", b["bulletin"]["message"][:100]) for b in d["bulletinBoard"]["bulletins"]]' ;;
  about)     api flow/about | py 'print(d["about"]["title"], d["about"]["version"])' ;;
  token)     printf '%s' "$TOKEN" ;;
  *) echo "사용법: $0 [status|diag|bulletins|about|token]"; exit 1 ;;
esac
```

```bash
export NIFI_PASSWORD='nifiStep2026!'
bash labs/step12/nifi-api.sh about
bash labs/step12/nifi-api.sh status
bash labs/step12/nifi-api.sh diag
```

```text
NiFi 2.4.0
activeThreads 0 | queued 0 / 0 bytes | running 21 | stopped 6 | invalid 0
heap 18.0% | content repo ['4.0%'] | flowfile repo 4.0%
```

숫자는 지금까지 만든 흐름에 따라 다릅니다. 10강의 dead-letter 흐름에 실패를 일부러 만든 뒤 `bulletins`를 실행해 보세요.

### 2단계: Prometheus로 메트릭 수집

```yaml
# 실습 파일: labs/step12/prometheus.yml
# NiFi 2.x 메트릭 수집 설정. 토큰은 labs/step12/nifi-token 파일(커밋 금지)에서 읽는다
global:
  scrape_interval: 30s
scrape_configs:
  - job_name: nifi
    scheme: https
    metrics_path: /nifi-api/flow/metrics/prometheus
    tls_config:
      insecure_skip_verify: true      # 실습용 자체 서명 인증서. 운영에서는 ca_file 지정
    authorization:
      type: Bearer
      credentials_file: /etc/prometheus/nifi-token
    static_configs:
      - targets: ["nifi:8443"]
        labels:
          env: lab
```

```yaml
# 실습 파일: labs/step12/prometheus-compose.yml
# 00강 compose에 Prometheus를 덧붙인다 (NiFiStep/content 에서 실행):
#   bash labs/step12/nifi-api.sh token > labs/step12/nifi-token
#   docker compose -f labs/step00/docker-compose.yml -f labs/step12/prometheus-compose.yml up -d prometheus
# 웹 화면: http://localhost:19090/targets
services:
  prometheus:
    image: prom/prometheus:v3.1.0
    container_name: nifistep-prometheus
    ports:
      - "19090:9090"
    volumes:
      - ../step12/prometheus.yml:/etc/prometheus/prometheus.yml:ro
      - ../step12/nifi-token:/etc/prometheus/nifi-token:ro
    restart: unless-stopped
```

compose 파일의 상대 경로는 **첫 번째 `-f` 파일(labs/step00)** 기준이라 `../step12/…`로 적었습니다. `http://localhost:19090/targets`에서 nifi 대상이 **UP**이면 성공입니다. 어떤 메트릭이 있는지는 직접 확인합니다.

```bash
curl -sk -H "Authorization: Bearer $(cat labs/step12/nifi-token)" \
  https://localhost:8443/nifi-api/flow/metrics/prometheus | grep -v '^#' | cut -d'{' -f1 | sort -u | head -20
```

> [!NOTE]
> 로그인 토큰에는 만료 시간이 있습니다. 만료되면 대상이 DOWN(401)이 되므로 실습에서는 토큰 파일을 다시 만들고, 운영에서는 클라이언트 인증서(mTLS)로 수집하는 구성을 권장합니다.

### 3단계: 병목 찾고 한 곳만 조정하기

1. 10강의 `10-backpressure` 같은 흐름을 다시 만들되 LogAttribute를 **켜고**, GenerateFlowFile의 Run Schedule을 `0 sec`로 둡니다.
2. 전역 메뉴 → **Summary** → Connections 탭을 Queue 열로 정렬해 쌓이는 곳을 찾습니다.
3. LogAttribute 우클릭 → **View Status History** → "FlowFiles In (5 mins)"와 "Total Task Duration"을 봅니다.
4. LogAttribute의 Run Duration을 `0ms` → `25ms`로 바꾸고 5분 뒤 같은 그래프를 비교합니다. 그다음 Concurrent Tasks를 `1` → `2`로 바꿔 다시 비교합니다. 한 번에 하나만 바꿔야 효과를 구분할 수 있습니다.
5. 전역 메뉴 → Controller Settings → General의 **Maximum Timer Driven Thread Count**(기본 10)를 확인만 합니다. 노트북 실습에서는 바꾸지 않습니다.
6. 끝나면 GenerateFlowFile을 멈추고 그룹을 지웁니다.

### 4단계: 백업

```bash
# 실습 파일: labs/step12/backup.sh
#!/usr/bin/env bash
# NiFi 설정(conf)과 상태(state) 볼륨을 tar.gz로 백업한다 (NiFiStep/content 에서 실행)
# Windows Git Bash에서는 경로 변환 문제로 MSYS_NO_PATHCONV=1 이 필요할 수 있다 (WSL 권장)
set -euo pipefail
COMPOSE="docker compose -f labs/step00/docker-compose.yml"
DEST="$(pwd)/labs/step12/backup/nifi-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DEST"
echo "NiFi 중지 (일관된 백업을 위해)"; $COMPOSE stop nifi
for v in nifi-conf nifi-state; do
  docker run --rm -v "nifistep_${v}:/src:ro" -v "$DEST:/dst" alpine:3.20 \
    tar czf "/dst/${v}.tar.gz" -C /src .
done
echo "NiFi 시작"; $COMPOSE start nifi
ls -lh "$DEST"
```

```text
NiFi 중지 (일관된 백업을 위해)
NiFi 시작
-rw-r--r-- 1 user user 112K Dec  4 15:02 nifi-conf.tar.gz
-rw-r--r-- 1 user user 1.6K Dec  4 15:02 nifi-state.tar.gz
```

`tar tzf labs/step12/backup/nifi-*/nifi-conf.tar.gz | grep -E "flow.json.gz|nifi.properties"`로 핵심 파일이 들어 있는지 확인합니다.

### 5단계: 복구 훈련

1. 캔버스에서 `07-db-to-db` 그룹을 **삭제**합니다(큐를 먼저 비워야 지워집니다).
2. 복구 스크립트를 실행합니다.

```bash
# 실습 파일: labs/step12/restore.sh
#!/usr/bin/env bash
# backup.sh로 만든 백업을 볼륨에 되돌린다. 현재 conf·state는 지워진다
#   bash labs/step12/restore.sh labs/step12/backup/nifi-20261204-150200
set -euo pipefail
SRC="$(cd "${1:?백업 폴더를 주세요}" && pwd)"
COMPOSE="docker compose -f labs/step00/docker-compose.yml"
$COMPOSE stop nifi
for v in nifi-conf nifi-state; do
  [ -f "$SRC/${v}.tar.gz" ] || { echo "없음: $SRC/${v}.tar.gz"; exit 1; }
  docker run --rm -v "nifistep_${v}:/dst" -v "$SRC:/src:ro" alpine:3.20 \
    sh -c "find /dst -mindepth 1 -delete && tar xzf /src/${v}.tar.gz -C /dst"
done
$COMPOSE start nifi
echo "복구 완료: 1~2분 뒤 https://localhost:8443/nifi 에 접속해 확인"
```

3. 접속하면 `07-db-to-db`가 돌아와 있습니다. QueryDatabaseTableRecord → View State에서 **증분 최대값도 그대로**인지 확인합니다. state 볼륨을 빼고 conf만 복구했다면 상태가 비어 다음 실행이 전체를 다시 읽었을 것입니다(대상이 UPSERT라 안전하지만 시간이 걸림).

### 6단계(선택): 운영용 인증서 만들기

```bash
# 실습 파일: labs/step12/make-certs.sh
#!/usr/bin/env bash
# 사설 CA와 NiFi 서버 인증서를 만들고 PKCS12 keystore/truststore로 묶는다 (TLS Toolkit 대체)
#   STORE_PASS='12자이상비밀번호' bash labs/step12/make-certs.sh nifi.example.internal
# 필요: openssl, keytool(JDK 21 또는 nifi 컨테이너 안)
set -euo pipefail
HOST=${1:?서버 DNS 이름을 주세요}
: "${STORE_PASS:?STORE_PASS 환경 변수를 설정하세요}"
OUT=labs/step12/certs; mkdir -p "$OUT"; cd "$OUT"
# 1) 사설 CA (운영에서는 조직 CA를 쓴다)
openssl req -x509 -newkey rsa:3072 -nodes -days 825 -subj "/CN=NiFiStep Lab CA" \
  -keyout ca.key -out ca.crt
# 2) 서버 키와 서명 요청. SAN에 접속할 모든 이름을 넣는다
openssl req -newkey rsa:3072 -nodes -subj "/CN=$HOST" -keyout nifi.key -out nifi.csr
printf "subjectAltName=DNS:%s,DNS:localhost\nextendedKeyUsage=serverAuth,clientAuth\n" "$HOST" > san.ext
openssl x509 -req -in nifi.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 397 \
  -extfile san.ext -out nifi.crt
# 3) keystore: 서버 개인 키 + 인증서 체인
openssl pkcs12 -export -name nifi-key -inkey nifi.key -in nifi.crt -certfile ca.crt \
  -passout "pass:$STORE_PASS" -out keystore.p12
# 4) truststore: 신뢰할 CA (Java가 읽을 수 있게 keytool로 만든다)
keytool -importcert -noprompt -alias nifistep-ca -file ca.crt \
  -keystore truststore.p12 -storetype PKCS12 -storepass "$STORE_PASS"
ls -l keystore.p12 truststore.p12
```

`nifi.properties`에서는 다음 키를 바꿉니다(값은 예시). 실습 compose의 NiFi는 자체 인증서를 쓰고 있으므로 실제로 바꾸지 않아도 됩니다.

```properties
# 실습 파일: labs/step12/tls-nifi.properties
# nifi.properties 중 TLS 관련 키 (만든 파일을 conf/ 에 복사했다고 가정)
nifi.web.https.host=0.0.0.0
nifi.web.https.port=8443
nifi.web.proxy.host=nifi.example.internal:8443
nifi.security.keystore=./conf/keystore.p12
nifi.security.keystoreType=PKCS12
nifi.security.keystorePasswd=CHANGE_ME
nifi.security.keyPasswd=CHANGE_ME
nifi.security.truststore=./conf/truststore.p12
nifi.security.truststoreType=PKCS12
nifi.security.truststorePasswd=CHANGE_ME
```

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| 브라우저 `System Error: The request contained an invalid host header` | 접속 주소가 `nifi.web.proxy.host`에 없음 | 접속에 쓰는 `호스트:포트`를 추가(compose의 `NIFI_WEB_PROXY_HOST`) |
| 인증서 교체 후 `PKIX path building failed` 류 오류 | truststore에 상대 CA가 없음, SAN에 접속 이름 누락 | CA를 truststore에 추가, SAN에 모든 DNS 이름 |
| LDAP로 바꿨더니 로그인은 되는데 화면이 `Insufficient Permissions` | 인가가 아직 단일 사용자용이거나 정책 없음 | `managed-authorizer` + Initial Admin Identity, Policies에서 권한 부여 |
| Prometheus 대상이 DOWN, `401 Unauthorized` | 토큰 만료·없음 | 토큰 갱신, 운영은 mTLS |
| `/metrics`·9092 포트에서 메트릭이 안 나옴 | 1.x의 PrometheusReportingTask 방식 | `/nifi-api/flow/metrics/prometheus` 사용 |
| Concurrent Tasks를 올렸더니 오히려 느려짐 | DB 잠금 경쟁, 스레드 풀 고갈 | 원래대로, 병목 원인(DB 인덱스·배치) 해결 |
| `java.lang.OutOfMemoryError: Java heap space` | 거대 FlowFile을 메모리로 처리, Split 남용, 힙 과소 | 레코드·스트리밍 처리, Max Rows Per FlowFile, 힙 조정 |
| 디스크 가득 참, Processor가 멈춤 | content·provenance 저장소 증가 | 저장소 분리, 보관 기간·용량(`…max.storage.*`) 조정 |
| 복구 후 비밀번호 속성이 비어 Invalid | `nifi.sensitive.props.key`가 다름 | 백업한 nifi.properties의 키 사용 |
| 클러스터에서 같은 데이터가 노드 수만큼 중복 | 목록·조회 Processor가 All nodes로 실행 | Execution을 Primary node로 |
| 업그레이드 후 Processor가 `Missing Processor`로 보임 | 2.x에서 제거·이름 변경, NAR 누락 | 마이그레이션 가이드 확인, 대체 Processor로 교체 |

## 정리

- 보안은 **TLS(keystore·truststore) + 인증(LDAP·OIDC·인증서) + 인가(Access Policies)** 세 겹이고, `nifi.sensitive.props.key`는 백업과 함께 반드시 보관합니다. 2.x에는 TLS Toolkit이 없으니 표준 도구를 씁니다.
- 관측은 **Summary·Status History·Bulletin Board(사람)**, **REST API(스크립트)**, **`/nifi-api/flow/metrics/prometheus`(Prometheus, 인증 필요)** 로 합니다.
- 튜닝은 **측정 → 병목 한 곳 → 한 번에 하나**: Concurrent Tasks, Run Duration, 스레드 풀, 힙, 저장소 분리, Back Pressure 순으로 봅니다.
- 클러스터는 **Coordinator·Primary Node 선출(ZooKeeper 또는 Kubernetes)** 과 **Primary에서 목록 → 부하 분산** 패턴이 핵심입니다.
- 백업은 **conf(flow.json.gz·설정·키)와 state**, 업그레이드는 **백업 → 개발에서 검증 → 새 디렉터리 설치 → 설정 비교 이전**입니다.
- 강좌를 마쳤습니다. 매일 쓰는 점검표는 [운영 점검표](/guides/operations-checklist), 처음부터 다시 훑으려면 [학습 로드맵](/guides/learning-roadmap)을 보세요. 실습 환경을 다시 만들 때는 [실습 환경 준비](/learn/setup)로 돌아갑니다.
