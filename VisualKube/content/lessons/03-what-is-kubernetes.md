---
step: 3
slug: what-is-kubernetes
title: "쿠버네티스란 무엇인가"
subtitle: "원하는 상태를 선언하면 시스템이 맞춰 주는 원리와, 도입하면 좋아지는 점·좋아지지 않는 점"
level: "초급"
duration: "75분"
objectives:
  - "쿠버네티스를 한 문장으로 정의하고, Docker·Docker Compose·VM·PaaS와 무엇이 다른지 구분할 수 있다."
  - "선언적 방식과 조정 루프(원하는 상태와 현재 상태의 차이를 줄이는 반복)가 자가 치유·확장·무중단 배포로 이어지는 원리를 설명할 수 있다."
  - "쿠버네티스를 쓰면 좋아지는 점과 좋아지지 않는 점을 비교해, 쓰지 않는 편이 나은 상황을 판단할 수 있다."
diagram: "step03-what-is-kubernetes.svg"
diagramAlt: "왼쪽 직접 운영 영역에서는 운영자가 죽은 컨테이너를 손으로 다시 띄우지만 한 컨테이너는 죽은 채 남아 있다. 오른쪽 쿠버네티스 영역에서는 원하는 상태 replicas 3을 기준으로 조정 루프가 현재 상태를 관찰하고, 죽은 Pod 대신 새 Pod를 만들어 차이를 줄인다."
diagramCaption: "그림 3-1. 사람이 상태를 맞추는 운영과, 원하는 상태를 선언하면 컨트롤러가 맞추는 운영"
tags: ["kubernetes", "orchestration", "desired-state", "declarative", "self-healing"]
quiz:
  - question: "쿠버네티스를 가장 정확하게 설명한 것은?"
    options: ["컨테이너 이미지를 빌드하고 레지스트리에 올리는 도구", "여러 서버에 걸쳐 컨테이너 애플리케이션을 원하는 상태에 맞춰 배치·복구·확장하는 오케스트레이션 시스템", "한 호스트에서 여러 컨테이너를 함께 띄우는 정의 파일 형식", "물리 서버를 여러 가상 머신으로 나누는 하이퍼바이저"]
    answer: 1
    explanation: "쿠버네티스는 이미지를 빌드하지 않고(Docker 등이 담당), 한 호스트만 다루지도 않으며(Docker Compose), 하드웨어를 나누지도 않습니다(하이퍼바이저). 여러 노드에 걸쳐 원하는 상태를 유지하는 오케스트레이터입니다."
  - question: "Deployment에 replicas: 3을 적용했는데 Pod 하나가 죽었다. 쿠버네티스가 하는 일은?"
    options: ["운영자에게 알림만 보내고 사람이 다시 띄울 때까지 기다린다", "남은 두 Pod로 충분하다고 보고 원하는 상태를 2로 낮춘다", "클러스터 전체를 재시작한다", "현재 상태(2개)와 원하는 상태(3개)의 차이를 보고 Pod 하나를 새로 만든다"]
    answer: 3
    explanation: "컨트롤러는 원하는 상태를 바꾸지 않습니다. 현재 상태를 계속 관찰하다가 차이가 생기면 그 차이를 줄이는 쪽으로 움직입니다. 이것이 조정 루프이고, 자가 치유는 그 결과입니다."
  - question: "컨트롤러 없이 직접 만든 베어 Pod를 kubectl delete pod로 지우면 어떻게 되는가?"
    options: ["그대로 사라지고 다시 생기지 않는다", "kubelet이 같은 이름으로 즉시 다시 만든다", "Scheduler가 다른 노드에 다시 배치한다", "etcd가 잠시 뒤 자동으로 복구한다"]
    answer: 0
    explanation: "Pod 개수를 지켜 주는 것은 ReplicaSet(그리고 그것을 관리하는 Deployment) 같은 컨트롤러입니다. 베어 Pod에는 원하는 개수를 기록한 상위 오브젝트가 없으므로 지우면 끝입니다."
  - question: "쿠버네티스를 쓰지 않는 편이 나은 경우로 가장 알맞은 것은?"
    options: ["여러 팀이 서비스 수십 개를 여러 서버에 배포한다", "무중단 배포와 자동 복구가 꼭 필요하다", "앱 하나를 서버 한 대에서 돌리고 클러스터를 운영할 인력이 없다", "온프레미스와 클라우드에서 같은 매니페스트를 쓰고 싶다"]
    answer: 2
    explanation: "쿠버네티스는 업그레이드·백업·네트워크·비용·학습이라는 운영 부담을 함께 가져옵니다. 작은 단일 서비스라면 Docker Compose나 관리형 PaaS가 더 싸고 단순합니다."
  - question: "같은 web.yaml을 kubectl apply로 두 번 연달아 적용하면?"
    options: ["같은 이름의 Deployment가 두 개 생긴다", "이미 원하는 상태와 같으므로 바뀌는 것이 없다(unchanged)", "두 번째 실행은 이미 존재한다는 오류로 실패한다", "기존 Pod를 모두 지운 뒤 처음부터 다시 만든다"]
    answer: 1
    explanation: "선언적 적용은 '이 상태가 되어야 한다'를 기록하는 일이라, 이미 그 상태라면 할 일이 없습니다. 몇 번을 적용해도 같은 결과가 나오므로 YAML을 Git에 두고 재현할 수 있습니다."
---

## 핵심 개념

1단계 실습에서 `docker rm -f web2`로 지운 컨테이너는 아무도 다시 띄워 주지 않았습니다. 2단계에서는 컨테이너가 가볍고 어디서나 똑같이 실행되는 단위라는 것을 봤습니다. 이제 남은 질문은 "그 단위가 수십·수백 개로 늘고 서버가 여러 대가 되면 누가 관리하는가"입니다. 이 단계는 그 관리자인 쿠버네티스가 **무엇이고, 어떤 원리로 동작하며, 쓰면 무엇이 좋아지고 무엇은 좋아지지 않는지**를 정리합니다. 구성 요소 하나하나는 4단계에서 엽니다.

![직접 운영과 쿠버네티스의 상태 맞추기 비교](/diagrams/step03-what-is-kubernetes.svg)
*그림 3-1. 사람이 상태를 맞추는 운영과, 원하는 상태를 선언하면 컨트롤러가 맞추는 운영*

### 1) 한 문장 정의

> **쿠버네티스는 여러 대의 서버에 걸쳐 컨테이너화된 애플리케이션을, 사용자가 선언한 원하는 상태(desired state)에 맞춰 배치·복구·확장하는 오픈소스 오케스트레이션 시스템입니다.**

문장을 조각내 보면 각 부분이 하는 일이 분명해집니다.

| 문장의 조각 | 뜻 | 이 강좌에서 보는 곳 |
|---|---|---|
| 여러 대의 서버에 걸쳐 | 서버(노드) 여러 대를 하나의 자원 풀처럼 다룹니다 | 4단계 |
| 컨테이너화된 애플리케이션 | 실행 단위는 OCI 이미지로 만든 컨테이너입니다 | 2단계 |
| 원하는 상태를 선언 | "무엇이 몇 개, 어떤 설정으로 떠 있어야 한다"를 YAML로 기록합니다 | 이 단계, 5단계 |
| 배치·복구·확장 | 놓을 노드를 고르고, 죽으면 다시 만들고, 개수를 늘리고 줄입니다 | 5·6단계 |
| 오케스트레이션 | 개별 컨테이너가 아니라 클러스터 전체를 단위로 판단합니다 | 전체 |

### 2) 이름과 출발

- **출발점**: Google은 10년 넘게 내부 클러스터 관리 시스템 **Borg**로 수많은 서비스를 컨테이너로 운영했습니다. 그 경험을 바탕으로 새로 설계한 것이 쿠버네티스이고, **2014년 오픈소스로 공개**되었습니다.
- **CNCF**: 2015년 리눅스 재단 아래 클라우드 네이티브 컴퓨팅 재단(CNCF)이 만들어질 때 쿠버네티스가 **첫 프로젝트**로 기증되었습니다. 지금은 특정 회사가 아니라 커뮤니티가 버전을 정하고 개발합니다.
- **이름**: 그리스어 κυβερνήτης(kubernetes)는 배의 키를 잡는 **조타장**이라는 뜻입니다. 로고가 배의 조타륜인 이유입니다. k와 s 사이에 글자가 8개라 **k8s**라고 줄여 씁니다.

### 3) 쿠버네티스가 아닌 것

처음 배울 때 가장 많이 헷갈리는 도구들과 비교합니다.

| 도구 | 하는 일 | 쿠버네티스와의 관계 |
|---|---|---|
| Docker | 이미지를 빌드하고, 한 호스트에서 컨테이너 하나를 실행하는 도구·런타임 | 쿠버네티스는 **이미지를 빌드하지 않습니다**. Docker로 만든 이미지는 OCI 표준이라 그대로 씁니다. 노드에서 실행은 containerd·CRI-O 같은 CRI 런타임이 맡습니다(1.24에서 dockershim 제거) |
| Docker Compose | 한 호스트의 여러 컨테이너를 파일 하나로 함께 띄움 | 선언적이라는 점은 비슷하지만 **호스트가 한 대**입니다. 노드 장애 시 다른 서버로 옮기는 일은 범위 밖입니다 |
| VM·하이퍼바이저 | 하드웨어를 나눠 게스트 OS를 올림 | 쿠버네티스보다 **아래층**입니다. 클라우드의 쿠버네티스 노드는 대개 VM입니다 |
| PaaS(Heroku 등) | 코드를 올리면 실행 환경·확장까지 알아서 제공 | 편하지만 클러스터 API를 숨깁니다. 쿠버네티스는 그 아래 수준의 API를 그대로 열어 두며, 그 위에 PaaS를 짓기도 합니다 |

### 4) 동작 원리: 선언적 방식과 조정 루프

운영 명령을 내리는 방식은 두 가지입니다.

| 구분 | 명령적(imperative) | 선언적(declarative) |
|---|---|---|
| 말하는 내용 | "컨테이너를 하나 더 띄워라" | "이 앱은 3개가 떠 있어야 한다" |
| 예 | `docker run`을 세 번 실행 | `replicas: 3`인 YAML을 `kubectl apply` |
| 하나가 죽으면 | 사람이 알아채고 다시 명령 | 시스템이 차이를 발견하고 다시 만듦 |
| 기록 | 셸 기록과 사람의 기억 | 파일 자체가 기록, Git에 남김 |

쿠버네티스는 선언적 방식을 기본으로 합니다. 사용자가 원하는 상태를 API에 기록하면, **컨트롤러**가 현재 상태를 계속 관찰해 원하는 상태와의 차이를 줄입니다. 이 반복을 **조정 루프**(reconciliation loop)라고 합니다.

```text
원하는 상태 (spec)    : web-replicas Pod 2개
현재 상태   (status)  : Running 1개   ← Pod 하나가 죽음
차이                  : 1개 부족
조치                  : Pod 1개 생성 → 다시 관찰 → 차이 0 → 대기
```

이 루프에 참여하는 구성 요소는 4단계에서 자세히 보고, 여기서는 역할만 짚습니다. **API Server**는 모든 요청이 지나는 허브, **etcd**는 원하는 상태와 현재 상태를 적어 두는 장부, **컨트롤러**는 장부와 실제를 비교해 개수를 맞추는 재고 담당, **Scheduler**는 새 Pod를 놓을 노드를 고르는 배치 담당, **kubelet**은 각 노드에서 실제로 컨테이너를 띄우는 현장 담당입니다.

### 5) 클러스터 = 컨트롤 플레인 + 워커 노드

쿠버네티스를 설치한 서버 묶음을 **클러스터**라고 합니다. 클러스터는 결정을 내리는 **컨트롤 플레인**과 애플리케이션이 실제로 실행되는 **워커 노드**들로 나뉩니다. 누가 컨트롤 플레인을 운영하느냐에 따라 형태가 달라집니다.

| 형태 | 예 | 컨트롤 플레인 운영 | 비고 |
|---|---|---|---|
| 관리형 | EKS, GKE, AKS | 클라우드 사업자 | 업그레이드·가용성을 사업자가 책임, 워커 노드와 워크로드는 사용자 몫 |
| 자체 구축 | kubeadm 등 | 사용자 | etcd 백업·인증서·업그레이드까지 직접 |
| 로컬 학습 | kind, minikube | 사용자 | 노드를 Docker 컨테이너나 VM으로 흉내 냄 |

형태가 달라도 **API는 같습니다**. 이 강좌의 YAML과 `kubectl` 명령은 kind에서 배운 그대로 관리형 클러스터에서도 동작합니다.

### 6) 쓰면 좋아지는 점

| 이점 | 쿠버네티스가 없을 때 | 쿠버네티스가 있을 때 | 자세히 |
|---|---|---|---|
| 자가 치유 | 프로세스가 죽으면 사람이 알아채고 다시 띄움 | Deployment가 원하는 개수를 다시 만들고, 노드가 빠지면 다른 노드에 다시 배치 | 5단계 |
| 스케줄링 | 사람이 "이 앱은 3번 서버"처럼 위치를 정함 | CPU·메모리 요청과 제약을 보고 놓을 노드를 고름 | 4단계 |
| 수평 확장·자동 확장 | 서버를 키우는 스케일 업에 기대다 한계에 부딪힘 | 레플리카 수를 늘리거나 HPA가 지표를 보고 자동으로 늘림 | 6단계 |
| 무중단 배포·롤백 | 서버를 내리고 새 버전을 올리는 동안 서비스 중단 | 롤링 업데이트로 새 Pod가 준비된 뒤 이전 Pod를 교체, 이전 버전으로 되돌림 | 6단계 |
| 선언적 운영·재현 | 손으로 고친 서버 설정이 기록 없이 쌓임 | 같은 YAML을 다시 적용하면 같은 결과, Git에 이력을 남김 | 10단계(GitOps) |
| 서비스 디스커버리·로드밸런싱 | 서버 IP를 설정 파일에 적고 바뀔 때마다 수정 | Pod IP는 바뀌어도 Service 이름이 고정 주소를 주고, 준비된 Pod에만 트래픽을 보냄 | 5단계 |
| 설정·비밀·저장소 분리 | 환경마다 이미지를 다시 만들거나 서버에 파일을 복사 | ConfigMap·Secret·볼륨으로 이미지를 고치지 않고 환경만 바꿈 | 7·8단계 |
| 이식성 | 클라우드를 바꾸면 배포 스크립트를 새로 작성 | kind, 온프레미스, EKS·GKE·AKS에서 같은 API, 매니페스트는 거의 그대로 | 전체 |
| 자원 효율 | 서비스마다 서버를 한 대씩 잡아 대부분 놀림 | 요청량만큼 노드에 채워 넣고(빈 패킹), 남는 자원은 다른 워크로드가 씀 | 6단계 |
| 공통 언어와 생태계 | 팀마다 배포·감시 방식이 제각각 | kubectl·YAML·프로브·RBAC를 팀이 공유하고, Prometheus·Envoy·정책 엔진 같은 CNCF 도구가 같은 API 위에 올라감 | 9·11단계 |
| 장애 범위 축소 | 서버 한 대가 죽으면 그 위 서비스 전체가 멈춤 | 레플리카를 여러 노드에 나눠 두므로 Pod 하나가 죽어도 서비스는 남음 | 13단계 |

> [!NOTE]
> 자가 치유는 **Deployment·ReplicaSet 같은 컨트롤러가 관리하는 Pod**의 이야기입니다. `kubectl run`처럼 컨트롤러 없이 직접 만든 **베어 Pod**는 지우면 다시 생기지 않습니다. 원하는 개수를 기록한 상위 오브젝트가 없기 때문입니다.

### 7) 좋아지지 않는 것

쿠버네티스는 위 이점을 공짜로 주지 않습니다. 도입 전에 아래를 함께 따져야 합니다.

- **운영 부담 자체가 비용입니다.** 클러스터 업그레이드(약 4개월마다 새 마이너 버전), 백업, 네트워크 플러그인, 인증서, 노드 비용, 팀 학습 시간이 모두 듭니다. 앱 하나를 서버 한 대에서 돌린다면 Docker Compose나 관리형 PaaS가 더 쌉니다.
- **애플리케이션 버그를 고쳐 주지 않습니다.** 시작하자마자 죽는 앱은 계속 재시작될 뿐이고(CrashLoopBackOff), 잘못된 설정도 원하는 상태로 적혀 있으면 성실하게 유지합니다.
- **데이터베이스를 무조건 안에 넣는 것이 좋은 일은 아닙니다.** 백업·복제·장애 조치·업그레이드를 책임질 역량과 검증된 오퍼레이터가 있을 때만 이점이 생깁니다.
- **보안은 켜면 끝나는 기능이 아닙니다.** Secret의 base64는 인코딩일 뿐 암호화가 아니고, RBAC·NetworkPolicy·Pod Security는 직접 설계해 적용해야 합니다(7·9단계).

## 비유로 이해하기

쿠버네티스의 동작은 **집의 온도조절기**와 거의 같습니다.

| 온도조절기 | 쿠버네티스 |
|---|---|
| 설정 온도 22도 | 원하는 상태(spec) — `replicas: 2` |
| 온도 센서가 지금 온도를 잼 | 현재 상태(status) 관찰 — Running Pod 수 |
| 설정보다 낮으면 보일러를 켜고, 도달하면 끔 | 컨트롤러가 부족하면 Pod를 만들고, 많으면 지움 |
| 몇 초마다 다시 잼 | 조정 루프의 반복 |
| 창문을 열어 찬 바람이 들어옴 | Pod가 죽거나 노드가 빠짐 |

온도조절기가 없던 시절에는 사람이 추우면 난로에 장작을 넣고, 더우면 불을 줄였습니다. 잠들거나 외출하면 집은 식어 버립니다. 1단계에서 `docker run`으로 컨테이너를 띄우고 `docker rm`으로 지운 뒤 그대로 둔 상황이 바로 이것입니다. 온도조절기를 달면 사람은 **"몇 도이면 좋겠다"만 정하고**, 맞추는 일은 기계가 밤새 반복합니다.

비유의 한계도 그대로 쿠버네티스의 한계입니다. 누군가 설정 온도를 35도로 잘못 올려 두면 온도조절기는 성실하게 35도를 맞춥니다. 쿠버네티스도 잘못 적힌 원하는 상태를 고쳐 주지 않고 **그대로 유지**합니다. 그래서 무엇을 원하는지 정확히 적는 일, 즉 YAML을 검토하는 일이 사람에게 남습니다.

## 실습

0단계에서 만든 kind 클러스터 `visualkube`를 사용합니다. `kubectl config current-context`가 `kind-visualkube`인지 먼저 확인하세요.

### 1단계: 쿠버네티스는 API다

```bash
kubectl version --client
kubectl api-resources --api-group=apps
```

```text
Client Version: v1.x.y
Kustomize Version: v5.x.y

NAME                  SHORTNAMES   APIVERSION   NAMESPACED   KIND
controllerrevisions                apps/v1      true         ControllerRevision
daemonsets            ds           apps/v1      true         DaemonSet
deployments           deploy       apps/v1      true         Deployment
replicasets           rs           apps/v1      true         ReplicaSet
statefulsets          sts          apps/v1      true         StatefulSet
```

`kubectl`은 이 목록에 있는 **리소스 종류**(KIND)를 API Server에 읽고 쓰는 클라이언트일 뿐입니다. 쿠버네티스를 쓴다는 것은 결국 이 API에 "Deployment 하나가 이런 모양이어야 한다"고 기록하는 일입니다. 인자 없이 `kubectl api-resources`를 실행하면 Pod, Service, ConfigMap 등 전체 목록이 나옵니다.

### 2단계: 원하는 상태를 선언하기

```yaml
# 실습 파일: labs/step03/web-replicas.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-replicas
  labels:
    app: web-replicas
spec:
  replicas: 2                     # 원하는 상태: Pod 2개
  selector:
    matchLabels:
      app: web-replicas
  template:
    metadata:
      labels:
        app: web-replicas
    spec:
      containers:
        - name: nginx
          image: nginx:1.27
          ports:
            - containerPort: 80
          resources:
            requests:
              cpu: 50m
              memory: 32Mi
            limits:
              cpu: 200m
              memory: 64Mi
```

```bash
kubectl apply -f labs/step03/web-replicas.yaml
kubectl get pods -l app=web-replicas -o wide
```

```text
deployment.apps/web-replicas created

NAME                            READY   STATUS    RESTARTS   AGE   IP           NODE
web-replicas-6d4b9c7f8d-7hx2k   1/1     Running   0          15s   10.244.1.5   visualkube-worker
web-replicas-6d4b9c7f8d-q9mzt   1/1     Running   0          15s   10.244.2.3   visualkube-worker2
```

어느 노드에 놓을지 우리는 적지 않았습니다. Scheduler가 자원 요청을 보고 골랐습니다. 같은 명령을 한 번 더 실행해 보세요.

```bash
kubectl apply -f labs/step03/web-replicas.yaml
```

```text
deployment.apps/web-replicas unchanged
```

이미 원하는 상태와 같으므로 바뀐 것이 없습니다. 몇 번을 적용해도 결과가 같다는 것이 선언적 방식의 핵심입니다.

### 3단계: Pod를 지우고 다시 보기

```bash
VICTIM=$(kubectl get pod -l app=web-replicas -o jsonpath='{.items[0].metadata.name}')
kubectl delete pod "$VICTIM"
kubectl get pods -l app=web-replicas -o wide
```

```text
pod "web-replicas-6d4b9c7f8d-7hx2k" deleted

NAME                            READY   STATUS    RESTARTS   AGE   IP           NODE
web-replicas-6d4b9c7f8d-q9mzt   1/1     Running   0          2m    10.244.2.3   visualkube-worker2
web-replicas-6d4b9c7f8d-zr5wn   1/1     Running   0          4s    10.244.1.6   visualkube-worker
```

지운 Pod 대신 이름과 IP가 다른 새 Pod(`AGE 4s`)가 생겼습니다. 1단계에서 `docker rm -f web2`로 지운 컨테이너는 사라진 채로 남았지만, 여기서는 원하는 상태(2개)와 현재 상태(1개)의 차이를 컨트롤러가 발견해 곧바로 채웠습니다. 사람이 한 일은 지운 것뿐입니다. 이름과 IP가 바뀐다는 점도 기억해 두세요. 그래서 접속은 Pod IP가 아니라 Service 이름으로 합니다(5단계).

> [!TIP]
> `kubectl get pods -l app=web-replicas -w`를 다른 터미널에 띄워 두고 Pod를 지우면, 새 Pod가 `Pending → ContainerCreating → Running`으로 바뀌는 과정을 실시간으로 볼 수 있습니다. `Ctrl+C`로 종료합니다.

### 4단계: 정리

```bash
kubectl delete -f labs/step03/web-replicas.yaml
kubectl get pods -l app=web-replicas
```

```text
deployment.apps "web-replicas" deleted
No resources found in default namespace.
```

Deployment를 지우면 원하는 상태 자체가 사라지므로, 그 아래 ReplicaSet과 Pod도 함께 정리되고 다시 생기지 않습니다.

## 자주 하는 실수

- **쿠버네티스를 Docker의 대체품으로 이해하기**: 쿠버네티스는 이미지를 빌드하지 않습니다. 이미지는 여전히 Docker 같은 도구로 만들고, 쿠버네티스는 그 이미지를 여러 노드에 걸쳐 원하는 상태대로 실행합니다.
- **베어 Pod로 자가 치유를 기대하기**: 실습처럼 Pod를 지워도 다시 생기는 것은 Deployment가 있기 때문입니다. 운영 워크로드는 Pod를 직접 만들지 말고 Deployment(상태가 있으면 StatefulSet)로 만드세요.
- **명령으로 고치고 YAML에 남기지 않기**: `kubectl scale`이나 `kubectl edit`로 바꾼 값은 다음에 원래 YAML을 `apply`하면 되돌아갑니다. 바꾼 원하는 상태는 파일에 반영해야 재현됩니다.
- **작은 서비스에 습관처럼 도입하기**: 앱 하나·서버 한 대 규모에서는 클러스터 운영 부담이 이점보다 큽니다. 서비스 수, 배포 빈도, 가용성 요구가 늘 때 도입 효과가 커집니다.
- **쿠버네티스가 앱 문제를 해결해 줄 거라 기대하기**: 메모리 누수나 잘못된 환경 변수는 재시작을 반복하게 만들 뿐 고쳐지지 않습니다. 원인은 로그와 이벤트로 찾아야 합니다(11단계).
- **데이터베이스부터 클러스터 안에 넣기**: 백업·복제·장애 조치 역량 없이 옮기면 오히려 위험해집니다. 처음에는 관리형 데이터베이스를 쓰고, 상태 없는 앱부터 옮기는 순서가 안전합니다.

> [!WARNING]
> Secret에 넣었다고 비밀값이 안전해지는 것은 아닙니다. Secret의 base64는 누구나 되돌릴 수 있는 인코딩이며, 조회 권한 제한(RBAC)과 저장 암호화를 함께 설계해야 합니다(7·9단계).

## 정리

- 쿠버네티스는 **여러 서버에 걸쳐 컨테이너 애플리케이션을 원하는 상태에 맞춰 배치·복구·확장하는 오케스트레이션 시스템**입니다. Borg 경험에서 나와 2014년 공개되었고 CNCF의 첫 프로젝트입니다.
- 이미지 빌드(Docker), 한 호스트의 다중 컨테이너(Compose), 하드웨어 분할(VM), 편의 플랫폼(PaaS)과는 맡은 층이 다릅니다.
- 핵심 원리는 **선언적 방식과 조정 루프**입니다. 원하는 상태를 API에 기록하면 컨트롤러가 현재 상태와의 차이를 계속 줄입니다.
- 그 결과 자가 치유, 스케줄링, 확장, 무중단 배포, 재현 가능한 운영, 이식성 같은 이점이 생깁니다. 단, 자가 치유는 Deployment 같은 컨트롤러가 관리하는 Pod에만 해당합니다.
- 운영 부담, 앱 버그, 데이터베이스, 보안은 쿠버네티스가 대신 해결해 주지 않습니다. 규모와 역량에 맞을 때 도입합니다.
- 다음 단계에서는 이 조정 루프를 실제로 돌리는 **클러스터 구성 요소**(API Server, etcd, Scheduler, Controller Manager, kubelet)를 하나씩 엽니다.
