---
step: 2
slug: containers
title: "컨테이너(Docker) 도입과 격리 원리"
subtitle: "namespace·cgroup·이미지 레이어로 보는 컨테이너의 정체"
level: "초급"
duration: "90분"
objectives:
  - "Linux namespace와 cgroup이 각각 무엇을 격리·제한하는지 설명하고 컨테이너가 '격리된 프로세스'임을 확인할 수 있다."
  - "Dockerfile로 이미지를 빌드하고, 읽기 전용 레이어와 쓰기 가능한 컨테이너 레이어의 관계를 설명할 수 있다."
  - "이미지 태그·다이제스트와 레지스트리의 역할을 이해하고, 빌드한 이미지를 kind 클러스터의 Pod로 실행할 수 있다."
diagram: "step02-containers.svg"
diagramAlt: "Dockerfile을 빌드하면 베이스 이미지 레이어 위에 여러 읽기 전용 레이어가 쌓인 이미지가 만들어지고, 레지스트리에 push·pull된 뒤 컨테이너로 실행되며 맨 위에 쓰기 가능한 컨테이너 레이어가 추가되는 흐름. 컨테이너는 namespace로 격리되고 cgroup으로 자원이 제한된다."
diagramCaption: "그림 2-1. Dockerfile → 이미지 레이어 → 레지스트리 → 컨테이너(namespace + cgroup)"
tags: ["docker", "container", "namespace", "cgroup", "image"]
quiz:
  - question: "컨테이너가 자기만의 프로세스 목록(PID 1부터 시작)을 보게 만드는 Linux 기능은?"
    options: ["cgroup", "SELinux", "PID namespace", "chroot만으로 충분"]
    answer: 2
    explanation: "PID namespace는 프로세스 ID 공간을 분리해 컨테이너 안에서는 자신의 첫 프로세스가 PID 1로 보이게 합니다."
  - question: "컨테이너의 CPU·메모리 사용량 상한을 거는 Linux 기능은?"
    options: ["mount namespace", "UTS namespace", "overlay 파일시스템", "cgroup(control groups)"]
    answer: 3
    explanation: "cgroup은 프로세스 그룹의 CPU, 메모리, I/O 등 자원 사용을 제한하고 측정합니다. 쿠버네티스의 resources.limits도 결국 cgroup 설정으로 적용됩니다."
  - question: "Dockerfile에서 자주 바뀌는 소스 코드 COPY를 의존성 설치 뒤에 두는 이유는?"
    options: ["레이어 캐시를 최대한 재사용해 빌드를 빠르게 하려고", "보안 취약점이 사라져서", "이미지 태그가 자동으로 붙어서", "COPY는 항상 마지막 줄이어야 문법 오류가 없어서"]
    answer: 0
    explanation: "레이어는 위에서부터 캐시됩니다. 바뀐 줄 이후의 레이어만 다시 만들기 때문에, 잘 바뀌지 않는 단계를 앞에 두면 캐시 적중률이 높아집니다."
  - question: "이미지를 '내용 그대로' 정확히 고정해 참조하는 가장 확실한 방법은?"
    options: ["latest 태그", "sha256 다이제스트(@sha256:...)", "버전 태그(예: 1.27)", "이미지 이름만 쓰기"]
    answer: 1
    explanation: "태그는 다른 이미지를 가리키도록 옮겨질 수 있지만, 다이제스트는 내용의 해시라 바뀌지 않습니다. 운영에서는 최소한 고정 버전 태그, 가능하면 다이제스트를 씁니다."
  - question: "컨테이너를 삭제하면 컨테이너 안에서 새로 만든 파일은 어떻게 되는가?"
    options: ["이미지에 자동 저장된다", "레지스트리로 업로드된다", "쓰기 가능한 컨테이너 레이어와 함께 사라진다", "호스트 /tmp로 옮겨진다"]
    answer: 2
    explanation: "컨테이너 실행 중 변경은 맨 위 쓰기 가능 레이어에만 기록되고 컨테이너 삭제 시 함께 사라집니다. 보존이 필요하면 볼륨을 써야 합니다(8단계)."
---

## 핵심 개념

1단계에서 VM은 무겁고, 서버를 손으로 설정하면 똑같이 재현할 수 없다는 문제를 보았습니다. **컨테이너**는 이 두 문제를 동시에 풀었습니다. 애플리케이션과 그 의존성을 **이미지**라는 불변 패키지로 묶고, 실행할 때는 호스트 커널 위에서 **격리된 프로세스**로 띄웁니다.

![Dockerfile에서 이미지 레이어와 컨테이너가 만들어지는 흐름](/diagrams/step02-containers.svg)
*그림 2-1. Dockerfile → 이미지 레이어 → 레지스트리 → 컨테이너(namespace + cgroup)*

### 컨테이너 = 격리된 프로세스

컨테이너 안의 앱은 일반 Linux 프로세스입니다. 다만 커널 기능 두 가지로 "자기만의 작은 세상"에 있는 것처럼 보이게 만듭니다.

**1) namespace — 보이는 범위를 나눈다**

| namespace | 격리 대상 | 컨테이너에서 보이는 효과 |
|---|---|---|
| PID | 프로세스 ID | 내 앱이 PID 1, 다른 컨테이너 프로세스는 안 보임 |
| NET | 네트워크 인터페이스·라우팅·포트 | 컨테이너마다 독립된 IP와 포트 공간 |
| MNT | 마운트 지점(파일시스템 뷰) | 이미지의 루트 파일시스템만 보임 |
| UTS | 호스트 이름 | 컨테이너별 hostname |
| IPC | 공유 메모리·세마포어 | 프로세스 간 통신 분리 |
| USER | 사용자·그룹 ID 매핑 | 컨테이너 안 root를 호스트의 일반 사용자로 매핑 가능 |
| CGROUP | cgroup 계층 뷰 | 자신의 cgroup만 루트처럼 보임 |

**2) cgroup — 쓸 수 있는 양을 제한한다**

cgroup(control groups)은 프로세스 그룹이 사용할 수 있는 **CPU 시간, 메모리, 블록 I/O, 프로세스 수** 등을 제한하고 측정합니다. 메모리 상한을 넘으면 커널이 해당 프로세스를 종료(OOM kill)합니다. 쿠버네티스의 `resources.requests/limits`는 결국 노드의 cgroup 설정으로 적용됩니다. 최신 Linux 배포판과 쿠버네티스는 **cgroup v2**를 기본으로 사용합니다.

> [!NOTE]
> namespace는 "무엇이 보이는가", cgroup은 "얼마나 쓸 수 있는가"를 담당합니다. 둘 다 커널 기능이므로 컨테이너는 **호스트와 커널을 공유**합니다. 그래서 VM보다 가볍지만, 커널 수준의 격리 강도는 VM보다 약합니다.

### 이미지와 레이어

이미지는 **읽기 전용 레이어의 묶음**입니다. Dockerfile의 파일시스템을 바꾸는 명령(`RUN`, `COPY`, `ADD`)마다 레이어가 하나씩 쌓입니다. 컨테이너를 실행하면 런타임이 이 레이어들을 overlay 파일시스템으로 겹쳐 하나의 루트 파일시스템처럼 보여 주고, 맨 위에 **쓰기 가능한 컨테이너 레이어**를 얹습니다.

- 같은 베이스 이미지를 쓰는 컨테이너 100개는 베이스 레이어를 **디스크에 한 번만** 저장합니다.
- 컨테이너 안에서 파일을 수정하면 원본 레이어는 그대로 두고 위 레이어에 복사본을 만듭니다(copy-on-write).
- 컨테이너를 지우면 쓰기 레이어도 사라집니다. 데이터를 보존하려면 **볼륨**이 필요합니다.

### Dockerfile의 기본 문법

| 지시어 | 의미 |
|---|---|
| `FROM` | 베이스 이미지 (멀티 스테이지에서는 여러 번 사용) |
| `WORKDIR` | 이후 명령의 작업 디렉터리 |
| `COPY` | 빌드 컨텍스트의 파일을 이미지로 복사 |
| `RUN` | 빌드 시점에 명령 실행 (패키지 설치 등) |
| `ENV` | 환경 변수 |
| `EXPOSE` | 컨테이너가 듣는 포트를 문서화 (실제 포트 개방은 아님) |
| `USER` | 실행 사용자 (root 회피) |
| `CMD` / `ENTRYPOINT` | 컨테이너 시작 시 실행할 명령 |

### 레지스트리, 태그, 다이제스트

**레지스트리**는 이미지를 저장·배포하는 서버입니다(Docker Hub, GitHub Container Registry, 클라우드 사업자 레지스트리, 사내 Harbor 등). 이미지 이름은 `레지스트리/저장소:태그` 형식이며, 레지스트리를 생략하면 Docker Hub(`docker.io`)로 간주합니다.

- **태그**(`nginx:1.27`)는 사람이 읽기 쉬운 이름표지만 **다른 이미지로 옮겨질 수 있습니다**. 특히 `latest`는 "가장 최근에 그 태그로 push된 것"일 뿐 최신 버전을 보장하지 않습니다.
- **다이제스트**(`nginx@sha256:…`)는 이미지 내용의 해시라 **절대 바뀌지 않습니다**.

### 컨테이너 런타임과 쿠버네티스

쿠버네티스는 Docker 엔진을 직접 호출하지 않고, **CRI(Container Runtime Interface)**를 구현한 런타임(containerd, CRI-O 등)을 사용합니다. 그래도 Docker로 빌드한 이미지는 **OCI 표준 이미지**이므로 쿠버네티스에서 그대로 실행됩니다. 이 관계는 4단계에서 다시 다룹니다.

## 비유로 이해하기

컨테이너를 **표준 해운 컨테이너**에 비유하면 이해가 쉽습니다.

- 예전에는 화물(애플리케이션)마다 포장 방식이 달라 배·기차·트럭(서버 환경)이 바뀔 때마다 다시 싸야 했습니다. 표준 규격 컨테이너가 나온 뒤에는 내용물과 관계없이 **같은 크레인과 같은 선박**으로 옮길 수 있게 되었습니다. 이미지도 내용물(언어·프레임워크)과 관계없이 **같은 런타임**으로 실행됩니다.
- **이미지**는 봉인된 컨테이너의 설계도이자 화물 목록입니다. 한 번 봉인(빌드)하면 내용이 바뀌지 않습니다.
- **레이어**는 화물을 담은 층층이 쌓인 선반입니다. 아래 선반(베이스 OS)은 여러 컨테이너가 똑같이 공유합니다.
- **namespace**는 컨테이너의 **벽**입니다. 옆 컨테이너의 화물이 보이지 않습니다.
- **cgroup**은 컨테이너의 **적재 한도**입니다. 무게 제한을 넘으면 실을 수 없습니다(OOM).
- **레지스트리**는 **컨테이너 항구 야적장**입니다. 어느 배든 와서 같은 컨테이너를 실어 갈 수 있습니다.

## 실습

간단한 정적 웹 페이지를 이미지로 만들고, 레이어를 살펴본 뒤, kind 클러스터에서 Pod로 실행합니다.

### 1단계: 프로젝트 파일 만들기

```bash
mkdir -p ~/vk-hello && cd ~/vk-hello
cat > index.html <<'EOF'
<!doctype html>
<html lang="ko"><body><h1>Hello, VisualKube!</h1></body></html>
EOF
```

### 2단계: Dockerfile 작성

```dockerfile
# 베이스 이미지: 고정 버전 태그를 사용한다 (latest 금지)
FROM nginx:1.27-alpine

# 메타데이터(선택)
LABEL org.opencontainers.image.title="vk-hello"

# 정적 파일 복사 — 자주 바뀌는 파일일수록 아래쪽에 둔다
COPY index.html /usr/share/nginx/html/index.html

# 컨테이너가 듣는 포트를 문서화
EXPOSE 80

# nginx를 포그라운드로 실행 (베이스 이미지의 기본 CMD와 동일)
CMD ["nginx", "-g", "daemon off;"]
```

### 3단계: 빌드와 레이어 확인

```bash
docker build -t vk-hello:1.0.0 .

# 이미지를 구성하는 레이어와 각 레이어를 만든 명령 확인
docker history vk-hello:1.0.0

# 이미지 크기 확인
docker images vk-hello
```

```text
REPOSITORY   TAG     IMAGE ID       CREATED          SIZE
vk-hello     1.0.0   3f1c...        10 seconds ago   ~50MB
```

`docker history`의 맨 위 줄이 방금 추가한 `COPY` 레이어이고, 그 아래는 `nginx:1.27-alpine`에서 물려받은 레이어입니다. `index.html`만 고쳐 다시 빌드하면 맨 위 레이어만 새로 만들어지는 것을 확인해 보세요.

### 4단계: 격리 확인 (namespace와 cgroup)

```bash
# 메모리 상한 64MiB, CPU 0.5코어로 실행
docker run -d --name hello -p 8088:80 --memory 64m --cpus 0.5 vk-hello:1.0.0

# 컨테이너 안에서 본 프로세스 목록: nginx 프로세스만 보인다 (PID namespace)
docker exec hello ps

# 컨테이너의 호스트 이름은 컨테이너 ID 앞부분 (UTS namespace)
docker exec hello hostname

# cgroup v2 환경에서 메모리 상한 값 확인 (67108864 = 64MiB)
docker exec hello cat /sys/fs/cgroup/memory.max

# 실시간 자원 사용량
docker stats --no-stream hello

curl -s http://localhost:8088
docker rm -f hello
```

```text
PID   USER     TIME  COMMAND
    1 root      0:00 nginx: master process nginx -g daemon off;
   30 nginx     0:00 nginx: worker process
...
67108864
<!doctype html>
<html lang="ko"><body><h1>Hello, VisualKube!</h1></body></html>
```

### 5단계: 쿠버네티스에서 실행하기

레지스트리에 올리지 않고도 kind 노드에 이미지를 직접 넣을 수 있습니다.

```bash
# 로컬 이미지를 kind 클러스터의 모든 노드로 복사
kind load docker-image vk-hello:1.0.0 --name visualkube
```

```yaml
# 실습 파일: labs/step02/hello-pod.yaml
apiVersion: v1                  # Pod는 core 그룹 v1
kind: Pod
metadata:
  name: vk-hello
  labels:
    app: vk-hello               # 이후 단계에서 Service가 고를 레이블
spec:
  containers:
    - name: web
      image: vk-hello:1.0.0     # kind load로 넣은 로컬 이미지
      imagePullPolicy: IfNotPresent   # 노드에 있으면 레지스트리에서 받지 않음
      ports:
        - containerPort: 80
      resources:                # cgroup으로 적용되는 자원 요청/상한
        requests:
          cpu: 50m
          memory: 32Mi
        limits:
          cpu: 250m
          memory: 64Mi
```

```bash
kubectl apply -f labs/step02/hello-pod.yaml
kubectl get pod vk-hello -o wide

# 내 PC의 8089 포트를 Pod의 80 포트로 임시 연결
kubectl port-forward pod/vk-hello 8089:80
# (다른 터미널에서) curl http://localhost:8089

kubectl delete -f labs/step02/hello-pod.yaml
```

```text
NAME       READY   STATUS    RESTARTS   AGE   IP           NODE
vk-hello   1/1     Running   0          8s    10.244.1.5   visualkube-worker
```

> [!TIP]
> 실제 팀 환경에서는 `kind load` 대신 이미지를 레지스트리에 push합니다. 예: `docker tag vk-hello:1.0.0 ghcr.io/<계정>/vk-hello:1.0.0` → `docker push ghcr.io/<계정>/vk-hello:1.0.0`.

## 자주 하는 실수

- **`latest` 태그 사용**: 어제와 오늘 같은 YAML이 다른 이미지를 실행할 수 있습니다. 또한 쿠버네티스는 `latest` 태그면 `imagePullPolicy` 기본값을 `Always`로 잡아 매번 레지스트리를 조회합니다. 고정 버전 태그를 쓰세요.
- **이미지에 비밀값 굽기**: `ENV DB_PASSWORD=...`나 `COPY .env`로 넣은 값은 레이어에 영구히 남고, 이미지를 받은 누구나 꺼낼 수 있습니다. 비밀값은 실행 시점에 주입합니다(7단계).
- **root로 실행**: 기본적으로 많은 이미지가 root로 실행됩니다. `USER` 지시어와 쿠버네티스 `securityContext`로 일반 사용자 실행을 기본으로 하세요(9단계).
- **컨테이너 안에서 직접 수정**: `docker exec`로 들어가 설정을 고치면 컨테이너가 재생성될 때 사라집니다. 변경은 항상 Dockerfile과 매니페스트로 합니다.
- **`.dockerignore` 누락**: `node_modules`, `.git`, 비밀 파일이 빌드 컨텍스트로 넘어가 빌드가 느려지고 유출 위험이 생깁니다.
- **kind에서 이미지 없음 오류**: `kind load`를 하지 않았거나 클러스터 이름이 다르면 `ErrImagePull` / `ImagePullBackOff`가 납니다. `--name`을 확인하세요.

> [!WARNING]
> 컨테이너는 커널을 공유합니다. `--privileged`나 호스트 경로 마운트는 격리를 사실상 무력화하므로 꼭 필요한 경우에만 쓰세요.

## 정리

- 컨테이너는 **namespace(보이는 범위)**와 **cgroup(쓸 수 있는 양)**으로 격리된 **일반 프로세스**입니다.
- 이미지는 **읽기 전용 레이어**의 묶음이고, 실행 시 맨 위에 **쓰기 가능한 레이어**가 붙습니다. 레이어 순서가 빌드 캐시 효율을 좌우합니다.
- 태그는 움직일 수 있고 **다이제스트는 고정**입니다. `latest`는 피합니다.
- 쿠버네티스는 CRI 런타임으로 **OCI 이미지**를 실행하므로 Docker로 만든 이미지를 그대로 씁니다.
- 컨테이너 한두 개는 Docker로 충분하지만, 수백 개를 여러 서버에 배치·복구·확장하려면 관리자가 필요합니다. 다음 단계에서는 그 관리자인 **쿠버네티스가 무엇이고 왜 쓰는지**를 보고, 그다음 단계에서 **클러스터 구조**를 살펴봅니다.
