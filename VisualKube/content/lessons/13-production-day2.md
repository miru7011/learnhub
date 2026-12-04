---
step: 13
slug: production-day2
title: "Day-2 운영"
subtitle: "장애 대응·백업과 DR·클러스터 업그레이드·용량과 비용·보안 운영"
level: "고급"
duration: "180분"
objectives:
  - "탐지 → 분류(Sev1~4) → 완화 → 복구 → 포스트모템으로 이어지는 장애 대응 절차를 따르고, 노드 장애·배포 실패·DB 연결 고갈 런북을 kubectl로 수행할 수 있다."
  - "RPO/RTO를 기준으로 etcd 스냅샷·Velero·멀티 리전 DR을 설계하고, PDB·cordon·drain과 버전 스큐 정책을 지키며 클러스터를 무중단 업그레이드할 수 있다."
  - "HPA·VPA·노드 오토스케일러 계층으로 용량과 비용을 관리하고, 이미지 스캔·서명·정책 엔진·시크릿 로테이션·감사 로그로 보안 운영 주기를 설계할 수 있다."
diagram: "step13-production-day2.svg"
diagramAlt: "Day-2 운영의 다섯 영역(장애 대응, 백업과 DR, 업그레이드, 용량과 비용, 보안 운영)이 운영 중인 클러스터를 둘러싸고 순환하는 구조도. 각 영역에 대표 도구와 주기가 표시되어 있다."
diagramCaption: "그림 13-1. 배포 이후 매일 반복되는 Day-2 운영의 다섯 영역"
tags: ["day2", "incident", "backup", "upgrade", "cost", "security-ops"]
quiz:
  - question: "장애 대응 중 '완화(mitigation)' 단계의 목표로 가장 적절한 것은?"
    options: ["근본 원인과 무관하게 사용자 영향을 최대한 빨리 줄인다(롤백, 트래픽 우회, 확장 등)", "근본 원인을 완벽히 밝힌다", "포스트모템 문서를 먼저 작성한다", "책임자를 찾는다"]
    answer: 0
    explanation: "장애 중에는 원인 분석보다 영향 축소가 우선입니다. 직전 배포 롤백, 문제 영역 트래픽 차단, 용량 확대 등으로 먼저 출혈을 멈추고, 근본 원인은 복구 후 포스트모템에서 다룹니다."
  - question: "RPO 15분, RTO 1시간 목표의 의미는?"
    options: ["15분마다 장애가 나도 된다", "장애 시 최대 15분치 데이터 손실까지 허용하고, 1시간 안에 서비스를 복구해야 한다", "1시간마다 백업한다", "복구에 15분, 검증에 1시간이 걸린다"]
    answer: 1
    explanation: "RPO(Recovery Point Objective)는 허용 가능한 데이터 손실 시점, RTO(Recovery Time Objective)는 허용 가능한 복구 시간입니다. 백업 주기와 DR 구성은 이 두 숫자로 결정됩니다."
  - question: "replicas 3개, PDB minAvailable: 2 인 Deployment가 있는 노드를 kubectl drain 할 때 일어나는 일은?"
    options: ["Pod 3개가 동시에 삭제된다", "drain 명령이 PDB를 무시한다", "가용 Pod가 2개 미만이 되는 축출은 거부되고, 새 Pod가 Ready가 된 뒤 순차적으로 축출된다", "PDB가 삭제된다"]
    answer: 2
    explanation: "drain은 Eviction API를 쓰므로 PDB를 지킵니다. 축출이 PDB를 위반하면 거부되고 drain이 재시도하며, 다른 노드에서 대체 Pod가 준비되면 다음 축출이 진행됩니다."
  - question: "쿠버네티스 버전 스큐 정책에 맞는 업그레이드 순서는?"
    options: ["노드(kubelet)를 먼저 올리고 컨트롤 플레인을 나중에 올린다", "순서는 상관없다", "모든 구성 요소를 두 마이너 버전 한 번에 올린다", "컨트롤 플레인을 한 마이너 버전씩 먼저 올리고, 그다음 노드 풀을 올린다"]
    answer: 3
    explanation: "kubelet은 kube-apiserver보다 새 버전이면 안 됩니다(최대 3 마이너 버전 이전까지 허용). 그래서 컨트롤 플레인을 먼저, 마이너 버전 하나씩 올리고 노드 풀을 뒤따라 올립니다."
  - question: "VPA를 updateMode: \"Off\" 로 운영하는 주된 이유는?"
    options: ["Pod를 재시작하지 않고 권장 requests 값만 받아 라이트사이징에 참고하기 위해", "VPA를 끄기 위해", "HPA와 항상 함께 CPU 기준으로 쓰기 위해", "노드를 늘리기 위해"]
    answer: 0
    explanation: "Off 모드는 권장값(recommendation)만 계산합니다. 같은 지표(CPU·메모리)를 HPA와 VPA가 동시에 자동 조정하면 서로 충돌할 수 있어, 권장값을 사람이 검토해 반영하는 방식이 흔합니다."
  - question: "정책 엔진(Kyverno, OPA Gatekeeper)을 도입해 얻는 효과로 옳은 것은?"
    options: ["이미지를 자동으로 빌드한다", "'requests 필수', 'latest 태그 금지', '서명된 이미지만 허용' 같은 조직 규칙을 어드미션 단계에서 강제한다", "etcd를 백업한다", "노드를 자동으로 추가한다"]
    answer: 1
    explanation: "정책 엔진은 API Server의 어드미션 웹훅으로 동작해 규칙을 위반한 리소스 생성을 거부하거나(enforce) 감사(audit)합니다. 리뷰에 의존하던 규칙을 코드로 자동화합니다."
---

## 핵심 개념

배포를 마친 날이 Day-1이라면, 그다음 날부터 서비스가 종료될 때까지가 **Day-2**입니다. Day-2 운영은 화려하지 않지만 서비스 신뢰성의 대부분을 결정합니다. 12단계의 가상 쇼핑몰 **KubeMart**를 계속 예로 들어, 운영 조직이 반복하는 다섯 가지 일을 정리합니다.

![Day-2 운영의 다섯 영역](/diagrams/step13-production-day2.svg)
*그림 13-1. 장애 대응·백업과 DR·업그레이드·용량과 비용·보안 운영이 서로 맞물려 순환한다.*

### 1) 장애 대응 프로세스

프로세스의 큰 흐름은 여기서, 증상별 구체적인 진단 명령과 조치는 [장애 대처 요령](/learn/incident-response)에서 다룹니다.

![장애 대응 타임라인](/diagrams/incident-timeline.svg)
*그림 13-2. 탐지에서 포스트모템까지: 각 단계의 목표와 핵심 지표(MTTD, MTTA, MTTR).*

| 단계 | 목표 | 주요 활동 |
|---|---|---|
| **탐지** | 사용자보다 먼저 안다 | SLO 번 레이트 알림, 합성 모니터링, 고객 문의 채널 감시 |
| **분류** | 심각도를 정하고 사람을 모은다 | Sev 판정, 장애 지휘자(IC) 지정, 장애 채널·상황판 개설 |
| **완화** | 원인과 무관하게 출혈을 멈춘다 | 직전 변경 롤백, 기능 플래그 끄기, 트래픽 우회, 용량 확대 |
| **복구** | 정상 상태로 되돌리고 확인한다 | 데이터 정합성 확인, 밀린 작업 처리, 모니터링 강화 |
| **포스트모템** | 같은 장애가 반복되지 않게 한다 | 비난 없는(blameless) 회고, 타임라인, 근본 원인, 후속 조치 담당·기한 |

**심각도 기준(KubeMart 예시)**

| 등급 | 기준 | 대응 |
|---|---|---|
| **Sev1** | 결제·주문 불가, 전체 서비스 중단, 데이터 유출 | 즉시 페이지, IC 지정, 15분 간격 상황 공유, 경영진 통보 |
| **Sev2** | 핵심 기능 일부 장애, 주요 지표 심각 저하(예: 오류율 5% 이상) | 즉시 페이지, 30분 간격 공유 |
| **Sev3** | 부가 기능 장애, 우회 가능 | 업무 시간 내 대응, 티켓 |
| **Sev4** | 사용자 영향 없음, 잠재 위험 | 백로그 등록 |

> [!TIP]
> 장애 중 역할을 나누세요. **IC(지휘)**는 결정과 조율만, **운영 담당(Ops)**은 실제 조치, **커뮤니케이션 담당**은 내부·고객 공지를 맡습니다. IC가 직접 kubectl을 치기 시작하면 전체 그림을 놓치기 쉽습니다.

### 2) 백업과 재해 복구(DR)

![백업과 DR 구조](/diagrams/backup-dr.svg)
*그림 13-3. 클러스터 상태(etcd·매니페스트), 볼륨 데이터, 관리형 DB를 각각 다른 방법으로 보호하고 다른 리전에 복제한다.*

무엇을 백업할지부터 나눕니다.

| 대상 | 방법 | 비고 |
|---|---|---|
| **원하는 상태(매니페스트)** | Git(GitOps 저장소) | 가장 중요한 "백업". 클러스터를 새로 만들고 Argo CD를 붙이면 재현 |
| **클러스터 상태(etcd)** | etcd 스냅샷(자체 구축 클러스터) | 관리형 서비스는 사업자가 관리 |
| **쿠버네티스 리소스 + PV 데이터** | Velero(리소스는 오브젝트 스토리지로, 볼륨은 스냅샷 또는 파일 백업) | 네임스페이스 단위 복구·이전에 유용 |
| **데이터베이스** | 관리형 DB의 자동 백업 + 특정 시점 복구(PITR) + 교차 리전 복제 | 데이터 RPO의 핵심 |
| **시크릿** | 외부 시크릿 저장소(복제 지원) | Git에 평문 금지 |

**RPO와 RTO**
- **RPO(Recovery Point Objective)**: 얼마만큼의 데이터 손실을 허용하는가. 예) 15분 → DB는 연속 백업·복제가 필요.
- **RTO(Recovery Time Objective)**: 얼마 안에 복구해야 하는가. 예) 1시간 → 대기 리전에 클러스터가 미리 있거나, 자동화된 재구축이 1시간 안에 끝나야 함.

**DR 전략 단계**

| 전략 | 대기 리전 상태 | RTO | 비용 |
|---|---|---|---|
| 백업·복원 | 백업만 보관 | 수 시간 이상 | 낮음 |
| 파일럿 라이트 | 데이터 복제 + 최소 인프라 | 수십 분~수 시간 | 중간 |
| 웜 스탠바이 | 축소된 클러스터가 상시 동작 | 수 분~수십 분 | 높음 |
| 액티브-액티브 | 두 리전이 모두 트래픽 처리 | 거의 0 | 매우 높음 |

KubeMart는 **웜 스탠바이**를 선택했습니다. 보조 리전에 작은 prod 클러스터가 항상 Argo CD로 동기화되어 있고, DB는 교차 리전 복제본을 둡니다. 장애 시 DB 승격 → 보조 클러스터 확장 → DNS 전환 순서로 런북을 실행하며, **분기마다 실제 전환 훈련**을 합니다.

> [!WARNING]
> 복구해 본 적 없는 백업은 백업이 아닙니다. 백업 성공 알림만 믿지 말고, 매월 별도 네임스페이스나 클러스터로 **실제 복원 리허설**을 하고 걸린 시간을 RTO와 비교하세요.

### 3) 클러스터 업그레이드

쿠버네티스는 1년에 약 3번 마이너 버전이 나오고, 각 마이너 버전은 약 14개월 동안 패치가 지원됩니다. 업그레이드를 미루면 지원이 끊긴 버전에 갇히고, 한 번에 여러 버전을 건너뛸 수 없어 작업이 눈덩이처럼 커집니다. 그래서 **분기마다 한 마이너 버전씩** 올리는 리듬을 만드는 것이 좋습니다.

![클러스터 업그레이드 순서](/diagrams/upgrade-sequence.svg)
*그림 13-4. 사전 점검 → 컨트롤 플레인 → 애드온 → 노드 풀(cordon·drain·교체) → 검증 순으로 진행한다.*

**버전 스큐 정책(핵심만)**
- kube-apiserver: HA 구성에서 인스턴스 간 최대 1 마이너 버전 차이.
- kube-controller-manager, kube-scheduler: apiserver보다 새 버전이면 안 되고, 최대 1 마이너 이전까지.
- **kubelet: apiserver보다 새 버전이면 안 되며, 최대 3 마이너 버전 이전까지 허용**.
- kubectl: apiserver 기준 ±1 마이너.
- 컨트롤 플레인은 **마이너 버전을 하나씩** 올립니다(1.N → 1.N+2 직행 불가).

**업그레이드 절차**
1. **사전 점검**: 릴리스 노트의 제거 API(deprecated API) 확인, 클러스터에서 실제로 쓰이는 구식 API 탐지(API Server 메트릭 `apiserver_requested_deprecated_apis`, 정적 분석 도구), 애드온(CNI, CSI, Gateway 구현체, 모니터링)의 호환 버전 확인, etcd 백업.
2. **nonprod 먼저**: nonprod 클러스터에서 같은 절차를 수행하고 1~2주 관찰.
3. **컨트롤 플레인 업그레이드**: 관리형은 콘솔·CLI 한 번, kubeadm은 `kubeadm upgrade plan` → `kubeadm upgrade apply`.
4. **애드온 업그레이드**: CoreDNS, kube-proxy, CNI, CSI 등.
5. **노드 풀 업그레이드**: 노드 하나씩 **cordon(신규 배치 중지) → drain(Pod 축출) → 교체 또는 kubelet 업그레이드 → uncordon**. 관리형은 서지(surge) 업그레이드나 새 노드 풀을 만든 뒤 옮기는 블루그린 노드 풀 방식을 씁니다.
6. **검증**: 노드 버전, 시스템 Pod, SLO 대시보드, 스모크 테스트.

**PodDisruptionBudget(PDB)**은 drain처럼 **자발적 중단**에서 동시에 내려갈 수 있는 Pod 수를 제한합니다. 모든 운영 서비스에 PDB를 두면, 노드 업그레이드가 서비스 가용성을 해치지 않습니다. 단, `maxUnavailable: 0`이나 replicas와 같은 `minAvailable`은 drain을 영원히 막으므로 피합니다.

### 4) 용량 계획과 오토스케일링 계층

![오토스케일링 계층](/diagrams/autoscaling-layers.svg)
*그림 13-5. Pod 수(HPA) → Pod 크기(VPA) → 노드 수(Cluster Autoscaler·Karpenter)가 계층을 이루어 함께 동작한다.*

| 계층 | 도구 | 조정 대상 | 트리거 |
|---|---|---|---|
| Pod 수 | **HPA**(6단계), KEDA(이벤트 기반, 큐 길이 등) | replicas | CPU·메모리·사용자 지표·이벤트 |
| Pod 크기 | **VPA** | requests(재생성 또는 권장값만) | 과거 사용량 |
| 노드 수 | **Cluster Autoscaler**, **Karpenter** | 노드 | 스케줄 불가(Pending) Pod, 저사용 노드 |

- HPA가 Pod를 늘리다 노드가 가득 차면 Pod가 Pending → 노드 오토스케일러가 노드를 추가 → Pod 배치. 이 연쇄의 총 소요 시간(노드 부팅 + 이미지 pull + 앱 기동)이 **트래픽 급증 대응 시간**입니다. 대형 이벤트 전에는 미리 최소 replicas와 노드를 늘려 둡니다(사전 확장).
- **Cluster Autoscaler**는 미리 정의한 노드 그룹의 크기를 조정하고, **Karpenter**는 Pending Pod의 요구에 맞는 인스턴스 유형을 직접 골라 노드를 만들고 저사용 노드를 통합(consolidation)합니다.
- 용량 계획은 **피크 트래픽 × 성장률 × AZ 장애 여유분**으로 계산하고 분기마다 갱신합니다.

### 5) 비용 최적화

1. **가시성**: 네임스페이스·`team` 레이블 기준으로 비용을 배분(OpenCost 등)해 팀별 비용 리포트를 만듭니다. 보이지 않는 비용은 줄지 않습니다.
2. **라이트사이징**: requests가 실제 사용량(p95)보다 훨씬 크면 노드가 비어 있어도 "가득 찬" 것처럼 보입니다. VPA 권장값과 메트릭으로 월 1회 조정합니다.
3. **스팟 활용**: 중단을 견디는 워크로드(배치, 워커, 일부 stateless)를 스팟 노드 풀로 옮깁니다.
4. **유휴 자원 정리**: 쓰지 않는 PVC·스냅샷·로드 밸런서·오래된 이미지, 퇴근 후·주말의 nonprod 클러스터 축소.
5. **약정 할인**: 상시 필요한 기본 용량은 예약·약정 할인으로.
6. **빈 패킹 개선**: 노드 유형을 워크로드 비율(CPU:메모리)에 맞추고, Karpenter 통합 기능 등으로 저사용 노드를 줄입니다.

### 6) 보안 운영

![보안 운영 파이프라인](/diagrams/security-ops.svg)
*그림 13-6. 빌드(스캔·서명) → 어드미션(정책·서명 검증) → 런타임(감사·탐지) → 패치 주기로 이어지는 보안 운영 고리.*

| 영역 | 실천 | 주기 |
|---|---|---|
| **이미지 스캔** | CI에서 Trivy·Grype 등으로 스캔, 심각(Critical) 취약점은 빌드 실패. 레지스트리의 기존 이미지도 재스캔 | 빌드마다 + 매일 재스캔 |
| **이미지 서명** | cosign 등으로 서명하고, 어드미션에서 서명된 이미지만 허용 | 빌드마다 |
| **정책 엔진** | Kyverno 또는 OPA Gatekeeper(또는 내장 ValidatingAdmissionPolicy)로 requests 필수, latest 금지, 특권 금지, 허용 레지스트리 제한 | 상시(정책 변경은 audit → enforce) |
| **시크릿 로테이션** | 외부 시크릿 저장소에서 주기 교체, External Secrets의 refreshInterval로 자동 반영, 유출 의심 시 즉시 교체 | 분기 또는 정책 주기 |
| **감사 로그** | API Server 감사 로그를 중앙 로그 시스템으로 보내고, Secret 조회·RBAC 변경·exec를 탐지 | 상시 + 주간 리뷰 |
| **패치** | 베이스 이미지 정기 재빌드, 쿠버네티스 패치 릴리스 적용, 노드 OS 이미지 갱신. 심각도별 패치 기한(예: Critical 7일) | 주간·월간 |
| **접근 권한 재검토** | RBAC 바인딩·break-glass 계정 사용 내역 점검 | 분기 |

## 비유로 이해하기

Day-2 운영은 **대형 병원의 일상 운영**과 닮았습니다.

- **장애 대응 = 응급실**. 환자가 들어오면 트리아지(분류)로 중증도를 나누고, 먼저 지혈(완화)한 뒤 정밀 검사(근본 원인)를 합니다. 의료 사고 후에는 개인을 탓하기보다 절차를 고치는 사례 검토회(포스트모템)를 엽니다.
- **백업과 DR = 혈액은행과 비상 발전기**. 비축량(RPO)과 전환 시간(RTO)이 정해져 있고, 발전기는 정기적으로 실제로 돌려 봅니다(복구 리허설).
- **업그레이드 = 병동 리모델링**. 한 번에 한 병동씩 환자를 옮기고(cordon·drain), 최소 인력 기준(PDB)을 지키며 공사합니다.
- **용량과 비용 = 병상 관리**. 환자 수에 맞춰 병상을 열고 닫으며(오토스케일링), 비어 있는 병상에 비용을 쓰지 않습니다(라이트사이징).
- **보안 운영 = 감염 관리실**. 반입 물품 검사(이미지 스캔), 인증 스티커(서명), 출입 규칙(정책 엔진), 출입 기록 점검(감사 로그)을 매일 반복합니다.

## 실습

kind 클러스터(control-plane 1, worker 2)에서 Day-2 작업을 축소판으로 연습합니다.

### 1단계: PDB가 있는 서비스 배포

```yaml
# 실습 파일: labs/step13/checkout-with-pdb.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout
spec:
  replicas: 3
  selector:
    matchLabels:
      app: checkout
  template:
    metadata:
      labels:
        app: checkout
    spec:
      containers:
        - name: app
          image: nginx:1.27
          ports:
            - name: http
              containerPort: 80
          readinessProbe:
            httpGet:
              path: /
              port: http
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 64Mi
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: checkout
spec:
  minAvailable: 2               # 자발적 중단 중에도 Ready Pod 2개 이상 유지
  selector:
    matchLabels:
      app: checkout
```

```bash
kubectl apply -f labs/step13/checkout-with-pdb.yaml
kubectl rollout status deployment/checkout
kubectl get pdb checkout
```

```text
NAME       MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
checkout   2               N/A               1                     20s
```

### 2단계: 런북 A — 노드 장애·노드 유지보수

```bash
# ① 증상 확인: NotReady 노드, 그 위의 Pod
kubectl get nodes
kubectl describe node visualkube-worker | sed -n '/Conditions/,/Addresses/p'
kubectl get pods -A -o wide --field-selector spec.nodeName=visualkube-worker

# ② 신규 배치 중지
kubectl cordon visualkube-worker

# ③ Pod 안전하게 옮기기 (PDB 준수, DaemonSet 제외, emptyDir 데이터 삭제 허용)
kubectl drain visualkube-worker --ignore-daemonsets --delete-emptydir-data --timeout=300s

# ④ Pod 재배치 확인
kubectl get pods -l app=checkout -o wide

# ⑤ 수리·교체 후 복귀
kubectl uncordon visualkube-worker
```

```text
node/visualkube-worker cordoned
evicting pod default/checkout-6c9f7b8d5-abcde
error when evicting pods/"checkout-6c9f7b8d5-abcde" -n "default" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.
pod/checkout-6c9f7b8d5-abcde evicted
node/visualkube-worker drained
```

PDB 때문에 한 번에 하나씩만 축출되고, 대체 Pod가 Ready가 된 뒤에야 다음 축출이 진행되는 것을 볼 수 있습니다.

> [!NOTE]
> 노드가 갑자기 죽은 경우(비자발적 중단)에는 PDB가 적용되지 않습니다. 노드가 NotReady·Unreachable이 되면 Pod에 자동으로 붙는 toleration(기본 300초)이 지난 뒤 다른 노드로 재생성됩니다. 그래서 replicas와 AZ 분산이 1차 방어선입니다.

### 3단계: 런북 B — 배포 실패 롤백

```bash
# ① 최근 변경 확인 (장애의 가장 흔한 원인은 직전 배포)
kubectl rollout history deployment/checkout
kubectl get events --sort-by=.lastTimestamp | tail -20

# ② 실패 상황 재현: 존재하지 않는 이미지
kubectl set image deployment/checkout app=nginx:0.0.0-broken
kubectl rollout status deployment/checkout --timeout=45s || echo "ROLLOUT FAILED"

# ③ 완화: 즉시 직전 리비전으로 롤백
kubectl rollout undo deployment/checkout
kubectl rollout status deployment/checkout

# ④ GitOps 환경이라면: 실패한 커밋을 git revert 하고 Argo CD 동기화
#    (selfHeal이 켜져 있으면 kubectl rollout undo 결과가 Git 상태로 되돌려지므로 Git에서 되돌려야 한다)
```

### 4단계: 런북 C — DB 연결 고갈

증상: 앱 로그에 `too many connections`·연결 대기 시간 초과, 오류율 급증, DB의 활성 연결 수가 `max_connections`에 근접.

```bash
# ① 영향 범위: 어떤 서비스가 연결을 많이 쓰는가 (앱이 노출하는 커넥션 풀 지표 기준)
#    PromQL 예: sum by (service) (db_pool_connections_in_use)

# ② 계산: Pod 수 × Pod당 최대 풀 크기 가 DB max_connections를 넘는지 확인
kubectl get hpa -A
kubectl get deploy order -n kubemart-order -o jsonpath='{.spec.replicas}{"\n"}'

# ③ 완화 1: HPA 상한을 낮춰 연결 수 폭증을 막는다
kubectl patch hpa order -n kubemart-order --type merge -p '{"spec":{"maxReplicas":8}}'

# ④ 완화 2: Pod당 풀 크기를 줄여 롤링 재시작 (환경 변수 이름은 앱에 따라 다름)
kubectl set env deployment/order -n kubemart-order DB_POOL_MAX=5
kubectl rollout status deployment/order -n kubemart-order

# ⑤ 근본 대책(포스트모템 후속): 연결 풀러(PgBouncer 등) 도입, 풀 크기와 HPA 상한을 함께 설계,
#    느린 쿼리 개선, 읽기 전용 복제본 분리. 긴급 조치는 반드시 Git(설정 저장소)에도 반영
```

> [!WARNING]
> HPA가 Pod를 늘리는 것이 항상 좋은 것은 아닙니다. 병목이 DB라면 Pod를 늘릴수록 연결 수만 늘어 상황이 악화됩니다. 오토스케일링 상한은 **하위 의존성의 한계**를 기준으로 정하세요.

### 5단계: etcd 스냅샷 (자체 구축 클러스터 실습)

kind의 control-plane은 kubeadm 구조이므로 etcd Pod 안의 `etcdctl`로 스냅샷을 만들 수 있습니다.

```bash
kubectl -n kube-system exec etcd-visualkube-control-plane -- sh -c \
  "ETCDCTL_API=3 etcdctl --endpoints=https://127.0.0.1:2379 \
   --cacert=/etc/kubernetes/pki/etcd/ca.crt \
   --cert=/etc/kubernetes/pki/etcd/server.crt \
   --key=/etc/kubernetes/pki/etcd/server.key \
   snapshot save /var/lib/etcd/snapshot-test.db"

# 노드(컨테이너)의 etcd 데이터 디렉터리에 생성되었는지 확인
docker exec visualkube-control-plane ls -lh /var/lib/etcd/
```

```text
... Snapshot saved at /var/lib/etcd/snapshot-test.db
```

> [!NOTE]
> 실제 운영에서는 스냅샷을 **클러스터 밖(다른 리전의 오브젝트 스토리지)**으로 옮기고 암호화합니다. etcd 스냅샷에는 Secret도 들어 있기 때문입니다. 관리형 쿠버네티스에서는 etcd에 접근할 수 없으므로 GitOps 저장소와 Velero가 그 역할을 대신합니다.

### 6단계: Velero 백업 스케줄 (구성 예시)

Velero는 오브젝트 스토리지(S3 호환 등)와 함께 설치해야 하므로, 여기서는 매니페스트와 명령 흐름을 익힙니다.

```yaml
# 실습 파일: labs/step13/velero-schedule.yaml
apiVersion: velero.io/v1
kind: Schedule
metadata:
  name: kubemart-daily
  namespace: velero
spec:
  schedule: "0 3 * * *"            # 매일 03:00 (cron 형식)
  template:
    includedNamespaces:
      - kubemart-order
      - kubemart-catalog
    snapshotVolumes: true           # PV 스냅샷 포함 (CSI 스냅샷 등 환경 설정 필요)
    ttl: 720h0m0s                   # 30일 보관
```

```bash
# Velero CLI로 수동 백업·복원 흐름 (설치·스토리지 설정 이후)
velero backup create order-before-upgrade --include-namespaces kubemart-order
velero backup describe order-before-upgrade
# 다른 네임스페이스로 복원 리허설
velero restore create --from-backup order-before-upgrade \
  --namespace-mappings kubemart-order:kubemart-order-restore-test
```

### 7단계: 업그레이드 순서 (kubeadm 클러스터 예시)

```bash
# ── 컨트롤 플레인 노드 (첫 번째) ──
kubeadm upgrade plan                         # 가능한 대상 버전과 사전 점검
sudo kubeadm upgrade apply v1.<N+1>.<패치>    # 한 마이너 버전씩
# (추가 컨트롤 플레인 노드에서는) sudo kubeadm upgrade node

# ── 워커 노드 하나씩 ──
kubectl cordon <node>
kubectl drain <node> --ignore-daemonsets --delete-emptydir-data
# (노드에서) kubeadm·kubelet·kubectl 패키지를 같은 버전으로 올린 뒤
sudo kubeadm upgrade node
sudo systemctl daemon-reload && sudo systemctl restart kubelet
kubectl uncordon <node>

# ── 검증 ──
kubectl get nodes                            # VERSION 열 확인
kubectl get pods -n kube-system
```

### 8단계: 용량·비용 — VPA 권장값과 노드 풀 예시 (구성 예시)

```yaml
# 실습 파일: labs/step13/checkout-vpa.yaml
apiVersion: autoscaling.k8s.io/v1      # VPA는 별도 설치하는 CRD
kind: VerticalPodAutoscaler
metadata:
  name: checkout
spec:
  targetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: checkout
  updatePolicy:
    updateMode: "Off"                  # Pod를 바꾸지 않고 권장값만 계산
```

```bash
# VPA 설치 후 권장값 확인 → 라이트사이징 검토 자료
kubectl describe vpa checkout | sed -n '/Recommendation/,$p'
```

Karpenter를 쓰는 AWS 환경이라면 스팟 우선·통합(consolidation) 노드 풀을 다음처럼 선언합니다.

```yaml
# 실습 파일: labs/step13/karpenter-nodepool.yaml
apiVersion: karpenter.sh/v1
kind: NodePool
metadata:
  name: general-spot
spec:
  template:
    metadata:
      labels:
        pool: spot
    spec:
      nodeClassRef:                   # 클라우드별 노드 설정 (AWS는 EC2NodeClass)
        group: karpenter.k8s.aws
        kind: EC2NodeClass
        name: default
      requirements:
        - key: karpenter.sh/capacity-type
          operator: In
          values: ["spot", "on-demand"]   # 스팟 우선, 없으면 온디맨드
        - key: kubernetes.io/arch
          operator: In
          values: ["amd64"]
      taints:
        - key: pool
          value: spot
          effect: NoSchedule          # 스팟을 견디는 워크로드만 toleration으로 입장
  limits:
    cpu: "200"                        # 이 풀이 만들 수 있는 총 CPU 상한(비용 안전장치)
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized   # 비거나 덜 쓰는 노드 통합
    consolidateAfter: 5m
```

### 9단계: 보안 운영 — 정책 엔진과 감사 정책

Kyverno를 설치했다면 다음 정책으로 "requests 필수, latest 태그 금지"를 강제할 수 있습니다.

```yaml
# 실습 파일: labs/step13/kyverno-policies.yaml
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: kubemart-baseline
spec:
  background: true                     # 기존 리소스도 감사 보고서에 반영
  rules:
    - name: require-requests
      match:
        any:
          - resources:
              kinds: ["Pod"]
              namespaces: ["kubemart-*"]
      validate:
        failureAction: Enforce         # 위반 시 생성 거부 (도입 초기에는 Audit 권장)
        message: "모든 컨테이너에 CPU·메모리 requests가 필요합니다."
        pattern:
          spec:
            containers:
              - resources:
                  requests:
                    cpu: "?*"
                    memory: "?*"
    - name: disallow-latest-tag
      match:
        any:
          - resources:
              kinds: ["Pod"]
              namespaces: ["kubemart-*"]
      validate:
        failureAction: Enforce
        message: "latest 태그 대신 고정 버전 태그를 사용하세요."
        pattern:
          spec:
            containers:
              - image: "!*:latest"
```

> [!NOTE]
> Kyverno는 버전에 따라 정책 필드가 바뀌어 왔습니다(예: 정책 전체의 `validationFailureAction` → 규칙별 `failureAction`). 설치한 버전의 공식 문서로 필드를 확인하세요. OPA Gatekeeper를 쓴다면 ConstraintTemplate(Rego)과 Constraint로 같은 규칙을 표현합니다.

API Server 감사 정책은 다음처럼 "누가 Secret을 읽었는가, 누가 exec 했는가"를 기록하게 합니다(자체 구축 클러스터의 API Server 플래그로 지정, 관리형은 콘솔에서 감사 로그 활성화).

```yaml
# 쿠버네티스 리소스 아님 — API Server 감사 정책 파일 (--audit-policy-file 로 지정)
apiVersion: audit.k8s.io/v1
kind: Policy
omitStages: ["RequestReceived"]
rules:
  - level: Metadata                 # Secret은 본문 없이 메타데이터만 기록(값 유출 방지)
    resources:
      - group: ""
        resources: ["secrets", "configmaps"]
  - level: RequestResponse          # RBAC 변경은 요청·응답 전체 기록
    resources:
      - group: rbac.authorization.k8s.io
        resources: ["roles", "rolebindings", "clusterroles", "clusterrolebindings"]
  - level: Metadata                 # exec·port-forward 같은 하위 리소스 접근 기록
    resources:
      - group: ""
        resources: ["pods/exec", "pods/portforward", "pods/attach"]
  - level: None                     # 그 외 읽기 요청은 기록하지 않아 로그량 절감
    verbs: ["get", "list", "watch"]
  - level: Metadata
```

### 10단계: 정리

```bash
kubectl delete -f labs/step13/checkout-with-pdb.yaml
docker exec visualkube-control-plane rm -f /var/lib/etcd/snapshot-test.db
```

## 자주 하는 실수

- **장애 중 원인 분석에 몰두**: 완화(롤백·우회)가 먼저입니다. "왜"는 출혈이 멈춘 뒤에 묻습니다.
- **비난하는 포스트모템**: 개인을 탓하면 다음 장애 때 정보가 숨겨집니다. 시스템과 절차의 빈틈을 찾고, 후속 조치마다 담당자와 기한을 정하세요.
- **복원해 보지 않은 백업**: 실제 복원 리허설 없이는 RTO를 알 수 없습니다. 백업 대상에 Secret·CRD·클러스터 범위 리소스가 빠지는 일도 흔합니다.
- **업그레이드 미루기**: 지원 종료 버전에 머물면 보안 패치를 받을 수 없고, 나중에 여러 버전을 연속으로 올려야 합니다. 분기 리듬을 만드세요.
- **제거된 API를 확인하지 않고 업그레이드**: 업그레이드 직후 Helm 릴리스나 매니페스트 적용이 실패합니다. 사전 점검에서 구식 API를 찾아 먼저 고치세요.
- **PDB를 너무 엄격하게**: `maxUnavailable: 0`이나 replicas와 같은 `minAvailable`은 drain을 영원히 막아 업그레이드를 멈춰 세웁니다.
- **HPA와 VPA를 같은 지표로 동시에 자동 적용**: 서로의 결정을 뒤집으며 진동할 수 있습니다. VPA는 권장 모드로 쓰거나 지표를 분리하세요.
- **정책을 바로 Enforce로 도입**: 기존 워크로드가 줄줄이 배포 실패합니다. Audit로 위반 현황을 파악하고 정리한 뒤 Enforce로 전환하세요.
- **긴급 조치 후 Git 미반영**: kubectl로 고친 값이 다음 동기화 때 되돌아가 장애가 재발합니다.

## 정리

- 장애 대응은 **탐지 → 분류(Sev1~4) → 완화 → 복구 → 포스트모템**이며, 역할(IC·Ops·커뮤니케이션)을 나누고 **런북**으로 반복 가능하게 만듭니다.
- 백업은 **Git(원하는 상태) + etcd/Velero(클러스터·볼륨) + DB 백업·복제**로 나누고, **RPO/RTO**에 맞는 DR 전략을 정한 뒤 정기적으로 복원 훈련을 합니다.
- 업그레이드는 **사전 점검 → nonprod → 컨트롤 플레인(마이너 하나씩) → 애드온 → 노드 풀(cordon·drain, PDB 준수)** 순서이며, kubelet은 apiserver보다 새 버전이면 안 됩니다.
- 용량은 **HPA·VPA·노드 오토스케일러** 계층으로, 비용은 **가시성·라이트사이징·스팟·유휴 정리**로 관리합니다.
- 보안 운영은 **스캔·서명·정책 엔진·시크릿 로테이션·감사 로그·패치 주기**를 일상 루틴으로 만드는 일입니다. 부록의 **운영 점검 체크리스트**로 이 강좌의 내용을 실제 운영 습관으로 옮겨 보세요.
- 이어지는 실무 심화: 명령 하나하나의 사용법은 [운영 현장의 kubectl 실전](/learn/ops-kubectl), 증상별 진단·조치는 [장애 대처 요령](/learn/incident-response), 지표·알림 설계는 [모니터링 심화](/learn/monitoring-in-depth).
