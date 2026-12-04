---
step: 14
slug: ops-kubectl
title: "운영 현장의 kubectl 실전"
subtitle: "컨텍스트 확인부터 조회·로그·디버그·배포·노드 운영까지, 명령별 사용 시점과 주의점"
level: "고급"
duration: "180분"
objectives:
  - "kubeconfig·컨텍스트·네임스페이스를 안전하게 전환하고, 프로덕션에서 명령을 실행하기 전 확인 절차를 습관화할 수 있다."
  - "get·describe·events·logs·exec·port-forward·debug를 조합해 문제 Pod의 상태와 원인을 빠르게 좁혀 갈 수 있다."
  - "apply·diff·rollout·scale·cordon·drain·taint·auth can-i 등 변경 명령의 영향 범위를 이해하고 안전하게 운영 작업을 수행할 수 있다."
diagram: "step14-ops-kubectl.svg"
diagramAlt: "kubectl이 kubeconfig에서 현재 컨텍스트(클러스터·사용자·네임스페이스)를 읽고, API Server에 HTTPS 요청을 보내 인증·인가·어드미션을 거친 뒤 etcd를 읽거나 쓰는 흐름. 읽기 명령과 쓰기 명령의 경로 차이를 함께 표시"
diagramCaption: "그림 14-1. kubectl 명령 하나가 지나가는 길: kubeconfig → API Server → etcd"
tags: ["kubectl", "operations", "troubleshooting", "cli"]
quiz:
  - question: "프로덕션 클러스터에서 변경 명령을 실행하기 직전에 가장 먼저 확인해야 하는 것은?"
    options: ["kubectl 버전", "현재 컨텍스트와 네임스페이스", "노드 수", "이미지 태그"]
    answer: 1
    explanation: "엉뚱한 클러스터나 네임스페이스에 명령을 보내는 사고가 가장 흔합니다. kubectl config current-context와 기본 네임스페이스를 확인하고, 변경 명령에는 -n과 --context를 명시하는 습관을 들이세요."
  - question: "실제 변경 없이 API Server의 검증·어드미션(정책 포함)까지 통과하는지 확인하는 옵션은?"
    options: ["--dry-run=client", "--validate=false", "--dry-run=server", "--force"]
    answer: 2
    explanation: "--dry-run=client는 로컬에서 객체만 만들어 보고, --dry-run=server는 API Server로 보내 기본값 채우기·검증·어드미션 웹훅까지 거친 결과를 받되 저장하지 않습니다."
  - question: "kubectl drain 이 PodDisruptionBudget을 지키는 이유는?"
    options: ["Pod를 delete로 지우기 때문", "DaemonSet만 옮기기 때문", "노드를 재부팅하기 때문", "Eviction API로 축출을 요청하기 때문"]
    answer: 3
    explanation: "drain은 Pod마다 Eviction을 요청하고, API Server는 PDB를 위반하는 축출을 거부합니다. 그래서 drain은 재시도하며 기다립니다."
  - question: "kubectl delete pod --grace-period=0 --force 의 위험으로 옳은 것은?"
    options: ["API에서 오브젝트만 즉시 제거되어, 노드에서 실제 프로세스가 아직 돌고 있을 수 있다", "Pod가 더 천천히 지워진다", "Deployment가 삭제된다", "PVC가 삭제된다"]
    answer: 0
    explanation: "강제 삭제는 kubelet의 종료 확인을 기다리지 않습니다. StatefulSet처럼 같은 이름의 Pod가 둘 동시에 실행되면 데이터가 손상될 수 있으므로 노드가 확실히 죽은 경우에만 씁니다."
  - question: "셸이 없는 distroless 컨테이너를 조사할 때 가장 적절한 명령은?"
    options: ["kubectl exec -it pod -- bash", "kubectl debug -it pod --image=busybox:1.36 --target=app", "kubectl attach pod", "kubectl cp pod:/bin/sh ."]
    answer: 1
    explanation: "kubectl debug는 실행 중인 Pod에 임시(ephemeral) 컨테이너를 붙입니다. --target으로 대상 컨테이너의 프로세스 네임스페이스를 공유해 ps, /proc 등을 볼 수 있습니다."
  - question: "특정 ServiceAccount가 secrets를 읽을 수 있는지 확인하는 명령은?"
    options: ["kubectl get secrets --as=sa", "kubectl describe sa app", "kubectl auth can-i get secrets -n team-a --as=system:serviceaccount:team-a:app", "kubectl rbac check"]
    answer: 2
    explanation: "kubectl auth can-i는 실제 인가 판단을 API Server에 물어봅니다. --as로 다른 사용자·ServiceAccount를 가장(impersonate)하려면 그 권한이 있어야 합니다."
---

## 핵심 개념

12·13단계에서 운영 조직과 절차를 살펴봤다면, 이번 단계는 **현장에서 손에 익혀야 할 kubectl 사용법**입니다. 운영자가 하루에 치는 명령의 대부분은 수십 개 명령의 조합이고, 사고는 대개 "어디에(컨텍스트) 무엇을(범위) 보냈는지" 확인하지 않은 순간에 일어납니다. 각 명령을 **언제 쓰나 → 명령 → 예상 출력 → 주의** 순서로 정리합니다. 장애 상황별 적용은 [장애 대처 요령](/learn/incident-response), 지표 기반 판단은 [모니터링 심화](/learn/monitoring-in-depth)에서 이어집니다.

![kubectl 명령이 처리되는 경로](/diagrams/step14-ops-kubectl.svg)
*그림 14-1. kubectl 명령 하나가 지나가는 길: kubeconfig → API Server → etcd*

### 0) 안전 수칙 다섯 가지

> [!WARNING]
> 1. **명령 전 컨텍스트·네임스페이스 확인** — 프롬프트에 표시하고, 변경 명령에는 `--context`·`-n`을 명시합니다.
> 2. **변경 전 미리 보기** — `kubectl diff`, `--dry-run=server`로 결과를 먼저 봅니다.
> 3. **대량 삭제 금지** — `delete --all`, `-A`와 결합한 삭제, 넓은 레이블 셀렉터 삭제는 운영에서 쓰지 않습니다.
> 4. **원천은 Git** — 긴급 조치로 바꾼 값은 반드시 설정 저장소에 반영합니다(GitOps 드리프트 방지).
> 5. **증거 먼저** — 재시작·삭제 전에 `describe`와 `logs --previous`로 증거를 남깁니다.

### 1) kubeconfig, 컨텍스트, 네임스페이스

![컨텍스트와 네임스페이스의 관계](/diagrams/kube-context.svg)
*그림 14-2. 컨텍스트 = 클러스터 + 사용자 + 기본 네임스페이스의 이름표. 같은 클러스터를 다른 네임스페이스로 보는 컨텍스트를 여러 개 둘 수 있다.*

**언제 쓰나**: 작업을 시작할 때, 다른 클러스터로 넘어갈 때, 명령 결과가 "예상과 다를" 때.

```bash
kubectl config get-contexts                          # 목록, * 표시가 현재 컨텍스트
kubectl config current-context
kubectl config use-context prod-kubemart             # 컨텍스트 전환
kubectl config set-context --current --namespace=kubemart-order   # 현재 컨텍스트의 기본 네임스페이스 변경
kubectl config view --minify                         # 현재 컨텍스트에 해당하는 설정만 보기(인증 정보는 가려짐)
KUBECONFIG=~/.kube/prod.yaml kubectl get nodes       # 파일 단위로 분리해 실수 방지
```

```text
CURRENT   NAME              CLUSTER           AUTHINFO          NAMESPACE
          kind-visualkube   kind-visualkube   kind-visualkube
*         prod-kubemart     prod-kubemart     oncall-readonly   kubemart-order
```

**주의**: kubectx·kubens 같은 도구(`kubectx prod-kubemart`, `kubens kubemart-order`)는 전환을 빠르게 해 주지만, 빠른 만큼 실수도 빠릅니다. 운영 컨텍스트는 **읽기 전용 사용자**로 기본 설정하고, 쓰기 권한 컨텍스트는 이름에 `-admin`을 붙여 구분하는 팀이 많습니다.

### 2) 조회: get

**언제 쓰나**: 상태를 한눈에 볼 때. 거의 모든 조사의 출발점입니다.

```bash
kubectl get pods -o wide                             # IP, 노드, 재시작 횟수
kubectl get pods -A --field-selector=status.phase!=Running   # 전 네임스페이스의 비정상 Pod
kubectl get pods -l app=order,version=1.4.2          # 레이블로 범위 좁히기
kubectl get pods --sort-by=.status.containerStatuses[0].restartCount   # 재시작 많은 순(오름차순)
kubectl get deploy order -o yaml                     # 전체 정의(spec + status)
kubectl get pod order-7c9-abc -o jsonpath='{.status.containerStatuses[*].lastState.terminated.reason}{"\n"}'
kubectl get pods -o custom-columns=NAME:.metadata.name,NODE:.spec.nodeName,QOS:.status.qosClass
kubectl get pods -w                                  # 변화 실시간 관찰 (Ctrl+C로 종료)
```

```text
NAME                     NODE              QOS
order-7c9d8b6f5-2kq9x    ip-10-0-1-23      Burstable
order-7c9d8b6f5-8vnmz    ip-10-0-2-41      Burstable
```

**주의**: `-A`와 `-o yaml`을 함께 쓰면 출력이 거대해지고 API Server에 부담을 줍니다. 대형 클러스터에서는 레이블·필드 셀렉터로 먼저 좁히세요. `--field-selector`는 리소스마다 지원 필드가 제한적입니다(Pod는 `status.phase`, `spec.nodeName` 등).

### 3) 상세와 이벤트: describe, events

**언제 쓰나**: "왜 이 상태인가?"가 궁금할 때. Pending, 이미지 오류, 프로브 실패, 스케줄링 실패의 답은 대부분 Events에 있습니다.

```bash
kubectl describe pod order-7c9d8b6f5-2kq9x -n kubemart-order
kubectl get events -n kubemart-order --sort-by=.lastTimestamp | tail -20
kubectl get events -A --field-selector type=Warning --sort-by=.lastTimestamp
kubectl events -n kubemart-order --for pod/order-7c9d8b6f5-2kq9x   # 특정 오브젝트 이벤트만
```

```text
LAST SEEN   TYPE      REASON      OBJECT                      MESSAGE
2m          Warning   Unhealthy   pod/order-7c9d8b6f5-2kq9x   Readiness probe failed: HTTP probe failed with statuscode: 503
```

**주의**: 이벤트는 기본적으로 약 1시간만 보관됩니다. 장애가 지나가면 사라지므로, 이벤트를 로그 시스템으로 내보내는 구성이 필요합니다([모니터링 심화](/learn/monitoring-in-depth)).

### 4) 로그: logs

**언제 쓰나**: 애플리케이션이 무엇을 말하고 있는지 볼 때.

```bash
kubectl logs deploy/order -n kubemart-order --since=10m          # Deployment의 Pod 하나 선택
kubectl logs order-7c9d8b6f5-2kq9x -c app --previous             # 직전에 죽은 컨테이너
kubectl logs -l app=order --all-containers --prefix --tail=50    # 여러 Pod를 한 번에 (접두사로 구분)
kubectl logs order-7c9d8b6f5-2kq9x -f --timestamps               # 실시간 + 타임스탬프
```

```text
[pod/order-7c9d8b6f5-2kq9x/app] {"level":"error","msg":"db timeout","trace_id":"4bf92f35..."}
```

**주의**: `-l` 셀렉터 로그는 기본적으로 동시에 따라가는 Pod 수에 제한이 있습니다(`--max-log-requests`). 여러 Pod의 로그를 오래 보려면 stern 같은 도구나 Loki를 쓰는 편이 효율적입니다.

### 5) 실행과 접속: exec, port-forward, cp

**언제 쓰나**: 컨테이너 안에서 설정·연결을 직접 확인하거나, 내부 전용 서비스(관리 UI, DB)에 잠시 접속할 때.

```bash
kubectl exec -it deploy/order -n kubemart-order -- sh            # 셸 접속
kubectl exec deploy/order -- env | grep -v -i -E 'pass|secret|token'   # 환경 변수 확인(비밀값 제외)
kubectl port-forward svc/order 8080:80 -n kubemart-order         # 내 PC 8080 → Service 80
kubectl cp kubemart-order/order-7c9d8b6f5-2kq9x:/tmp/heap.hprof ./heap.hprof -c app   # 파일 복사(컨테이너에 tar 필요)
```

```text
Forwarding from 127.0.0.1:8080 -> 80
Handling connection for 8080
```

**주의**: 운영 컨테이너 안에서 설정 파일을 고치는 것은 금지입니다(재시작 시 사라지고 감사 추적이 어렵습니다). `exec`과 `port-forward`는 감사 로그에 남으며, 많은 조직이 운영에서 이 권한(`pods/exec`, `pods/portforward`)을 온콜 역할로 제한합니다.

### 6) 디버깅: debug

![임시 디버그 컨테이너 구조](/diagrams/ephemeral-debug.svg)
*그림 14-3. kubectl debug는 실행 중인 Pod에 임시 컨테이너를 추가하고, --target으로 대상 컨테이너의 프로세스 공간을 공유한다.*

**언제 쓰나**: 셸이 없는 이미지, 네트워크 도구가 필요한 경우, 노드 자체를 조사할 때.

```bash
# ① 실행 중인 Pod에 임시 컨테이너 추가 (재시작 없음)
kubectl debug -it order-7c9d8b6f5-2kq9x -n kubemart-order --image=busybox:1.36 --target=app -- sh

# ② Pod를 복제해 명령을 바꿔 띄우기 (CrashLoopBackOff 앱을 sleep으로 띄워 내부 조사)
kubectl debug order-7c9d8b6f5-2kq9x -n kubemart-order -it --copy-to=order-debug \
  --container=app -- sh

# ③ 노드 디버깅 (호스트 파일시스템이 /host 에 마운트된 Pod)
kubectl debug node/ip-10-0-1-23 -it --image=busybox:1.36
```

```text
Defaulting debug container name to debugger-x7k2p.
/ # ps
PID   USER     TIME  COMMAND
    1 1000      0:03 /app/server
   27 root      0:00 sh
```

**주의**: 임시 컨테이너는 한 번 추가하면 Pod에서 제거할 수 없고(Pod가 사라질 때 함께 사라짐), restricted Pod Security 네임스페이스에서는 보안 컨텍스트 조건을 만족해야 합니다. `--copy-to`로 만든 복제 Pod와 노드 디버그 Pod는 **조사 후 반드시 삭제**하세요.

### 7) 배포 운영: apply, diff, rollout, set, scale

![rollout undo 흐름](/diagrams/rollout-undo.svg)
*그림 14-4. rollout undo는 이전 ReplicaSet의 Pod 템플릿을 다시 적용해 새 리비전을 만든다.*

**언제 쓰나**: 변경을 반영·확인·되돌릴 때.

```bash
kubectl diff -f order-deployment.yaml                      # 클러스터와의 차이 미리 보기
kubectl apply -f order-deployment.yaml --dry-run=server    # 어드미션·정책까지 검증만
kubectl apply -f order-deployment.yaml                     # 적용
kubectl rollout status deploy/order -n kubemart-order --timeout=5m
kubectl rollout history deploy/order -n kubemart-order
kubectl rollout history deploy/order -n kubemart-order --revision=7   # 특정 리비전의 템플릿
kubectl rollout undo deploy/order -n kubemart-order --to-revision=7
kubectl rollout restart deploy/order -n kubemart-order     # 설정(Secret 등) 재로딩용 롤링 재시작
kubectl rollout pause deploy/order;  kubectl rollout resume deploy/order   # 여러 변경을 묶어 한 번에 롤아웃
kubectl set image deploy/order app=registry.example.com/order:1.4.3 -n kubemart-order
kubectl scale deploy/order --replicas=6 -n kubemart-order
kubectl autoscale deploy/order --min=4 --max=12 --cpu-percent=60 -n kubemart-order
```

```text
deployment.apps/order rolled back
Waiting for deployment "order" rollout to finish: 2 of 4 updated replicas are available...
deployment "order" successfully rolled out
```

**주의**: GitOps(Argo CD selfHeal)로 관리되는 리소스에 `set image`·`scale`·`rollout undo`를 직접 하면 곧 Git 상태로 되돌아갑니다. 긴급 시에는 ① Argo CD 자동 동기화를 잠시 끄거나 ② Git에서 revert하는 것이 정석입니다. HPA가 붙은 Deployment의 `scale`은 HPA가 곧 덮어씁니다.

### 8) 노드 운영: cordon, drain, taint, label

![drain 동작 순서](/diagrams/drain-flow.svg)
*그림 14-5. drain은 노드를 cordon한 뒤 Eviction API로 Pod를 하나씩 축출하며, PDB를 위반하면 기다렸다가 재시도한다.*

**언제 쓰나**: 노드 점검·교체·업그레이드, 특정 워크로드 전용 노드 지정.

```bash
kubectl cordon ip-10-0-1-23                                 # 신규 배치 중지
kubectl drain ip-10-0-1-23 --ignore-daemonsets --delete-emptydir-data --timeout=10m
kubectl uncordon ip-10-0-1-23
kubectl taint nodes ip-10-0-3-7 dedicated=batch:NoSchedule  # 전용 노드 지정
kubectl taint nodes ip-10-0-3-7 dedicated=batch:NoSchedule- # taint 제거 (끝의 -)
kubectl label nodes ip-10-0-3-7 pool=batch --overwrite
kubectl get nodes -L topology.kubernetes.io/zone,pool       # 레이블을 열로 표시
```

```text
node/ip-10-0-1-23 cordoned
evicting pod kubemart-order/order-7c9d8b6f5-2kq9x
error when evicting pods/"order-7c9d8b6f5-2kq9x" -n "kubemart-order" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
node/ip-10-0-1-23 drained
```

**주의**: `--delete-emptydir-data`는 emptyDir 데이터를 **삭제**한다는 뜻입니다. `--disable-eviction`이나 `--force`는 PDB를 우회하거나 컨트롤러 없는 Pod까지 지우므로 운영에서는 쓰지 않습니다. 한 번에 여러 노드를 drain하면 용량이 부족해질 수 있으니 하나씩 진행하세요.

### 9) 자원 사용량: top

```bash
kubectl top nodes
kubectl top pods -n kubemart-order --containers --sort-by=memory
```

```text
POD                      NAME   CPU(cores)   MEMORY(bytes)
order-7c9d8b6f5-2kq9x    app    180m         412Mi
```

**주의**: `top`은 metrics-server의 **현재 값**만 보여 줍니다. 추세·피크·limits 대비 비율은 Prometheus에서 봐야 합니다.

### 10) 권한 점검: auth can-i

```bash
kubectl auth can-i delete deployments -n kubemart-order          # 나는 가능한가
kubectl auth can-i --list -n kubemart-order                      # 내 권한 전체
kubectl auth can-i get secrets -n kubemart-order \
  --as=system:serviceaccount:kubemart-order:order                # 앱 ServiceAccount 점검
kubectl auth whoami                                              # 지금 나는 누구로 인증되었나
```

```text
no
```

### 11) 정리: delete

```bash
kubectl delete pod order-7c9d8b6f5-2kq9x -n kubemart-order       # 컨트롤러가 새 Pod 생성
kubectl delete -f old-job.yaml --wait=false
kubectl delete pod stuck-0 -n data --grace-period=0 --force      # 최후의 수단 (아래 주의)
```

**주의**: 강제 삭제는 API에서 오브젝트만 지우고 kubelet의 종료 확인을 기다리지 않습니다. 노드가 살아 있으면 프로세스가 계속 돌 수 있고, StatefulSet에서는 **같은 이름의 Pod가 둘** 생겨 데이터가 손상될 수 있습니다. Terminating 고착은 원인(finalizer, 응답 없는 노드)을 먼저 확인하세요([장애 대처 요령](/learn/incident-response)).

### 12) 탐색과 생산성: api-resources, explain, alias, 플러그인

```bash
kubectl api-resources --namespaced=true -o wide     # 리소스·약어·지원 동사
kubectl explain deployment.spec.strategy.rollingUpdate
kubectl explain pod.spec.containers.resources --recursive

alias k=kubectl
alias kgp='kubectl get pods -o wide'
export do='--dry-run=client -o yaml'      # 예: k create deploy x --image=nginx:1.27 $do
```

| 도구 | 용도 |
|---|---|
| **krew** | kubectl 플러그인 관리자 (`kubectl krew install <플러그인>`) |
| **kubectx / kubens** | 컨텍스트·네임스페이스 빠른 전환 |
| **stern** | 여러 Pod 로그를 색상으로 구분해 동시에 따라가기 |
| **k9s** | 터미널 UI로 리소스 탐색·로그·describe |
| **kubectl neat** 등 | `-o yaml` 출력에서 status·관리 필드 제거 |

## 비유로 이해하기

kubectl은 **원격 조종 수술 로봇의 조종간**과 같습니다.

- **kubeconfig·컨텍스트 = 어느 수술실에 연결되어 있는지 보여 주는 화면**. 연습실(kind)인 줄 알고 움직였는데 실제 수술실(prod)이면 큰일입니다. 그래서 수술 전 "환자 이름 확인"처럼 컨텍스트를 소리 내어 확인합니다.
- **get·describe = 환자 모니터와 차트**, **logs = 환자의 진술**, **events = 간호 기록**.
- **exec·debug = 내시경**. 몸(컨테이너) 안을 직접 들여다보지만, 들어갈 때마다 기록이 남고 위험도 있습니다. debug는 환자 몸에 도구가 없어도 외부에서 가져온 내시경을 꽂는 방법입니다.
- **diff·dry-run = 수술 전 시뮬레이션**. 실제로 자르기 전에 결과를 미리 봅니다.
- **drain = 병동 이동**. 환자를 한 명씩, 최소 간호 인력(PDB)을 지키며 옮깁니다.
- **강제 삭제 = 환자 기록만 지우는 것**. 기록이 사라져도 환자는 아직 침대에 있을 수 있습니다.

## 실습

kind 클러스터에서 운영 명령을 안전 수칙과 함께 연습합니다.

### 1단계: 안전한 작업 환경 만들기

```bash
# 현재 컨텍스트를 프롬프트에 표시 (bash 예시)
export PS1='[$(kubectl config current-context 2>/dev/null)] \w $ '

# 실습 네임스페이스와 기본 네임스페이스 설정
kubectl create namespace ops-lab
kubectl config set-context --current --namespace=ops-lab
kubectl config view --minify -o jsonpath='{.contexts[0].context.namespace}{"\n"}'
```

### 2단계: 조사용 워크로드 배포

```yaml
# 실습 파일: labs/step14/ops-lab.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: ops-lab
  labels:
    app: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
        tier: frontend
    spec:
      containers:
        - name: app
          image: nginx:1.27
          ports:
            - name: http
              containerPort: 80
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 128Mi
          readinessProbe:
            httpGet:
              path: /
              port: http
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: ops-lab
spec:
  selector:
    app: web
  ports:
    - name: http
      port: 80
      targetPort: http
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: web
  namespace: ops-lab
spec:
  maxUnavailable: 1               # 동시에 1개까지만 자발적 중단 허용
  selector:
    matchLabels:
      app: web
---
# 네트워크 진단용 도구 Pod (필요할 때만 띄우고 지운다)
apiVersion: v1
kind: Pod
metadata:
  name: toolbox
  namespace: ops-lab
  labels:
    app: toolbox
spec:
  containers:
    - name: tools
      image: busybox:1.36
      command: ["sleep", "3600"]
      resources:
        requests:
          cpu: 10m
          memory: 16Mi
        limits:
          memory: 32Mi
```

```bash
# 적용 전 미리 보기 → 서버 검증 → 적용
kubectl diff -f labs/step14/ops-lab.yaml
kubectl apply -f labs/step14/ops-lab.yaml --dry-run=server
kubectl apply -f labs/step14/ops-lab.yaml
kubectl rollout status deploy/web
```

### 3단계: 조회 기술 연습

```bash
kubectl get pods -o wide --show-labels
kubectl get pods -o custom-columns=NAME:.metadata.name,IP:.status.podIP,NODE:.spec.nodeName
kubectl get pods -l tier=frontend -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.phase}{"\n"}{end}'
kubectl get endpointslices -l kubernetes.io/service-name=web
kubectl exec toolbox -- nslookup web.ops-lab.svc.cluster.local
kubectl exec toolbox -- wget -qO- -T 3 http://web | head -4
```

### 4단계: 배포와 롤백 연습

```bash
kubectl annotate deploy/web kubernetes.io/change-cause="nginx 1.27 최초" --overwrite
kubectl set image deploy/web app=nginx:1.26
kubectl annotate deploy/web kubernetes.io/change-cause="1.26으로 변경 테스트" --overwrite
kubectl rollout status deploy/web
kubectl rollout history deploy/web
kubectl rollout undo deploy/web --to-revision=1
kubectl get deploy web -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'
```

### 5단계: 디버그와 노드 운영

```bash
POD=$(kubectl get pod -l app=web -o jsonpath='{.items[0].metadata.name}')
kubectl debug -it "$POD" --image=busybox:1.36 --target=app -- sh   # ps, wget localhost 확인 후 exit

NODE=$(kubectl get pod "$POD" -o jsonpath='{.spec.nodeName}')
kubectl cordon "$NODE"
kubectl drain "$NODE" --ignore-daemonsets --delete-emptydir-data --timeout=120s
kubectl get pods -l app=web -o wide          # 다른 노드로 옮겨졌는지 확인
kubectl uncordon "$NODE"

kubectl auth can-i delete nodes
kubectl auth can-i delete pods --as=system:serviceaccount:ops-lab:default
```

> [!NOTE]
> kind처럼 worker가 2개뿐인 클러스터에서 drain하면 남은 노드 하나에 Pod가 몰립니다. 운영에서는 drain 전에 남은 노드의 여유 용량을 `kubectl describe nodes`의 Allocated resources로 확인하세요. 실습에서 toolbox Pod는 컨트롤러가 없으므로 drain이 거부되면 먼저 삭제하세요.

### 6단계: 정리

```bash
kubectl config set-context --current --namespace=default
kubectl delete namespace ops-lab
```

## 자주 하는 실수

- **기본 네임스페이스를 바꾼 걸 잊음**: 다음 날 `kubectl delete -f`가 엉뚱한 네임스페이스에 적용됩니다. 매니페스트에 `namespace`를 명시하거나 명령에 `-n`을 붙이세요.
- **`kubectl edit`으로 운영 수정**: 변경 이력이 Git에 남지 않고, GitOps가 되돌리며, 오타 한 번이 바로 반영됩니다.
- **`--dry-run=client`만 믿기**: 정책 엔진·어드미션 거부는 서버에서만 드러납니다. `--dry-run=server`를 쓰세요.
- **`logs`로 비밀값 노출**: 환경 변수 덤프나 디버그 로그를 채팅에 붙여 넣는 사고가 흔합니다. 출력 전에 걸러 내세요.
- **강제 삭제 남용**: Terminating 고착의 원인(finalizer, 죽은 노드)을 보지 않고 `--force`를 쓰면 이중 실행·데이터 손상 위험이 있습니다.
- **drain을 여러 노드에 동시에**: PDB가 지켜 주더라도 남은 용량이 부족하면 Pending이 쌓입니다.
- **debug Pod 방치**: `--copy-to` 복제 Pod와 node-debugger Pod가 남아 자원과 권한 노출을 만듭니다.

## 정리

- 모든 작업은 **컨텍스트·네임스페이스 확인**에서 시작하고, 변경은 **diff → --dry-run=server → apply → rollout status** 순으로 합니다.
- 조사는 **get(범위 좁히기) → describe·events(이유) → logs --previous(앱의 말) → exec·debug(직접 확인)** 순서가 효율적입니다.
- 노드 작업은 **cordon → drain(PDB 준수) → 작업 → uncordon**, 권한은 **auth can-i**로 확인합니다.
- 강제 삭제·대량 삭제·운영 직접 수정은 최후의 수단이며, 긴급 조치는 반드시 Git에 반영합니다. 다음 단계 [장애 대처 요령](/learn/incident-response)에서 이 명령들을 증상별로 조합하는 법을 익힙니다.
