---
step: 6
slug: autoscaling-and-rollout
title: "오토스케일링과 무중단 배포"
subtitle: "HPA, 롤링 업데이트·롤백, 프로브, Ingress와 Gateway API"
level: "중급"
duration: "150분"
objectives:
  - "metrics-server와 HPA(autoscaling/v2)로 CPU 사용률에 따라 Pod 수를 자동 조절하고 그 계산 방식을 설명할 수 있다."
  - "readiness·liveness·startup 프로브와 롤링 업데이트 전략(maxSurge·maxUnavailable)으로 무중단 배포와 롤백을 수행할 수 있다."
  - "Ingress와 Gateway API의 차이를 이해하고, ingress-nginx 은퇴 이후 Gateway API 중심으로 외부 트래픽을 라우팅하는 구성을 작성할 수 있다."
diagram: "step06-autoscaling-and-rollout.svg"
diagramAlt: "외부 사용자 트래픽이 Gateway와 HTTPRoute를 거쳐 Service로, Service에서 Deployment의 Pod들로 전달되고, metrics-server가 수집한 CPU 사용률을 HPA가 읽어 Deployment의 replicas를 2개에서 5개로 늘리는 구조도"
diagramCaption: "그림 6-1. Gateway → Service → Pod 트래픽 경로와 HPA의 자동 확장 루프"
tags: ["hpa", "rolling-update", "probe", "ingress", "gateway-api"]
quiz:
  - question: "HPA가 CPU 사용률(Utilization) 기준으로 동작하려면 Pod에 반드시 있어야 하는 설정은?"
    options: ["resources.limits.memory", "resources.requests.cpu", "livenessProbe", "nodeSelector"]
    answer: 1
    explanation: "Utilization은 '현재 사용량 ÷ requests' 비율입니다. requests.cpu가 없으면 비율을 계산할 수 없어 HPA가 <unknown>을 표시합니다."
  - question: "현재 Pod 4개, 평균 CPU 사용률 90%, 목표 60%일 때 HPA가 계산하는 원하는 replicas는?"
    options: ["4", "5", "6", "8"]
    answer: 2
    explanation: "desiredReplicas = ceil(currentReplicas × current / target) = ceil(4 × 90 / 60) = ceil(6.0) = 6 입니다."
  - question: "Pod를 Service 엔드포인트에서 일시적으로 빼되, 컨테이너는 재시작하지 않게 하는 프로브는?"
    options: ["livenessProbe", "preStop 훅", "startupProbe", "readinessProbe"]
    answer: 3
    explanation: "readinessProbe가 실패하면 Pod가 NotReady가 되어 트래픽 대상에서 빠질 뿐 재시작되지 않습니다. livenessProbe 실패는 컨테이너 재시작으로 이어집니다."
  - question: "replicas: 4, maxSurge: 1, maxUnavailable: 0 으로 롤링 업데이트할 때 옳은 설명은?"
    options: ["업데이트 중 Pod는 최대 5개, 사용 가능한 Pod는 항상 4개 이상이다", "업데이트 중 Pod가 최대 3개까지 줄어들 수 있다", "모든 Pod를 한 번에 교체한다", "롤백할 수 없다"]
    answer: 0
    explanation: "maxSurge 1은 원하는 수보다 1개 더 만들 수 있다는 뜻, maxUnavailable 0은 사용 가능한 Pod가 원하는 수 아래로 내려가면 안 된다는 뜻입니다."
  - question: "ingress-nginx 프로젝트 은퇴(2026년 3월 유지보수 종료)와 관련해 올바른 설명은?"
    options: ["Ingress API(networking.k8s.io/v1)가 클러스터에서 삭제되었다", "기존 ingress-nginx는 계속 동작할 수 있지만 이후 보안 패치가 나오지 않으므로 Gateway API 등으로 이전을 계획해야 한다", "Gateway API도 함께 은퇴했다", "LoadBalancer Service를 더 이상 쓸 수 없다"]
    answer: 1
    explanation: "은퇴한 것은 ingress-nginx 컨트롤러 프로젝트입니다. Ingress API 자체는 GA로 남아 있으며(기능 동결), 쿠버네티스 커뮤니티는 새 기능이 추가되는 Gateway API로의 이전을 권장합니다."
  - question: "Gateway API에서 '클러스터 운영자가 관리하는 진입점(리스너·포트·TLS)'에 해당하는 리소스는?"
    options: ["HTTPRoute", "Service", "Gateway", "EndpointSlice"]
    answer: 2
    explanation: "GatewayClass(인프라 제공자) → Gateway(클러스터 운영자, 리스너 정의) → HTTPRoute(애플리케이션 개발자, 경로 규칙)로 역할이 나뉩니다."
---

## 핵심 개념

5단계에서 Deployment와 Service로 앱을 띄웠습니다. 이제 운영의 세 가지 질문에 답할 차례입니다.
1. **트래픽이 늘면 누가 Pod를 늘리는가?** → HPA
2. **새 버전을 어떻게 중단 없이 배포하고, 문제가 생기면 되돌리는가?** → 롤링 업데이트, 프로브, 롤백
3. **외부 사용자는 어떤 주소로 들어오는가?** → Ingress, Gateway API

![Gateway에서 Pod까지의 트래픽과 HPA 확장 루프](/diagrams/step06-autoscaling-and-rollout.svg)
*그림 6-1. Gateway → Service → Pod 트래픽 경로와 HPA의 자동 확장 루프*

### 1) HPA — Horizontal Pod Autoscaler

HPA는 지표(metrics)를 보고 Deployment·StatefulSet의 `replicas`를 자동으로 조정하는 컨트롤러입니다. 현재 안정 API는 **`autoscaling/v2`**입니다.

- **지표 수집**: 기본 CPU·메모리 지표는 **metrics-server**가 각 노드의 kubelet에서 모아 `metrics.k8s.io` API로 제공합니다. 요청 수 같은 사용자 정의 지표는 Prometheus Adapter 등을 통해 `custom.metrics.k8s.io`로 제공할 수 있습니다.
- **계산식**:

```text
desiredReplicas = ceil( currentReplicas × currentMetricValue ÷ desiredMetricValue )
예) Pod 4개, 평균 CPU 90%, 목표 60%  →  ceil(4 × 90 ÷ 60) = 6
```

- **Utilization의 기준은 requests**: CPU 사용률 50%는 "limits의 50%"가 아니라 **"requests의 50%"**입니다. requests가 없으면 계산이 불가능합니다.
- **안정화**: 지표가 출렁일 때 Pod 수가 요동치지 않도록, 기본적으로 축소(scale down)에는 **5분(300초) 안정화 창**이 적용됩니다. `behavior` 필드로 확장·축소 속도를 조절할 수 있습니다.

![HPA 제어 루프](/diagrams/hpa-control-loop.svg)
*그림 6-2. HPA 제어 루프*

> [!NOTE]
> HPA는 Pod **개수**를 늘립니다(수평). Pod 하나의 requests 값을 조정하는 것은 VPA(Vertical Pod Autoscaler, 별도 설치), 노드 자체를 늘리는 것은 Cluster Autoscaler나 Karpenter 같은 노드 오토스케일러의 몫입니다.

### 2) 프로브 — 컨테이너의 건강 진단

kubelet은 프로브로 컨테이너 상태를 확인합니다. 방식은 `httpGet`, `tcpSocket`, `exec`, `grpc` 중 하나입니다.

| 프로브 | 질문 | 실패하면 |
|---|---|---|
| **startupProbe** | 아직 시동 중인가? | 성공할 때까지 다른 프로브를 보류. 기한 내 실패 시 재시작 |
| **readinessProbe** | 지금 트래픽을 받아도 되는가? | Service 엔드포인트에서 제외(재시작 없음) |
| **livenessProbe** | 살아 있는가(교착 상태가 아닌가)? | 컨테이너 재시작 |

무중단 배포의 핵심은 **readinessProbe**입니다. 새 Pod가 실제로 요청을 처리할 수 있을 때만 트래픽을 받게 해 줍니다.

### 3) 롤링 업데이트와 롤백

Deployment의 기본 전략은 `RollingUpdate`입니다. Pod 템플릿이 바뀌면 새 ReplicaSet을 늘리고 옛 ReplicaSet을 줄입니다.

- **maxSurge**: 원하는 수보다 **추가로** 만들 수 있는 Pod 수(기본 25%).
- **maxUnavailable**: 업데이트 중 **사용 불가**가 허용되는 Pod 수(기본 25%).
- **minReadySeconds**: Ready가 된 뒤 이 시간 동안 유지되어야 "사용 가능"으로 인정.
- **revisionHistoryLimit**: 롤백용으로 남겨 둘 옛 ReplicaSet 수(기본 10).

![롤링 업데이트 진행 단계](/diagrams/rolling-update.svg)
*그림 6-3. 롤링 업데이트 진행 단계*

새 버전에 문제가 있으면 `kubectl rollout undo`로 이전 ReplicaSet을 다시 늘려 **롤백**합니다. 다른 전략인 `Recreate`는 옛 Pod를 모두 지운 뒤 새 Pod를 만들므로 다운타임이 생깁니다.

### 4) 외부 트래픽: Ingress와 Gateway API

LoadBalancer Service를 앱마다 만들면 로드 밸런서 비용이 늘고, 경로·호스트 기반 라우팅이나 TLS 처리를 하기 어렵습니다. 그래서 **L7(HTTP) 라우팅 계층**을 둡니다.

**Ingress** (`networking.k8s.io/v1`)
- 호스트·경로 규칙으로 Service에 연결하는 리소스. 실제 처리는 **Ingress 컨트롤러**가 합니다.
- API 자체는 GA로 안정적이지만 **기능이 동결**되어 새 기능은 추가되지 않습니다. 고급 기능은 컨트롤러별 어노테이션에 의존해 이식성이 떨어집니다.

**ingress-nginx 은퇴**
- 가장 널리 쓰이던 커뮤니티 컨트롤러인 **ingress-nginx**는 쿠버네티스 SIG Network의 발표에 따라 **2026년 3월에 유지보수가 종료(은퇴)**되었습니다. 이후 새 릴리스, 버그 수정, **보안 패치가 제공되지 않습니다**.
- 이미 설치된 ingress-nginx가 즉시 멈추는 것은 아니지만, 보안 패치가 없는 진입점을 계속 쓰는 것은 위험하므로 **Gateway API로의 이전**이 권장됩니다. (F5/NGINX가 별도로 개발하는 상용·오픈소스 NGINX 컨트롤러는 다른 프로젝트입니다.)

**Gateway API** (`gateway.networking.k8s.io/v1`)
- Ingress의 후속으로 설계된 공식 쿠버네티스 프로젝트입니다. CRD로 설치하며, 여러 구현체(Envoy Gateway, Istio, Cilium, NGINX Gateway Fabric, Traefik, Kong 등)가 같은 API를 지원합니다.
- **역할 분리**: `GatewayClass`(인프라 제공자) → `Gateway`(클러스터 운영자: 리스너, 포트, TLS) → `HTTPRoute`(앱 개발자: 경로, 헤더 매칭, 가중치 분할).
- 헤더 기반 라우팅, **가중치 기반 트래픽 분할(카나리)**, 요청 리다이렉트·재작성 등을 어노테이션 없이 표준 필드로 표현합니다.

> [!TIP]
> 이전 도구로 Gateway API 프로젝트의 `ingress2gateway`가 있습니다. 기존 Ingress 리소스를 읽어 Gateway·HTTPRoute 초안을 만들어 주므로 마이그레이션의 출발점으로 좋습니다.

## 비유로 이해하기

**놀이공원 운영**으로 생각해 봅시다.

- **HPA = 대기 줄을 보고 매표소 창구를 여는 매니저**. 창구당 손님(CPU 사용률)이 목표보다 많으면 창구를 더 열고, 한산해지면 잠시 지켜본 뒤(안정화 창) 천천히 닫습니다.
- **readinessProbe = "영업 중" 팻말**. 창구 직원이 자리에 앉아 준비가 끝나야 팻말을 겁니다. 팻말이 없으면 손님을 보내지 않습니다.
- **livenessProbe = 직원 호출 확인**. 아무리 불러도 응답이 없으면 직원을 교대합니다(재시작).
- **startupProbe = 신입 직원 교육 기간**. 교육 중에는 응답이 느려도 교대시키지 않습니다.
- **롤링 업데이트 = 놀이기구를 한 대씩 신형으로 교체**. 전체를 닫지 않고 한 대씩 바꾸며, 신형에 문제가 있으면 구형으로 되돌립니다.
- **Ingress / Gateway = 정문 안내소**. "/tickets는 매표소로, /food는 푸드코트로" 안내합니다. Gateway API는 정문 시설 관리(Gateway)와 안내 문구 작성(HTTPRoute)을 다른 팀이 나눠 맡을 수 있게 만든 새 안내 체계입니다.

## 실습

### 1단계: metrics-server 설치

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml

# kind의 kubelet은 자체 서명 인증서를 쓰므로 실습 환경에 한해 TLS 검증을 끈다
kubectl patch -n kube-system deployment metrics-server --type=json \
  -p '[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'

kubectl rollout status -n kube-system deployment/metrics-server
kubectl top nodes        # 1~2분 뒤 값이 나오면 성공
```

```text
NAME                       CPU(cores)   CPU(%)   MEMORY(bytes)   MEMORY(%)
visualkube-control-plane   150m         3%       700Mi           9%
visualkube-worker          40m          1%       300Mi           4%
visualkube-worker2         35m          0%       280Mi           3%
```

> [!WARNING]
> `--kubelet-insecure-tls`는 로컬 실습 전용입니다. 운영 클러스터에서는 kubelet 인증서를 올바르게 구성하세요. minikube는 `minikube addons enable metrics-server`로 대신합니다.

### 2단계: 프로브와 롤링 전략을 갖춘 Deployment

```yaml
# 실습 파일: labs/step06/shop-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop
  labels:
    app: shop
spec:
  replicas: 2
  revisionHistoryLimit: 5          # 롤백용 ReplicaSet 보관 수
  minReadySeconds: 5               # Ready 후 5초 유지되어야 사용 가능으로 인정
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1                  # 최대 replicas+1 개까지 동시에 존재
      maxUnavailable: 0            # 사용 가능 Pod가 replicas 아래로 내려가지 않음
  selector:
    matchLabels:
      app: shop
  template:
    metadata:
      labels:
        app: shop
    spec:
      containers:
        - name: nginx
          image: nginx:1.26        # 이후 1.27로 업그레이드한다
          ports:
            - name: http
              containerPort: 80
          resources:
            requests:
              cpu: 20m             # HPA 사용률 계산의 분모
              memory: 32Mi
            limits:
              cpu: 200m
              memory: 128Mi
          startupProbe:            # 최대 30 × 2초 = 60초까지 시동 대기
            httpGet:
              path: /
              port: http
            failureThreshold: 30
            periodSeconds: 2
          readinessProbe:          # 실패 시 엔드포인트에서 제외
            httpGet:
              path: /
              port: http
            periodSeconds: 5
            failureThreshold: 3
          livenessProbe:           # 실패 시 컨테이너 재시작
            httpGet:
              path: /
              port: http
            periodSeconds: 10
            failureThreshold: 3
---
apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  selector:
    app: shop
  ports:
    - name: http
      port: 80
      targetPort: http
```

```bash
kubectl apply -f labs/step06/shop-deployment.yaml
kubectl rollout status deployment/shop
kubectl annotate deployment/shop kubernetes.io/change-cause="최초 배포 nginx 1.26" --overwrite
```

### 3단계: HPA 만들기

```yaml
# 실습 파일: labs/step06/shop-hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: shop
spec:
  scaleTargetRef:                  # 조정할 대상
    apiVersion: apps/v1
    kind: Deployment
    name: shop
  minReplicas: 2
  maxReplicas: 6
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 50   # requests.cpu(20m)의 50% = 10m 를 목표로
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 60   # 실습용으로 축소 대기를 1분으로 단축(기본 300초)
      policies:
        - type: Pods
          value: 1                     # 1분에 최대 1개씩 축소
          periodSeconds: 60
```

```bash
kubectl apply -f labs/step06/shop-hpa.yaml
kubectl get hpa shop

# 부하 발생기: 다른 터미널에서 실행 (Ctrl+C로 중지)
kubectl run load --rm -it --image=busybox:1.36 --restart=Never -- \
  /bin/sh -c "while true; do wget -q -O- http://shop > /dev/null; done"

# 원래 터미널에서 관찰
kubectl get hpa shop -w
```

```text
NAME   REFERENCE         TARGETS        MINPODS   MAXPODS   REPLICAS   AGE
shop   Deployment/shop   cpu: 5%/50%    2         6         2          1m
shop   Deployment/shop   cpu: 180%/50%  2         6         2          2m
shop   Deployment/shop   cpu: 180%/50%  2         6         6          2m
shop   Deployment/shop   cpu: 62%/50%   2         6         6          3m
```

부하를 멈추면 안정화 창(1분)이 지난 뒤 1분에 1개씩 줄어드는 것을 확인할 수 있습니다. 실제 숫자는 PC 성능에 따라 다릅니다.

### 4단계: 롤링 업데이트와 롤백

```bash
# HPA가 replicas를 관리하는 동안에도 이미지 업데이트는 가능하다
kubectl set image deployment/shop nginx=nginx:1.27
kubectl annotate deployment/shop kubernetes.io/change-cause="nginx 1.27 업그레이드" --overwrite
kubectl rollout status deployment/shop

# 옛 ReplicaSet은 0으로 줄어들었지만 남아 있다
kubectl get rs -l app=shop
kubectl rollout history deployment/shop
```

```text
REVISION  CHANGE-CAUSE
1         최초 배포 nginx 1.26
2         nginx 1.27 업그레이드
```

```bash
# 일부러 존재하지 않는 이미지로 배포 → 새 Pod가 ImagePullBackOff
kubectl set image deployment/shop nginx=nginx:0.0.0-does-not-exist
kubectl rollout status deployment/shop --timeout=60s   # 시간 초과로 실패
kubectl get pods -l app=shop
# maxUnavailable: 0 이므로 기존 Pod는 그대로 트래픽을 처리 중이다

# 직전 리비전으로 롤백
kubectl rollout undo deployment/shop
kubectl rollout status deployment/shop
kubectl get deployment shop -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'
```

```text
nginx:1.27
```

### 5단계: Gateway API로 외부 트래픽 받기

Gateway API는 CRD와 **구현체(컨트롤러)**를 함께 설치해야 동작합니다.

```bash
# (1) Gateway API 표준 CRD 설치 — <버전>은 Gateway API 릴리스 페이지에서 최신 안정 버전을 확인
kubectl apply --server-side -f \
  https://github.com/kubernetes-sigs/gateway-api/releases/download/<버전>/standard-install.yaml
kubectl get crd | grep gateway.networking.k8s.io

# (2) 구현체 하나를 공식 문서대로 설치 (예: Envoy Gateway, Istio, Cilium, NGINX Gateway Fabric 등)
# (3) 설치된 GatewayClass 이름 확인
kubectl get gatewayclass
```

```yaml
# 실습 파일: labs/step06/shop-gateway.yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: shop-gateway
spec:
  gatewayClassName: example-gateway-class   # kubectl get gatewayclass 로 확인한 이름으로 변경
  listeners:
    - name: http
      protocol: HTTP
      port: 80
      allowedRoutes:
        namespaces:
          from: Same                         # 같은 네임스페이스의 Route만 연결 허용
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop-route
spec:
  parentRefs:
    - name: shop-gateway                     # 위 Gateway에 붙는다
  hostnames:
    - "shop.local"
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /
      backendRefs:
        - name: shop                         # Service 이름
          port: 80
          weight: 100                        # 카나리 시 다른 Service와 가중치 분할 가능
```

```bash
kubectl apply -f labs/step06/shop-gateway.yaml
kubectl get gateway shop-gateway
kubectl describe httproute shop-route   # Accepted, ResolvedRefs 조건이 True 인지 확인
```

```text
NAME           CLASS                   ADDRESS      PROGRAMMED   AGE
shop-gateway   example-gateway-class   172.18.0.5   True         30s
```

### 참고: 같은 라우팅을 Ingress로 표현하면

기존 클러스터에서 마주칠 Ingress도 읽을 수 있어야 합니다. 아래는 위 HTTPRoute와 같은 의미의 Ingress입니다.

```yaml
# 실습 파일: labs/step06/shop-ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
spec:
  ingressClassName: example-ingress-class   # 설치된 Ingress 컨트롤러의 IngressClass 이름
  rules:
    - host: shop.local
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: shop
                port:
                  number: 80
```

### 6단계: 정리

```bash
kubectl delete -f labs/step06/shop-gateway.yaml --ignore-not-found
kubectl delete -f labs/step06/shop-hpa.yaml -f labs/step06/shop-deployment.yaml
```

## 자주 하는 실수

- **requests 없이 HPA 설정**: `TARGETS`가 `<unknown>/50%`로 표시되고 확장되지 않습니다. 대상 컨테이너 모두에 `resources.requests.cpu`를 지정하세요.
- **HPA와 YAML의 replicas가 싸움**: HPA를 쓰는 Deployment를 GitOps로 관리할 때 YAML의 `replicas`를 매번 적용하면 HPA가 조정한 값이 덮어써집니다. HPA 사용 시 매니페스트에서 `replicas`를 빼거나 도구의 무시 설정을 쓰세요.
- **liveness를 readiness처럼 쓰기**: DB 연결 확인처럼 외부 의존성을 livenessProbe에 넣으면 DB 장애 때 모든 Pod가 재시작을 반복합니다. 외부 의존성 확인은 readiness에, liveness는 "프로세스 자체가 응답하는가"만 확인하세요.
- **느린 앱에 startupProbe 없이 liveness만**: 기동이 느린 앱이 준비되기 전에 liveness가 실패해 무한 재시작합니다. startupProbe로 기동 시간을 따로 보장하세요.
- **`--record` 플래그 사용**: `kubectl ... --record`는 deprecated입니다. 변경 사유는 `kubernetes.io/change-cause` 어노테이션으로 남기세요.
- **ingress-nginx를 신규 도입**: 은퇴한 프로젝트를 새로 도입하면 보안 패치를 받을 수 없습니다. 신규 구성은 Gateway API 구현체를 우선 검토하세요.

## 정리

- **HPA(autoscaling/v2)**는 metrics-server 지표로 `ceil(현재 수 × 현재값 ÷ 목표값)`을 계산해 Pod 수를 조절하며, 사용률의 기준은 **requests**입니다.
- **startup / readiness / liveness 프로브**는 각각 "시동 중인가 / 트래픽을 받아도 되는가 / 살아 있는가"를 묻습니다. 무중단 배포의 핵심은 readiness입니다.
- **롤링 업데이트**는 maxSurge·maxUnavailable로 속도와 안전성을 조절하고, `kubectl rollout undo`로 즉시 롤백합니다.
- 외부 트래픽은 **Gateway API(GatewayClass → Gateway → HTTPRoute)**가 표준 방향입니다. ingress-nginx는 2026년 3월 은퇴했으므로 기존 사용처는 이전을 계획해야 합니다.
- 다음 단계에서는 이미지와 설정을 분리하는 **ConfigMap과 Secret**을 배웁니다.
