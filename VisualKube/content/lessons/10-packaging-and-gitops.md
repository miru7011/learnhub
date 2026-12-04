---
step: 10
slug: packaging-and-gitops
title: "패키징과 GitOps"
subtitle: "Helm, Kustomize, Argo CD로 만드는 CI/CD 흐름"
level: "중급"
duration: "150분"
objectives:
  - "Helm 차트의 구조(Chart.yaml, values.yaml, templates)를 이해하고 설치·업그레이드·롤백을 수행할 수 있다."
  - "Kustomize의 base/overlay 구조로 환경별 차이를 템플릿 없이 관리할 수 있다."
  - "CI(빌드·테스트·이미지 푸시)와 CD(GitOps: Argo CD가 Git 상태를 클러스터에 동기화)의 역할을 나누어 배포 흐름을 설계할 수 있다."
diagram: "step10-packaging-and-gitops.svg"
diagramAlt: "개발자가 앱 저장소에 코드를 푸시하면 CI가 테스트·이미지 빌드 후 레지스트리에 푸시하고 설정 저장소의 이미지 태그를 갱신한다. Argo CD가 설정 저장소(Helm 차트 또는 Kustomize)를 감시하다가 클러스터에 동기화하는 흐름도"
diagramCaption: "그림 10-1. 앱 저장소 → CI → 레지스트리 + 설정 저장소 → Argo CD → 클러스터"
tags: ["helm", "kustomize", "gitops", "argocd", "cicd"]
quiz:
  - question: "Helm에서 같은 차트를 환경마다 다르게 설치할 때 주로 바꾸는 것은?"
    options: ["templates 폴더의 Go 코드", "values 파일(또는 --set 값)", "Chart.yaml의 apiVersion", "kubectl 버전"]
    answer: 1
    explanation: "템플릿은 그대로 두고 values.yaml을 환경별 파일(values-prod.yaml 등)이나 --set으로 덮어써 렌더링 결과를 바꿉니다."
  - question: "Kustomize의 특징으로 옳은 것은?"
    options: ["Go 템플릿 문법으로 YAML을 생성한다", "별도 서버를 설치해야 한다", "원본 YAML(base)에 overlay 패치를 덧입혀 템플릿 없이 변형한다", "Helm 차트만 다룰 수 있다"]
    answer: 2
    explanation: "Kustomize는 유효한 YAML을 그대로 두고 패치·이름 접두사·이미지 태그 변경 등을 덧입힙니다. kubectl에 내장되어 kubectl apply -k 로 쓸 수 있습니다."
  - question: "GitOps의 핵심 원칙으로 가장 적절한 것은?"
    options: ["운영자가 kubectl로 직접 변경한 뒤 Git에 기록한다", "YAML을 사용하지 않는다", "CI 서버가 클러스터 관리자 권한으로 직접 배포한다", "Git이 원하는 상태의 단일 원천이고, 에이전트가 클러스터를 Git 상태로 계속 맞춘다"]
    answer: 3
    explanation: "GitOps는 선언적 설정을 Git에 두고, 클러스터 안의 에이전트(Argo CD, Flux)가 pull 방식으로 Git과의 차이를 감지·동기화합니다. 변경 이력과 롤백이 Git 기록으로 남습니다."
  - question: "Argo CD Application에서 selfHeal: true 의 의미는?"
    options: ["누군가 클러스터를 직접 수정해 Git과 달라지면 Git 상태로 되돌린다", "Pod가 죽으면 다시 만든다", "Git 저장소를 자동 백업한다", "이미지를 자동 빌드한다"]
    answer: 0
    explanation: "selfHeal은 드리프트(클러스터와 Git의 차이)를 자동으로 교정합니다. prune: true는 Git에서 삭제된 리소스를 클러스터에서도 지웁니다."
  - question: "helm rollback shop 1 명령이 하는 일은?"
    options: ["차트를 삭제한다", "릴리스를 리비전 1의 설정으로 되돌리는 새 리비전을 만든다", "Chart.yaml 버전을 1로 바꾼다", "values.yaml을 초기화한다"]
    answer: 1
    explanation: "Helm은 릴리스 이력을 보관합니다. 롤백하면 이전 리비전의 매니페스트로 새 리비전이 만들어지고, helm history로 확인할 수 있습니다."
---

## 핵심 개념

9단계까지 오면 매니페스트 파일이 수십 개가 됩니다. 그런데 개발·스테이징·운영 환경마다 replicas, 이미지 태그, 도메인, 자원 크기가 조금씩 다릅니다. 파일을 환경별로 복사해 고치기 시작하면 금세 어긋납니다. 이 단계에서는 **YAML을 재사용 가능하게 묶는 법(Helm, Kustomize)**과 **그것을 안전하게 배포하는 흐름(CI/CD, GitOps)**을 배웁니다.

![CI와 GitOps 기반 배포 흐름](/diagrams/step10-packaging-and-gitops.svg)
*그림 10-1. 앱 저장소 → CI → 레지스트리 + 설정 저장소 → Argo CD → 클러스터*

### 1) Helm — 쿠버네티스의 패키지 관리자

- **차트(chart)**: 앱 하나를 배포하는 데 필요한 템플릿 묶음.
- **values**: 템플릿에 채워 넣을 값. 환경별 values 파일로 차이를 표현합니다.
- **릴리스(release)**: 차트를 클러스터에 설치한 인스턴스. 업그레이드할 때마다 **리비전**이 쌓여 롤백할 수 있습니다.
- **저장소**: 차트를 공유하는 HTTP 저장소 또는 OCI 레지스트리.

```text
shop-chart/
├── Chart.yaml          # 차트 이름, 버전(version), 앱 버전(appVersion)
├── values.yaml         # 기본 값
├── charts/             # 의존 차트
└── templates/          # Go 템플릿으로 작성된 매니페스트
    ├── deployment.yaml
    ├── service.yaml
    ├── _helpers.tpl    # 재사용 템플릿 조각
    └── NOTES.txt       # 설치 후 안내문
```

템플릿 조각은 다음과 같은 모습입니다. `{{ }}` 안이 values로 채워집니다.

```text
# templates/deployment.yaml (일부)
spec:
  replicas: {{ .Values.replicaCount }}
  template:
    spec:
      containers:
        - name: {{ .Chart.Name }}
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}"
```

Helm 3부터는 클러스터 안의 서버 구성 요소(Tiller)가 없고, 릴리스 정보는 해당 네임스페이스의 Secret에 저장됩니다.

### 2) Kustomize — 템플릿 없는 변형

Kustomize는 **유효한 YAML(base)**을 그대로 두고, 환경별 **overlay**에서 필요한 부분만 덧입힙니다. kubectl에 내장되어 `kubectl apply -k`로 바로 씁니다.

```text
kustomize/
├── base/
│   ├── kustomization.yaml
│   ├── deployment.yaml
│   └── service.yaml
└── overlays/
    ├── dev/
    │   └── kustomization.yaml     # replicas 1, 이름 접두사 dev-
    └── prod/
        ├── kustomization.yaml     # replicas 3, 이미지 태그 고정
        └── replicas-patch.yaml
```

| 기준 | Helm | Kustomize |
|---|---|---|
| 방식 | 템플릿 + 값 | 원본 + 패치 |
| 배포 단위 | 버전이 있는 패키지(차트), 릴리스 이력 | 디렉터리 |
| 강점 | 외부 소프트웨어 설치·배포, 복잡한 조건 분기 | 사내 앱의 환경별 차이, 가독성 |
| 함께 쓰기 | Kustomize의 `helmCharts`나 Argo CD에서 조합 가능 | |

### 3) CI/CD와 GitOps

- **CI(지속적 통합)**: 코드가 푸시되면 테스트 → 이미지 빌드 → 취약점 스캔 → 레지스트리 푸시. GitHub Actions, GitLab CI, Jenkins 등.
- **CD(지속적 배포)**: 새 이미지를 클러스터에 반영.

전통적인 **push 방식**은 CI 서버가 클러스터 관리자 자격 증명을 들고 `kubectl apply`를 실행합니다. **GitOps의 pull 방식**은 클러스터 안의 에이전트가 Git을 감시하다가 스스로 동기화합니다.

**GitOps 원칙**
1. **선언적**: 원하는 상태를 YAML로 기술.
2. **버전 관리·불변**: 원하는 상태는 Git에 저장, 모든 변경은 커밋(풀 리퀘스트 리뷰).
3. **자동으로 가져옴(pull)**: 에이전트가 Git의 상태를 가져와 적용.
4. **지속적 조정**: 클러스터가 Git과 달라지면(드리프트) 감지하고 되돌림.

**Argo CD**는 대표적인 GitOps 도구입니다(같은 CNCF 졸업 프로젝트로 Flux도 있습니다). `Application` 리소스에 "어느 Git 저장소의 어느 경로를, 어느 클러스터·네임스페이스에" 동기화할지 적습니다.

![GitOps 동기화 루프](/diagrams/gitops-flow.svg)
*그림 10-2. GitOps 동기화 루프*

> [!TIP]
> 앱 코드 저장소와 **배포 설정 저장소(config repo)**를 분리하는 구성이 흔합니다. CI는 이미지를 푸시한 뒤 설정 저장소의 이미지 태그만 바꾸는 커밋(또는 풀 리퀘스트)을 만들고, 배포는 Argo CD가 맡습니다. CI가 클러스터 자격 증명을 가질 필요가 없어집니다.

## 비유로 이해하기

**프랜차이즈 매장 인테리어**로 생각해 봅시다.

- **Helm 차트 = 조립식 가구 키트와 주문서 양식**. 키트(템플릿)는 같고, 주문서(values)에 "색상: 흰색, 수량: 3"을 적으면 매장마다 다른 결과가 나옵니다. 설치 이력(리비전)이 남아 "지난달 배치로 되돌려 주세요"가 가능합니다.
- **Kustomize = 기본 도면 위에 덧대는 투명 필름**. 본사 기본 도면(base)은 그대로 두고, 강남점 필름(overlay)에는 "테이블 2개 추가"만 그립니다.
- **GitOps = 본사 도면 보관실과 현장 감리인**. 매장 배치를 바꾸려면 반드시 보관실의 도면(Git)을 고쳐야 합니다. 현장 감리인(Argo CD)은 수시로 도면과 매장을 비교해, 누가 몰래 테이블을 옮겼으면(드리프트) 도면대로 되돌립니다.
- **CI = 가구 공장의 품질 검사 라인**. 새 가구(이미지)를 만들고 검사한 뒤 창고(레지스트리)에 넣고, 도면에 "새 모델 번호"를 적어 둡니다.

## 실습

### 1단계: Helm으로 차트 만들고 설치하기

```bash
# Helm 설치: Windows는 winget install Helm.Helm, macOS는 brew install helm
helm version

# 기본 차트 골격 생성 (nginx 이미지를 쓰는 예제 차트가 만들어진다)
helm create shop-chart
ls shop-chart shop-chart/templates

# 문법 검사와 렌더링 결과 미리 보기 (클러스터에 적용하지 않음)
helm lint shop-chart
helm template shop shop-chart --set replicaCount=2 | head -40
```

환경별 values 파일을 만듭니다.

```yaml
# 쿠버네티스 리소스 아님 — Helm values 파일 (shop-chart/values-prod.yaml)
replicaCount: 3
image:
  repository: nginx
  tag: "1.27"          # 고정 버전 태그
resources:
  requests:
    cpu: 50m
    memory: 64Mi
  limits:
    cpu: 200m
    memory: 128Mi
```

```bash
# 설치(없으면 install, 있으면 upgrade) — 네임스페이스도 함께 생성
helm upgrade --install shop ./shop-chart -n shop --create-namespace
helm list -n shop

# prod values로 업그레이드 → 리비전 2
helm upgrade shop ./shop-chart -n shop -f shop-chart/values-prod.yaml
kubectl get deploy -n shop

# 이력 확인과 롤백
helm history shop -n shop
helm rollback shop 1 -n shop
helm history shop -n shop
```

```text
REVISION  STATUS      CHART             APP VERSION  DESCRIPTION
1         superseded  shop-chart-0.1.0  1.16.0       Install complete
2         superseded  shop-chart-0.1.0  1.16.0       Upgrade complete
3         deployed    shop-chart-0.1.0  1.16.0       Rollback to 1
```

> [!NOTE]
> `helm create`가 만드는 예제 차트의 appVersion·기본 태그 값은 Helm 버전에 따라 다를 수 있습니다. 출력의 숫자는 예시입니다.

```bash
helm uninstall shop -n shop
kubectl delete namespace shop
```

### 2단계: Kustomize base와 overlay

```yaml
# 실습 파일: labs/step10/kustomize/base/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: catalog
spec:
  replicas: 1
  selector:
    matchLabels:
      app: catalog
  template:
    metadata:
      labels:
        app: catalog
    spec:
      containers:
        - name: web
          image: nginx:1.26          # overlay에서 태그를 바꾼다
          ports:
            - name: http
              containerPort: 80
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
```

```yaml
# 실습 파일: labs/step10/kustomize/base/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: catalog
spec:
  selector:
    app: catalog
  ports:
    - name: http
      port: 80
      targetPort: http
```

```yaml
# 실습 파일: labs/step10/kustomize/base/kustomization.yaml
# Kustomize 설정 파일 (쿠버네티스 리소스 아님 — kubectl kustomize가 읽음)
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - deployment.yaml
  - service.yaml
labels:
  - pairs:
      app.kubernetes.io/part-of: visualkube
```

```yaml
# 실습 파일: labs/step10/kustomize/overlays/prod/kustomization.yaml
# Kustomize 설정 파일 (쿠버네티스 리소스 아님 — prod 환경 overlay)
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: catalog-prod          # 모든 리소스의 네임스페이스 지정
namePrefix: prod-                # 이름 앞에 prod- 추가
resources:
  - ../../base
images:
  - name: nginx                  # base의 nginx 이미지 태그를 교체
    newTag: "1.27"
patches:
  - path: replicas-patch.yaml    # 전략적 병합 패치
```

```yaml
# 실습 파일: labs/step10/kustomize/overlays/prod/replicas-patch.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: catalog                  # base의 이름으로 대상 지정 (접두사 적용 전)
spec:
  replicas: 3
```

```bash
# 렌더링 결과만 확인
kubectl kustomize labs/step10/kustomize/overlays/prod | grep -E "name:|image:|replicas:|namespace:"

# 적용
kubectl create namespace catalog-prod
kubectl apply -k labs/step10/kustomize/overlays/prod
kubectl get deploy,svc -n catalog-prod
```

```text
NAME                           READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/prod-catalog   3/3     3            3           15s

NAME                   TYPE        CLUSTER-IP     PORT(S)   AGE
service/prod-catalog   ClusterIP   10.96.88.21    80/TCP    15s
```

### 3단계: Argo CD 설치와 Application

```bash
kubectl create namespace argocd
# 최신 안정 매니페스트 설치 (CRD 크기 때문에 server-side apply 권장 — 공식 문서 확인)
kubectl apply -n argocd --server-side --force-conflicts \
  -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl wait -n argocd --for=condition=Available deployment --all --timeout=300s

# 웹 UI 접속: https://localhost:8443 (사용자 admin)
kubectl port-forward -n argocd svc/argocd-server 8443:443
# 초기 비밀번호는 argocd-initial-admin-secret Secret에 있다. 첫 로그인 후 반드시 변경하고 Secret은 삭제한다.
```

여러분의 Git 저장소(예: 이 강좌의 `labs/step10/kustomize`를 복사한 설정 저장소)를 가리키는 Application을 만듭니다.

```yaml
# 실습 파일: labs/step10/argocd-application.yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: catalog-prod
  namespace: argocd                    # Application은 argocd 네임스페이스에 만든다
spec:
  project: default
  source:
    repoURL: https://github.com/<your-org>/<config-repo>.git   # 본인 설정 저장소로 변경
    targetRevision: main
    path: kustomize/overlays/prod      # kustomization.yaml이 있는 경로
  destination:
    server: https://kubernetes.default.svc   # Argo CD가 설치된 같은 클러스터
    namespace: catalog-prod
  syncPolicy:
    automated:
      prune: true                      # Git에서 지운 리소스는 클러스터에서도 삭제
      selfHeal: true                   # 클러스터 직접 변경(드리프트)을 Git 상태로 복구
    syncOptions:
      - CreateNamespace=true
```

```bash
kubectl apply -f labs/step10/argocd-application.yaml
kubectl get applications -n argocd

# 드리프트 실험: 직접 replicas를 바꾸면 selfHeal이 Git 값(3)으로 되돌린다
kubectl scale deployment/prod-catalog -n catalog-prod --replicas=1
kubectl get deployment prod-catalog -n catalog-prod -w
```

```text
NAME           SYNC STATUS   HEALTH STATUS
catalog-prod   Synced        Healthy
```

### 4단계: CI 파이프라인 예시 (GitHub Actions)

```yaml
# 쿠버네티스 리소스 아님 — GitHub Actions 워크플로 예시 (.github/workflows/ci.yaml)
name: ci
on:
  push:
    branches: [main]
jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write                 # GHCR 푸시 권한
    steps:
      - uses: actions/checkout@v4
      - name: 테스트
        run: make test
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          push: true
          tags: ghcr.io/${{ github.repository }}:${{ github.sha }}   # 커밋 SHA로 불변 태그
      # 이후 단계: 설정 저장소의 kustomization.yaml images.newTag를 커밋 SHA로 바꾸는 PR 생성
```

### 5단계: 정리

```bash
kubectl delete -f labs/step10/argocd-application.yaml --ignore-not-found
kubectl delete -k labs/step10/kustomize/overlays/prod --ignore-not-found
kubectl delete namespace catalog-prod argocd --ignore-not-found
```

## 자주 하는 실수

- **values 파일에 비밀값 저장**: values도 Git에 들어가므로 평문 비밀값은 금물입니다. External Secrets 등으로 참조만 두세요(7단계).
- **`helm install`과 `kubectl edit` 혼용**: 직접 수정한 내용은 다음 `helm upgrade`에서 덮어써지거나 충돌합니다. 변경은 values로만 하세요.
- **GitOps로 관리하면서 kubectl로 직접 수정**: selfHeal이 즉시 되돌리거나, selfHeal이 꺼져 있으면 Git과 클러스터가 어긋난 채 남습니다. 긴급 조치도 사후에 반드시 Git에 반영하세요.
- **이미지 태그를 `latest`로 두고 GitOps 사용**: Git이 바뀌지 않으니 Argo CD는 변경을 감지하지 못합니다. 커밋 SHA나 시맨틱 버전처럼 **불변 태그**를 쓰세요.
- **HPA 대상의 replicas를 Git에서 관리**: HPA가 바꾼 값을 GitOps가 계속 되돌립니다. 매니페스트에서 replicas를 빼거나 Argo CD의 `ignoreDifferences`를 설정하세요.
- **Kustomize의 구식 필드 사용**: `patchesStrategicMerge`, `commonLabels`는 deprecated입니다. `patches`, `labels`를 쓰세요.

## 정리

- **Helm**: 템플릿 + values, 버전이 있는 패키지와 릴리스 이력(업그레이드·롤백).
- **Kustomize**: base + overlay 패치, 템플릿 없이 환경별 차이를 표현하며 `kubectl apply -k`로 내장 사용.
- **GitOps**: Git이 단일 원천, 클러스터 안의 에이전트(Argo CD)가 pull 방식으로 동기화하고 드리프트를 교정합니다.
- CI는 **이미지와 태그 갱신**까지, CD는 **GitOps 에이전트**가 맡도록 책임을 나누면 자격 증명 노출과 수동 배포 사고가 줄어듭니다.
- 다음 단계에서는 배포한 서비스가 잘 돌고 있는지 보는 **관측 가능성(로그·메트릭·트레이스)**과 장애 대응 플레이북을 다룹니다.
