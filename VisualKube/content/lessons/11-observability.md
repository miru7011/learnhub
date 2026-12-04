---
step: 11
slug: observability
title: "관측 가능성과 장애 대응"
subtitle: "로그·메트릭·트레이스, Prometheus·Grafana, kubectl 진단 도구와 플레이북"
level: "중급"
duration: "150분"
objectives:
  - "로그·메트릭·트레이스의 차이와 쿠버네티스에서 각각을 수집하는 대표 도구(Prometheus, Grafana, Loki, OpenTelemetry)를 설명할 수 있다."
  - "kubectl logs·describe·events·top·debug로 문제 Pod의 원인을 체계적으로 좁혀 갈 수 있다."
  - "CrashLoopBackOff, ImagePullBackOff, Pending, OOMKilled 상황을 재현하고 플레이북에 따라 원인을 찾아 해결할 수 있다."
diagram: "step11-observability.svg"
diagramAlt: "클러스터의 Pod와 노드에서 나온 메트릭은 Prometheus가 수집해 Alertmanager로 알림을 보내고, 로그는 수집 에이전트를 거쳐 Loki로, 트레이스는 OpenTelemetry Collector를 거쳐 트레이스 저장소로 모인 뒤, Grafana 대시보드 하나에서 세 신호를 함께 보는 구조도"
diagramCaption: "그림 11-1. 관측 가능성의 세 기둥(메트릭·로그·트레이스)과 수집·시각화 흐름"
tags: ["observability", "prometheus", "grafana", "logging", "troubleshooting"]
quiz:
  - question: "컨테이너가 재시작된 뒤, 재시작 직전(이전 컨테이너)의 로그를 보는 명령은?"
    options: ["kubectl get logs <pod> --old", "kubectl describe logs <pod>", "kubectl logs <pod> --previous", "kubectl top <pod> --logs"]
    answer: 2
    explanation: "--previous(-p)는 직전에 종료된 컨테이너 인스턴스의 로그를 보여 줍니다. CrashLoopBackOff 원인 분석의 첫걸음입니다."
  - question: "컨테이너 종료 코드 137과 Reason: OOMKilled 가 함께 보인다면 가장 먼저 의심할 것은?"
    options: ["이미지 이름 오타", "RBAC 권한 부족", "Service 셀렉터 오류", "메모리 limits 초과"]
    answer: 3
    explanation: "137 = 128 + 9(SIGKILL). 메모리 limits를 넘어 커널 OOM killer가 프로세스를 강제 종료한 것입니다. 실제 사용량을 측정해 limits를 조정하거나 메모리 누수를 찾습니다."
  - question: "Pod가 Pending 상태이고 이벤트에 '0/3 nodes are available: 3 Insufficient cpu.'가 보인다. 올바른 조치는?"
    options: ["requests.cpu를 줄이거나 노드 용량을 늘린다", "이미지를 다시 빌드한다", "livenessProbe를 제거한다", "Service를 다시 만든다"]
    answer: 0
    explanation: "스케줄러는 requests 기준으로 노드를 고릅니다. 요청이 너무 크거나 클러스터 여유가 없으면 배치할 노드가 없어 Pending에 머뭅니다."
  - question: "Prometheus의 기본 수집 방식은?"
    options: ["애플리케이션이 Prometheus로 push한다", "Prometheus가 대상의 /metrics 엔드포인트를 주기적으로 pull(scrape)한다", "로그 파일을 파싱한다", "etcd에서 직접 읽는다"]
    answer: 1
    explanation: "Prometheus는 서비스 디스커버리로 찾은 대상을 주기적으로 스크레이프합니다. 짧게 끝나는 배치 작업 등 예외적인 경우에만 Pushgateway를 씁니다."
  - question: "distroless처럼 셸이 없는 이미지의 실행 중 Pod를 조사할 때 적합한 방법은?"
    options: ["이미지에 bash를 추가해 다시 배포한다", "노드를 재부팅한다", "kubectl debug로 임시(ephemeral) 디버그 컨테이너를 붙인다", "kubectl exec는 항상 동작하므로 그대로 쓴다"]
    answer: 2
    explanation: "kubectl debug -it <pod> --image=busybox:1.36 --target=<컨테이너> 로 같은 Pod에 임시 컨테이너를 붙여 프로세스 네임스페이스를 공유하며 조사할 수 있습니다."
  - question: "ImagePullBackOff의 원인으로 거리가 먼 것은?"
    options: ["이미지 이름·태그 오타", "비공개 레지스트리 인증 정보(imagePullSecrets) 누락", "레지스트리 접근 불가(네트워크)", "readinessProbe 경로 오류"]
    answer: 3
    explanation: "readinessProbe 문제는 이미지가 받아져 컨테이너가 실행된 뒤의 일입니다. ImagePullBackOff는 이미지를 받아오지 못하는 단계의 문제입니다."
---

## 핵심 개념

배포했다고 끝이 아닙니다. 운영은 **"지금 잘 돌고 있는가? 아니라면 왜인가?"**에 빠르게 답하는 일입니다. 시스템 외부에서 나오는 신호만으로 내부 상태를 추론할 수 있는 성질을 **관측 가능성(observability)**이라고 합니다.

![메트릭·로그·트레이스 수집과 시각화 구조](/diagrams/step11-observability.svg)
*그림 11-1. 관측 가능성의 세 기둥(메트릭·로그·트레이스)과 수집·시각화 흐름*

### 1) 관측 가능성의 세 기둥

| 신호 | 답하는 질문 | 형태 | 대표 도구 |
|---|---|---|---|
| **메트릭** | 얼마나? 언제부터? (추세·임계치) | 시계열 숫자 | Prometheus, metrics-server |
| **로그** | 무슨 일이 있었나? (개별 사건) | 텍스트·구조화 이벤트 | kubectl logs, Loki, Elasticsearch/OpenSearch, Fluent Bit |
| **트레이스** | 요청이 어디서 느려졌나? (서비스 간 경로) | 스팬(span)의 트리 | OpenTelemetry, Jaeger, Tempo |

**OpenTelemetry(OTel)**는 세 신호를 수집·전송하는 벤더 중립 표준(API, SDK, Collector)입니다. 앱은 OTel SDK로 계측하고, Collector가 받아 원하는 백엔드로 보냅니다.

### 2) 쿠버네티스의 기본 진단 도구

| 명령 | 보는 것 |
|---|---|
| `kubectl get pods -o wide` | 상태(STATUS), 재시작 횟수, 노드 |
| `kubectl describe pod <p>` | 조건, 컨테이너 상태와 **종료 사유(Last State)**, **이벤트** |
| `kubectl logs <p> [-c 컨테이너] [--previous] [-f]` | 컨테이너 표준 출력·오류 |
| `kubectl get events --sort-by=.lastTimestamp` / `kubectl events` | 네임스페이스의 최근 사건 |
| `kubectl top pods/nodes` | 현재 CPU·메모리 사용량 (metrics-server 필요) |
| `kubectl debug` | 임시 디버그 컨테이너, Pod 복제본 디버깅, 노드 디버깅 |
| `kubectl exec -it <p> -- sh` | 컨테이너 안에서 명령 실행 |

> [!NOTE]
> 쿠버네티스 이벤트는 기본적으로 **약 1시간**만 보관됩니다. 장애가 지나간 뒤 원인을 보려면 이벤트를 로그 시스템으로 내보내는 구성(event exporter 등)이 필요합니다.

### 3) Prometheus와 Grafana

- **Prometheus**: 대상의 `/metrics` 엔드포인트를 주기적으로 **pull(스크레이프)**해 시계열 DB에 저장하고, **PromQL**로 조회합니다. 쿠버네티스 API로 대상을 자동 발견합니다.
- **Alertmanager**: Prometheus 알림 규칙이 발생시킨 알림을 묶고(그룹핑), 중복 제거·침묵(silence)·라우팅해 Slack, 이메일, 온콜 도구로 보냅니다.
- **Grafana**: Prometheus, Loki, Tempo 등 여러 데이터 소스를 한 대시보드에서 시각화합니다.
- **kube-prometheus-stack** Helm 차트는 Prometheus Operator, Prometheus, Alertmanager, Grafana, node-exporter, kube-state-metrics를 한 번에 설치합니다.

꼭 알아야 할 메트릭 출처
- **node-exporter**: 노드의 CPU·메모리·디스크·네트워크.
- **kube-state-metrics**: 오브젝트 상태(Deployment 가용 replicas, Pod 재시작 수, Pending Pod 수).
- **cAdvisor(kubelet 내장)**: 컨테이너별 자원 사용량.
- **애플리케이션 메트릭**: 요청 수, 오류율, 지연 시간 — 이른바 **RED(Rate, Errors, Duration)**.

### 4) Pod 상태와 장애 유형

![장애 유형별 진단 흐름](/diagrams/troubleshooting-flow.svg)
*그림 11-2. 장애 유형별 진단 흐름*

| 증상 | 의미 | 주요 원인 | 먼저 볼 것 |
|---|---|---|---|
| **Pending** | 아직 노드에 배치되지 않음 | 자원 부족, nodeSelector/affinity 불일치, taint, PVC 미바인딩 | `describe pod`의 Events(FailedScheduling) |
| **ImagePullBackOff / ErrImagePull** | 이미지를 받지 못함 | 이름·태그 오타, 비공개 레지스트리 인증, 네트워크, 요청 한도 | `describe pod`의 Events(Failed to pull) |
| **CrashLoopBackOff** | 시작 후 계속 종료되어 재시작 대기 | 앱 오류, 설정·환경 변수 누락, 잘못된 command, liveness 실패 | `logs --previous`, Last State의 Exit Code |
| **OOMKilled** | 메모리 limits 초과로 강제 종료(Exit 137) | limits 과소, 메모리 누수, JVM 등 힙 설정 | `describe pod`의 Last State, `top`, 메모리 메트릭 |
| **Running인데 0/1 Ready** | readiness 실패 | 앱 미준비, 프로브 경로·포트 오류, 의존 서비스 장애 | `describe pod`의 Readiness probe failed 이벤트 |
| **CreateContainerConfigError** | 컨테이너 구성 실패 | 참조한 ConfigMap·Secret·키 없음 | `describe pod`의 Events |

**CrashLoopBackOff**에서 재시작 대기 시간은 10초, 20초, 40초…처럼 지수적으로 늘어나며 **최대 5분**에서 멈춥니다. 10분 동안 문제없이 실행되면 대기 시간이 초기화됩니다.

## 비유로 이해하기

**병원 진료**로 생각해 봅시다.

- **메트릭 = 활력 징후 모니터**. 맥박·혈압·체온을 계속 기록하고, 기준을 넘으면 경보(Alertmanager)가 울립니다. "언제부터 이상했는지"를 알려 줍니다.
- **로그 = 진료 기록지**. "14시 02분 두통 호소, 14시 05분 진통제 투여"처럼 개별 사건을 시간순으로 남깁니다.
- **트레이스 = 환자 동선 추적**. 접수 → 검사실 → 영상의학과 → 진료실 중 어디서 오래 기다렸는지 보여 줍니다.
- **kubectl describe = 차트 요약표**. 현재 상태와 최근 처치(이벤트)를 한눈에 봅니다.
- **kubectl debug = 왕진 키트**. 환자(컨테이너)에게 도구가 없어도 의사가 가방을 들고 와서 같은 방에서 검사합니다.
- **플레이북 = 응급실 매뉴얼**. 증상(CrashLoopBackOff)별로 무엇부터 확인할지 정해 두면, 새벽 3시에 호출을 받아도 침착하게 대응할 수 있습니다.

## 실습

일부러 고장 난 워크로드 네 개를 배포하고, 플레이북 순서대로 원인을 찾습니다.

### 1단계: 장애 시나리오 배포

```yaml
# 실습 파일: labs/step11/broken-workloads.yaml
# 1) CrashLoopBackOff: 시작하자마자 오류로 종료하는 앱
apiVersion: apps/v1
kind: Deployment
metadata:
  name: crashy
spec:
  replicas: 1
  selector:
    matchLabels:
      app: crashy
  template:
    metadata:
      labels:
        app: crashy
    spec:
      containers:
        - name: app
          image: busybox:1.36
          command: ["/bin/sh", "-c", "echo 'loading config...'; echo 'FATAL: DATABASE_URL is not set' >&2; exit 1"]
---
# 2) ImagePullBackOff: 존재하지 않는 태그
apiVersion: apps/v1
kind: Deployment
metadata:
  name: pully
spec:
  replicas: 1
  selector:
    matchLabels:
      app: pully
  template:
    metadata:
      labels:
        app: pully
    spec:
      containers:
        - name: app
          image: nginx:0.0.0-typo
---
# 3) Pending: 어떤 노드도 줄 수 없는 CPU 요청
apiVersion: apps/v1
kind: Deployment
metadata:
  name: greedy
spec:
  replicas: 1
  selector:
    matchLabels:
      app: greedy
  template:
    metadata:
      labels:
        app: greedy
    spec:
      containers:
        - name: app
          image: nginx:1.27
          resources:
            requests:
              cpu: "64"          # 64코어 요청
---
# 4) OOMKilled: limits(32Mi)를 넘을 때까지 메모리를 계속 쓰는 앱
apiVersion: apps/v1
kind: Deployment
metadata:
  name: hungry
spec:
  replicas: 1
  selector:
    matchLabels:
      app: hungry
  template:
    metadata:
      labels:
        app: hungry
    spec:
      containers:
        - name: app
          image: busybox:1.36
          # 줄바꿈이 없는 /dev/zero를 tail이 '마지막 줄'로 버퍼링하느라 메모리가 끝없이 늘어난다
          command: ["/bin/sh", "-c", "echo 'allocating...'; tail /dev/zero"]
          resources:
            requests:
              memory: 16Mi
            limits:
              memory: 32Mi
```

```bash
kubectl apply -f labs/step11/broken-workloads.yaml
sleep 60   # 증상이 나타날 때까지 잠시 대기
kubectl get pods
```

```text
NAME                      READY   STATUS             RESTARTS      AGE
crashy-6b7c9d8f4-x2k8p    0/1     CrashLoopBackOff   3 (30s ago)   70s
greedy-7f9b6c5d8-q4w7z    0/1     Pending            0             70s
hungry-5d8c7b6f9-m3n2p    0/1     CrashLoopBackOff   3 (25s ago)   70s
pully-8c6d5f7b9-t5r6s     0/1     ImagePullBackOff   0             70s
```

`hungry`의 STATUS는 종료 직후 잠깐 `OOMKilled`로 보였다가 재시작 대기 중에는 `CrashLoopBackOff`로 바뀝니다. 진짜 종료 사유는 5단계처럼 `describe`의 Last State에서 확인합니다.

### 2단계: CrashLoopBackOff 진단

```bash
# ① 상태와 종료 사유
kubectl describe pod -l app=crashy | grep -A5 "Last State"
# ② 직전 컨테이너의 로그 — 가장 중요한 단서
kubectl logs deploy/crashy --previous
```

```text
    Last State:     Terminated
      Reason:       Error
      Exit Code:    1
loading config...
FATAL: DATABASE_URL is not set
```

원인: 필수 환경 변수 누락. 해결: ConfigMap·Secret으로 `DATABASE_URL`을 주입(7단계)하거나 command를 고칩니다.

### 3단계: ImagePullBackOff 진단

```bash
kubectl describe pod -l app=pully | sed -n '/Events/,$p'
```

```text
Events:
  Type     Reason     Message
  ----     ------     -------
  Normal   Pulling    Pulling image "nginx:0.0.0-typo"
  Warning  Failed     Failed to pull image "nginx:0.0.0-typo": ... not found
  Warning  Failed     Error: ErrImagePull
  Normal   BackOff    Back-off pulling image "nginx:0.0.0-typo"
```

해결: 올바른 태그로 수정합니다.

```bash
kubectl set image deployment/pully app=nginx:1.27
kubectl rollout status deployment/pully
```

비공개 레지스트리라면 `kubectl create secret docker-registry`로 자격 증명을 만들고 Pod의 `imagePullSecrets`(또는 ServiceAccount)에 연결합니다.

### 4단계: Pending 진단

```bash
kubectl describe pod -l app=greedy | sed -n '/Events/,$p'
# 노드별 할당 가능 자원과 이미 요청된 양 확인
kubectl describe nodes | grep -A8 "Allocated resources"
```

```text
Warning  FailedScheduling  default-scheduler  0/3 nodes are available: 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: }, 2 Insufficient cpu. ...
```

해결: 실제 필요량에 맞게 requests를 줄입니다.

```bash
kubectl set resources deployment/greedy -c app --requests=cpu=100m
```

### 5단계: OOMKilled 진단

```bash
kubectl describe pod -l app=hungry | grep -B2 -A6 "Last State"
kubectl top pod -l app=hungry --containers
```

```text
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
```

해결: 측정한 실제 사용량에 여유를 더해 limits를 올리거나, 앱의 메모리 사용(캐시 크기, 힙 설정)을 줄입니다.

```bash
kubectl set resources deployment/hungry -c app --limits=memory=256Mi --requests=memory=128Mi
```

### 6단계: kubectl debug

```bash
# 실행 중인 Pod에 임시 디버그 컨테이너 붙이기 (대상 컨테이너의 프로세스 공간 공유)
kubectl run target --image=nginx:1.27
kubectl wait --for=condition=Ready pod/target --timeout=60s
kubectl debug -it target --image=busybox:1.36 --target=target -- sh
# (디버그 셸 안에서) ps aux 로 nginx 프로세스 확인, wget -qO- localhost 로 응답 확인

# 노드 디버깅: 노드의 호스트 파일시스템이 /host에 마운트된 Pod 생성
kubectl debug node/visualkube-worker -it --image=busybox:1.36
# (셸 안에서) ls /host/var/log/pods
```

### 7단계: Prometheus·Grafana 맛보기 (선택)

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm install monitoring prometheus-community/kube-prometheus-stack -n monitoring --create-namespace

kubectl get pods -n monitoring
kubectl port-forward -n monitoring svc/monitoring-grafana 3000:80
# 브라우저에서 http://localhost:3000 접속. 초기 관리자 비밀번호는 monitoring-grafana Secret에서 확인
```

Prometheus UI(`kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090`)에서 다음 PromQL을 실행해 보세요.

```text
# 최근 15분 동안 재시작이 발생한 컨테이너
increase(kube_pod_container_status_restarts_total[15m]) > 0

# 네임스페이스별 CPU 사용량(코어)
sum by (namespace) (rate(container_cpu_usage_seconds_total{container!=""}[5m]))

# 메모리 사용량이 limits의 90%를 넘은 컨테이너
max by (namespace, pod, container) (container_memory_working_set_bytes{container!=""})
  / on (namespace, pod, container) max by (namespace, pod, container) (kube_pod_container_resource_limits{resource="memory"}) > 0.9
```

> [!WARNING]
> kube-prometheus-stack은 메모리를 꽤 사용합니다. 로컬 클러스터 자원이 부족하면 다른 실습 리소스를 먼저 정리하세요. 실습이 끝나면 `helm uninstall monitoring -n monitoring`으로 지웁니다.

### 8단계: 정리

```bash
kubectl delete -f labs/step11/broken-workloads.yaml
kubectl delete pod target --ignore-not-found
kubectl get pods -o name | grep node-debugger | xargs -r kubectl delete
```

## 자주 하는 실수

- **`kubectl logs`만 보고 `--previous`를 빼먹기**: CrashLoopBackOff에서는 현재 컨테이너가 막 시작했거나 대기 중이라 로그가 비어 있을 수 있습니다. 직전 컨테이너 로그가 핵심입니다.
- **이벤트를 확인하지 않기**: Pending, ImagePullBackOff, 프로브 실패의 원인은 대부분 `describe`의 Events에 그대로 적혀 있습니다.
- **로그를 파일로만 쓰기**: 컨테이너 앱은 **표준 출력(stdout/stderr)**으로 로그를 내야 kubelet과 수집 에이전트가 가져갑니다. 가능하면 JSON 같은 구조화 로그를 쓰세요.
- **limits 없는 메모리, 혹은 너무 빠듯한 limits**: 없으면 노드 전체가 위험하고, 너무 낮으면 OOMKilled가 반복됩니다. 메트릭으로 실제 사용량(p95 등)을 측정해 정하세요.
- **알림 폭탄**: 모든 경고를 알림으로 보내면 정작 중요한 알림을 놓칩니다. 사용자 영향(오류율, 지연 시간) 중심으로 알림을 설계하세요.
- **증상 대신 원인을 추측해 재시작부터 하기**: 재시작으로 증상이 사라지면 원인 증거(로그, 상태)도 사라집니다. 먼저 `describe`와 `logs --previous`로 증거를 남기세요.

## 정리

- 관측 가능성은 **메트릭(얼마나) · 로그(무엇이) · 트레이스(어디서)** 세 신호로 구성되며, Prometheus·Loki·OpenTelemetry·Grafana가 대표 스택입니다.
- 진단 순서: **`get` → `describe`(Events, Last State) → `logs --previous` → `top` → `debug`**.
- **CrashLoopBackOff**는 로그, **ImagePullBackOff**는 이미지 이름·인증, **Pending**은 스케줄링 이벤트, **OOMKilled**는 메모리 limits부터 확인합니다.
- 다음 단계부터는 지금까지 배운 것을 묶어, 실제 서비스를 운영하는 조직이 쿠버네티스를 **어떻게 구성하고 운영하는지** 살펴봅니다.
