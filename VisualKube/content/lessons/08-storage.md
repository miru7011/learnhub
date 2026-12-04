---
step: 8
slug: storage
title: "스토리지와 상태 있는 애플리케이션"
subtitle: "Volume, PV/PVC, StorageClass, 동적 프로비저닝, StatefulSet"
level: "중급"
duration: "120분"
objectives:
  - "emptyDir·hostPath 같은 Pod 볼륨과 PV/PVC 기반 영구 볼륨의 수명 차이를 설명할 수 있다."
  - "PVC와 StorageClass로 볼륨을 동적 프로비저닝하고, 접근 모드·회수 정책·바인딩 모드를 상황에 맞게 고를 수 있다."
  - "StatefulSet의 고정 이름·순서 보장·volumeClaimTemplates를 이해하고 Headless Service와 함께 상태 있는 앱을 배포할 수 있다."
diagram: "step08-storage.svg"
diagramAlt: "Pod가 PVC를 참조하고, PVC가 StorageClass를 통해 동적으로 생성된 PV에 바인딩되며, PV가 실제 디스크(클라우드 디스크, NFS, 로컬 디스크)에 연결되는 계층 구조도. StatefulSet의 Pod 0, 1, 2가 각자 전용 PVC를 갖는 모습도 함께 표시"
diagramCaption: "그림 8-1. Pod → PVC → (StorageClass) → PV → 실제 저장소, 그리고 StatefulSet의 Pod별 전용 볼륨"
tags: ["volume", "pv", "pvc", "storageclass", "statefulset"]
quiz:
  - question: "emptyDir 볼륨의 데이터는 언제 사라지는가?"
    options: ["컨테이너가 재시작될 때", "절대 사라지지 않는다", "클러스터가 업그레이드될 때", "Pod가 노드에서 제거될 때"]
    answer: 3
    explanation: "emptyDir은 Pod 수명과 같습니다. 같은 Pod 안의 컨테이너 재시작에는 살아남지만, Pod가 삭제되거나 다른 노드로 옮겨지면 사라집니다."
  - question: "개발자가 '용량 10Gi, 한 노드에서 읽기·쓰기'처럼 필요한 스토리지를 요청하는 오브젝트는?"
    options: ["PersistentVolumeClaim", "PersistentVolume", "StorageClass", "VolumeSnapshot"]
    answer: 0
    explanation: "PVC는 사용자의 요청서입니다. PV는 실제 저장소를 나타내는 클러스터 리소스이고, StorageClass는 PV를 동적으로 만드는 방법(프로비저너, 파라미터)을 정의합니다."
  - question: "volumeBindingMode: WaitForFirstConsumer 의 목적은?"
    options: ["PVC를 영원히 바인딩하지 않는다", "PVC를 쓰는 Pod가 스케줄될 노드(가용 영역)를 보고 나서 볼륨을 만든다", "PV를 즉시 삭제한다", "여러 노드에서 동시에 쓰게 한다"]
    answer: 1
    explanation: "볼륨을 먼저 만들면 Pod가 그 볼륨이 접근 불가능한 다른 영역에 배치될 수 있습니다. 첫 소비 Pod가 정해진 뒤 만들면 위치 문제가 생기지 않습니다."
  - question: "StatefulSet에 대한 설명으로 옳지 않은 것은?"
    options: ["Pod 이름이 web-0, web-1처럼 고정된다", "volumeClaimTemplates로 Pod마다 전용 PVC를 만든다", "StatefulSet을 삭제하면 기본적으로 PVC도 즉시 함께 삭제된다", "Headless Service로 Pod별 안정적인 DNS 이름을 얻는다"]
    answer: 2
    explanation: "데이터 보호를 위해 StatefulSet을 삭제하거나 축소해도 기본적으로 PVC는 남습니다. persistentVolumeClaimRetentionPolicy로 동작을 바꿀 수 있습니다."
  - question: "회수 정책(reclaimPolicy)이 Delete인 동적 PV에서 PVC를 삭제하면?"
    options: ["아무 일도 없다", "PV만 남고 Released 상태가 된다", "다른 PVC에 자동 재바인딩된다", "PV와 실제 디스크도 함께 삭제된다"]
    answer: 3
    explanation: "Delete는 PVC 삭제 시 PV와 백엔드 저장소까지 삭제합니다. 중요한 데이터는 Retain 정책이나 스냅샷·백업으로 보호해야 합니다."
---

## 핵심 개념

2단계에서 컨테이너의 쓰기 레이어는 컨테이너와 함께 사라진다고 했습니다. 5단계에서는 Pod 역시 일회용이라고 했습니다. 그렇다면 데이터베이스, 업로드 파일, 메시지 큐처럼 **사라지면 안 되는 데이터**는 어디에 둘까요? 쿠버네티스는 저장소를 **"무엇이 필요한가(요청)"와 "무엇이 있는가(공급)"로 분리**해 이 문제를 풉니다.

![Pod에서 실제 저장소까지의 계층 구조](/diagrams/step08-storage.svg)
*그림 8-1. Pod → PVC → (StorageClass) → PV → 실제 저장소, 그리고 StatefulSet의 Pod별 전용 볼륨*

### 1) Pod 수준 볼륨

| 볼륨 | 수명 | 용도 |
|---|---|---|
| `emptyDir` | Pod와 같음 | 컨테이너 간 임시 파일 공유, 캐시 (`medium: Memory`면 tmpfs) |
| `configMap` / `secret` | 원본 오브젝트 | 설정·비밀 파일 (7단계) |
| `hostPath` | 노드와 같음 | 노드 파일 접근. 보안 위험이 커서 일반 앱에는 금지 |
| `persistentVolumeClaim` | PVC와 같음 | **영구 데이터** |

### 2) PV, PVC, StorageClass

- **PersistentVolume(PV)**: 클러스터에 존재하는 실제 저장소 한 조각(클라우드 디스크, NFS 공유, 로컬 디스크 등)을 나타내는 **클러스터 범위** 리소스.
- **PersistentVolumeClaim(PVC)**: 사용자가 "이만큼, 이런 방식으로 쓰고 싶다"고 내는 **네임스페이스 범위**의 요청서. Pod는 PV가 아니라 PVC를 참조합니다.
- **StorageClass**: PV를 **자동으로 만드는 방법**. 어떤 프로비저너(CSI 드라이버)로, 어떤 파라미터(디스크 종류, IOPS)로 만들지 정의합니다.

**정적 프로비저닝**은 관리자가 PV를 미리 만들어 두고 PVC가 조건에 맞는 PV에 바인딩되는 방식이고, **동적 프로비저닝**은 PVC가 생기면 StorageClass가 그에 맞는 PV와 실제 디스크를 즉석에서 만드는 방식입니다. 오늘날 대부분은 동적 방식을 씁니다.

![PV와 PVC 바인딩 과정](/diagrams/pv-pvc-binding.svg)
*그림 8-2. PV와 PVC 바인딩 과정*

### 3) 꼭 알아야 할 속성

**접근 모드(accessModes)**

| 모드 | 약어 | 의미 |
|---|---|---|
| ReadWriteOnce | RWO | **한 노드**에서 읽기·쓰기 (같은 노드의 여러 Pod는 가능) |
| ReadOnlyMany | ROX | 여러 노드에서 읽기 전용 |
| ReadWriteMany | RWX | 여러 노드에서 읽기·쓰기 (NFS, CephFS, 클라우드 파일 스토리지 등) |
| ReadWriteOncePod | RWOP | **한 Pod**만 읽기·쓰기 |

블록 디스크(클라우드 디스크)는 보통 RWO만 지원합니다. 지원 모드는 스토리지 종류에 달려 있습니다.

**회수 정책(persistentVolumeReclaimPolicy)**
- `Delete`: PVC를 지우면 PV와 실제 디스크도 삭제. 동적 프로비저닝의 일반적 기본값.
- `Retain`: PVC를 지워도 PV와 데이터가 남고(`Released`), 관리자가 수동으로 정리·재사용.

**바인딩 모드(volumeBindingMode)**
- `Immediate`: PVC가 생기자마자 PV 생성.
- `WaitForFirstConsumer`: PVC를 쓰는 Pod가 **스케줄된 뒤** 그 노드·가용 영역에 맞춰 생성. 영역이 여러 개인 클라우드에서 권장됩니다.

**확장(allowVolumeExpansion)**: StorageClass가 허용하면 PVC의 `resources.requests.storage`를 늘려 볼륨을 키울 수 있습니다(줄이기는 불가).

### 4) StatefulSet — 상태 있는 앱을 위한 컨트롤러

Deployment의 Pod는 서로 구별되지 않는 "가축"입니다. 하지만 데이터베이스 복제본은 각자 **자기 데이터**와 **고정된 정체성**이 필요합니다. StatefulSet은 다음을 보장합니다.

- **고정 이름**: `db-0`, `db-1`, `db-2` — 재생성되어도 같은 이름.
- **고정 네트워크 ID**: Headless Service와 함께 `db-0.db-headless.<네임스페이스>.svc.cluster.local` 같은 Pod별 DNS.
- **Pod별 전용 볼륨**: `volumeClaimTemplates`로 `data-db-0`, `data-db-1` PVC를 각각 만들고, Pod가 재생성되어도 같은 PVC에 다시 붙습니다.
- **순서 보장**: 기본 정책(`OrderedReady`)에서 0 → 1 → 2 순서로 생성, 역순으로 삭제.

> [!NOTE]
> StatefulSet은 "데이터베이스를 자동으로 클러스터링해 주는" 도구가 아닙니다. 복제·장애 조치·백업은 여전히 애플리케이션(또는 PostgreSQL·MySQL용 **오퍼레이터**)이 담당합니다. 운영 DB는 관리형 서비스나 검증된 오퍼레이터 사용을 먼저 검토하세요.

## 비유로 이해하기

**공유 오피스의 사물함 제도**로 생각해 봅시다.

- **emptyDir = 회의실 화이트보드**. 회의(Pod) 중에는 참석자 모두 쓰지만, 회의가 끝나면 지워집니다.
- **PV = 건물에 실제로 설치된 사물함**. 크기와 종류(소형·대형·냉장)가 다양합니다.
- **PVC = 사물함 신청서**. "중형 하나, 저만 씁니다(RWO)"라고 적어 내면 조건에 맞는 사물함이 배정(바인딩)됩니다. 직원(Pod)은 사물함 번호가 아니라 신청서 번호만 알면 됩니다.
- **StorageClass = 사물함 주문 대행 업체**. 맞는 사물함이 없으면 신청서를 보고 즉석에서 새로 설치해 줍니다(동적 프로비저닝). WaitForFirstConsumer는 "직원 자리가 정해지면 그 층에 설치해 드릴게요"라는 방식입니다.
- **회수 정책 = 퇴사 후 처리 규정**. Delete는 사물함을 철거하고 내용물을 폐기, Retain은 내용물을 보관한 채 잠가 둡니다.
- **StatefulSet = 지정석 제도**. 1번 자리 직원은 휴가에서 돌아와도 항상 1번 자리와 1번 사물함을 씁니다.

## 실습

kind는 기본 StorageClass `standard`(local-path 프로비저너, `WaitForFirstConsumer`)를 제공합니다. minikube도 `standard`라는 이름의 기본 StorageClass가 있습니다.

### 1단계: StorageClass 확인

```bash
kubectl get storageclass
kubectl describe storageclass standard
```

```text
NAME                 PROVISIONER             RECLAIMPOLICY   VOLUMEBINDINGMODE      ALLOWVOLUMEEXPANSION   AGE
standard (default)   rancher.io/local-path   Delete          WaitForFirstConsumer   false                  1h
```

### 2단계: emptyDir로 컨테이너 간 공유

```yaml
# 실습 파일: labs/step08/emptydir-demo.yaml
apiVersion: v1
kind: Pod
metadata:
  name: emptydir-demo
spec:
  containers:
    - name: writer                      # 2초마다 시간을 기록
      image: busybox:1.36
      command: ["/bin/sh", "-c", "while true; do date >> /data/log.txt; sleep 2; done"]
      volumeMounts:
        - name: shared
          mountPath: /data
    - name: reader                      # 같은 볼륨을 읽기 전용으로 읽음
      image: busybox:1.36
      command: ["/bin/sh", "-c", "tail -f /data/log.txt"]
      volumeMounts:
        - name: shared
          mountPath: /data
          readOnly: true
  volumes:
    - name: shared
      emptyDir:
        sizeLimit: 64Mi                 # 초과 시 Pod가 축출(evict)될 수 있음
```

```bash
kubectl apply -f labs/step08/emptydir-demo.yaml
kubectl logs emptydir-demo -c reader --tail=3
kubectl delete -f labs/step08/emptydir-demo.yaml
```

### 3단계: PVC와 동적 프로비저닝

```yaml
# 실습 파일: labs/step08/data-pvc.yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data-pvc
spec:
  accessModes:
    - ReadWriteOnce            # 한 노드에서 읽기·쓰기
  storageClassName: standard   # 생략하면 기본 StorageClass 사용
  resources:
    requests:
      storage: 1Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: pvc-writer
spec:
  containers:
    - name: app
      image: busybox:1.36
      command: ["/bin/sh", "-c", "echo 'hello persistent world' > /data/hello.txt; sleep 3600"]
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: data-pvc    # Pod는 PV가 아니라 PVC를 참조한다
```

```bash
# PVC만 먼저 보면 Pending (WaitForFirstConsumer: 소비할 Pod를 기다리는 중)
kubectl apply -f labs/step08/data-pvc.yaml
kubectl get pvc data-pvc
kubectl wait --for=condition=Ready pod/pvc-writer --timeout=120s

# Pod가 배치되자 PV가 동적으로 생성되어 Bound
kubectl get pvc,pv

# Pod를 지우고 다시 만들어도 데이터는 남는다
kubectl delete pod pvc-writer
kubectl run pvc-reader --rm -it --image=busybox:1.36 --restart=Never \
  --overrides='{"spec":{"volumes":[{"name":"d","persistentVolumeClaim":{"claimName":"data-pvc"}}],"containers":[{"name":"r","image":"busybox:1.36","command":["cat","/data/hello.txt"],"volumeMounts":[{"name":"d","mountPath":"/data"}]}]}}'
```

```text
NAME                             STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
persistentvolumeclaim/data-pvc   Bound    pvc-6a1f2c3d-...                           1Gi        RWO            standard

hello persistent world
```

### 4단계: StatefulSet과 Headless Service

```yaml
# 실습 파일: labs/step08/redis-statefulset.yaml
apiVersion: v1
kind: Service
metadata:
  name: redis-headless
spec:
  clusterIP: None              # Headless: 가상 IP 없이 Pod별 DNS 레코드 제공
  selector:
    app: redis
  ports:
    - name: redis
      port: 6379
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: redis
spec:
  serviceName: redis-headless  # Pod DNS: redis-0.redis-headless.default.svc.cluster.local
  replicas: 3
  selector:
    matchLabels:
      app: redis
  template:
    metadata:
      labels:
        app: redis
    spec:
      containers:
        - name: redis
          image: redis:7.2
          args: ["--appendonly", "yes"]     # 디스크에 AOF 로그 기록
          ports:
            - name: redis
              containerPort: 6379
          volumeMounts:
            - name: data
              mountPath: /data
  volumeClaimTemplates:        # Pod마다 data-redis-N PVC를 자동 생성
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOnce"]
        storageClassName: standard
        resources:
          requests:
            storage: 1Gi
```

```bash
kubectl apply -f labs/step08/redis-statefulset.yaml
kubectl get pods -l app=redis -w        # redis-0 → redis-1 → redis-2 순서로 생성
kubectl get pvc -l app=redis

# redis-1에 값 저장 후 Pod 삭제 → 같은 이름·같은 PVC로 재생성되어 값 유지
kubectl exec redis-1 -- redis-cli set course visualkube
kubectl delete pod redis-1
kubectl wait --for=condition=Ready pod/redis-1 --timeout=120s
kubectl exec redis-1 -- redis-cli get course

# Pod별 DNS 확인
kubectl run dns --rm -it --image=busybox:1.36 --restart=Never -- nslookup redis-0.redis-headless
```

```text
NAME           STATUS   VOLUME          CAPACITY   ACCESS MODES   STORAGECLASS
data-redis-0   Bound    pvc-...         1Gi        RWO            standard
data-redis-1   Bound    pvc-...         1Gi        RWO            standard
data-redis-2   Bound    pvc-...         1Gi        RWO            standard

visualkube
```

> [!TIP]
> 위 예시는 Redis 3개를 **독립적으로** 띄운 것이며 복제 구성은 하지 않았습니다. StatefulSet의 정체성·볼륨 보장을 확인하는 용도입니다.

### 5단계: 정리

```bash
kubectl delete -f labs/step08/redis-statefulset.yaml
kubectl get pvc                      # StatefulSet을 지워도 PVC는 남아 있다!
kubectl delete pvc -l app=redis
kubectl delete -f labs/step08/data-pvc.yaml
```

## 자주 하는 실수

- **PVC가 계속 Pending**: StorageClass 이름 오타, 기본 StorageClass 없음, 지원하지 않는 접근 모드(예: RWX를 지원하지 않는 블록 스토리지), 또는 `WaitForFirstConsumer`라 아직 Pod가 없는 경우입니다. `kubectl describe pvc`의 이벤트를 확인하세요.
- **RWO 볼륨을 여러 노드의 Pod가 공유하려 함**: 두 번째 노드의 Pod가 `Multi-Attach error`로 시작하지 못합니다. RWX 지원 스토리지를 쓰거나 구조를 바꾸세요.
- **Deployment로 DB 운영**: replicas를 늘리면 여러 Pod가 같은 RWO PVC를 두고 경쟁하거나, 롤링 업데이트 중 새 Pod가 볼륨을 붙이지 못합니다. 상태 있는 앱은 StatefulSet이나 오퍼레이터를 쓰세요.
- **reclaimPolicy: Delete인 줄 모르고 PVC 삭제**: 데이터가 영구 삭제됩니다. 중요한 볼륨은 Retain으로 바꾸거나 VolumeSnapshot·백업 도구(Velero 등)로 보호하세요.
- **hostPath로 영구 데이터 저장**: Pod가 다른 노드로 옮겨지면 데이터가 없고, 노드 파일시스템 노출로 보안 위험도 큽니다.
- **StatefulSet 삭제 후 PVC 방치**: 디스크 비용이 계속 청구됩니다. 정리 절차에 PVC 삭제를 포함하세요.

## 정리

- Pod 볼륨(emptyDir 등)은 Pod와 수명이 같고, **영구 데이터는 PVC → PV → 실제 저장소** 구조를 씁니다.
- **StorageClass**가 동적 프로비저닝을 담당하며, **접근 모드·회수 정책·바인딩 모드**가 핵심 속성입니다.
- **StatefulSet**은 고정 이름, Pod별 전용 PVC, 순서 보장을 제공하고 **Headless Service**와 함께 씁니다.
- 다음 단계에서는 여러 팀이 클러스터를 함께 쓸 때 필요한 **보안과 격리**(Namespace, RBAC, NetworkPolicy, Pod Security)를 다룹니다.
