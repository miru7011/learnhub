---
step: 4
slug: cluster-architecture
title: "쿠버네티스 클러스터 구조"
subtitle: "Control Plane과 Worker Node, 그리고 요청이 흐르는 길"
level: "초급"
duration: "90분"
objectives:
  - "Control Plane 구성 요소(API Server, etcd, Scheduler, Controller Manager, cloud-controller-manager)의 역할을 설명할 수 있다."
  - "Worker Node 구성 요소(kubelet, kube-proxy, 컨테이너 런타임/CRI)가 Pod를 실제로 실행하는 과정을 설명할 수 있다."
  - "kubectl apply부터 컨테이너 실행까지의 요청 흐름과 '원하는 상태 ↔ 현재 상태' 조정 루프를 추적할 수 있다."
diagram: "step04-cluster-architecture.svg"
diagramAlt: "Control Plane(API Server, etcd, Scheduler, Controller Manager, cloud-controller-manager)과 Worker Node 2개(kubelet, kube-proxy, 컨테이너 런타임, Pod)의 구조도. 모든 구성 요소는 API Server를 통해서만 통신한다."
diagramCaption: "그림 4-1. 쿠버네티스 클러스터: 모든 통신은 API Server를 중심으로 이루어진다"
tags: ["control-plane", "etcd", "kubelet", "scheduler", "cri"]
quiz:
  - question: "클러스터의 모든 상태(오브젝트 정의와 상태)를 저장하는 구성 요소는?"
    options: ["kube-scheduler", "kube-proxy", "kubelet", "etcd"]
    answer: 3
    explanation: "etcd는 분산 키-값 저장소로 클러스터의 단일 진실 공급원입니다. etcd에 직접 접근하는 것은 API Server뿐입니다."
  - question: "새로 생성되어 아직 노드가 정해지지 않은 Pod에 노드를 배정하는 구성 요소는?"
    options: ["kube-scheduler", "kube-controller-manager", "kubelet", "cloud-controller-manager"]
    answer: 0
    explanation: "Scheduler는 필터링(조건에 맞지 않는 노드 제외)과 점수 매기기(가장 적합한 노드 선택)를 거쳐 Pod의 spec.nodeName을 정하는 바인딩을 API Server에 기록합니다."
  - question: "각 노드에서 Pod 명세를 받아 컨테이너 런타임에 실행을 요청하고 상태를 보고하는 에이전트는?"
    options: ["kube-proxy", "kubelet", "etcd", "CoreDNS"]
    answer: 1
    explanation: "kubelet은 자기 노드에 배정된 Pod를 감시하고 CRI를 통해 containerd 등 런타임에 컨테이너 생성을 요청한 뒤, 상태를 API Server에 보고합니다."
  - question: "쿠버네티스 1.24에서 제거되어, 이후 Docker 엔진을 직접 노드 런타임으로 쓸 수 없게 된 구성 요소는?"
    options: ["CRI", "containerd", "dockershim", "OCI 이미지 형식"]
    answer: 2
    explanation: "kubelet에 내장되어 Docker 엔진을 CRI처럼 보이게 하던 dockershim이 1.24에서 제거되었습니다. Docker로 빌드한 OCI 이미지는 여전히 그대로 실행됩니다."
  - question: "Deployment를 apply했을 때 ReplicaSet과 Pod 오브젝트를 만들어 내는 주체는?"
    options: ["kubectl이 직접 만든다", "API Server가 직접 만든다", "kubelet", "Controller Manager 안의 컨트롤러들"]
    answer: 3
    explanation: "Deployment 컨트롤러가 ReplicaSet을, ReplicaSet 컨트롤러가 Pod 오브젝트를 만듭니다. 컨트롤러는 원하는 상태와 현재 상태의 차이를 줄이는 조정 루프로 동작합니다."
  - question: "etcd 클러스터 멤버 수를 보통 홀수(3, 5)로 두는 이유는?"
    options: ["과반수(쿼럼) 합의에 필요한 노드 수 대비 장애 허용 수가 효율적이어서", "짝수는 설치가 불가능해서", "라이선스 정책 때문", "Scheduler가 홀수만 지원해서"]
    answer: 0
    explanation: "Raft 합의는 과반수가 살아 있어야 쓰기가 가능합니다. 3대는 1대, 5대는 2대 장애를 견디며, 4대는 3대와 같은 1대만 견디므로 효율이 떨어집니다."
---

## 핵심 개념

3단계에서 쿠버네티스는 원하는 상태를 계속 맞추는 시스템이라는 점을 봤습니다. 이 단계는 그 일을 하는 구성 요소를 엽니다.

쿠버네티스 클러스터는 크게 두 부분으로 나뉩니다. 클러스터 전체의 두뇌 역할을 하는 **Control Plane**과, 실제로 애플리케이션 컨테이너가 실행되는 **Worker Node**입니다.

![Control Plane과 Worker Node 구조도](/diagrams/step04-cluster-architecture.svg)
*그림 4-1. 쿠버네티스 클러스터: 모든 통신은 API Server를 중심으로 이루어진다*

### Control Plane 구성 요소

| 구성 요소 | 역할 | 한 줄 요약 |
|---|---|---|
| **kube-apiserver** | 모든 요청의 단일 진입점. 인증·인가·어드미션 후 etcd에 저장 | 클러스터의 정문 |
| **etcd** | 분산 키-값 저장소. 모든 오브젝트의 원하는 상태와 현재 상태 보관 | 클러스터의 기억 |
| **kube-scheduler** | 노드가 정해지지 않은 Pod에 가장 알맞은 노드를 배정 | 자리 배정 담당 |
| **kube-controller-manager** | Deployment, ReplicaSet, Node, Job 등 여러 컨트롤러 실행 | 조정 루프의 집합 |
| **cloud-controller-manager** | 클라우드 API와 연동(LoadBalancer 생성, 노드 정보, 라우트) | 클라우드 통역사 |

**API Server는 허브입니다.** Scheduler, Controller, kubelet은 서로 직접 대화하지 않고 모두 API Server를 통해 오브젝트를 **조회(watch)하고 갱신**합니다. etcd에 직접 접근하는 것도 API Server뿐입니다. 이 구조 덕분에 구성 요소를 독립적으로 교체·확장할 수 있습니다.

**etcd는 Raft 합의 알고리즘**으로 여러 멤버가 같은 데이터를 유지합니다. 과반수(쿼럼)가 살아 있어야 쓰기가 가능하므로 보통 3대 또는 5대로 구성합니다. etcd 백업은 클러스터 백업의 핵심입니다.

**Scheduler는 두 단계**로 노드를 고릅니다.
1. **필터링**: 요청한 CPU·메모리를 수용할 수 없는 노드, taint를 견디지 못하는 노드, nodeSelector/affinity 조건이 맞지 않는 노드를 제외합니다.
2. **점수 매기기**: 남은 노드 중 자원 균형, 이미지 존재 여부, 분산 정도 등을 점수화해 가장 높은 노드를 고릅니다.
결정 결과는 Pod를 노드에 **바인딩**하는 요청으로 API Server에 기록됩니다. Scheduler가 컨테이너를 직접 실행하지는 않습니다.

**컨트롤러는 조정 루프(reconciliation loop)**입니다. "원하는 상태(spec)"와 "현재 상태(status)"를 계속 비교하고, 차이가 있으면 줄이는 방향으로 행동합니다. 예를 들어 ReplicaSet 컨트롤러는 원하는 Pod 수가 3인데 2개뿐이면 Pod 하나를 더 만듭니다.

### Worker Node 구성 요소

| 구성 요소 | 역할 |
|---|---|
| **kubelet** | 노드의 에이전트. 자기 노드에 배정된 Pod를 감시하고, 런타임에 컨테이너 실행을 요청하며, 프로브를 수행하고, 상태를 보고 |
| **컨테이너 런타임** | 실제로 이미지를 받고 컨테이너를 실행 (containerd, CRI-O 등). kubelet과는 **CRI**(gRPC 인터페이스)로 대화 |
| **kube-proxy** | Service의 가상 IP로 온 트래픽을 실제 Pod로 전달하도록 노드의 패킷 규칙(iptables, IPVS, 최신 버전의 nftables 모드 등)을 관리 |
| **CNI 플러그인** | Pod에 IP를 주고 노드 간 Pod 네트워크를 구성 (kindnet, Calico, Cilium 등) |

> [!NOTE]
> 쿠버네티스 1.24에서 **dockershim**이 제거되어 Docker 엔진을 노드 런타임으로 직접 쓰지 않습니다. 하지만 Docker로 빌드한 이미지는 OCI 표준이므로 containerd 등에서 그대로 실행됩니다. "쿠버네티스가 Docker를 버렸다"는 말은 **런타임 연결 방식**에 대한 이야기이지 이미지에 대한 이야기가 아닙니다.

### 요청 흐름: `kubectl apply`부터 컨테이너 실행까지

![kubectl apply 요청이 컨테이너 실행까지 흘러가는 순서](/diagrams/request-flow.svg)
*그림 4-2. kubectl apply 요청이 컨테이너 실행까지 흘러가는 순서*

1. 사용자가 `kubectl apply -f deploy.yaml` 실행 → kubectl이 YAML을 JSON으로 바꿔 **API Server**에 HTTPS 요청.
2. API Server가 **인증**(누구인가) → **인가**(RBAC: 해도 되는가) → **어드미션 컨트롤**(기본값 채우기, 정책 검사) → **검증**을 거쳐 **etcd에 저장**.
3. **Deployment 컨트롤러**가 새 Deployment를 감지하고 **ReplicaSet**을 생성.
4. **ReplicaSet 컨트롤러**가 원하는 수만큼 **Pod 오브젝트**를 생성(아직 노드 미정, `Pending`).
5. **Scheduler**가 노드 미정 Pod를 감지하고 노드를 골라 바인딩.
6. 해당 노드의 **kubelet**이 자기 노드에 배정된 Pod를 감지 → **CRI**로 런타임에 이미지 pull·컨테이너 생성 요청 → CNI가 Pod IP 할당.
7. kubelet이 Pod 상태(`Running`, Ready 조건)를 API Server에 보고 → etcd에 기록.
8. **EndpointSlice 컨트롤러**가 준비된 Pod를 Service 엔드포인트에 등록하고, 각 노드의 **kube-proxy**가 규칙을 갱신.

이 모든 단계가 **"감시(watch)하고, 차이를 발견하면, 조정한다"**는 같은 패턴으로 움직입니다.

### 관리형 쿠버네티스에서는?

EKS, GKE, AKS 같은 관리형 서비스는 Control Plane을 클라우드 사업자가 운영합니다. 사용자는 API Server 엔드포인트만 받고, etcd나 Scheduler는 직접 보이지 않습니다. 대신 Worker Node(노드 그룹)와 그 위의 워크로드를 관리합니다.

## 비유로 이해하기

클러스터를 **대형 물류 센터**로 생각해 봅시다.

- **API Server = 접수 창구**. 모든 주문과 문의는 반드시 창구를 거칩니다. 신분 확인(인증), 권한 확인(인가), 서류 양식 검사(어드미션)를 통과해야 접수됩니다.
- **etcd = 중앙 장부**. "무엇을 몇 개 보관해야 하는지(원하는 상태)"와 "지금 몇 개 있는지(현재 상태)"가 모두 기록됩니다. 장부가 사라지면 센터는 기억을 잃습니다. 그래서 장부는 3부 이상 복사해 두고 과반수가 동의해야 고칩니다.
- **Scheduler = 배차 담당자**. 새 화물(Pod)이 접수되면 공간과 조건이 맞는 창고(노드)를 골라 장부에 "이 화물은 2번 창고"라고 적습니다. 직접 짐을 나르지는 않습니다.
- **Controller Manager = 재고 관리팀**. 장부를 계속 보며 "10개여야 하는데 9개네? 하나 더 주문"처럼 차이를 메웁니다.
- **kubelet = 각 창고의 현장 반장**. 장부에서 자기 창고에 배정된 화물을 확인하고, 작업자(컨테이너 런타임)에게 실제 적재를 지시한 뒤 결과를 창구에 보고합니다.
- **kube-proxy = 창고 안내 데스크**. "웹 서비스 화물 어디 있어요?"라고 물으면 지금 살아 있는 화물 위치로 안내합니다.

## 실습

kind 클러스터에서 각 구성 요소를 직접 찾아보고, 요청 흐름을 이벤트로 추적합니다.

### 1단계: Control Plane 구성 요소 찾기

```bash
# kind·kubeadm 클러스터에서는 Control Plane이 static Pod로 kube-system에 실행된다
kubectl get pods -n kube-system -o wide

# 노드 역할 확인
kubectl get nodes --show-labels | grep -o 'node-role.kubernetes.io/[a-z-]*'

# API Server가 지원하는 API 그룹/버전 목록
kubectl api-versions | head -20

# 리소스 종류와 약어, 소속 API 그룹
kubectl api-resources | head -20
```

```text
NAME                                               READY   STATUS    NODE
coredns-xxxxxxxxxx-abcde                           1/1     Running   visualkube-control-plane
etcd-visualkube-control-plane                      1/1     Running   visualkube-control-plane
kindnet-xxxxx                                      1/1     Running   visualkube-worker
kube-apiserver-visualkube-control-plane            1/1     Running   visualkube-control-plane
kube-controller-manager-visualkube-control-plane   1/1     Running   visualkube-control-plane
kube-proxy-xxxxx                                   1/1     Running   visualkube-worker
kube-scheduler-visualkube-control-plane            1/1     Running   visualkube-control-plane
```

### 2단계: 노드 안의 kubelet과 컨테이너 런타임 보기

kind 노드는 Docker 컨테이너이므로 안으로 들어가 볼 수 있습니다.

```bash
# worker 노드 컨테이너에 접속해 kubelet 서비스와 containerd 상태 확인
docker exec visualkube-worker systemctl is-active kubelet containerd

# CRI 클라이언트(crictl)로 노드에서 실행 중인 컨테이너 목록 보기
docker exec visualkube-worker crictl ps

# Control Plane static Pod 매니페스트 위치
docker exec visualkube-control-plane ls /etc/kubernetes/manifests
```

```text
active
active
etcd.yaml  kube-apiserver.yaml  kube-controller-manager.yaml  kube-scheduler.yaml
```

### 3단계: 요청 흐름을 이벤트로 추적하기

```yaml
# 실습 파일: labs/step04/flow-demo.yaml
apiVersion: apps/v1              # Deployment는 apps 그룹 v1
kind: Deployment
metadata:
  name: flow-demo
  labels:
    app: flow-demo
spec:
  replicas: 2                    # 원하는 상태: Pod 2개
  selector:
    matchLabels:
      app: flow-demo             # 이 레이블을 가진 Pod를 관리
  template:                      # 생성할 Pod의 틀
    metadata:
      labels:
        app: flow-demo
    spec:
      containers:
        - name: web
          image: nginx:1.27
          ports:
            - containerPort: 80
```

```bash
# 다른 터미널에서 이벤트를 실시간으로 관찰
kubectl get events -w

# 적용
kubectl apply -f labs/step04/flow-demo.yaml

# Deployment → ReplicaSet → Pod 소유 관계 확인
kubectl get deploy,rs,pods -l app=flow-demo
kubectl get pod -l app=flow-demo -o jsonpath='{.items[0].metadata.ownerReferences[0].kind}{"\n"}'
```

```text
LAST SEEN   TYPE     REASON              OBJECT                            MESSAGE
0s          Normal   ScalingReplicaSet   deployment/flow-demo              Scaled up replica set flow-demo-7d9c8b6f5 to 2
0s          Normal   SuccessfulCreate    replicaset/flow-demo-7d9c8b6f5    Created pod: flow-demo-7d9c8b6f5-abcde
0s          Normal   Scheduled           pod/flow-demo-7d9c8b6f5-abcde     Successfully assigned default/flow-demo-7d9c8b6f5-abcde to visualkube-worker
0s          Normal   Pulling             pod/flow-demo-7d9c8b6f5-abcde     Pulling image "nginx:1.27"
0s          Normal   Pulled              pod/flow-demo-7d9c8b6f5-abcde     Successfully pulled image "nginx:1.27"
0s          Normal   Created             pod/flow-demo-7d9c8b6f5-abcde     Created container web
0s          Normal   Started             pod/flow-demo-7d9c8b6f5-abcde     Started container web
```

이벤트 순서가 곧 요청 흐름입니다. **ScalingReplicaSet**(Deployment 컨트롤러) → **SuccessfulCreate**(ReplicaSet 컨트롤러) → **Scheduled**(Scheduler) → **Pulling/Created/Started**(kubelet과 런타임).

### 4단계: 조정 루프 체험

```bash
# Pod 하나를 강제로 삭제해 현재 상태를 망가뜨린다
kubectl delete pod -l app=flow-demo --wait=false
kubectl get pods -l app=flow-demo -w
# → ReplicaSet 컨트롤러가 즉시 새 Pod를 만들어 2개를 복구한다

# 정리
kubectl delete -f labs/step04/flow-demo.yaml
```

> [!TIP]
> `kubectl get pod <이름> -o yaml`로 보면 `spec`(원하는 상태)과 `status`(현재 상태)가 한 오브젝트 안에 함께 있습니다. 쿠버네티스의 모든 오브젝트가 이 구조를 따릅니다.

## 자주 하는 실수

- **Scheduler가 컨테이너를 실행한다고 생각하기**: Scheduler는 노드를 "정할" 뿐이고, 실행은 그 노드의 kubelet과 런타임이 합니다.
- **etcd를 직접 수정하기**: etcd 데이터를 직접 고치면 API Server의 검증을 모두 우회해 클러스터가 깨질 수 있습니다. 항상 API Server(kubectl)를 통해 변경하세요.
- **etcd 백업을 안 하기**: 자체 구축 클러스터에서 etcd를 잃으면 모든 오브젝트 정의를 잃습니다. 정기 스냅샷(`etcdctl snapshot save`)을 운영 절차에 넣으세요.
- **Control Plane 노드에 일반 워크로드 몰기**: kubeadm 클러스터의 control-plane 노드에는 기본적으로 taint가 있어 일반 Pod가 배치되지 않습니다. 이 taint를 무심코 지우면 API Server가 자원 경쟁에 시달립니다.
- **kube-proxy가 트래픽을 직접 중계한다고 생각하기**: 대부분의 모드에서 kube-proxy는 커널 패킷 규칙을 **설정만** 하고, 실제 패킷 전달은 커널이 합니다.

> [!WARNING]
> `docker exec`로 kind 노드에 들어가 보는 것은 학습용입니다. 운영 노드에서 kubelet이나 런타임을 직접 조작하는 일은 장애 대응 절차에 따라 신중하게 해야 합니다.

## 정리

- **Control Plane**: API Server(정문) · etcd(장부) · Scheduler(배차) · Controller Manager(재고 관리) · cloud-controller-manager(클라우드 연동).
- **Worker Node**: kubelet(현장 반장) · 컨테이너 런타임(CRI) · kube-proxy(서비스 라우팅) · CNI(Pod 네트워크).
- 모든 구성 요소는 **API Server를 통해서만** 대화하고, 컨트롤러는 **원하는 상태와 현재 상태의 차이를 줄이는 조정 루프**로 동작합니다.
- `kubectl get events`로 요청 흐름을 눈으로 확인할 수 있습니다. 다음 단계에서는 이 구조 위에서 동작하는 **핵심 오브젝트**(Pod, ReplicaSet, Deployment, Service)를 실습합니다.
