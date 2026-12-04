---
step: 16
slug: monitoring-in-depth
title: "모니터링 심화"
subtitle: "골든 시그널·USE·RED, 계층별 지표, PromQL·알림 규칙·Alertmanager·Grafana·Loki·OpenTelemetry"
level: "고급"
duration: "180분"
objectives:
  - "골든 시그널과 USE·RED 방법으로 클러스터·노드·Pod·애플리케이션 계층에서 무엇을 측정할지 정할 수 있다."
  - "kube-prometheus-stack 구성 요소를 이해하고, 핵심 PromQL과 PrometheusRule 알림 규칙을 작성할 수 있다."
  - "Alertmanager 라우팅·억제·무음과 Grafana 대시보드, Loki·OpenTelemetry를 조합해 알림 피로를 줄인 모니터링 체계를 설계할 수 있다."
diagram: "step16-monitoring-in-depth.svg"
diagramAlt: "Prometheus가 서비스 디스커버리로 찾은 대상(node-exporter, kube-state-metrics, kubelet/cAdvisor, 애플리케이션)을 스크레이프해 시계열로 저장하고, 기록 규칙과 알림 규칙을 평가해 Alertmanager로 보내며, Grafana가 Prometheus·Loki·Tempo를 조회해 대시보드를 그리는 모니터링 아키텍처"
diagramCaption: "그림 16-1. 모니터링 아키텍처: 스크레이프 → 저장 → 규칙 평가 → 알림·대시보드"
tags: ["monitoring", "prometheus", "promql", "alertmanager", "grafana", "loki"]
quiz:
  - question: "Google SRE의 네 가지 골든 시그널에 해당하지 않는 것은?"
    options: ["지연 시간(Latency)", "트래픽(Traffic)", "포화도(Saturation)", "배포 빈도(Deploy frequency)"]
    answer: 3
    explanation: "골든 시그널은 지연 시간, 트래픽, 오류, 포화도입니다. 배포 빈도는 DORA 지표 중 하나입니다."
  - question: "USE 방법은 주로 무엇을 분석할 때 쓰는가?"
    options: ["자원(CPU·메모리·디스크·네트워크)", "사용자 요청(서비스)", "코드 품질", "비용"]
    answer: 0
    explanation: "USE는 자원의 Utilization(사용률), Saturation(포화), Errors(오류)를 봅니다. 서비스(요청) 관점은 RED(Rate, Errors, Duration)입니다."
  - question: "카운터(counter) 지표에서 초당 증가율을 구할 때 쓰는 PromQL 함수는?"
    options: ["sum()", "rate()", "max_over_time()", "label_replace()"]
    answer: 1
    explanation: "카운터는 계속 증가하는 값이라 그대로 보면 의미가 적습니다. rate(지표[5m])로 구간 평균 초당 증가율을 계산하고, 재시작으로 인한 초기화도 보정됩니다."
  - question: "p95 지연 시간을 히스토그램 지표로 계산하는 올바른 형태는?"
    options: ["avg(http_request_duration_seconds)", "max(http_request_duration_seconds_count)", "histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))", "quantile(0.95, up)"]
    answer: 2
    explanation: "히스토그램은 버킷(le 레이블)별 카운터입니다. rate로 증가율을 구하고 le로 합친 뒤 histogram_quantile로 분위수를 추정합니다."
  - question: "Alertmanager의 억제(inhibition) 규칙의 목적은?"
    options: ["알림을 영구 삭제한다", "Prometheus 수집을 멈춘다", "알림을 암호화한다", "더 근본적인 알림이 발생 중일 때 그로 인한 하위 알림을 보내지 않는다"]
    answer: 3
    explanation: "예를 들어 노드 다운 알림이 떠 있으면 그 노드의 Pod 관련 알림은 억제해 소음을 줄입니다. 일시적으로 끄는 것은 무음(silence)입니다."
---

## 핵심 개념

11단계에서 관측 가능성의 세 기둥을, 12단계에서 SLO와 알림 라우팅의 큰 그림을 봤습니다. 이번 단계는 **실제로 무엇을 측정하고, 어떤 쿼리로 보고, 어떤 기준으로 알릴지**를 다루는 실무 심화입니다. 여기서 만든 알림은 [장애 대처 요령](/learn/incident-response)의 출발점이 되고, 조사에는 [운영 현장의 kubectl 실전](/learn/ops-kubectl)의 명령을 함께 씁니다.

![모니터링 아키텍처](/diagrams/step16-monitoring-in-depth.svg)
*그림 16-1. 모니터링 아키텍처: 스크레이프 → 저장 → 규칙 평가 → 알림·대시보드*

### 1) 무엇을 볼 것인가: 골든 시그널, USE, RED

![골든 시그널과 USE·RED](/diagrams/golden-signals.svg)
*그림 16-2. 서비스는 RED(요청 관점), 자원은 USE(자원 관점)로 보고, 둘을 합친 네 가지 골든 시그널을 대시보드 맨 위에 둔다.*

| 방법 | 대상 | 항목 |
|---|---|---|
| **골든 시그널** | 사용자 대면 서비스 | 지연 시간 · 트래픽 · 오류 · 포화도 |
| **RED** | 요청을 처리하는 서비스 | Rate(초당 요청) · Errors(실패 비율) · Duration(지연 분포) |
| **USE** | 자원(CPU, 메모리, 디스크, 네트워크) | Utilization(사용률) · Saturation(대기·포화) · Errors(오류) |

원칙: **알림은 증상(RED, SLO) 기준**, **진단은 원인(USE, 상태) 기준**으로 씁니다. "CPU 90%"는 그 자체로 장애가 아니지만, "p99 지연 시간이 SLO를 넘음"은 사용자가 아프다는 뜻입니다.

### 2) 계층별 지표

| 계층 | 출처 | 핵심 지표 |
|---|---|---|
| **클러스터** | kube-state-metrics, API Server, etcd | Pending Pod 수, 사용 불가 Deployment replicas, API 요청 지연·오류, etcd 리더 변경 |
| **노드** | node-exporter, kubelet | CPU·메모리 사용률, 디스크 사용률·inode, 네트워크 오류, Ready 조건 |
| **Pod·컨테이너** | kubelet/cAdvisor, kube-state-metrics | CPU 사용량 vs requests, 메모리 working set vs limits, CPU 스로틀링, 재시작 횟수, OOMKilled |
| **애플리케이션** | 앱의 /metrics, OpenTelemetry | 요청 수, 5xx 비율, p95·p99 지연, 큐 길이, DB 커넥션 풀 사용량 |

### 3) kube-prometheus-stack 구성 요소

| 구성 요소 | 역할 |
|---|---|
| **Prometheus Operator** | `Prometheus`, `Alertmanager`, `ServiceMonitor`, `PodMonitor`, `PrometheusRule` CRD를 보고 실제 설정을 만든다 |
| **Prometheus** | 대상 스크레이프, 시계열 저장, 기록·알림 규칙 평가 |
| **Alertmanager** | 알림 그룹핑·중복 제거·억제·무음·라우팅 |
| **Grafana** | 대시보드, 데이터 소스(Prometheus, Loki, Tempo) 연결 |
| **node-exporter** | 노드 OS 지표(DaemonSet) |
| **kube-state-metrics** | 쿠버네티스 오브젝트 상태를 지표로 변환 |

> [!TIP]
> Prometheus Operator는 기본적으로 특정 레이블(예: Helm 릴리스 이름의 `release` 레이블)이 붙은 ServiceMonitor·PrometheusRule만 읽도록 설치되는 경우가 많습니다. 규칙을 만들었는데 Prometheus UI에 보이지 않으면 **셀렉터 레이블**부터 확인하세요.

### 4) 필수 PromQL 18선

지표 이름은 kube-prometheus-stack 기본 구성 기준이며, 애플리케이션 지표(`http_requests_total`, `http_request_duration_seconds_bucket`)는 앱이 그 이름으로 노출한다고 가정합니다.

```text
# ── 노드 ──
# 1. 노드 CPU 사용률(%)
100 * (1 - avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])))
# 2. 노드 메모리 사용률(%)
100 * (1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)
# 3. 루트 파일시스템 사용률(%)
100 * (1 - node_filesystem_avail_bytes{mountpoint="/",fstype!="tmpfs"} / node_filesystem_size_bytes{mountpoint="/",fstype!="tmpfs"})
# 4. 디스크가 4시간 안에 가득 찰 것으로 예측되는 파일시스템
predict_linear(node_filesystem_avail_bytes{fstype!="tmpfs"}[6h], 4 * 3600) < 0
# 5. Ready가 아닌 노드
kube_node_status_condition{condition="Ready",status="true"} == 0

# ── 클러스터·워크로드 상태 ──
# 6. 네임스페이스별 Pending Pod 수
sum by (namespace) (kube_pod_status_phase{phase="Pending"})
# 7. 15분 동안 재시작이 발생한 컨테이너
increase(kube_pod_container_status_restarts_total[15m]) > 0
# 8. 직전 종료 사유가 OOMKilled인 컨테이너
kube_pod_container_status_last_terminated_reason{reason="OOMKilled"} == 1
# 9. 원하는 replicas만큼 사용 가능하지 않은 Deployment
kube_deployment_spec_replicas != kube_deployment_status_replicas_available
# 10. HPA가 최대치에 도달한 경우(용량 한계 신호)
kube_horizontalpodautoscaler_status_current_replicas >= kube_horizontalpodautoscaler_spec_max_replicas

# ── 컨테이너 자원 ──
# 11. 네임스페이스별 CPU 사용량(코어)
sum by (namespace) (rate(container_cpu_usage_seconds_total{container!=""}[5m]))
# 12. 컨테이너 메모리 사용량 / limits 비율
max by (namespace, pod, container) (container_memory_working_set_bytes{container!=""})
  / on (namespace, pod, container) max by (namespace, pod, container) (kube_pod_container_resource_limits{resource="memory"})
# 13. CPU 스로틀링 비율(25% 넘으면 limits 재검토)
sum by (namespace, pod, container) (rate(container_cpu_cfs_throttled_periods_total{container!=""}[5m]))
  / sum by (namespace, pod, container) (rate(container_cpu_cfs_periods_total{container!=""}[5m]))
# 14. requests 대비 실제 CPU 사용 비율(라이트사이징)
sum by (namespace) (rate(container_cpu_usage_seconds_total{container!=""}[1h]))
  / sum by (namespace) (kube_pod_container_resource_requests{resource="cpu"})

# ── 애플리케이션(RED) ──
# 15. 서비스별 초당 요청 수
sum by (service) (rate(http_requests_total[5m]))
# 16. 서비스별 5xx 비율
sum by (service) (rate(http_requests_total{code=~"5.."}[5m])) / sum by (service) (rate(http_requests_total[5m]))
# 17. 서비스별 p95 지연 시간(초)
histogram_quantile(0.95, sum by (service, le) (rate(http_request_duration_seconds_bucket[5m])))
# 18. 수집 대상 다운(스크레이프 실패)
up == 0
```

> [!NOTE]
> `rate()`는 **카운터**에만 씁니다. 범위 벡터(`[5m]`)는 스크레이프 간격의 4배 이상으로 잡는 것이 안전합니다. 메모리는 `container_memory_usage_bytes`보다 커널이 회수하기 어려운 양에 가까운 `working_set`을 OOM 판단에 씁니다.

### 5) 알림 규칙 설계

좋은 알림의 조건: **사용자 영향과 연결되고, 사람이 할 일이 있고, 런북이 있다.**

| 심각도 | 기준 | 예 | 전달 |
|---|---|---|---|
| `critical` (page) | 지금 사용자가 아프거나 곧 아프다 | SLO 빠른 번 레이트, 노드 다수 NotReady, 디스크 1시간 내 고갈 예측 | 온콜 호출 |
| `warning` | 업무 시간에 조치 | 느린 번 레이트, 재시작 반복, 인증서 14일 내 만료 | 팀 채팅 |
| `info` | 기록·추세 | HPA 최대치 도달, 라이트사이징 후보 | 티켓·대시보드 |

- `for:` 기간으로 순간적인 출렁임을 거릅니다(보통 2~15분).
- 모든 알림에 `summary`, `description`, `runbook_url` 어노테이션을 넣습니다.
- 라벨 `team`, `service`, `severity`는 라우팅의 열쇠입니다.

### 6) Alertmanager: 라우팅·억제·무음

![알림 라우팅 트리](/diagrams/alert-routing-tree.svg)
*그림 16-3. 라우팅 트리는 위에서부터 일치하는 경로를 따라 내려가며, continue로 여러 수신자에게 보낼 수 있다. 억제와 무음이 소음을 걸러 낸다.*

- **그룹핑**(`group_by`): 같은 원인의 알림 수십 개를 하나의 메시지로.
- **억제**(`inhibit_rules`): 상위 원인 알림(노드 다운)이 있으면 하위 알림(그 노드의 Pod 경고)을 보내지 않음.
- **무음**(silence): 계획된 작업 중 특정 매처의 알림을 일정 시간 끔. 반드시 만료 시간과 사유를 기록.
- **반복 간격**(`repeat_interval`): 해결되지 않은 알림을 얼마나 자주 다시 보낼지.

### 7) Grafana 대시보드 구성

![Grafana 대시보드 레이아웃 예시](/diagrams/grafana-dashboard-layout.svg)
*그림 16-4. 위에서 아래로: SLO 상태 → 골든 시그널 → 자원(USE) → 의존성 → 로그·이벤트. 보는 순서가 곧 진단 순서다.*

권장 패널 순서(서비스 대시보드)
1. **SLO 요약**: 30일 가용성, 남은 에러 버짓, 번 레이트(1h/6h).
2. **골든 시그널**: 요청 수, 5xx 비율, p50/p95/p99 지연, 포화도(큐 길이·스레드).
3. **배포 표시**: 배포 시점을 주석(annotation)으로 그래프에 표시 — 장애와 배포의 상관관계가 한눈에.
4. **자원**: Pod별 CPU(requests·limits 선과 함께), 메모리 working set vs limits, 스로틀링, 재시작.
5. **의존성**: DB 커넥션 풀, 외부 API 지연·오류, 캐시 적중률.
6. **로그·이벤트**: Loki 오류 로그 패널, 쿠버네티스 Warning 이벤트.

공통 원칙: 변수(`namespace`, `service`, `pod`)로 템플릿화, 단위·임계선 표시, 한 화면에 핵심만(스크롤 2번 이내), 대시보드도 코드(JSON)로 Git에 관리.

### 8) 로그: Loki와 LogQL

Loki는 로그 본문을 전부 색인하지 않고 **레이블만 색인**합니다. 그래서 레이블은 `namespace`, `app`, `container`처럼 카디널리티가 낮은 값만 씁니다.

```text
# 1. order 서비스의 error 레벨 로그
{namespace="kubemart-order", app="order"} |= "error"
# 2. JSON 로그를 파싱해 level 필터
{app="order"} | json | level="error"
# 3. 특정 trace_id의 로그 (트레이스 → 로그 이동)
{app=~"order|payment"} |= "4bf92f3577b34da6"
# 4. 서비스별 분당 오류 로그 수 (로그로 지표 만들기)
sum by (app) (count_over_time({namespace="kubemart-order"} |= "error" [1m]))
# 5. 느린 요청(duration_ms > 1000) 찾기
{app="order"} | json | duration_ms > 1000
```

### 9) 트레이스: OpenTelemetry

- 앱은 **OTel SDK**(또는 자동 계측)로 스팬을 만들고 W3C `traceparent` 헤더로 컨텍스트를 전파합니다.
- **OTel Collector**가 받아 샘플링·속성 추가(쿠버네티스 메타데이터)·전송을 담당합니다.
- **샘플링**: 전량 수집은 비용이 크므로 비율 샘플링에, 오류·느린 요청을 우선 남기는 tail 샘플링을 조합합니다.
- 로그에 `trace_id`를 남기고, 메트릭에 exemplar를 붙이면 **메트릭 → 트레이스 → 로그**를 클릭으로 오갈 수 있습니다.

### 10) 알림 피로 줄이기

- 한 달 동안 한 번도 행동으로 이어지지 않은 알림은 **삭제하거나 등급을 낮춥니다**.
- 원인 지표(CPU, 메모리)는 페이지 대신 대시보드·티켓으로.
- `for:` 기간과 번 레이트 다중 창(1h+5m, 6h+30m)으로 오탐을 줄입니다.
- 억제 규칙으로 연쇄 알림을 묶고, 계획 작업 시에는 무음을 사용합니다.
- 매주 알림 리뷰: 알림 수, 오탐률, 평균 확인 시간(MTTA)을 지표로 관리합니다.

## 비유로 이해하기

모니터링은 **자동차 계기판과 정비 진단기**입니다.

- **골든 시그널 = 계기판의 네 바늘**. 속도(트래픽), 경고등(오류), 반응 속도(지연), 연료·온도(포화도). 운전 중에는 이 네 개만 봐도 됩니다.
- **USE = 엔진룸 점검표**. 엔진·브레이크·타이어(자원) 각각의 사용률·한계·고장 여부.
- **RED = 승객 체감**. 승객(요청)이 얼마나 많이 타고, 얼마나 불편했고, 얼마나 기다렸나.
- **PromQL = 진단기 명령어**. 원하는 센서 값을 골라 계산해 봅니다.
- **Alertmanager = 경고음 설정**. 엔진 고장(노드 다운)이면 타이어 공기압 경고는 잠시 꺼 두고(억제), 세차 중에는 경고를 끕니다(무음).
- **Grafana = 대시보드 화면 배치**. 가장 중요한 바늘을 정면에, 세부 정보는 아래에.
- **알림 피로 = 계속 울리는 경고음**. 쓸데없이 울리면 결국 아무도 듣지 않게 됩니다.

## 실습

11단계 실습의 7단계(Prometheus·Grafana 맛보기)에서 설치한 kube-prometheus-stack(릴리스 이름 `monitoring`)을 사용합니다. 설치하지 않았다면 그 단계를 먼저 진행하세요.

### 1단계: 지표를 노출하는 앱과 ServiceMonitor

nginx 기본 이미지는 Prometheus 형식 지표를 내지 않으므로, 이 실습은 kube-state-metrics·node-exporter 지표 기반 규칙을 중심으로 진행합니다. 아래 ServiceMonitor는 `/metrics`를 노출하는 자체 앱이 있을 때 그 Service에 맞춰 쓰는 **구성 예시**입니다.

```yaml
# 실습 파일: labs/step16/app-servicemonitor.yaml
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: shop-app
  namespace: monitoring
  labels:
    release: monitoring              # Prometheus가 읽는 셀렉터 레이블(릴리스 이름)
spec:
  namespaceSelector:
    matchNames: ["kubemart-order"]   # 다른 네임스페이스의 Service를 수집
  selector:
    matchLabels:
      app: order
  endpoints:
    - port: http
      path: /metrics
      interval: 30s
      scrapeTimeout: 10s
```

### 2단계: 알림 규칙(PrometheusRule)

```yaml
# 실습 파일: labs/step16/platform-alerts.yaml
apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata:
  name: platform-alerts
  namespace: monitoring
  labels:
    release: monitoring
spec:
  groups:
    - name: workload.rules
      rules:
        - alert: PodCrashLooping
          expr: increase(kube_pod_container_status_restarts_total[15m]) > 3
          for: 5m
          labels:
            severity: warning
          annotations:
            summary: "{{ $labels.namespace }}/{{ $labels.pod }} 재시작 반복"
            description: "15분 동안 3회 넘게 재시작했습니다. logs --previous 로 원인을 확인하세요."
            runbook_url: "https://runbooks.example.internal/k8s/crashloop"
        - alert: PodPendingTooLong
          expr: sum by (namespace, pod) (kube_pod_status_phase{phase="Pending"}) > 0
          for: 15m
          labels:
            severity: warning
          annotations:
            summary: "{{ $labels.namespace }}/{{ $labels.pod }} 15분 이상 Pending"
            runbook_url: "https://runbooks.example.internal/k8s/pending"
        - alert: ContainerMemoryNearLimit
          expr: |
            max by (namespace, pod, container) (container_memory_working_set_bytes{container!=""})
              / on (namespace, pod, container)
            max by (namespace, pod, container) (kube_pod_container_resource_limits{resource="memory"}) > 0.9
          for: 10m
          labels:
            severity: warning
          annotations:
            summary: "{{ $labels.pod }}/{{ $labels.container }} 메모리가 limits의 90% 초과"
    - name: node.rules
      rules:
        - alert: NodeNotReady
          expr: kube_node_status_condition{condition="Ready",status="true"} == 0
          for: 5m
          labels:
            severity: critical
          annotations:
            summary: "{{ $labels.node }} 노드가 5분 넘게 NotReady"
            runbook_url: "https://runbooks.example.internal/k8s/node-notready"
        - alert: NodeFilesystemWillFillIn4h
          expr: predict_linear(node_filesystem_avail_bytes{fstype!="tmpfs"}[6h], 4 * 3600) < 0
          for: 30m
          labels:
            severity: critical
          annotations:
            summary: "{{ $labels.instance }} {{ $labels.mountpoint }} 4시간 내 디스크 고갈 예측"
```

```bash
kubectl apply -f labs/step16/platform-alerts.yaml
kubectl get prometheusrules -n monitoring
kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090
# 브라우저 http://localhost:9090 → Alerts 탭에서 규칙이 보이는지 확인
```

### 3단계: 알림 발생시키기

```bash
# 11단계의 고장 난 워크로드로 CrashLoop·Pending 알림을 유발
kubectl apply -f labs/step11/broken-workloads.yaml
# 약 5~15분 뒤 Prometheus Alerts 탭: Pending → Firing 상태 변화 관찰
kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-alertmanager 9093
# http://localhost:9093 에서 그룹핑된 알림과 레이블 확인
```

```text
PodCrashLooping      firing   namespace="default" pod="crashy-6b7c9d8f4-x2k8p" severity="warning"
PodPendingTooLong    firing   namespace="default" pod="greedy-7f9b6c5d8-q4w7z" severity="warning"
```

### 4단계: Alertmanager 라우팅 설계

kube-prometheus-stack에서는 Helm values의 `alertmanager.config`로 설정합니다. 수신자 연결 정보(웹훅 URL 등)는 Secret으로 관리하세요.

```yaml
# 쿠버네티스 리소스 아님 — Alertmanager 설정 예시 (Helm values의 alertmanager.config)
route:
  receiver: platform-chat
  group_by: ["alertname", "namespace"]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - matchers: ['severity="critical"']
      receiver: oncall-pager
      continue: true                     # 페이지와 동시에 채팅에도 기록
    - matchers: ['namespace=~"kubemart-.*"']
      receiver: kubemart-chat
    - matchers: ['severity="info"']
      receiver: ticket-system
inhibit_rules:
  - source_matchers: ['alertname="NodeNotReady"']   # 노드 다운이면
    target_matchers: ['severity="warning"']          # 그 노드 관련 경고는 억제
    equal: ["node"]
receivers:
  - name: platform-chat
  - name: oncall-pager
  - name: kubemart-chat
  - name: ticket-system
```

계획된 작업 중에는 Alertmanager UI의 **Silences**에서 매처(`namespace="kubemart-order"`)와 만료 시간, 사유를 지정해 무음을 겁니다.

### 5단계: Grafana에서 확인

```bash
kubectl port-forward -n monitoring svc/monitoring-grafana 3000:80
# http://localhost:3000 → Dashboards → Kubernetes / Compute Resources / Namespace (Pods)
# Explore 탭에서 4)의 PromQL 1, 6, 7, 12번을 직접 실행해 보기
```

### 6단계: 정리

```bash
kubectl delete -f labs/step16/platform-alerts.yaml
kubectl delete -f labs/step11/broken-workloads.yaml --ignore-not-found
```

## 자주 하는 실수

- **원인 지표로 페이지**: CPU 80%마다 호출하면 알림 피로로 진짜 장애를 놓칩니다. 증상(SLO) 기반으로 페이지하세요.
- **카운터를 rate 없이 그래프화**: 계속 올라가는 선만 보입니다. `rate()`·`increase()`를 쓰세요.
- **평균만 보기**: 평균 지연은 소수의 아주 느린 요청을 숨깁니다. p95·p99를 함께 보세요.
- **고카디널리티 레이블**: 사용자 ID·요청 ID를 메트릭 레이블이나 Loki 레이블로 쓰면 저장소가 폭발합니다. 그런 값은 로그 본문·트레이스 속성으로.
- **ServiceMonitor 셀렉터 레이블 누락**: 규칙·대상이 조용히 무시됩니다. `release` 레이블 등 Prometheus의 선택 조건을 확인하세요.
- **런북 없는 알림**: 새벽에 받은 사람이 할 일을 모릅니다. `runbook_url`은 필수 어노테이션으로.
- **무음을 만료 없이**: 작업이 끝나도 알림이 꺼진 채 남습니다. 무음에는 항상 만료 시간과 사유를.
- **대시보드 수작업 관리**: 누군가 고치면 이력이 없습니다. JSON으로 Git에 두고 프로비저닝하세요.

## 정리

- **알림은 증상(골든 시그널·RED·SLO)**, **진단은 원인(USE·상태 지표)**으로 나눕니다.
- 계층별(클러스터·노드·Pod·앱) 핵심 지표와 **18개 PromQL**을 손에 익히고, `rate`·`histogram_quantile`·`predict_linear` 같은 함수의 쓰임새를 이해합니다.
- **PrometheusRule**에는 `for`·`severity`·`runbook_url`을, **Alertmanager**에는 그룹핑·라우팅·억제·무음을 설계합니다.
- **Grafana**는 SLO → 골든 시그널 → 자원 → 의존성 → 로그 순서로, **Loki**는 낮은 카디널리티 레이블로, **OpenTelemetry**는 trace_id로 세 신호를 연결합니다.
- 알림은 매주 다듬습니다. 다음에 장애가 나면 [장애 대처 요령](/learn/incident-response)의 트리와 이 대시보드를 함께 펼쳐 보세요.
