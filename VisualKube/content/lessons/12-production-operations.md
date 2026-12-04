---
step: 12
slug: production-operations
title: "실무 운영 아키텍처"
subtitle: "가상 쇼핑몰 KubeMart로 보는 운영 조직의 클러스터·환경·배포·모니터링 설계"
level: "고급"
duration: "180분"
objectives:
  - "사용자 요청이 DNS·CDN·로드 밸런서·Gateway를 거쳐 서비스와 데이터 계층에 도달하는 멀티 AZ 운영 아키텍처를 설계하고 설명할 수 있다."
  - "환경 분리(dev/stage/prod), 노드 풀, requests/limits 정책과 Git → CI → 레지스트리 → GitOps → 카나리로 이어지는 배포 파이프라인을 구성할 수 있다."
  - "Prometheus·Alertmanager·Grafana·Loki·OpenTelemetry 기반 관측성 스택과 SLI/SLO/에러 버짓, 온콜 체계, 플랫폼팀·서비스팀의 역할 분담을 설계할 수 있다."
diagram: "step12-production-operations.svg"
diagramAlt: "사용자가 DNS와 CDN을 거쳐 클라우드 로드 밸런서로 들어오고, 3개 가용 영역에 걸친 쿠버네티스 클러스터의 Gateway가 프런트엔드·주문·결제·카탈로그 서비스로 라우팅하며, 서비스들이 관리형 데이터베이스, 캐시, 메시지 큐와 연결된 KubeMart 운영 아키텍처 전체도"
diagramCaption: "그림 12-1. KubeMart 운영 아키텍처: 엣지 → 멀티 AZ 클러스터 → 관리형 데이터 계층"
tags: ["production", "architecture", "gitops", "slo", "sre", "platform-team"]
quiz:
  - question: "운영(prod)과 개발(dev) 환경을 같은 클러스터의 네임스페이스로만 나눌 때 가장 큰 위험은?"
    options: ["네임스페이스 이름이 길어진다", "Service를 만들 수 없다", "kubectl을 쓸 수 없다", "클러스터 업그레이드·CNI 장애·노드 자원 고갈 같은 클러스터 수준 문제가 운영에 그대로 전파된다"]
    answer: 3
    explanation: "네임스페이스는 관리 경계일 뿐 장애 경계가 아닙니다. 업그레이드 실험, 컨트롤 플레인 부하, 커널 공유 문제는 클러스터 전체에 영향을 주므로 prod는 별도 클러스터로 분리하는 것이 일반적입니다."
  - question: "SLO가 월 99.9% 가용성일 때 30일 기준 에러 버짓(허용 장애 시간)은 약 얼마인가?"
    options: ["약 43분", "약 4분", "약 7시간", "약 3일"]
    answer: 0
    explanation: "30일 = 43,200분, 0.1% = 43.2분입니다. 에러 버짓을 다 쓰면 신규 기능 배포보다 안정화 작업을 우선하는 것이 에러 버짓 정책의 핵심입니다."
  - question: "카나리 배포의 설명으로 옳은 것은?"
    options: ["새 버전을 전체 사용자에게 한 번에 배포한다", "새 버전에 트래픽 일부(예: 5%)만 보내 지표를 확인하며 단계적으로 늘리고, 이상 시 자동 중단·롤백한다", "구 버전을 먼저 삭제한다", "테스트 환경에서만 쓰는 기법이다"]
    answer: 1
    explanation: "카나리는 영향 범위를 작게 유지한 채 실제 트래픽으로 검증합니다. Argo Rollouts 같은 도구는 Prometheus 지표 분석 결과로 승격·중단을 자동화합니다."
  - question: "시스템 구성 요소(CoreDNS, 수집 에이전트 등)용 노드 풀을 따로 두고 taint를 거는 이유는?"
    options: ["비용을 늘리기 위해", "kubectl 속도를 높이기 위해", "일반 워크로드의 자원 폭주나 스팟 회수로부터 클러스터 핵심 구성 요소를 보호하기 위해", "이미지 크기를 줄이기 위해"]
    answer: 2
    explanation: "시스템 풀에 taint를 걸고 시스템 Pod에만 toleration을 주면, 앱 Pod가 시스템 노드를 차지하지 못하고 시스템 구성 요소는 안정적인 온디맨드 노드에서 실행됩니다."
  - question: "알림(alert) 설계 원칙으로 가장 적절한 것은?"
    options: ["CPU 80% 초과마다 온콜을 호출한다", "알림은 많을수록 안전하다", "모든 경고를 같은 채널로 보낸다", "사용자 영향(SLO 위반, 에러 버짓 소진 속도)을 기준으로 페이지하고, 원인성 지표는 티켓·대시보드로 보낸다"]
    answer: 3
    explanation: "증상 기반 알림과 번 레이트(burn rate) 알림은 오탐을 줄이고 실제로 사용자가 아픈 상황에만 사람을 깨웁니다. 원인성 지표는 진단에 쓰입니다."
  - question: "RACI 표에서 'A(Accountable)'의 의미는?"
    options: ["최종 책임과 승인 권한을 가진 단 한 명(또는 한 역할)", "작업을 실제로 수행하는 사람", "의견을 묻는 대상", "결과를 통보받는 대상"]
    answer: 0
    explanation: "R은 실행(Responsible), A는 최종 책임(Accountable), C는 사전 협의(Consulted), I는 통보(Informed)입니다. A는 항목마다 하나만 두는 것이 원칙입니다."
---

## 핵심 개념

0~11단계에서 쿠버네티스의 부품을 하나씩 배웠습니다. 이번 단계에서는 그 부품으로 **실제 서비스를 24시간 운영하는 조직**이 어떤 그림을 그리는지 살펴봅니다. 예시로 가상의 온라인 쇼핑몰 **KubeMart**를 사용합니다. KubeMart는 일 방문자 수십만 명, 서비스 개발팀 6개, 플랫폼팀 1개로 구성된 중간 규모 조직이라고 가정합니다.

> [!NOTE]
> KubeMart는 설명을 위해 만든 가상의 서비스입니다. 여기의 구성은 "유일한 정답"이 아니라 많은 조직이 출발점으로 삼는 **합리적인 기본안**이며, 규모와 규제 요건에 따라 달라집니다.

### 1) 전체 운영 아키텍처

![KubeMart 운영 아키텍처 전체도](/diagrams/step12-production-operations.svg)
*그림 12-1. 사용자 요청은 엣지(DNS·CDN·WAF) → 로드 밸런서 → Gateway → 서비스 → 데이터 계층 순으로 흐른다.*

요청 하나가 지나가는 길을 계층별로 나누면 다음과 같습니다.

| 계층 | 구성 요소 | 운영 포인트 |
|---|---|---|
| **엣지** | DNS(헬스 체크 기반 장애 조치), CDN(정적 파일·이미지 캐시), WAF(공격 차단) | 정적 트래픽의 대부분을 엣지에서 끝내 클러스터 부하를 줄인다 |
| **진입** | 클라우드 L4/L7 로드 밸런서 → Gateway API 구현체(Gateway + HTTPRoute) | TLS 종료, 호스트·경로 라우팅, 카나리 가중치 분할 |
| **애플리케이션** | frontend, catalog, cart, order, payment, search 등 마이크로서비스(Deployment + HPA) | 3개 가용 영역(AZ)에 Pod를 고르게 분산 |
| **비동기** | 메시지 큐·이벤트 스트림(주문 → 결제 → 배송 이벤트) | 순간 폭주를 흡수하고 서비스 간 결합을 줄임 |
| **데이터** | 관리형 RDBMS(주 + 대기 복제본, 멀티 AZ), 관리형 캐시, 오브젝트 스토리지 | 상태는 가능한 한 **클러스터 밖 관리형 서비스**에 둔다 |

**멀티 AZ 설계의 핵심**은 "AZ 하나가 통째로 사라져도 서비스가 계속되는가"입니다.
- 노드 풀을 3개 AZ에 걸쳐 만들고, Pod는 `topologySpreadConstraints`로 AZ별로 고르게 퍼뜨립니다.
- 각 서비스의 replicas는 **AZ 하나가 빠져도 남은 용량으로 피크를 견딜 수 있게** 잡습니다(예: 피크에 6개가 필요하면 AZ당 3개씩 9개).
- PodDisruptionBudget(13단계)으로 유지보수 중에도 최소 가용 Pod 수를 보장합니다.

> [!TIP]
> 데이터베이스를 쿠버네티스 안에서 직접 운영할지는 신중히 결정하세요. 백업·복제·장애 조치·업그레이드를 책임질 인력과 검증된 오퍼레이터가 없다면, 관리형 데이터베이스가 운영 부담을 크게 줄여 줍니다.

### 2) 환경 분리: 클러스터인가, 네임스페이스인가

![환경과 클러스터 토폴로지](/diagrams/env-topology.svg)
*그림 12-2. KubeMart는 prod를 독립 클러스터로, dev·stage는 비운영 클러스터의 네임스페이스로 분리한다.*

| 기준 | 클러스터 분리 | 네임스페이스 분리 |
|---|---|---|
| 장애 격리 | 강함(컨트롤 플레인·노드·CNI까지 분리) | 약함(클러스터 수준 장애 공유) |
| 업그레이드 | 환경별로 순서대로 검증 가능 | 모든 환경이 동시에 영향 |
| 보안·규제 | 권한·네트워크 경계가 명확 | RBAC·NetworkPolicy·PSA에 의존 |
| 비용·관리 | 컨트롤 플레인·애드온이 늘어남 | 효율적 |

KubeMart의 선택은 다음과 같습니다.
- **prod 클러스터**: 운영 전용. 사람의 쓰기 권한은 원칙적으로 없고, 변경은 GitOps로만.
- **nonprod 클러스터**: `dev`, `stage` 네임스페이스(팀별로 `dev-order`, `stage-order` 등). 클러스터 업그레이드는 항상 nonprod에서 먼저.
- **(선택) 관리 클러스터**: Argo CD, 공용 모니터링 백엔드 등 운영 도구 전용.

**stage는 prod의 축소판**이어야 합니다. 같은 매니페스트(Kustomize overlay), 같은 애드온 버전, 같은 정책을 쓰고, 크기와 replicas만 줄입니다.

### 3) 노드 풀 설계

| 노드 풀 | 용도 | 구매 방식 | taint / 레이블 |
|---|---|---|---|
| **system** | CoreDNS, Gateway 구현체, 모니터링·로그 에이전트, Argo CD | 온디맨드 | `CriticalAddonsOnly=true:NoSchedule` 같은 taint |
| **general** | 대부분의 상태 없는 서비스 | 온디맨드 + 일부 예약 할인 | `pool=general` |
| **spot** | 배치, 비동기 워커, 중단을 견디는 서비스 | 스팟(선점형) | `pool=spot:NoSchedule` taint |
| **gpu** (선택) | 추천·검색 모델 추론 | 온디맨드 | `nvidia.com/gpu` 리소스, 전용 taint |

스팟 노드는 예고 후 회수될 수 있으므로, 거기서 도는 워크로드는 **여러 replicas, 빠른 기동, graceful shutdown(preStop, terminationGracePeriodSeconds)**을 갖춰야 합니다.

### 4) 리소스 requests / limits 정책

플랫폼팀이 정한 KubeMart의 기본 규칙입니다.

1. **모든 컨테이너에 requests 필수**(CPU, 메모리). 정책 엔진(13단계)으로 강제하고, LimitRange로 기본값을 둡니다.
2. **메모리 limits = requests 또는 약간 크게**. 메모리는 압축할 수 없어 초과 시 OOMKilled되므로, 예측 가능하게 둡니다.
3. **CPU limits는 신중히**. CPU limits는 스로틀링을 일으켜 지연 시간을 늘릴 수 있어, 지연 시간에 민감한 서비스는 CPU limits를 생략하거나 넉넉히 두는 조직도 많습니다. 다만 네임스페이스 ResourceQuota로 합계를 통제합니다.
4. **requests는 측정 기반**: p95 사용량 + 여유분. VPA의 권장값(recommendation 모드)을 참고해 분기마다 라이트사이징합니다.
5. **중요도별 PriorityClass**: 결제·주문 같은 핵심 서비스는 높은 우선순위로, 자원 부족 시 배치 작업보다 먼저 배치되게 합니다.

QoS 클래스도 함께 이해해야 합니다. requests = limits(모든 컨테이너, CPU·메모리)면 **Guaranteed**, 일부만 지정하면 **Burstable**, 아무것도 없으면 **BestEffort**입니다. 노드 메모리가 부족할 때 BestEffort → Burstable → Guaranteed 순으로 먼저 축출됩니다.

### 5) 배포 파이프라인

![CI/CD와 GitOps 파이프라인](/diagrams/cicd-pipeline.svg)
*그림 12-3. 코드 푸시부터 운영 반영까지: CI는 검증된 불변 이미지를 만들고, CD는 GitOps가 단계적으로 반영한다.*

KubeMart의 파이프라인은 다음 단계를 거칩니다.

1. **풀 리퀘스트**: 코드 리뷰, 단위 테스트, 린트, 정적 분석(SAST), 의존성 취약점 검사.
2. **CI 빌드(main 병합 시)**: 이미지 빌드 → **이미지 취약점 스캔**(심각도 기준 미달 시 실패) → **SBOM 생성** → **이미지 서명**(Sigstore cosign 등) → 레지스트리에 **커밋 SHA 태그**로 푸시.
3. **설정 저장소 갱신**: CI 봇이 `overlays/dev`의 이미지 태그를 바꾸는 커밋을 만듭니다. dev는 자동 동기화.
4. **stage 승격**: 통합 테스트·E2E 테스트 통과 후 `overlays/stage` 태그 변경 PR이 자동 생성되고, 담당 팀이 승인·병합.
5. **prod 승격(승인 게이트)**: 서비스 오너 승인 + 변경 동결 기간 여부 확인 후 `overlays/prod` PR 병합. 배포 시간대는 업무 시간으로 제한.
6. **점진적 배포**: Argo CD가 동기화하면 **Argo Rollouts**가 카나리 단계를 진행하고, Prometheus 지표 분석이 실패하면 자동 중단·롤백.

![카나리 배포 트래픽 비율 변화](/diagrams/canary-traffic.svg)
*그림 12-4. 카나리는 5% → 25% → 50% → 100%로 트래픽을 옮기며 각 단계에서 오류율·지연 시간을 분석한다.*

**카나리 vs 블루그린**

| 전략 | 방식 | 장점 | 단점 |
|---|---|---|---|
| **카나리** | 새 버전에 트래픽 일부만 보내고 점차 확대 | 영향 범위 최소, 실제 트래픽으로 검증 | 두 버전이 동시에 동작(스키마 호환 필요) |
| **블루그린** | 새 환경(그린)을 완전히 띄운 뒤 트래픽을 한 번에 전환 | 전환·복귀가 즉시, 단순 | 일시적으로 자원 2배 |

> [!WARNING]
> 카나리·블루그린 모두 **구 버전과 신 버전이 같은 데이터베이스를 동시에 쓰는 시간**이 있습니다. 컬럼 삭제·이름 변경 같은 파괴적 스키마 변경은 "확장 → 이전 → 축소(expand and contract)" 순서로 여러 배포에 나눠 진행하세요.

### 6) 관측성 스택

![관측성 스택 데이터 흐름](/diagrams/observability-pipeline.svg)
*그림 12-5. 메트릭·로그·트레이스는 각자의 수집 경로를 거쳐 Grafana 한 곳에서 연결되어 보인다.*

| 신호 | 수집 | 저장 | 보기·알림 |
|---|---|---|---|
| 메트릭 | Prometheus(ServiceMonitor로 대상 선언), node-exporter, kube-state-metrics | Prometheus(단기) + 장기 저장소(Thanos·Mimir 등) | Grafana, Alertmanager |
| 로그 | 노드별 수집 에이전트(Fluent Bit, Grafana Alloy 등) | Loki(레이블 인덱스 + 오브젝트 스토리지) | Grafana Explore |
| 트레이스 | 앱의 OpenTelemetry SDK → OTel Collector | Tempo, Jaeger 등 | Grafana에서 메트릭·로그와 연결 |

운영팀이 지키는 규칙
- 모든 서비스는 **`/metrics`(RED 지표)**를 노출하고, 로그는 **JSON 한 줄 로그 + trace_id 포함**.
- 공통 레이블(`service`, `team`, `env`, `version`)을 메트릭·로그·트레이스에 똑같이 붙여 서로 넘나들 수 있게 합니다.
- 대시보드는 **서비스당 하나의 표준 템플릿**(트래픽, 오류율, 지연 시간 p50/p95/p99, 포화도)부터 시작합니다.

### 7) SLI, SLO, 에러 버짓

- **SLI(Service Level Indicator)**: 사용자 경험을 나타내는 측정값. 예) "결제 API 요청 중 5xx가 아닌 비율", "p99 응답 시간이 300ms 이하인 요청 비율".
- **SLO(Service Level Objective)**: SLI의 목표. 예) "30일 동안 결제 API 성공률 99.9%".
- **에러 버짓**: 1 − SLO. 99.9%면 30일 중 **약 43분**의 실패가 허용됩니다.
- **SLA**: 고객과의 계약(보상 포함). 보통 SLO보다 느슨하게 잡습니다.

| SLO | 30일 에러 버짓 |
|---|---|
| 99% | 약 7시간 12분 |
| 99.5% | 약 3시간 36분 |
| 99.9% | 약 43분 |
| 99.95% | 약 22분 |
| 99.99% | 약 4분 19초 |

**에러 버짓 정책**: 버짓이 남아 있으면 기능 배포를 자유롭게 하고, 소진되면 신규 기능 배포를 멈추고 안정화 작업을 우선합니다. 개발 속도와 안정성 사이의 다툼을 **숫자로 합의**하는 장치입니다.

### 8) 알림 라우팅과 온콜

![알림 라우팅과 온콜 흐름](/diagrams/alerting-oncall.svg)
*그림 12-6. 알림은 심각도와 팀 레이블에 따라 페이지·채팅·티켓으로 나뉘고, 응답이 없으면 단계적으로 에스컬레이션된다.*

- **페이지(즉시 호출)**: 사용자 영향이 있거나 곧 생길 상황만. 예) SLO 번 레이트 급증, 결제 성공률 급락.
- **채팅 알림**: 업무 시간 안에 확인하면 되는 것. 예) 인증서 만료 14일 전, 디스크 사용 80%.
- **티켓**: 추세성 문제. 예) 노드 풀 사용률 지속 상승.
- **번 레이트(burn rate) 알림**: "이 속도로 실패하면 버짓이 언제 바닥나는가"로 알립니다. 예) 1시간 창에서 버짓을 14.4배 속도로 소모하면(30일 버짓의 2%를 1시간에 소모) 즉시 페이지.
- **온콜 체계**: 1차·2차 온콜 주간 로테이션, 응답 목표(페이지 5분 내 확인), 에스컬레이션(15분 무응답 시 2차 → 팀 리드), 인수인계 노트.
- 모든 페이지 알림에는 **런북 링크**를 붙입니다(13단계).

### 9) 운영 조직과 역할

**플랫폼팀**은 "클러스터를 제품처럼" 운영하고, **서비스팀**은 자기 서비스를 직접 배포·운영합니다("You build it, you run it").

| 활동 | 플랫폼팀 | 서비스팀 | 보안팀 | SRE/온콜 리드 |
|---|---|---|---|---|
| 클러스터 생성·업그레이드 | **A/R** | I | C | C |
| 노드 풀·용량 계획 | **A/R** | C | I | C |
| 공통 애드온(Gateway, 모니터링, Argo CD) | **A/R** | I | C | C |
| 서비스 매니페스트·배포 | C | **A/R** | I | I |
| 서비스 SLO 정의 | C | **A/R** | I | C |
| 정책(PSA·정책 엔진) 정의 | R | C | **A** | I |
| 이미지 취약점 대응 | C | **R** | **A** | I |
| 장애 지휘(Incident Commander) | R | R | C | **A** |
| 포스트모템 작성·후속 조치 | C | **R** | C | **A** |

R = 실행(Responsible), A = 최종 책임(Accountable), C = 사전 협의(Consulted), I = 통보(Informed). 한 칸에 A/R이 함께 쓰인 것은 그 역할이 실행과 최종 책임을 모두 진다는 뜻입니다.

### 10) 운영 루틴

| 주기 | 루틴 | 담당 |
|---|---|---|
| 매일 | 온콜 인수인계, 지난 24시간 알림·장애 리뷰, 대시보드(에러 버짓, 노드 상태) 확인 | 온콜 |
| 매일 | 실패한 배포·동기화(OutOfSync, Degraded) 확인 | 서비스팀 |
| 매주 | 알림 품질 리뷰(오탐·소음 정리), 비용 추이 확인, 취약점 스캔 결과 분류 | 플랫폼팀 + 서비스팀 |
| 매주 | 변경 캘린더 검토(다음 주 대형 배포·이벤트) | 전체 |
| 매월 | 라이트사이징(requests 조정), SLO 리포트, 백업 복구 리허설 | 플랫폼팀 + 서비스팀 |
| 분기 | 클러스터 마이너 버전 업그레이드, DR 훈련, 용량 계획, 접근 권한 재검토 | 플랫폼팀 + 보안팀 |

구체적인 체크 항목은 부록 **운영 점검 체크리스트**에 정리했습니다.

## 비유로 이해하기

KubeMart의 운영 구조를 **대형 공항**에 비유해 보겠습니다.

- **엣지(DNS·CDN·WAF) = 공항 진입로와 보안 검색대**. 목적지를 안내하고(DNS), 자주 찾는 물건은 입구 편의점에서 해결하며(CDN), 위험물은 들어오기 전에 걸러 냅니다(WAF).
- **Gateway = 터미널 안내 데스크**. 항공사(서비스)별 카운터로 승객을 보냅니다.
- **멀티 AZ = 활주로 여러 개**. 활주로 하나가 공사 중이어도 비행은 계속됩니다.
- **노드 풀 = 용도별 구역**. 관제탑·소방대(system 풀)는 일반 승객 구역과 분리되어 있고, 화물기(배치 작업)는 싼 시간대 슬롯(스팟)을 씁니다.
- **환경 분리 = 비행 시뮬레이터와 실제 항공기**. 새 절차는 시뮬레이터(stage)에서 충분히 연습한 뒤 실제 비행(prod)에 적용합니다.
- **배포 파이프라인 = 정비·출항 체크리스트**. 정비(테스트), 검사 도장(서명), 관제 승인(승인 게이트)을 거쳐야 이륙합니다. 카나리는 신형 기체를 한 노선에서 먼저 운항해 보는 것입니다.
- **관측성 = 관제 레이더와 블랙박스**. 레이더(메트릭)로 전체 흐름을, 블랙박스(로그·트레이스)로 개별 비행을 봅니다.
- **SLO와 에러 버짓 = 정시 운항률 목표**. "월 99.9% 정시"를 약속하고, 지연 허용량을 다 쓰면 신규 노선 확장보다 정비를 우선합니다.
- **플랫폼팀 = 공항 공사**, **서비스팀 = 항공사**. 공항 공사는 활주로·관제·보안을 제품처럼 제공하고, 항공사는 자기 항공편을 책임집니다.

## 실습

로컬 kind 클러스터에서 운영 아키텍처의 핵심 조각을 직접 구성해 봅니다. 일부 단계는 CRD(Argo Rollouts, Prometheus Operator)가 설치되어 있어야 하므로, 해당 단계 앞의 설치 명령을 먼저 실행하세요.

### 1단계: 운영 네임스페이스 표준 구성

플랫폼팀이 새 서비스 팀에게 제공하는 "네임스페이스 패키지"입니다. 레이블, Pod Security, 자원 한도, 기본값이 한 번에 들어갑니다.

```yaml
# 실습 파일: labs/step12/namespace-baseline.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: kubemart-order
  labels:
    team: order                                  # 비용·알림 라우팅에 쓰는 공통 레이블
    env: prod
    pod-security.kubernetes.io/enforce: baseline # 운영 기본: baseline 강제
    pod-security.kubernetes.io/warn: restricted  # restricted 위반은 경고로 알림
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: order-quota
  namespace: kubemart-order
spec:
  hard:
    requests.cpu: "8"
    requests.memory: 16Gi
    limits.memory: 24Gi
    pods: "60"
---
apiVersion: v1
kind: LimitRange
metadata:
  name: order-defaults
  namespace: kubemart-order
spec:
  limits:
    - type: Container
      defaultRequest:
        cpu: 100m
        memory: 128Mi
      default:
        memory: 256Mi            # CPU limits 기본값은 두지 않는다(스로틀링 회피 정책)
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: business-critical
value: 100000                    # 숫자가 클수록 먼저 스케줄, 자원 부족 시 나중에 축출
globalDefault: false
description: "주문·결제 등 매출 직결 서비스"
```

```bash
kubectl apply -f labs/step12/namespace-baseline.yaml
kubectl describe namespace kubemart-order
```

### 2단계: 멀티 AZ 분산과 노드 풀을 반영한 Deployment

kind에서 AZ를 흉내 내기 위해 worker 노드에 zone 레이블을 붙입니다(클라우드에서는 자동으로 붙어 있습니다).

```bash
kubectl label node visualkube-worker  topology.kubernetes.io/zone=zone-a --overwrite
kubectl label node visualkube-worker2 topology.kubernetes.io/zone=zone-b --overwrite
```

```yaml
# 실습 파일: labs/step12/order-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: order
  namespace: kubemart-order
  labels:
    app: order
    team: order
spec:
  replicas: 4
  selector:
    matchLabels:
      app: order
  template:
    metadata:
      labels:
        app: order
        team: order
        version: "1.0.0"
    spec:
      priorityClassName: business-critical
      terminationGracePeriodSeconds: 30
      topologySpreadConstraints:              # AZ별로 고르게 분산 (차이 최대 1)
        - maxSkew: 1
          topologyKey: topology.kubernetes.io/zone
          whenUnsatisfiable: DoNotSchedule
          labelSelector:
            matchLabels:
              app: order
        - maxSkew: 1                          # 같은 AZ 안에서도 노드별로 분산 (가능하면)
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: ScheduleAnyway
          labelSelector:
            matchLabels:
              app: order
      containers:
        - name: app
          image: nginx:1.27
          ports:
            - name: http
              containerPort: 80
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              memory: 128Mi                   # 메모리 limits = requests
          readinessProbe:
            httpGet:
              path: /
              port: http
          lifecycle:
            preStop:                          # 엔드포인트 제거가 전파될 시간을 벌어 준다
              exec:
                command: ["/bin/sh", "-c", "sleep 5"]
---
apiVersion: v1
kind: Service
metadata:
  name: order
  namespace: kubemart-order
  labels:
    app: order
spec:
  selector:
    app: order
  ports:
    - name: http
      port: 80
      targetPort: http
```

```bash
kubectl apply -f labs/step12/order-deployment.yaml
# zone별 Pod 분포 확인
kubectl get pods -n kubemart-order -o wide
kubectl get pods -n kubemart-order -l app=order \
  -o custom-columns=NODE:.spec.nodeName --no-headers | sort | uniq -c
```

```text
      2 visualkube-worker
      2 visualkube-worker2
```

### 3단계: Argo Rollouts로 카나리 배포

```bash
# Argo Rollouts 컨트롤러 설치 (공식 매니페스트)
kubectl create namespace argo-rollouts
kubectl apply -n argo-rollouts -f https://github.com/argoproj/argo-rollouts/releases/latest/download/install.yaml
```

```yaml
# 실습 파일: labs/step12/catalog-rollout.yaml
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: catalog
  namespace: kubemart-order
spec:
  replicas: 4
  revisionHistoryLimit: 3
  selector:
    matchLabels:
      app: catalog
  template:
    metadata:
      labels:
        app: catalog
    spec:
      containers:
        - name: app
          image: nginx:1.26          # nginx:1.27로 바꾸면 카나리가 시작된다
          ports:
            - name: http
              containerPort: 80
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 64Mi
  strategy:
    canary:
      steps:
        - setWeight: 25              # Pod 비율 기준 25% (트래픽 라우터 연동 시 정밀한 % 분할)
        - pause: {duration: 30s}     # 30초 관찰
        - setWeight: 50
        - pause: {}                  # 사람이 승인(promote)할 때까지 대기 = 승인 게이트
        - setWeight: 100
---
apiVersion: v1
kind: Service
metadata:
  name: catalog
  namespace: kubemart-order
spec:
  selector:
    app: catalog
  ports:
    - name: http
      port: 80
      targetPort: http
```

```bash
kubectl apply -f labs/step12/catalog-rollout.yaml
kubectl get rollout catalog -n kubemart-order

# 새 버전 배포 → 카나리 시작
kubectl patch rollout catalog -n kubemart-order --type merge \
  -p '{"spec":{"template":{"spec":{"containers":[{"name":"app","image":"nginx:1.27"}]}}}}'
kubectl get rollout catalog -n kubemart-order -w
```

```text
NAME      DESIRED   CURRENT   UP-TO-DATE   AVAILABLE   AGE
catalog   4         5         1            5           2m
catalog   4         4         2            4           2m40s
```

```bash
# 50%에서 멈춘 상태(승인 게이트) → kubectl argo rollouts 플러그인으로 승인 또는 중단
# 플러그인 설치 방법은 Argo Rollouts 공식 문서의 "Kubectl Plugin Installation"을 따른다
kubectl argo rollouts get rollout catalog -n kubemart-order     # 단계·가중치 시각화
kubectl argo rollouts promote catalog -n kubemart-order         # 다음 단계로 승인
# 문제가 보이면 중단하고 안정 버전으로 복귀: kubectl argo rollouts abort catalog -n kubemart-order
```

> [!NOTE]
> 실무에서는 `kubectl argo rollouts` 플러그인(promote, abort, status)을 설치해 씁니다. 트래픽 비율을 Pod 수와 무관하게 정밀하게 나누려면 Rollout에 `trafficRouting`(Gateway API 플러그인, 서비스 메시 등)을 연결하고, `analysis`로 Prometheus 지표를 자동 판정하게 합니다.

Gateway API만으로도 두 Service 사이의 가중치 분할을 표현할 수 있습니다. 아래는 안정 버전 95%, 카나리 5%를 보내는 HTTPRoute입니다. 6단계의 Gateway와, 버전별로 Pod를 고르는 `catalog-stable`·`catalog-canary` 두 Service가 있어야 동작하는 **구성 예시**입니다.

```yaml
# 실습 파일: labs/step12/canary-httproute.yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: catalog-canary
  namespace: kubemart-order
spec:
  parentRefs:
    - name: shop-gateway
      namespace: default             # 다른 네임스페이스의 Gateway: allowedRoutes가 이 네임스페이스를 허용해야 함
  hostnames:
    - "kubemart.local"
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /catalog
      backendRefs:
        - name: catalog-stable       # 안정 버전 Service
          port: 80
          weight: 95
        - name: catalog-canary       # 카나리 버전 Service
          port: 80
          weight: 5
```

### 4단계: SLO 알림 규칙(PrometheusRule)과 수집 대상(ServiceMonitor)

11단계의 kube-prometheus-stack을 설치했다면 Prometheus Operator의 CRD를 쓸 수 있습니다.

```yaml
# 실습 파일: labs/step12/order-monitoring.yaml
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: order
  namespace: kubemart-order
  labels:
    release: monitoring              # kube-prometheus-stack 릴리스 이름과 맞춘다
spec:
  selector:
    matchLabels:
      app: order                     # 이 레이블의 Service를 수집 대상으로
  endpoints:
    - port: http                     # Service의 포트 이름
      path: /metrics
      interval: 30s
---
apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata:
  name: order-slo
  namespace: kubemart-order
  labels:
    release: monitoring
spec:
  groups:
    - name: order-slo
      rules:
        # 기록 규칙: 5분/1시간 창의 오류 비율 (http_requests_total은 앱이 노출하는 지표라고 가정)
        - record: order:error_ratio:rate5m
          expr: |
            sum(rate(http_requests_total{service="order",code=~"5.."}[5m]))
            / sum(rate(http_requests_total{service="order"}[5m]))
        - record: order:error_ratio:rate1h
          expr: |
            sum(rate(http_requests_total{service="order",code=~"5.."}[1h]))
            / sum(rate(http_requests_total{service="order"}[1h]))
        # 페이지 알림: SLO 99.9% 기준 번 레이트 14.4배를 1시간·5분 창에서 모두 초과
        - alert: OrderErrorBudgetFastBurn
          expr: |
            order:error_ratio:rate1h > (14.4 * 0.001)
            and
            order:error_ratio:rate5m > (14.4 * 0.001)
          for: 2m
          labels:
            severity: page
            team: order
          annotations:
            summary: "주문 API 에러 버짓이 빠르게 소진되고 있습니다"
            runbook_url: "https://runbooks.example.internal/order/error-budget-burn"
        # 티켓 알림: 재시작이 잦은 컨테이너
        - alert: OrderPodRestartingFrequently
          expr: increase(kube_pod_container_status_restarts_total{namespace="kubemart-order"}[30m]) > 3
          for: 10m
          labels:
            severity: ticket
            team: order
          annotations:
            summary: "{{ $labels.pod }} 컨테이너가 30분간 3회 넘게 재시작했습니다"
```

```bash
kubectl apply -f labs/step12/order-monitoring.yaml
kubectl get prometheusrules,servicemonitors -n kubemart-order
```

Alertmanager의 라우팅은 심각도와 팀 레이블로 나눕니다.

```yaml
# 쿠버네티스 리소스 아님 — Alertmanager 라우팅 설정 예시 (alertmanager.yaml)
route:
  receiver: default-chat
  group_by: ["alertname", "team"]
  group_wait: 30s                   # 처음 알림을 묶어서 기다리는 시간
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - matchers: ['severity="page"']
      receiver: oncall-pager        # 온콜 호출 도구로
      continue: true                # 동시에 팀 채널에도 남긴다
    - matchers: ['team="order"']
      receiver: order-chat
    - matchers: ['severity="ticket"']
      receiver: ticket-system
receivers:
  - name: default-chat
  - name: oncall-pager
  - name: order-chat
  - name: ticket-system
inhibit_rules:                      # 페이지 알림이 떠 있으면 같은 팀의 티켓 알림은 억제
  - source_matchers: ['severity="page"']
    target_matchers: ['severity="ticket"']
    equal: ["team"]
```

### 5단계: 정리

```bash
kubectl delete namespace kubemart-order
kubectl delete priorityclass business-critical
kubectl delete namespace argo-rollouts --ignore-not-found
```

## 자주 하는 실수

- **prod와 dev를 한 클러스터에 섞기**: 비용은 아끼지만 클러스터 업그레이드, 잘못된 CRD 설치, 노드 자원 고갈이 운영 장애로 직결됩니다. 최소한 prod는 분리하세요.
- **stage가 prod와 다름**: 애드온 버전, 정책, 매니페스트 구조가 다르면 stage 테스트가 의미를 잃습니다. 같은 base, 다른 overlay로 관리하세요.
- **AZ 장애를 고려하지 않은 replicas**: replicas 2개가 모두 같은 AZ에 몰려 있으면 AZ 장애 한 번에 서비스가 멈춥니다. `topologySpreadConstraints`와 PDB를 기본으로 넣으세요.
- **CPU 사용률 같은 원인 지표로 페이지**: 사용자가 아프지 않은데 새벽에 사람을 깨우면 알림 피로로 진짜 장애를 놓칩니다. SLO 기반 증상 알림을 페이지 기준으로 삼으세요.
- **런북 없는 알림**: 알림을 받은 사람이 "그래서 뭘 하라는 거지?"가 되면 대응 시간이 늘어납니다. 모든 페이지 알림에 런북 링크와 대시보드 링크를 넣으세요.
- **사람이 prod에 직접 kubectl apply**: GitOps의 감사 이력과 리뷰를 우회합니다. prod 쓰기 권한은 break-glass(비상용, 사용 시 기록·사후 검토) 계정으로 제한하세요.
- **책임 경계가 모호함**: "Gateway 설정은 누가 고치나요?"에 답이 없으면 장애 때 시간이 샙니다. RACI를 문서로 합의하세요.

## 정리

- 운영 아키텍처는 **엣지(DNS·CDN·WAF) → 로드 밸런서 → Gateway → 서비스 → 관리형 데이터 계층**으로 계층화하고, **멀티 AZ 분산**을 기본으로 합니다.
- **prod는 독립 클러스터**, 비운영은 네임스페이스로 나누는 것이 흔한 출발점입니다. 노드 풀은 system·general·spot(·gpu)으로 용도를 나누고, **requests 필수·메모리 limits 예측 가능**을 정책으로 강제합니다.
- 배포는 **CI(테스트·스캔·서명·불변 태그) → 설정 저장소 → GitOps → 카나리/블루그린 + 승인 게이트**로 흐릅니다.
- 관측성은 **Prometheus·Alertmanager·Grafana·Loki·OpenTelemetry**, 알림은 **SLO·에러 버짓·번 레이트** 기준으로 설계하고 온콜과 런북을 갖춥니다.
- **플랫폼팀은 클러스터를 제품처럼, 서비스팀은 자기 서비스를 끝까지** 책임지며, 역할은 RACI와 운영 루틴으로 명문화합니다. 다음 단계에서는 이렇게 만든 시스템을 **매일 지키는 Day-2 운영**을 다룹니다. 현장 실무 심화는 [운영 현장의 kubectl 실전](/learn/ops-kubectl), [장애 대처 요령](/learn/incident-response), [모니터링 심화](/learn/monitoring-in-depth)에서 이어집니다.
