---
step: 7
slug: config-and-secrets
title: "설정과 비밀 정보 관리"
subtitle: "ConfigMap, Secret, 환경 변수·볼륨 주입, 외부 시크릿 관리"
level: "중급"
duration: "90분"
objectives:
  - "이미지와 설정을 분리해야 하는 이유를 설명하고 ConfigMap으로 설정 값을 관리할 수 있다."
  - "Secret을 환경 변수와 볼륨으로 주입하고, base64 인코딩이 암호화가 아니라는 점과 보호 방법을 설명할 수 있다."
  - "설정 변경이 실행 중인 Pod에 반영되는 방식(환경 변수 vs 볼륨)을 구분하고, 외부 시크릿 관리 도구의 역할을 이해할 수 있다."
diagram: "step07-config-and-secrets.svg"
diagramAlt: "하나의 컨테이너 이미지에 ConfigMap(일반 설정)과 Secret(비밀번호·토큰)이 환경 변수와 볼륨 파일 두 가지 방식으로 주입되어 dev, prod 환경에서 같은 이미지가 다르게 동작하는 구조. 외부 시크릿 저장소에서 Secret이 동기화되는 흐름도 함께 표시"
diagramCaption: "그림 7-1. 같은 이미지 + 환경별 ConfigMap·Secret = 환경별 동작"
tags: ["configmap", "secret", "env", "volume", "external-secrets"]
quiz:
  - question: "Secret 매니페스트의 data 필드 값이 base64로 인코딩되어 있다는 것의 의미는?"
    options: ["강력하게 암호화되어 안전하다", "클러스터 밖으로 절대 유출되지 않는다", "누구나 쉽게 디코딩할 수 있는 인코딩일 뿐 암호화가 아니다", "kubectl로 조회할 수 없다"]
    answer: 2
    explanation: "base64는 바이너리를 문자로 표현하는 인코딩입니다. 보호는 RBAC 접근 제어, etcd 저장 시 암호화(encryption at rest), 외부 시크릿 관리 도구로 해야 합니다."
  - question: "ConfigMap을 환경 변수(envFrom)로 주입한 Pod에서 ConfigMap 값을 바꾸면?"
    options: ["즉시 환경 변수가 바뀐다", "Deployment가 자동 롤백된다", "ConfigMap이 삭제된다", "Pod를 재시작(재생성)해야 새 값이 반영된다"]
    answer: 3
    explanation: "환경 변수는 프로세스 시작 시점에 고정됩니다. 볼륨으로 마운트한 경우에는 kubelet이 잠시 후 파일을 갱신하지만(subPath 마운트 제외), 앱이 파일을 다시 읽어야 합니다."
  - question: "ConfigMap에 담기에 적절하지 않은 것은?"
    options: ["데이터베이스 비밀번호", "기능 플래그", "로그 레벨", "외부 API의 공개 엔드포인트 URL"]
    answer: 0
    explanation: "비밀번호·토큰·인증서 키는 Secret(또는 외부 시크릿 저장소)에 둡니다. ConfigMap은 평문으로 저장·노출되는 일반 설정용입니다."
  - question: "Git 저장소에 Secret을 안전하게 두기 위한 접근으로 적절하지 않은 것은?"
    options: ["Sealed Secrets로 암호화한 SealedSecret만 커밋", "base64로 인코딩한 Secret YAML을 그대로 커밋", "External Secrets Operator로 외부 저장소 참조만 커밋", "SOPS 등으로 암호화한 파일을 커밋"]
    answer: 1
    explanation: "base64는 암호화가 아니므로 Git에 커밋하면 비밀값이 그대로 유출됩니다. 암호화하거나, 값 대신 참조만 커밋하세요."
  - question: "ConfigMap·Secret에 immutable: true 를 설정했을 때의 효과로 옳은 것은?"
    options: ["값을 수정할 수 있지만 삭제는 안 된다", "자동으로 암호화된다", "값 변경이 금지되어 실수를 막고, kubelet의 감시 부하도 줄어든다", "모든 네임스페이스에 복제된다"]
    answer: 2
    explanation: "immutable 오브젝트는 수정할 수 없고 삭제 후 재생성해야 합니다. 대규모 클러스터에서 kubelet이 변경을 감시하지 않아도 되므로 API Server 부하도 줄어듭니다."
---

## 핵심 개념

좋은 컨테이너 이미지는 **한 번 빌드해 모든 환경에서 같은 것을 쓰는** 이미지입니다. 개발·스테이징·운영 환경마다 이미지를 다시 빌드하면 "테스트한 것과 배포한 것이 다른" 문제가 생깁니다. 그래서 환경마다 달라지는 값, 즉 **설정(configuration)**은 이미지 밖으로 빼야 합니다. 이것이 Twelve-Factor App의 "설정은 환경에 저장한다" 원칙이고, 쿠버네티스에서는 **ConfigMap**과 **Secret**이 그 역할을 합니다.

![같은 이미지에 ConfigMap과 Secret을 주입하는 구조](/diagrams/step07-config-and-secrets.svg)
*그림 7-1. 같은 이미지 + 환경별 ConfigMap·Secret = 환경별 동작*

### ConfigMap — 일반 설정

- `키: 값` 쌍이나 설정 파일 전체를 저장하는 오브젝트입니다(최대 1MiB).
- 로그 레벨, 기능 플래그, 외부 서비스 URL, nginx 설정 파일처럼 **비밀이 아닌** 값을 담습니다.
- 만드는 방법: YAML 작성, `kubectl create configmap --from-literal`, `--from-file`, `--from-env-file`.

### Secret — 민감한 정보

- 비밀번호, API 토큰, TLS 인증서·키처럼 **민감한 값**을 담습니다.
- `data` 필드는 **base64 인코딩** 값, `stringData` 필드는 평문으로 쓰면 API Server가 인코딩해 저장합니다.
- 주요 타입: `Opaque`(일반), `kubernetes.io/tls`(인증서), `kubernetes.io/dockerconfigjson`(이미지 pull 자격 증명), `kubernetes.io/service-account-token`.

> [!WARNING]
> **base64는 암호화가 아닙니다.** `echo cGFzc3dvcmQ= | base64 -d` 한 줄이면 원문이 나옵니다. Secret을 보호하는 것은 ① RBAC로 조회 권한 제한, ② etcd 저장 시 암호화(EncryptionConfiguration 또는 클라우드 KMS 연동), ③ Git에 평문으로 올리지 않기입니다.

### 주입 방식 두 가지

| 방식 | 문법 | 변경 반영 | 적합한 용도 |
|---|---|---|---|
| **환경 변수** | `env.valueFrom`, `envFrom` | Pod 재시작 필요 | 짧은 값, 앱이 환경 변수로 읽는 설정 |
| **볼륨 파일** | `volumes.configMap` / `volumes.secret` | kubelet이 주기적으로 파일 갱신(단, `subPath` 마운트는 갱신 안 됨) | 설정 파일, 인증서, 핫 리로드 지원 앱 |

볼륨으로 마운트한 Secret은 노드의 메모리 기반 파일시스템(tmpfs)에 저장되어 디스크에 남지 않습니다.

### 설정 변경을 안전하게 배포하는 법

환경 변수로 주입한 값을 바꿨다면 Pod를 새로 만들어야 합니다. 두 가지 방법이 흔히 쓰입니다.
1. `kubectl rollout restart deployment/<이름>`으로 롤링 재시작.
2. ConfigMap 이름에 해시나 버전을 붙이고(`app-config-v2`), Deployment가 새 이름을 참조하도록 바꿉니다. Kustomize의 `configMapGenerator`가 이 방식을 자동화합니다(10단계). 이 방식은 롤백도 자연스럽게 됩니다.

### 외부 시크릿 관리 개요

운영 환경에서는 비밀값의 **원천을 클러스터 밖**에 두는 경우가 많습니다.

| 도구 | 방식 |
|---|---|
| **External Secrets Operator** | AWS Secrets Manager, GCP Secret Manager, Azure Key Vault, HashiCorp Vault 등의 값을 읽어 쿠버네티스 Secret으로 동기화 |
| **Secrets Store CSI Driver** | 외부 저장소의 값을 Pod에 볼륨 파일로 직접 마운트 |
| **Sealed Secrets** | 클러스터 공개키로 암호화한 `SealedSecret`을 Git에 커밋, 클러스터 안 컨트롤러만 복호화 |
| **SOPS** | 파일 단위 암호화. Argo CD·Flux 플러그인과 함께 사용 |
| **Vault Agent Injector** | 사이드카가 Vault에서 값을 받아 파일로 제공 |

## 비유로 이해하기

**호텔 객실**로 생각해 봅시다.

- **컨테이너 이미지 = 표준 객실 인테리어**. 모든 지점(환경)의 객실은 똑같이 꾸며져 있습니다.
- **ConfigMap = 객실 안내문**. "와이파이 이름, 조식 시간, 체크아웃 시간"처럼 지점마다 다르지만 누가 봐도 괜찮은 정보입니다. 안내문만 바꿔 끼우면 같은 객실이 다른 지점에 맞게 동작합니다.
- **Secret = 객실 금고의 비밀번호**. 투숙객(해당 Pod)에게만 알려 줘야 합니다. 봉투에 넣어 준다고(base64) 비밀이 되는 것은 아닙니다. 봉투는 누구나 열 수 있으니, 봉투를 건네받을 수 있는 사람을 제한하는 것(RBAC)과 금고 자체를 잠그는 것(etcd 암호화)이 중요합니다.
- **환경 변수 주입 = 체크인 때 받은 종이 안내문**. 중간에 내용이 바뀌어도 다시 체크인(재시작)하기 전에는 모릅니다.
- **볼륨 주입 = 객실 TV 안내 채널**. 프런트가 내용을 바꾸면 잠시 후 TV에도 반영됩니다(다만 손님이 채널을 다시 봐야 알 수 있습니다).
- **외부 시크릿 관리 = 호텔 본사 보안실**. 금고 비밀번호의 원본은 본사가 관리하고, 지점은 필요할 때 받아서 씁니다.

## 실습

### 1단계: ConfigMap 만들기

```yaml
# 실습 파일: labs/step07/app-config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  # 단순 키-값: 환경 변수로 주입할 값
  APP_MODE: "production"
  LOG_LEVEL: "info"
  FEATURE_NEW_CHECKOUT: "false"
  # 파일 형태의 값: 볼륨으로 마운트하면 파일이 된다
  default.conf: |
    server {
      listen 80;
      location / {
        root /usr/share/nginx/html;
      }
      location /healthz {
        return 200 'ok';
      }
    }
```

```bash
kubectl apply -f labs/step07/app-config.yaml
kubectl get configmap app-config -o yaml
kubectl describe configmap app-config
```

### 2단계: Secret 만들기

명령으로 만들면 값이 파일에 남지 않습니다. 셸 히스토리에 남지 않도록 실제 환경에서는 파일이나 외부 저장소를 쓰세요.

```bash
kubectl create secret generic db-credentials \
  --from-literal=DB_USER=app \
  --from-literal=DB_PASSWORD='change-me-in-real-life'

# 값은 base64로 저장되어 있다
kubectl get secret db-credentials -o jsonpath='{.data.DB_PASSWORD}'; echo
# 디코딩하면 원문이 그대로 나온다 → base64는 암호화가 아니다
kubectl get secret db-credentials -o jsonpath='{.data.DB_PASSWORD}' | base64 -d; echo
```

```text
Y2hhbmdlLW1lLWluLXJlYWwtbGlmZQ==
change-me-in-real-life
```

같은 Secret을 YAML로 표현하면 다음과 같습니다(학습용 예시 값입니다. 실제 비밀값을 이렇게 Git에 커밋하지 마세요).

```yaml
# 실습 파일: labs/step07/db-secret.example.yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-credentials-example
type: Opaque
stringData:                 # 평문으로 쓰면 API Server가 base64로 인코딩해 data에 저장
  DB_USER: "app"
  DB_PASSWORD: "example-only-not-a-real-password"
```

### 3단계: 환경 변수와 볼륨으로 주입

```yaml
# 실습 파일: labs/step07/config-demo.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: config-demo
spec:
  replicas: 1
  selector:
    matchLabels:
      app: config-demo
  template:
    metadata:
      labels:
        app: config-demo
    spec:
      containers:
        - name: web
          image: nginx:1.27
          ports:
            - containerPort: 80
          env:
            - name: LOG_LEVEL                 # ConfigMap의 키 하나만 골라 주입
              valueFrom:
                configMapKeyRef:
                  name: app-config
                  key: LOG_LEVEL
            - name: DB_PASSWORD               # Secret의 키 하나 주입
              valueFrom:
                secretKeyRef:
                  name: db-credentials
                  key: DB_PASSWORD
          envFrom:
            - prefix: CFG_                    # ConfigMap의 모든 키를 CFG_ 접두사로 주입
              configMapRef:
                name: app-config
          volumeMounts:
            - name: nginx-conf                # 설정 파일을 디렉터리로 마운트 (갱신 반영됨)
              mountPath: /etc/nginx/conf.d
              readOnly: true
            - name: db-secret                 # Secret을 파일로 마운트 (tmpfs)
              mountPath: /etc/secrets/db
              readOnly: true
      volumes:
        - name: nginx-conf
          configMap:
            name: app-config
            items:
              - key: default.conf             # 이 키만 default.conf 파일로
                path: default.conf
        - name: db-secret
          secret:
            secretName: db-credentials
            defaultMode: 0400                 # 소유자 읽기 전용
```

```bash
kubectl apply -f labs/step07/config-demo.yaml
kubectl rollout status deployment/config-demo

# 환경 변수 확인
kubectl exec deploy/config-demo -- printenv LOG_LEVEL CFG_APP_MODE
# 볼륨 파일 확인
kubectl exec deploy/config-demo -- ls /etc/secrets/db
kubectl exec deploy/config-demo -- cat /etc/nginx/conf.d/default.conf
# 설정 파일의 /healthz 동작 확인 (임시 busybox Pod에서 Pod IP로 호출)
POD_IP=$(kubectl get pod -l app=config-demo -o jsonpath='{.items[0].status.podIP}')
kubectl run probe --rm -it --image=busybox:1.36 --restart=Never -- wget -qO- "http://$POD_IP/healthz"; echo
```

```text
info
production
DB_PASSWORD
DB_USER
server {
  listen 80;
...
ok
```

> [!NOTE]
> `envFrom`으로 주입하면 ConfigMap의 `default.conf` 키처럼 환경 변수 이름으로 쓸 수 없는 키(점 포함)는 건너뛰고 이벤트로 알려 줍니다. 위 예시에서 `CFG_default.conf`가 없는 이유입니다.

### 4단계: 변경 반영 방식 비교

```bash
# ConfigMap 값 변경
kubectl patch configmap app-config --type merge -p '{"data":{"LOG_LEVEL":"debug"}}'

# 환경 변수는 그대로 (프로세스 시작 시점 값)
kubectl exec deploy/config-demo -- printenv LOG_LEVEL      # info

# 롤링 재시작으로 새 값 반영
kubectl rollout restart deployment/config-demo
kubectl rollout status deployment/config-demo
kubectl exec deploy/config-demo -- printenv LOG_LEVEL      # debug
```

### 5단계: 정리

```bash
kubectl delete -f labs/step07/config-demo.yaml -f labs/step07/app-config.yaml
kubectl delete secret db-credentials
```

## 자주 하는 실수

- **Secret YAML을 Git에 그대로 커밋**: base64는 누구나 디코딩합니다. Sealed Secrets, SOPS, External Secrets Operator 중 하나를 쓰고, `.gitignore`와 사전 커밋 검사(secret scanning)를 함께 두세요.
- **ConfigMap을 바꾸고 반영되길 기다리기**: 환경 변수 방식은 재시작 전까지 바뀌지 않습니다. 볼륨 방식도 `subPath`로 마운트했다면 갱신되지 않습니다.
- **로그에 비밀값 출력**: 디버깅하며 `printenv` 결과를 로그나 이슈에 붙이는 사고가 잦습니다. 비밀값은 출력 자체를 피하세요.
- **Secret 조회 권한을 너무 넓게 부여**: `get secrets` 권한(또는 `list`, `watch`)이 있으면 그 네임스페이스의 모든 비밀값을 읽을 수 있습니다. Pod를 만들 수 있는 권한도 Secret을 마운트해 읽을 수 있다는 뜻입니다(9단계).
- **참조하는 ConfigMap/Secret이 없음**: Pod가 `CreateContainerConfigError` 상태에 머뭅니다. `kubectl describe pod`의 이벤트에서 누락된 이름을 확인하세요. 선택 사항이면 `optional: true`를 지정할 수 있습니다.
- **1MiB 넘는 데이터 저장**: ConfigMap·Secret은 etcd에 저장되므로 크기 제한이 있습니다. 큰 파일은 이미지나 볼륨으로 다루세요.

## 정리

- **이미지는 한 번 빌드, 설정은 환경마다 주입**합니다. 일반 설정은 **ConfigMap**, 민감 정보는 **Secret**.
- 주입 방식은 **환경 변수**(재시작 필요)와 **볼륨 파일**(자동 갱신, subPath 제외) 두 가지입니다.
- Secret의 base64는 **암호화가 아닙니다**. RBAC, etcd 암호화, Git 밖 원천(External Secrets, Sealed Secrets, SOPS)으로 보호하세요.
- 다음 단계에서는 컨테이너가 사라져도 데이터가 남도록 하는 **스토리지**(PV, PVC, StorageClass, StatefulSet)를 다룹니다.
