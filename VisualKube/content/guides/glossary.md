---
slug: glossary
title: "쿠버네티스 용어집"
description: "강좌에 등장하는 핵심 용어 50여 개를 한 줄 정의와 관련 단계로 정리"
order: 2
---

용어는 주제별로 묶었습니다. 괄호 안의 숫자는 자세히 다루는 강좌 단계입니다.

## 기반 기술

### 쿠버네티스 (Kubernetes)
여러 대의 서버에 걸쳐 컨테이너화된 애플리케이션을, 사용자가 선언한 원하는 상태에 맞춰 배치·복구·확장하는 오픈소스 오케스트레이션 시스템. Google 내부 Borg 경험을 바탕으로 2014년 공개되었고 CNCF의 첫 프로젝트가 되었다. k와 s 사이 글자가 8개라 k8s로 줄여 쓴다. (3단계)

### 오케스트레이션 (Orchestration)
여러 서버에 흩어진 컨테이너를 어디에 놓을지 정하고, 죽으면 다시 띄우고, 부하에 맞춰 개수를 조절하는 일을 자동으로 맡는 것. 컨테이너 하나를 실행하는 런타임과 달리 클러스터 전체를 단위로 판단한다. (3단계)

### 원하는 상태 (Desired State)
사용자가 API에 기록한 "이렇게 되어 있어야 한다"는 목표. 예를 들어 Deployment의 `replicas: 3`이다. 컨트롤러는 현재 상태를 계속 관찰해 원하는 상태와의 차이를 줄인다. (3단계)

### 선언적 구성 (Declarative Configuration)
"무엇을 하라"는 명령 순서 대신 "어떤 상태여야 하는지"를 YAML 같은 문서로 적고 적용하는 방식. 같은 문서를 다시 적용해도 결과가 같으므로 Git에 남겨 재현하고 검토할 수 있다. 반대는 명령을 하나씩 실행하는 명령적(imperative) 방식이다. (3단계)

### 컨테이너 (Container)
namespace와 cgroup으로 격리·제한된 일반 Linux 프로세스. 호스트 커널을 공유한다. (2단계)

### 컨테이너 이미지 (Container Image)
앱과 의존성을 담은 읽기 전용 레이어의 묶음. OCI 표준 형식이며 태그 또는 다이제스트로 참조한다. (2단계)

### 레이어 (Layer)
Dockerfile의 파일시스템 변경 명령마다 생기는 이미지의 한 층. 같은 레이어는 여러 이미지가 공유한다. (2단계)

### 다이제스트 (Digest)
이미지 내용의 sha256 해시. 태그와 달리 절대 바뀌지 않는다. (2단계)

### 레지스트리 (Registry)
이미지를 저장·배포하는 서버. Docker Hub, GHCR, 클라우드 레지스트리, Harbor 등. (2단계)

### namespace (Linux)
프로세스가 볼 수 있는 범위(PID, 네트워크, 마운트 등)를 나누는 커널 기능. 쿠버네티스 Namespace와는 다른 개념이다. (2단계)

### cgroup
프로세스 그룹의 CPU·메모리·I/O 사용량을 제한하고 측정하는 커널 기능. (2단계)

### 하이퍼바이저 (Hypervisor)
물리 하드웨어를 여러 가상 머신으로 나누는 소프트웨어. Type 1(베어메탈)과 Type 2(호스트형)가 있다. (1단계)

### CRI (Container Runtime Interface)
kubelet이 컨테이너 런타임과 대화하는 표준 인터페이스. containerd, CRI-O가 구현한다. (4단계)

### CNI (Container Network Interface)
Pod에 네트워크를 연결하는 플러그인 표준. Calico, Cilium, kindnet 등. (4단계)

## 클러스터 구성 요소

### 컨트롤 플레인 (Control Plane)
클러스터의 상태를 저장하고 결정을 내리는 구성 요소의 집합. API Server, etcd, Scheduler, Controller Manager. (4단계)

### kube-apiserver
모든 요청의 단일 진입점. 인증·인가·어드미션을 거쳐 etcd에 저장한다. (4단계)

### etcd
클러스터 상태를 저장하는 분산 키-값 저장소. Raft 합의로 일관성을 유지한다. (4단계)

### kube-scheduler
노드가 정해지지 않은 Pod에 필터링과 점수 매기기로 노드를 배정한다. (4단계)

### kube-controller-manager
Deployment, ReplicaSet, Node 등 여러 컨트롤러를 실행하는 프로세스. (4단계)

### cloud-controller-manager
클라우드 API와 연동해 로드 밸런서, 노드 정보, 라우트를 관리한다. (4단계)

### kubelet
각 노드의 에이전트. 배정된 Pod의 컨테이너를 런타임으로 실행하고 상태를 보고한다. (4단계)

### kube-proxy
Service 가상 IP로 온 트래픽이 Pod로 가도록 노드의 패킷 규칙을 관리한다. (4단계)

### 컨트롤러 (Controller)
원하는 상태와 현재 상태를 비교해 차이를 줄이는 조정 루프. (4단계)

### kubeconfig
kubectl이 접속할 클러스터·사용자·컨텍스트 정보를 담은 파일. 기본 경로는 ~/.kube/config. (0단계)

## 워크로드와 네트워크

### Pod
하나 이상의 컨테이너를 묶은 최소 배포 단위. 네트워크와 볼륨을 공유한다. (5단계)

### ReplicaSet
레이블 셀렉터에 맞는 Pod를 지정한 개수만큼 유지하는 컨트롤러 오브젝트. (5단계)

### Deployment
ReplicaSet을 관리하며 롤링 업데이트와 롤백을 제공하는 상태 없는 앱의 기본 오브젝트. (5단계)

### StatefulSet
고정 이름, Pod별 전용 볼륨, 순서 보장을 제공하는 상태 있는 앱용 컨트롤러. (8단계)

### DaemonSet
모든(또는 선택한) 노드에 Pod를 하나씩 실행하는 컨트롤러. 로그 수집기, 모니터링 에이전트 등에 쓴다.

### Job / CronJob
완료될 때까지 실행되는 일회성 작업과 그 작업을 일정에 따라 만드는 오브젝트.

### 레이블과 셀렉터 (Label, Selector)
오브젝트에 붙이는 키-값 이름표와, 그 이름표로 오브젝트를 고르는 조건. (5단계)

### Service
Pod 집합 앞에 고정 가상 IP와 DNS 이름을 제공하는 오브젝트. ClusterIP, NodePort, LoadBalancer 유형이 있다. (5단계)

### EndpointSlice
Service 뒤의 준비된 Pod 주소 목록을 담는 오브젝트. (5단계)

### Ingress
호스트·경로 규칙으로 HTTP 트래픽을 Service로 보내는 리소스. API는 GA지만 기능이 동결되었다. (6단계)

### Gateway API
Ingress의 후속 표준. GatewayClass, Gateway, HTTPRoute로 역할을 나누어 L7 라우팅을 표현한다. (6단계)

### 프로브 (Probe)
kubelet이 컨테이너 상태를 확인하는 방법. startup, readiness, liveness 세 종류. (6단계)

### HPA (Horizontal Pod Autoscaler)
지표에 따라 replicas를 자동 조정하는 컨트롤러. 현재 안정 API는 autoscaling/v2. (6단계)

## 설정·스토리지·보안

### ConfigMap
비밀이 아닌 설정 값을 저장하고 환경 변수나 파일로 주입하는 오브젝트. (7단계)

### Secret
비밀번호·토큰·인증서 같은 민감 정보를 담는 오브젝트. base64는 암호화가 아니다. (7단계)

### PersistentVolume (PV)
클러스터에 존재하는 실제 저장소 한 조각을 나타내는 클러스터 범위 리소스. (8단계)

### PersistentVolumeClaim (PVC)
사용자가 필요한 용량과 접근 모드를 요청하는 네임스페이스 범위 오브젝트. (8단계)

### StorageClass
PV를 동적으로 만드는 방법(프로비저너, 파라미터, 회수 정책)을 정의한다. (8단계)

### Namespace (쿠버네티스)
클러스터 안의 이름 범위이자 정책 적용 단위. 보안 경계는 아니다. (9단계)

### ResourceQuota / LimitRange
네임스페이스 전체의 자원 합계 한도와, 개별 컨테이너의 기본값·최소·최대. (9단계)

### RBAC
Role·ClusterRole(권한)과 RoleBinding·ClusterRoleBinding(연결)으로 구성되는 역할 기반 접근 제어. (9단계)

### ServiceAccount
Pod가 API Server에 접근할 때 쓰는 쿠버네티스 내부 계정. (9단계)

### NetworkPolicy
레이블로 고른 Pod의 들어오고 나가는 트래픽을 허용 목록 방식으로 제한한다. CNI 지원이 필요하다. (9단계)

### Pod Security Standards
Pod 설정의 위험도를 privileged, baseline, restricted로 정의한 기준. Pod Security Admission이 적용한다. (9단계)

### Taint와 Toleration
노드에 거는 "배치 거부" 표시와, 그 표시를 견디는 Pod 쪽 허용 설정. (12단계)

## 배포·운영

### Helm
차트(템플릿 + values)로 앱을 패키징하고 릴리스 이력을 관리하는 패키지 관리자. (10단계)

### Kustomize
base에 overlay 패치를 덧입혀 템플릿 없이 환경별 YAML을 만드는 도구. kubectl에 내장되어 있다. (10단계)

### GitOps
Git을 원하는 상태의 단일 원천으로 두고 클러스터 안의 에이전트가 동기화하는 운영 방식. (10단계)

### Argo CD
Git 저장소를 감시해 클러스터에 동기화하고 드리프트를 교정하는 GitOps 도구. (10단계)

### 드리프트 (Drift)
클러스터의 실제 상태가 Git에 선언된 상태와 달라진 것. (10단계)

### 관측 가능성 (Observability)
메트릭·로그·트레이스로 시스템 내부 상태를 추론할 수 있는 성질. (11단계)

### Prometheus
대상의 /metrics를 주기적으로 수집해 시계열로 저장하고 PromQL로 조회하는 모니터링 시스템. (11단계)

### OpenTelemetry
메트릭·로그·트레이스를 계측하고 전송하는 벤더 중립 표준과 도구 모음. (11단계)

### SLI / SLO / 에러 버짓
사용자 경험 측정값, 그 목표치, 그리고 목표가 허용하는 실패량(1 − SLO). (12단계)

### 카나리 배포 (Canary)
새 버전에 트래픽 일부만 보내 검증하며 점진적으로 늘리는 배포 전략. (12단계)

### 블루그린 배포 (Blue-Green)
새 환경을 완전히 띄운 뒤 트래픽을 한 번에 전환하는 배포 전략. (12단계)

### PodDisruptionBudget (PDB)
drain 같은 자발적 중단 중에도 유지해야 할 최소 가용 Pod 수를 정하는 오브젝트. (13단계)

### cordon / drain
노드의 신규 배치를 막는 것과, 노드의 Pod를 PDB를 지키며 다른 노드로 축출하는 것. (13단계)

### RPO / RTO
재해 시 허용 가능한 데이터 손실 시점과 허용 가능한 복구 시간. (13단계)

### 포스트모템 (Postmortem)
장애 후 타임라인·근본 원인·후속 조치를 정리하는 비난 없는 회고 문서. (13단계)
