---
step: 0
slug: setup
title: "실습 환경 준비"
subtitle: "kubectl과 로컬 클러스터(kind·minikube·Docker Desktop) 만들기"
level: "초급"
duration: "60분"
objectives:
  - "로컬 쿠버네티스 도구(kind, minikube, Docker Desktop)의 차이를 설명하고 내 환경에 맞는 것을 고를 수 있다."
  - "Windows·macOS·Linux에서 kubectl과 kind를 설치하고 버전과 접속 정보를 확인할 수 있다."
  - "로컬 클러스터를 만들고 노드·시스템 Pod 상태로 정상 동작을 검증한 뒤 깨끗이 삭제할 수 있다."
diagram: "step00-setup.svg"
diagramAlt: "개발자 PC에서 kubectl이 kubeconfig의 현재 컨텍스트를 읽어 kind 클러스터(Docker 컨테이너로 만든 control-plane 노드와 worker 노드)의 API Server에 요청을 보내는 구조도"
diagramCaption: "그림 0-1. 로컬 실습 환경: kubectl → kubeconfig → kind 클러스터(Docker 컨테이너 노드)"
tags: ["setup", "kubectl", "kind", "minikube", "kubeconfig"]
quiz:
  - question: "kind(Kubernetes IN Docker)는 쿠버네티스 노드를 무엇으로 만드는가?"
    options: ["Docker 컨테이너", "가상 머신(VM)", "클라우드 인스턴스", "WSL 배포판"]
    answer: 0
    explanation: "kind는 각 노드를 Docker(또는 Podman) 컨테이너로 띄우고, 그 안에서 kubelet과 containerd를 실행합니다. 그래서 VM보다 빠르게 만들고 지울 수 있습니다."
  - question: "kubectl이 어떤 클러스터에 접속할지 결정하는 정보는 기본적으로 어디에 저장되는가?"
    options: ["/etc/kubernetes/manifests", "~/.kube/config (kubeconfig)", "~/.docker/config.json", "환경 변수 KUBE_HOST"]
    answer: 1
    explanation: "kubectl은 기본적으로 ~/.kube/config 파일(kubeconfig)의 current-context를 읽습니다. KUBECONFIG 환경 변수로 다른 파일을 지정할 수도 있습니다."
  - question: "kubectl과 API Server 버전에 대해 공식적으로 지원되는 차이(version skew)는?"
    options: ["메이저 버전만 같으면 된다", "패치 버전까지 완전히 같아야 한다", "마이너 버전 ±1 이내", "제한이 없다"]
    answer: 2
    explanation: "kubectl은 API Server와 마이너 버전 기준 한 단계 위 또는 아래까지 지원됩니다. 너무 오래된 kubectl은 새 필드를 모르거나 오류를 낼 수 있습니다."
  - question: "현재 kubectl이 바라보는 컨텍스트를 확인하는 명령은?"
    options: ["kubectl get context", "kind get context", "kubectl cluster use", "kubectl config current-context"]
    answer: 3
    explanation: "kubectl config current-context는 현재 컨텍스트 이름을 보여 줍니다. 전환은 kubectl config use-context <이름>으로 합니다."
  - question: "실습이 끝난 kind 클러스터를 정리하는 올바른 방법은?"
    options: ["kind delete cluster --name <이름>", "docker system prune만 실행한다", "kubectl delete node --all", "~/.kube/config 파일을 지운다"]
    answer: 0
    explanation: "kind delete cluster는 노드 컨테이너를 지우고 kubeconfig에서 해당 컨텍스트도 정리합니다. kubeconfig를 통째로 지우면 다른 클러스터 접속 정보까지 사라집니다."
---

## 핵심 개념

쿠버네티스를 배우는 가장 빠른 길은 **직접 만들고, 부수고, 다시 만드는 것**입니다. 이 단계에서는 이후 모든 실습의 기반이 될 로컬 클러스터와 `kubectl`을 준비합니다. 운영 환경 클러스터를 빌릴 필요 없이, 노트북 한 대로 충분합니다.

![개발자 PC에서 kubectl이 kind 클러스터에 접속하는 구조](/diagrams/step00-setup.svg)
*그림 0-1. 로컬 실습 환경: kubectl → kubeconfig → kind 클러스터(Docker 컨테이너 노드)*

### 실습에 필요한 세 가지 구성 요소

| 구성 요소 | 역할 | 비고 |
|---|---|---|
| 컨테이너 엔진 | 노드 역할을 할 컨테이너(또는 VM)를 실행 | Docker Desktop, Docker Engine, Podman |
| 로컬 클러스터 도구 | 쿠버네티스 Control Plane과 노드를 만들어 줌 | kind, minikube, Docker Desktop 내장 Kubernetes |
| `kubectl` | 클러스터의 API Server와 대화하는 명령줄 도구 | 모든 실습의 공통 도구 |

### 로컬 클러스터 도구 비교

- **kind (Kubernetes IN Docker)**: 노드를 Docker 컨테이너로 만듭니다. 생성·삭제가 빠르고, 설정 파일 하나로 멀티 노드 클러스터를 만들 수 있어 **이 강좌의 기본 실습 환경**입니다. 쿠버네티스 프로젝트 자체의 테스트에도 쓰입니다.
- **minikube**: Docker 드라이버 또는 VM 드라이버로 단일(또는 다중) 노드 클러스터를 만듭니다. `minikube addons enable metrics-server`, `minikube dashboard`처럼 **애드온**이 풍부해 입문자에게 편리합니다.
- **Docker Desktop 내장 Kubernetes**: 설정 화면에서 체크 한 번으로 켤 수 있습니다. 가장 간단하지만 클러스터 구성을 세밀하게 바꾸기는 어렵습니다.

> [!NOTE]
> 어떤 도구를 쓰든 쿠버네티스 API는 같습니다. 이 강좌의 YAML과 `kubectl` 명령은 세 환경 모두에서 동작하도록 작성했고, 차이가 나는 부분(LoadBalancer, StorageClass, Ingress 등)은 해당 단계에서 따로 안내합니다.

### kubectl과 kubeconfig

`kubectl`은 사용자가 입력한 명령을 HTTP(REST) 요청으로 바꿔 **API Server**에 보냅니다. 어느 클러스터의 어느 주소로, 어떤 인증서로 보낼지는 **kubeconfig** 파일(기본 경로 `~/.kube/config`)에 적혀 있습니다. kubeconfig는 세 가지 목록으로 구성됩니다.

- `clusters`: API Server 주소와 CA 인증서
- `users`: 클라이언트 인증서나 토큰 같은 자격 증명
- `contexts`: "어떤 cluster에 어떤 user로, 기본 namespace는 무엇으로" 접속할지 묶은 이름표

`current-context`가 가리키는 컨텍스트가 지금 kubectl이 대화하는 대상입니다. 회사 클러스터와 로컬 클러스터를 함께 쓰는 순간, 이 값을 확인하는 습관이 사고를 막아 줍니다.

### 버전 차이(version skew)

`kubectl`은 API Server와 **마이너 버전 ±1** 범위에서 공식 지원됩니다. 예를 들어 서버가 1.N이면 kubectl은 1.(N-1)~1.(N+1)을 쓰는 것이 안전합니다. 설치 후 `kubectl version`으로 클라이언트와 서버 버전을 함께 확인하세요.

## 비유로 이해하기

로컬 실습 환경은 **운전 연습장**과 같습니다.

- **컨테이너 엔진**은 연습장 부지입니다. 땅이 있어야 코스를 깔 수 있습니다.
- **kind / minikube**는 부지 위에 세운 연습 코스입니다. 실제 도로(운영 클러스터)와 신호등·차선 규칙(쿠버네티스 API)이 똑같지만, 사고가 나도 아무도 다치지 않습니다. 코스가 망가지면 밀어 버리고 5분 만에 새로 깔면 됩니다.
- **kubectl**은 운전대입니다. 어떤 차를 타든 운전대 조작법은 같습니다.
- **kubeconfig의 current-context**는 "지금 내가 어느 차에 타 있는지"를 알려 주는 계기판 표시입니다. 연습 차인 줄 알고 급브레이크를 밟았는데 실제 도로 위 차였다면 큰일이겠죠. 명령을 치기 전에 계기판(컨텍스트)을 확인하는 습관을 들이세요.

## 실습

아래 순서대로 진행합니다. 운영체제별로 다른 부분은 해당하는 것만 실행하세요.

### 1단계: 컨테이너 엔진 준비

- **Windows / macOS**: Docker Desktop을 설치하고 실행합니다. Windows에서는 WSL 2 백엔드 사용을 권장합니다.
- **Linux**: 배포판 패키지 또는 Docker 공식 저장소로 Docker Engine을 설치하고, 현재 사용자를 `docker` 그룹에 추가합니다.

```bash
# 엔진이 동작하는지 확인 (Server 정보가 출력되어야 함)
docker version
docker run --rm hello-world
```

```text
Hello from Docker!
This message shows that your installation appears to be working correctly.
...
```

### 2단계: kubectl 설치

```bash
# Windows (PowerShell 또는 터미널에서 winget 사용)
winget install -e --id Kubernetes.kubectl

# macOS (Homebrew)
brew install kubectl

# Linux (x86_64) — 최신 안정 버전 바이너리 설치
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl

# 설치 확인 (아직 클러스터가 없으므로 클라이언트 버전만 확인)
kubectl version --client
```

```text
Client Version: v1.x.y
Kustomize Version: v5.x.y
```

> [!TIP]
> 자동 완성을 켜면 타이핑이 크게 줄어듭니다. bash는 `source <(kubectl completion bash)`, zsh는 `source <(kubectl completion zsh)`를 셸 설정 파일에 추가하세요. `alias k=kubectl`도 많이 씁니다.

### 3단계: kind 설치

```bash
# Windows
winget install -e --id Kubernetes.kind

# macOS
brew install kind

# Linux — 릴리스 페이지(https://kind.sigs.k8s.io)에서 최신 바이너리 URL을 확인해 내려받은 뒤
chmod +x ./kind
sudo mv ./kind /usr/local/bin/kind

kind version
```

### 4단계: 멀티 노드 클러스터 만들기

control-plane 1개와 worker 2개로 구성된 클러스터를 설정 파일로 만듭니다. 이후 단계에서 Pod가 여러 노드에 흩어지는 모습을 보기 위해서입니다.

```yaml
# 실습 파일: labs/step00/kind-cluster.yaml
# kind 클러스터 설정 파일 (쿠버네티스 리소스 아님 — kind CLI가 읽는 설정)
apiVersion: kind.x-k8s.io/v1alpha4
kind: Cluster
name: visualkube            # 클러스터 이름 → 컨텍스트 이름은 kind-visualkube
nodes:
  - role: control-plane     # API Server, etcd, Scheduler 등이 실행될 노드
    extraPortMappings:      # 호스트 8080 → 노드 30080 (NodePort 실습용)
      - containerPort: 30080
        hostPort: 8080
        protocol: TCP
  - role: worker            # 애플리케이션 Pod가 실행될 노드 1
  - role: worker            # 애플리케이션 Pod가 실행될 노드 2
```

```bash
# 저장소의 content 폴더에서 실행
kind create cluster --config labs/step00/kind-cluster.yaml

# 생성된 노드 컨테이너 확인 (kind는 노드를 Docker 컨테이너로 만든다)
docker ps --format "table {{.Names}}\t{{.Status}}"
```

```text
Creating cluster "visualkube" ...
 ✓ Ensuring node image (kindest/node:v1.x.y) 🖼
 ✓ Preparing nodes 📦 📦 📦
 ✓ Writing configuration 📜
 ✓ Starting control-plane 🕹️
 ✓ Installing CNI 🔌
 ✓ Installing StorageClass 💾
 ✓ Joining worker nodes 🚜
Set kubectl context to "kind-visualkube"
```

### 5단계: 클러스터 검증

```bash
# 현재 컨텍스트 확인 — kind-visualkube 여야 한다
kubectl config current-context

# API Server 주소와 CoreDNS 등 핵심 서비스 확인
kubectl cluster-info

# 노드 3개가 모두 Ready 인지 확인
kubectl get nodes -o wide

# 시스템 Pod(Control Plane 구성 요소 포함)가 Running 인지 확인
kubectl get pods -n kube-system
```

```text
NAME                       STATUS   ROLES           AGE   VERSION
visualkube-control-plane   Ready    control-plane   2m    v1.x.y
visualkube-worker          Ready    <none>          90s   v1.x.y
visualkube-worker2         Ready    <none>          90s   v1.x.y
```

`kube-system` 네임스페이스에서 `etcd-…`, `kube-apiserver-…`, `kube-scheduler-…`, `kube-controller-manager-…`, `coredns-…`, `kube-proxy-…` Pod가 보이면 정상입니다. 쿠버네티스가 무엇인지는 3단계에서, 이 구성 요소들은 4단계(클러스터 구조)에서 자세히 다룹니다.

### 6단계: 첫 Pod 실행으로 연기 테스트

```bash
# nginx Pod 하나를 띄우고 준비될 때까지 기다린다
kubectl run smoke --image=nginx:1.27 --restart=Never
kubectl wait --for=condition=Ready pod/smoke --timeout=120s

# Pod가 어느 노드에 배치되었는지 확인
kubectl get pod smoke -o wide

# 정리
kubectl delete pod smoke
```

### (대안) minikube 또는 Docker Desktop을 쓰는 경우

```bash
# minikube: Docker 드라이버로 노드 2개 클러스터 생성
minikube start --driver=docker --nodes=2 -p visualkube
kubectl config current-context   # → visualkube

# Docker Desktop: Settings → Kubernetes → Enable Kubernetes 후
kubectl config use-context docker-desktop
```

### 7단계: 정리(실습을 모두 마친 뒤)

```bash
kind delete cluster --name visualkube
kubectl config get-contexts      # kind-visualkube 가 사라졌는지 확인
```

## 자주 하는 실수

- **Docker가 꺼진 상태에서 `kind create cluster` 실행**: "Cannot connect to the Docker daemon" 오류가 납니다. Docker Desktop이 완전히 기동된 뒤 다시 시도하세요.
- **엉뚱한 컨텍스트에 명령 실행**: 회사 클러스터 컨텍스트가 활성화된 채로 실습 YAML을 `apply`하는 사고가 흔합니다. 셸 프롬프트에 컨텍스트를 표시하거나, 실습 전 `kubectl config current-context`를 습관화하세요.
- **오래된 kubectl 사용**: OS 패키지 관리자에 남아 있던 구버전 kubectl 때문에 새 필드가 인식되지 않는 경우가 있습니다. `kubectl version`으로 서버와의 차이가 마이너 ±1 이내인지 확인하세요.
- **메모리 부족**: 노드 3개짜리 클러스터는 수 GB 메모리를 씁니다. Docker Desktop의 리소스 설정에서 메모리를 넉넉히(가능하면 6GB 이상) 할당하세요.
- **kubeconfig 파일 통째 삭제**: 다른 클러스터의 접속 정보까지 사라집니다. 클러스터 정리는 `kind delete cluster`, 컨텍스트 정리는 `kubectl config delete-context`를 쓰세요.

> [!WARNING]
> kubeconfig에는 클러스터 관리자 권한의 인증서나 토큰이 들어 있습니다. 메신저나 저장소에 그대로 공유하지 마세요.

## 정리

- 로컬 실습 환경 = **컨테이너 엔진 + 클러스터 도구(kind/minikube/Docker Desktop) + kubectl**.
- kubectl은 **kubeconfig의 current-context**를 보고 대화할 API Server를 정합니다. 명령 전에 컨텍스트를 확인하세요.
- `kubectl get nodes`(노드 Ready)와 `kubectl get pods -n kube-system`(시스템 Pod Running)으로 클러스터를 검증합니다.
- 클러스터는 언제든 지우고 다시 만들 수 있습니다. 망가뜨리는 것을 두려워하지 마세요. 다음 단계에서는 쿠버네티스가 등장하게 된 배경, 즉 단일 서버와 VM의 한계부터 살펴봅니다.
