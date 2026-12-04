---
step: 9
slug: security
title: "멀티 테넌시와 보안"
subtitle: "Namespace, ResourceQuota·LimitRange, RBAC, NetworkPolicy, Pod Security Standards"
level: "중급"
duration: "150분"
objectives:
  - "Namespace와 ResourceQuota·LimitRange로 팀별 작업 공간과 자원 한도를 나누어 줄 수 있다."
  - "ServiceAccount·Role·RoleBinding으로 최소 권한 RBAC를 구성하고 kubectl auth can-i로 검증할 수 있다."
  - "NetworkPolicy로 Pod 간 통신을 기본 거부 후 허용 방식으로 제한하고, Pod Security Standards로 위험한 Pod 설정을 차단할 수 있다."
diagram: "step09-security.svg"
diagramAlt: "클러스터 안에 team-a와 team-b 네임스페이스가 있고, 각 네임스페이스에 ResourceQuota와 LimitRange, RBAC(ServiceAccount-RoleBinding-Role), NetworkPolicy가 방패처럼 적용된 구조. Pod Security Admission이 API Server 앞에서 위험한 Pod 생성을 차단한다."
diagramCaption: "그림 9-1. 네임스페이스 단위로 겹겹이 적용되는 보안 계층"
tags: ["namespace", "rbac", "networkpolicy", "pod-security", "quota"]
quiz:
  - question: "다음 중 네임스페이스에 속하지 않는(클러스터 범위) 리소스는?"
    options: ["Node", "Service", "Pod", "ConfigMap"]
    answer: 0
    explanation: "Node, PersistentVolume, StorageClass, ClusterRole, Namespace 자체 등은 클러스터 범위입니다. kubectl api-resources --namespaced=false 로 확인할 수 있습니다."
  - question: "특정 네임스페이스 안에서만 Pod 조회 권한을 주려면 어떤 조합이 적절한가?"
    options: ["ClusterRole + ClusterRoleBinding", "Role + RoleBinding", "ServiceAccount만 생성", "NetworkPolicy"]
    answer: 1
    explanation: "Role은 네임스페이스 안의 권한 집합이고, RoleBinding이 그 권한을 사용자·그룹·ServiceAccount에 연결합니다. ClusterRoleBinding은 클러스터 전체에 권한을 줍니다."
  - question: "NetworkPolicy에 대한 설명으로 옳은 것은?"
    options: ["어떤 CNI에서도 항상 동작한다", "거부(deny) 규칙을 명시적으로 쓴다", "정책이 하나도 선택하지 않은 Pod는 기본적으로 모든 트래픽이 허용된다", "노드 방화벽만 설정한다"]
    answer: 2
    explanation: "NetworkPolicy는 허용 목록 방식입니다. 어떤 정책에 선택된 Pod만 그 방향의 트래픽이 제한되며, CNI 플러그인이 NetworkPolicy를 지원해야 실제로 적용됩니다."
  - question: "pod-security.kubernetes.io/enforce: restricted 레이블이 붙은 네임스페이스에서 거부되는 Pod는?"
    options: ["runAsNonRoot: true 이고 권한 상승을 막은 Pod", "readinessProbe가 있는 Pod", "requests가 지정된 Pod", "privileged: true 컨테이너를 가진 Pod"]
    answer: 3
    explanation: "restricted 수준은 특권 컨테이너, 호스트 네임스페이스 사용, root 실행, 권한 상승 허용 등을 금지합니다. Pod Security Admission이 생성 시점에 거부합니다."
  - question: "ResourceQuota와 LimitRange의 차이로 옳은 것은?"
    options: ["ResourceQuota는 네임스페이스 전체 합계를, LimitRange는 개별 Pod·컨테이너의 기본값과 최소·최대를 제한한다", "둘은 같은 기능이다", "LimitRange는 클러스터 전체에 적용된다", "ResourceQuota는 노드 수를 제한한다"]
    answer: 0
    explanation: "ResourceQuota는 '팀 전체 예산', LimitRange는 '1인당 기본 지급액과 한도'에 해당합니다. CPU·메모리 쿼터가 있으면 requests/limits가 없는 Pod는 거부되므로 LimitRange 기본값과 함께 씁니다."
---

## 핵심 개념

지금까지는 혼자 쓰는 클러스터였습니다. 실제 회사에서는 여러 팀과 여러 서비스가 한 클러스터를 나눠 씁니다. 이때 필요한 것은 **"누가(인증) 무엇을 할 수 있는가(인가)"**, **"얼마나 쓸 수 있는가(자원 한도)"**, **"누구와 통신할 수 있는가(네트워크)"**, **"어떤 Pod를 만들 수 있는가(워크로드 보안)"**의 네 가지 울타리입니다.

![네임스페이스 단위 보안 계층](/diagrams/step09-security.svg)
*그림 9-1. 네임스페이스 단위로 겹겹이 적용되는 보안 계층*

### 1) Namespace — 논리적 칸막이

- 이름의 범위를 나눕니다. `team-a`의 `web`과 `team-b`의 `web`은 다른 오브젝트입니다.
- RBAC, ResourceQuota, NetworkPolicy, Pod Security 같은 정책을 **네임스페이스 단위로 적용**하는 경계가 됩니다.
- 기본 네임스페이스: `default`, `kube-system`(시스템 구성 요소), `kube-public`, `kube-node-lease`.
- Node, PV, StorageClass, ClusterRole 등은 **클러스터 범위**라 네임스페이스에 속하지 않습니다.

> [!WARNING]
> Namespace는 **보안 경계가 아니라 관리 경계**입니다. 정책을 따로 걸지 않으면 다른 네임스페이스의 Pod와 자유롭게 통신하고, 같은 노드의 커널을 공유합니다. 강한 격리가 필요한 고객별 분리는 클러스터 분리까지 검토하세요.

### 2) ResourceQuota와 LimitRange

- **ResourceQuota**: 네임스페이스 **전체 합계** 한도. 예) requests.cpu 합계 4코어, Pod 최대 20개, PVC 최대 5개.
- **LimitRange**: **개별 컨테이너·Pod** 단위의 기본값(default, defaultRequest)과 최소·최대.
- CPU·메모리 쿼터가 걸린 네임스페이스에서는 requests/limits가 없는 Pod 생성이 거부됩니다. LimitRange로 기본값을 넣어 주면 이 문제를 피할 수 있습니다.

### 3) RBAC — 역할 기반 접근 제어

![RBAC 구성 요소의 관계](/diagrams/rbac-relations.svg)
*그림 9-2. RBAC 구성 요소의 관계*

| 리소스 | 범위 | 역할 |
|---|---|---|
| **Role** | 네임스페이스 | 그 네임스페이스 안에서 허용할 동작(verbs) × 대상(resources) 목록 |
| **ClusterRole** | 클러스터 | 클러스터 범위 리소스 권한, 또는 여러 네임스페이스에서 재사용할 권한 묶음 |
| **RoleBinding** | 네임스페이스 | Role(또는 ClusterRole)을 주체(subject)에 연결. 효과는 그 네임스페이스로 한정 |
| **ClusterRoleBinding** | 클러스터 | ClusterRole을 클러스터 전체에 연결 |

- **주체(subject)**: User, Group(외부 인증 시스템이 제공), **ServiceAccount**(Pod가 API를 호출할 때 쓰는 쿠버네티스 내부 계정).
- **verbs**: `get`, `list`, `watch`, `create`, `update`, `patch`, `delete` 등.
- RBAC는 **허용만** 있습니다. 아무 규칙도 없으면 거부입니다.
- Pod에는 기본적으로 네임스페이스의 `default` ServiceAccount가 붙고, 짧은 수명의 토큰이 자동으로 마운트됩니다. API를 호출하지 않는 앱이라면 `automountServiceAccountToken: false`로 끄는 것이 좋습니다.

### 4) NetworkPolicy — Pod 방화벽

- 레이블 셀렉터로 대상 Pod를 고르고, `ingress`(들어오는 트래픽)·`egress`(나가는 트래픽) 허용 규칙을 씁니다.
- 어떤 정책에도 선택되지 않은 Pod는 **모두 허용**. 정책에 선택되면 명시된 것만 허용(**허용 목록 방식**).
- 권장 패턴: **기본 거부(default deny) 정책을 먼저 깔고, 필요한 통신만 허용**합니다. egress를 막으면 DNS(53 포트)까지 막히므로 DNS 허용을 잊지 마세요.
- **CNI 플러그인이 NetworkPolicy를 지원해야** 실제로 적용됩니다(Calico, Cilium 등). 지원하지 않는 CNI에서는 오브젝트가 만들어져도 아무 효과가 없습니다.

### 5) Pod Security Standards와 Pod Security Admission

Pod Security Standards는 Pod 설정의 위험도를 세 수준으로 정의합니다.

| 수준 | 의미 |
|---|---|
| **privileged** | 제한 없음 (시스템 구성 요소용) |
| **baseline** | 알려진 권한 상승 경로 차단 (특권 컨테이너, hostNetwork, hostPath 등 금지) |
| **restricted** | 강화 권장안 (root 실행 금지, 권한 상승 금지, 모든 capability 제거, seccomp 프로파일 필수 등) |

내장 **Pod Security Admission**이 네임스페이스 레이블을 보고 적용합니다. 모드는 `enforce`(거부), `audit`(감사 로그 기록), `warn`(사용자에게 경고) 세 가지입니다. 예전의 PodSecurityPolicy는 1.25에서 제거되었습니다. 더 세밀한 정책은 Kyverno, OPA Gatekeeper, 또는 내장 ValidatingAdmissionPolicy로 작성합니다.

## 비유로 이해하기

클러스터를 **공유 오피스 빌딩**으로 생각해 봅시다.

- **Namespace = 층(사무실)**. 각 팀이 자기 층을 씁니다. 하지만 엘리베이터와 배관(노드 커널, 네트워크)은 공유합니다.
- **ResourceQuota = 층별 전기·공간 사용 한도**. LimitRange는 "책상 하나당 기본 전력과 최대 전력" 규칙입니다.
- **RBAC = 출입 카드 권한**. Role은 "3층 회의실 예약 가능, 서버실 출입 불가" 같은 권한 목록이고, RoleBinding은 그 권한을 특정 직원 카드(User)나 업무용 로봇 카드(ServiceAccount)에 등록하는 일입니다.
- **NetworkPolicy = 층간 내선 전화 규칙**. "기본적으로 모든 내선 차단, 영업팀 → 고객지원팀 내선만 허용".
- **Pod Security Admission = 건물 반입 검색대**. "가스통(특권 컨테이너)이나 만능 열쇠(hostPath)는 반입 금지" 규칙을 층마다 다른 강도로 적용합니다.

## 실습

### 1단계: 팀 네임스페이스와 자원 한도

```yaml
# 실습 파일: labs/step09/team-a-namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: team-a
  labels:
    # Pod Security Admission: restricted 수준을 강제, 경고·감사도 restricted
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/warn: restricted
    pod-security.kubernetes.io/audit: restricted
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: team-a-quota
  namespace: team-a
spec:
  hard:
    requests.cpu: "2"            # 네임스페이스 전체 requests 합계 상한
    requests.memory: 2Gi
    limits.cpu: "4"
    limits.memory: 4Gi
    pods: "10"
    persistentvolumeclaims: "3"
---
apiVersion: v1
kind: LimitRange
metadata:
  name: team-a-defaults
  namespace: team-a
spec:
  limits:
    - type: Container
      defaultRequest:            # requests 미지정 시 기본값
        cpu: 100m
        memory: 64Mi
      default:                   # limits 미지정 시 기본값
        cpu: 500m
        memory: 256Mi
      max:                       # 컨테이너 하나의 최대값
        cpu: "1"
        memory: 1Gi
```

```bash
kubectl apply -f labs/step09/team-a-namespace.yaml
kubectl describe namespace team-a
kubectl describe resourcequota -n team-a
```

### 2단계: Pod Security 체험

```bash
# restricted 수준을 위반하는 Pod (root 가능, 권한 상승 허용 등) → 거부
kubectl run bad --image=nginx:1.27 -n team-a
```

```text
Error from server (Forbidden): pods "bad" is forbidden: violates PodSecurity "restricted:latest":
allowPrivilegeEscalation != false (container "bad" must set securityContext.allowPrivilegeEscalation=false),
unrestricted capabilities (container "bad" must set securityContext.capabilities.drop=["ALL"]),
runAsNonRoot != true (pod or container "bad" must set securityContext.runAsNonRoot=true),
seccompProfile (pod or container "bad" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
```

restricted를 만족하는 Deployment입니다. 일반 사용자로 동작하는 `nginxinc/nginx-unprivileged` 이미지(8080 포트)를 사용합니다.

```yaml
# 실습 파일: labs/step09/team-a-web.yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: web
  namespace: team-a
automountServiceAccountToken: false   # API를 호출하지 않으므로 토큰 마운트 안 함
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: team-a
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      serviceAccountName: web
      securityContext:                 # Pod 수준 보안 설정
        runAsNonRoot: true
        runAsUser: 101
        seccompProfile:
          type: RuntimeDefault
      containers:
        - name: nginx
          image: nginxinc/nginx-unprivileged:1.27
          ports:
            - name: http
              containerPort: 8080
          securityContext:             # 컨테이너 수준 보안 설정
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: ["ALL"]
          volumeMounts:                # 읽기 전용 루트에서 nginx가 쓸 임시 경로
            - name: tmp
              mountPath: /tmp
      volumes:
        - name: tmp
          emptyDir: {}
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: team-a
spec:
  selector:
    app: web
  ports:
    - name: http
      port: 80
      targetPort: http
```

```bash
kubectl apply -f labs/step09/team-a-web.yaml
kubectl get pods -n team-a
kubectl describe resourcequota team-a-quota -n team-a   # LimitRange 기본값이 합계에 반영됨
```

### 3단계: RBAC — 읽기 전용 개발자 계정

```yaml
# 실습 파일: labs/step09/rbac-viewer.yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: dev-viewer
  namespace: team-a
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-viewer
  namespace: team-a
rules:
  - apiGroups: [""]                    # "" = core 그룹 (pods, services, configmaps...)
    resources: ["pods", "pods/log", "services"]
    verbs: ["get", "list", "watch"]    # 읽기만 허용
  - apiGroups: ["apps"]
    resources: ["deployments"]
    verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: dev-viewer-binding
  namespace: team-a
subjects:
  - kind: ServiceAccount
    name: dev-viewer
    namespace: team-a
roleRef:                               # 생성 후 변경 불가
  kind: Role
  name: pod-viewer
  apiGroup: rbac.authorization.k8s.io
```

```bash
kubectl apply -f labs/step09/rbac-viewer.yaml

SA=system:serviceaccount:team-a:dev-viewer
kubectl auth can-i list pods -n team-a --as=$SA          # yes
kubectl auth can-i delete pods -n team-a --as=$SA        # no
kubectl auth can-i get secrets -n team-a --as=$SA        # no
kubectl auth can-i list pods -n default --as=$SA         # no (다른 네임스페이스)

# 이 ServiceAccount가 가진 권한 전체 보기
kubectl auth can-i --list -n team-a --as=$SA

# 짧은 수명 토큰 발급(1.24+ 권장 방식) — 외부 도구 연동 시 사용
kubectl create token dev-viewer -n team-a --duration=10m > /dev/null && echo "token issued"
```

```text
yes
no
no
no
```

### 4단계: NetworkPolicy — 기본 거부 후 허용

```yaml
# 실습 파일: labs/step09/networkpolicy.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: team-a
spec:
  podSelector: {}               # 네임스페이스의 모든 Pod 선택
  policyTypes: ["Ingress"]      # ingress 규칙이 없으므로 들어오는 트래픽 전부 거부
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-frontend-to-web
  namespace: team-a
spec:
  podSelector:
    matchLabels:
      app: web                  # 보호 대상: web Pod
  policyTypes: ["Ingress"]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              role: frontend    # 같은 네임스페이스의 role=frontend Pod만 허용
      ports:
        - protocol: TCP
          port: 8080
```

```bash
kubectl apply -f labs/step09/networkpolicy.yaml

# 레이블 없는 Pod → 차단(시간 초과)
kubectl run t1 -n team-a --rm -it --image=busybox:1.36 --restart=Never \
  --overrides='{"spec":{"securityContext":{"runAsNonRoot":true,"runAsUser":1000,"seccompProfile":{"type":"RuntimeDefault"}},"containers":[{"name":"t1","image":"busybox:1.36","command":["wget","-qO-","-T","3","http://web"],"securityContext":{"allowPrivilegeEscalation":false,"capabilities":{"drop":["ALL"]}}}]}}'

# role=frontend 레이블 Pod → 허용
kubectl run t2 -n team-a --rm -it --image=busybox:1.36 --restart=Never --labels=role=frontend \
  --overrides='{"spec":{"securityContext":{"runAsNonRoot":true,"runAsUser":1000,"seccompProfile":{"type":"RuntimeDefault"}},"containers":[{"name":"t2","image":"busybox:1.36","command":["wget","-qO-","-T","3","http://web"],"securityContext":{"allowPrivilegeEscalation":false,"capabilities":{"drop":["ALL"]}}}]}}'
```

> [!NOTE]
> NetworkPolicy 적용 여부는 CNI에 달려 있습니다. kind 기본 CNI의 지원 범위는 버전에 따라 다르므로, 위 결과가 기대와 다르면 kind 설정에서 `networking.disableDefaultCNI: true`로 클러스터를 만든 뒤 Calico나 Cilium을 설치해 다시 시도하세요. 테스트 Pod에 긴 `--overrides`를 쓴 이유는 team-a가 restricted 수준이기 때문입니다.

### 5단계: 정리

```bash
kubectl delete namespace team-a      # 네임스페이스 안의 모든 리소스가 함께 삭제된다
```

## 자주 하는 실수

- **모든 사람에게 cluster-admin**: 편하다는 이유로 ClusterRoleBinding에 cluster-admin을 묶으면 실수 한 번이 클러스터 전체 사고가 됩니다. 네임스페이스 단위 Role부터 최소 권한으로 시작하세요.
- **와일드카드 권한(`*`)**: `resources: ["*"]`, `verbs: ["*"]`는 앞으로 추가될 리소스까지 허용합니다. 필요한 것만 나열하세요.
- **Pod 생성 권한의 무게를 과소평가**: Pod를 만들 수 있으면 그 네임스페이스의 Secret을 마운트하고 ServiceAccount 권한을 빌릴 수 있습니다. `create pods`는 사실상 넓은 권한입니다.
- **egress 기본 거부 후 DNS 차단**: 모든 서비스 이름 조회가 실패합니다. kube-system의 DNS(UDP/TCP 53)로 가는 egress를 허용하세요.
- **NetworkPolicy를 지원하지 않는 CNI**: 정책이 있다고 안심했는데 실제로는 적용되지 않는 경우입니다. 실습처럼 반드시 차단 여부를 테스트하세요.
- **ResourceQuota만 걸고 LimitRange 없음**: requests를 안 쓴 기존 매니페스트가 모두 `must specify requests` 오류로 거부됩니다.

> [!TIP]
> 새 네임스페이스에 Pod Security를 적용할 때는 먼저 `warn`과 `audit`만 켜서 위반 Pod를 파악하고, 정리한 뒤 `enforce`를 켜면 안전하게 전환할 수 있습니다.

## 정리

- **Namespace**는 관리 경계이며, 정책을 거는 단위입니다. 그 자체로 보안 경계는 아닙니다.
- **ResourceQuota**(합계)와 **LimitRange**(개별 기본값·한도)로 자원을 나눕니다.
- **RBAC**: Role/ClusterRole(무엇을) + RoleBinding/ClusterRoleBinding(누구에게). 허용만 있고 기본은 거부, `kubectl auth can-i`로 검증합니다.
- **NetworkPolicy**는 기본 거부 후 허용 패턴으로, **Pod Security Admission**은 baseline·restricted 수준으로 위험한 Pod를 막습니다.
- 다음 단계에서는 늘어나는 YAML을 체계적으로 관리하는 **Helm, Kustomize, GitOps**를 배웁니다.
