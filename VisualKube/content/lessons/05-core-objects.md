---
step: 5
slug: core-objects
title: "핵심 오브젝트 실습"
subtitle: "Pod, ReplicaSet, Deployment, Service와 레이블·셀렉터"
level: "초급"
duration: "120분"
objectives:
  - "Pod·ReplicaSet·Deployment의 소유 관계를 설명하고, Deployment로 원하는 개수의 Pod를 선언적으로 관리할 수 있다."
  - "레이블과 셀렉터가 오브젝트를 서로 연결하는 원리를 이해하고 kubectl로 레이블을 조회·변경할 수 있다."
  - "Service의 ClusterIP·NodePort·LoadBalancer 유형을 구분하고, Service를 만들어 클러스터 안팎에서 Pod에 접속할 수 있다."
diagram: "step05-core-objects.svg"
diagramAlt: "Deployment가 ReplicaSet을, ReplicaSet이 같은 레이블(app: web)을 가진 Pod 3개를 관리하고, Service가 같은 레이블 셀렉터로 Pod 3개를 찾아 트래픽을 분산하는 관계도"
diagramCaption: "그림 5-1. Deployment → ReplicaSet → Pod 소유 관계와, 레이블 셀렉터로 Pod를 찾는 Service"
tags: ["pod", "deployment", "replicaset", "service", "label"]
quiz:
  - question: "쿠버네티스에서 배포·스케줄링의 가장 작은 단위는?"
    options: ["Pod", "컨테이너", "ReplicaSet", "Node"]
    answer: 0
    explanation: "Pod는 하나 이상의 컨테이너를 묶은 최소 배포 단위입니다. 같은 Pod의 컨테이너는 네트워크(IP·포트)와 볼륨을 공유하고 항상 같은 노드에 배치됩니다."
  - question: "Deployment와 ReplicaSet의 관계로 옳은 것은?"
    options: ["ReplicaSet이 Deployment를 만든다", "Deployment가 ReplicaSet을 만들고, 버전마다 새 ReplicaSet으로 롤링 업데이트를 관리한다", "둘은 서로 무관하다", "Deployment는 Pod를 직접 만들고 ReplicaSet은 쓰지 않는다"]
    answer: 1
    explanation: "Deployment는 Pod 템플릿이 바뀔 때마다 새 ReplicaSet을 만들고, 새 것은 늘리고 옛 것은 줄이는 방식으로 롤링 업데이트와 롤백을 제공합니다."
  - question: "Service가 트래픽을 보낼 Pod를 고르는 기준은?"
    options: ["Pod 이름", "Pod IP 목록을 직접 적은 값", "spec.selector의 레이블과 일치하는 Pod", "같은 노드에 있는 Pod"]
    answer: 2
    explanation: "Service는 레이블 셀렉터로 Pod를 찾습니다. 준비(Ready)된 Pod의 IP가 EndpointSlice에 등록되고, kube-proxy가 이를 기반으로 트래픽을 분산합니다."
  - question: "클러스터 외부에서 '노드IP:포트'로 접속할 수 있게 하는 Service 유형은? (기본 포트 범위 30000~32767)"
    options: ["ClusterIP", "Headless", "ExternalName", "NodePort"]
    answer: 3
    explanation: "NodePort는 모든 노드의 같은 포트를 열어 Service로 연결합니다. ClusterIP는 클러스터 내부 전용이며, LoadBalancer는 NodePort 위에 외부 로드 밸런서를 붙입니다."
  - question: "Deployment의 Pod 하나를 kubectl delete pod로 지우면 어떻게 되는가?"
    options: ["ReplicaSet 컨트롤러가 새 Pod를 만들어 원하는 개수를 복구한다", "replicas 값이 1 줄어든다", "Deployment도 함께 삭제된다", "아무 일도 일어나지 않는다"]
    answer: 0
    explanation: "원하는 상태(replicas)는 그대로이므로 컨트롤러가 차이를 감지하고 새 Pod를 만듭니다. Pod 수를 줄이려면 replicas를 바꿔야 합니다."
---

## 핵심 개념

4단계에서 본 클러스터 구조 위에서 우리가 실제로 다루는 것은 **오브젝트**입니다. 오브젝트는 "이런 상태가 되었으면 좋겠다"는 **선언(spec)**과 "지금 이런 상태다"라는 **관찰(status)**을 담은 기록입니다. 이 단계에서는 가장 자주 쓰는 네 가지 오브젝트와 이들을 이어 주는 **레이블·셀렉터**를 익힙니다.

![Deployment, ReplicaSet, Pod, Service의 관계도](/diagrams/step05-core-objects.svg)
*그림 5-1. Deployment → ReplicaSet → Pod 소유 관계와, 레이블 셀렉터로 Pod를 찾는 Service*

### 모든 매니페스트의 공통 뼈대

```yaml
apiVersion: apps/v1        # 이 오브젝트를 정의하는 API 그룹/버전
kind: Deployment           # 오브젝트 종류
metadata:                  # 이름, 네임스페이스, 레이블, 어노테이션
  name: example
spec: {}                   # 원하는 상태 (종류마다 내용이 다름)
```

`status`는 사용자가 쓰지 않습니다. 컨트롤러와 kubelet이 채웁니다.

### Pod — 가장 작은 배포 단위

- 하나 이상의 컨테이너를 묶은 단위입니다. 같은 Pod의 컨테이너는 **IP와 포트 공간, 볼륨을 공유**하고 **항상 같은 노드**에 배치됩니다.
- 보통은 컨테이너 1개 = Pod 1개입니다. 로그 수집·프록시처럼 메인 컨테이너를 돕는 **사이드카**가 있을 때만 여러 컨테이너를 넣습니다.
- Pod는 **일회용**입니다. 죽으면 같은 Pod가 되살아나는 것이 아니라 **새 이름·새 IP의 새 Pod**가 만들어집니다. 그래서 Pod를 직접 만들기보다 Deployment 같은 컨트롤러에 맡깁니다.

### ReplicaSet — 개수를 지킨다

ReplicaSet은 "레이블 셀렉터에 맞는 Pod를 항상 N개 유지"하는 컨트롤러 오브젝트입니다. 직접 만들 일은 드물고, 대부분 **Deployment가 대신 만들어 관리**합니다.

### Deployment — 버전까지 관리한다

Deployment는 ReplicaSet 위에서 **선언적 업데이트**를 제공합니다.
- Pod 템플릿(이미지, 환경 변수 등)이 바뀌면 **새 ReplicaSet**을 만들고 Pod를 조금씩 옮겨 **롤링 업데이트**합니다.
- 이전 ReplicaSet을 남겨 두므로 **롤백**이 가능합니다(6단계).
- 상태가 없는(stateless) 웹·API 서버의 기본 선택지입니다.

### 레이블과 셀렉터 — 느슨한 연결

**레이블**은 오브젝트에 붙이는 `키: 값` 이름표이고, **셀렉터**는 레이블로 오브젝트를 고르는 조건입니다. 쿠버네티스는 오브젝트를 이름이 아니라 **레이블로 연결**합니다.

- Deployment/ReplicaSet은 `spec.selector`로 자기가 관리할 Pod를 고릅니다.
- Service는 `spec.selector`로 트래픽을 보낼 Pod를 고릅니다.
- `kubectl get pods -l app=web,tier=frontend`처럼 조회에도 씁니다.

> [!NOTE]
> Deployment의 `spec.selector`는 생성 후 바꿀 수 없고, `spec.template.metadata.labels`와 반드시 일치해야 합니다. 권장 레이블로 `app.kubernetes.io/name`, `app.kubernetes.io/version` 등을 쓰기도 합니다. 이 강좌에서는 읽기 쉽게 `app`을 사용합니다.

### Service — 변하는 Pod 앞의 고정 주소

Pod IP는 Pod가 바뀔 때마다 달라집니다. **Service**는 셀렉터로 고른 Pod 집합 앞에 **고정된 가상 IP(ClusterIP)와 DNS 이름**을 제공하고 트래픽을 분산합니다.

![Service 유형별 트래픽 경로](/diagrams/service-routing.svg)
*그림 5-2. Service 유형별 트래픽 경로*

| 유형 | 접근 범위 | 동작 |
|---|---|---|
| **ClusterIP** (기본) | 클러스터 내부 | 가상 IP + DNS `이름.네임스페이스.svc.cluster.local` |
| **NodePort** | 외부 → 노드IP:포트 | ClusterIP + 모든 노드에 같은 포트(기본 30000~32767) 개방 |
| **LoadBalancer** | 외부 → LB 주소 | NodePort + 클라우드 로드 밸런서 자동 생성 (cloud-controller-manager) |
| ExternalName | 내부 → 외부 DNS | CNAME 별칭 (프록시 없음) |
| Headless (`clusterIP: None`) | 내부 | 가상 IP 없이 DNS가 Pod IP 목록을 직접 반환 (StatefulSet과 함께) |

Service 뒤의 실제 Pod 목록은 **EndpointSlice** 오브젝트에 기록되며, **준비(Ready)된 Pod만** 포함됩니다.

## 비유로 이해하기

**식당 프랜차이즈**로 생각해 봅시다.

- **Pod = 주방 조리 스테이션 하나**. 요리사(메인 컨테이너)와 보조(사이드카)가 같은 도마와 화구(네트워크·볼륨)를 씁니다. 스테이션이 고장 나면 고치지 않고 새로 설치합니다.
- **ReplicaSet = 점장의 규칙 "조리 스테이션은 항상 3개 운영"**. 하나가 멈추면 즉시 새로 엽니다.
- **Deployment = 본사의 메뉴 개편 지침**. 새 레시피(새 이미지)가 나오면 스테이션을 한 번에 다 닫지 않고 하나씩 새 레시피로 바꾸며, 문제가 생기면 이전 레시피로 되돌립니다.
- **레이블 = 유니폼의 명찰** ("파스타 담당"). 점장과 홀 매니저는 이름이 아니라 명찰로 직원을 찾습니다.
- **Service = 대표 전화번호**. 손님은 어느 스테이션이 열려 있는지 몰라도 대표 번호로 주문하면 됩니다. ClusterIP는 내선 번호, NodePort는 각 지점의 직통 번호, LoadBalancer는 전국 대표 번호입니다.

## 실습

### 1단계: Pod를 직접 만들고 지워 보기

```bash
kubectl run solo --image=nginx:1.27 --labels=app=solo
kubectl get pod solo -o wide
kubectl delete pod solo
kubectl get pod solo    # NotFound — 아무도 되살려 주지 않는다
```

### 2단계: Deployment 만들기

```yaml
# 실습 파일: labs/step05/web-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  labels:
    app: web
spec:
  replicas: 3                     # 원하는 Pod 수
  selector:
    matchLabels:
      app: web                    # 관리할 Pod를 고르는 셀렉터 (생성 후 변경 불가)
  template:                       # 이 틀로 Pod를 만든다
    metadata:
      labels:
        app: web                  # 셀렉터와 반드시 일치
        tier: frontend
    spec:
      containers:
        - name: nginx
          image: nginx:1.27       # 고정 버전 태그
          ports:
            - name: http
              containerPort: 80
          resources:
            requests:             # 스케줄링 기준
              cpu: 50m
              memory: 64Mi
            limits:               # 상한
              cpu: 200m
              memory: 128Mi
```

```bash
kubectl apply -f labs/step05/web-deployment.yaml
kubectl rollout status deployment/web

# 소유 관계를 한 번에 보기
kubectl get deploy,rs,pod -l app=web -o wide
```

```text
NAME                  READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/web   3/3     3            3           20s

NAME                             DESIRED   CURRENT   READY   AGE
replicaset.apps/web-5c7b8d9f6d   3         3         3       20s

NAME                       READY   STATUS    RESTARTS   AGE   IP           NODE
pod/web-5c7b8d9f6d-2kq9x   1/1     Running   0          20s   10.244.1.7   visualkube-worker
pod/web-5c7b8d9f6d-8vnmz   1/1     Running   0          20s   10.244.2.4   visualkube-worker2
pod/web-5c7b8d9f6d-tx4pl   1/1     Running   0          20s   10.244.1.8   visualkube-worker
```

Pod 이름이 `<Deployment>-<ReplicaSet 해시>-<무작위>` 형식인 것과, 두 worker 노드에 나뉘어 배치된 것을 확인하세요.

### 3단계: 자가 치유와 스케일링

```bash
# Pod 하나 삭제 → 즉시 새 Pod 생성 (1단계와 비교!)
VICTIM=$(kubectl get pod -l app=web -o jsonpath='{.items[0].metadata.name}')
kubectl delete pod "$VICTIM" --wait=false
kubectl get pods -l app=web -w      # 새 Pod가 ContainerCreating → Running (Ctrl+C로 종료)

# 명령으로 스케일 조정 (실무에서는 YAML의 replicas를 고쳐 apply 권장)
kubectl scale deployment/web --replicas=5
kubectl get pods -l app=web
kubectl scale deployment/web --replicas=3
```

### 4단계: 레이블과 셀렉터 다루기

```bash
# 레이블 함께 보기
kubectl get pods --show-labels
kubectl get pods -L app,tier

# 셀렉터로 조회
kubectl get pods -l 'app=web,tier=frontend'
kubectl get pods -l 'tier in (frontend,backend)'

# Pod 하나의 app 레이블을 바꾸면? → ReplicaSet의 관리 대상에서 빠지고, 새 Pod가 하나 생긴다
POD=$(kubectl get pod -l app=web -o jsonpath='{.items[0].metadata.name}')
kubectl label pod "$POD" app=debug --overwrite
kubectl get pods -L app
kubectl delete pod "$POD"     # 격리했던 Pod 정리
```

> [!TIP]
> 레이블을 바꿔 Pod를 ReplicaSet에서 "떼어 내는" 기법은 문제 Pod를 서비스에서 빼고 살려 둔 채 조사할 때 실제로 씁니다.

### 5단계: ClusterIP Service

```yaml
# 실습 파일: labs/step05/web-service.yaml
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  type: ClusterIP              # 기본값. 클러스터 내부 전용
  selector:
    app: web                   # 이 레이블을 가진 Ready Pod로 트래픽 전달
  ports:
    - name: http
      port: 80                 # Service가 받는 포트
      targetPort: http         # Pod의 포트 이름(또는 번호 80)
```

```bash
kubectl apply -f labs/step05/web-service.yaml
kubectl get svc web
kubectl get endpointslices -l kubernetes.io/service-name=web

# 클러스터 안의 임시 Pod에서 DNS 이름으로 호출
kubectl run client --rm -it --image=busybox:1.36 --restart=Never -- \
  wget -qO- http://web.default.svc.cluster.local
```

```text
NAME   TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)   AGE
web    ClusterIP   10.96.142.17   <none>        80/TCP    5s

<!DOCTYPE html>
<html>
<head>
<title>Welcome to nginx!</title>
...
```

### 6단계: NodePort Service로 외부에서 접속

0단계의 kind 설정에서 호스트 8080 → 노드 30080을 연결해 두었습니다.

```yaml
# 실습 파일: labs/step05/web-nodeport.yaml
apiVersion: v1
kind: Service
metadata:
  name: web-nodeport
spec:
  type: NodePort
  selector:
    app: web
  ports:
    - name: http
      port: 80
      targetPort: http
      nodePort: 30080          # 30000~32767 범위. 생략하면 자동 할당
```

```bash
kubectl apply -f labs/step05/web-nodeport.yaml
curl -s http://localhost:8080 | grep title
```

```text
<title>Welcome to nginx!</title>
```

> [!NOTE]
> **LoadBalancer** 유형은 클라우드 환경에서 cloud-controller-manager가 외부 로드 밸런서를 만들어 줍니다. kind에서는 그대로 두면 `EXTERNAL-IP`가 `<pending>`으로 남습니다. 로컬에서 시험하려면 kind의 cloud-provider-kind나 MetalLB, minikube는 `minikube tunnel`을 사용합니다.

### 7단계: 정리

```bash
kubectl delete -f labs/step05/
```

## 자주 하는 실수

- **셀렉터와 템플릿 레이블 불일치**: Deployment 생성 시 `selector does not match template labels` 오류가 납니다. 두 곳의 레이블을 같게 맞추세요.
- **Service 셀렉터 오타**: Service는 만들어지지만 엔드포인트가 비어 접속이 안 됩니다. `kubectl get endpointslices -l kubernetes.io/service-name=<이름>`으로 Pod가 연결되었는지 먼저 확인하세요.
- **`port`와 `targetPort` 혼동**: `port`는 Service가 받는 포트, `targetPort`는 컨테이너가 실제로 듣는 포트입니다. 컨테이너가 8080을 듣는데 `targetPort: 80`이면 연결이 거부됩니다.
- **Pod를 직접 만들어 운영하기**: 노드가 죽으면 Pod도 사라집니다. 운영 워크로드는 Deployment(또는 StatefulSet, DaemonSet, Job)로 만드세요.
- **`kubectl scale`과 YAML 불일치**: 명령으로 바꾼 replicas는 다음 `apply` 때 YAML 값으로 되돌아갑니다. 원천은 항상 YAML 파일(Git)이어야 합니다.
- **Pod IP로 직접 통신**: Pod IP는 재생성될 때마다 바뀝니다. 항상 Service 이름(DNS)으로 호출하세요.

## 정리

- **Pod**: 최소 배포 단위, 일회용. **ReplicaSet**: 개수 유지. **Deployment**: 버전 관리(롤링 업데이트·롤백)까지.
- 오브젝트는 이름이 아니라 **레이블과 셀렉터**로 느슨하게 연결됩니다.
- **Service**는 변하는 Pod 집합 앞에 **고정 IP와 DNS 이름**을 제공합니다. ClusterIP(내부) → NodePort(노드 포트) → LoadBalancer(외부 LB) 순으로 기능이 쌓입니다.
- 다음 단계에서는 Deployment를 **자동으로 늘리고(HPA)**, **무중단으로 업데이트**하고, **Ingress·Gateway API**로 외부 트래픽을 받는 방법을 배웁니다.
