---
step: 15
slug: incident-response
title: "장애 대처 요령"
subtitle: "증상에서 원인으로: Pod·노드·네트워크·스토리지·인증서·컨트롤 플레인 장애별 진단과 조치"
level: "고급"
duration: "180분"
objectives:
  - "장애 분류 트리를 따라 증상에서 원인 후보와 확인 명령, 조치까지 체계적으로 좁혀 갈 수 있다."
  - "Pod 상태(Pending, ContainerCreating, CrashLoopBackOff, ImagePullBackOff, OOMKilled, Evicted, Terminating 고착 등)와 노드·네트워크·스토리지 장애를 진단하고 해결할 수 있다."
  - "장애 중 상황 공유와 포스트모템을 템플릿에 따라 작성하고, 재발 방지 조치를 설계할 수 있다."
diagram: "step15-incident-response.svg"
diagramAlt: "장애 분류 의사결정 트리. 사용자 영향 확인 후 범위가 한 서비스인지 여러 서비스인지, 최근 변경이 있었는지에 따라 롤백, Pod 상태 확인, 노드 확인, 네트워크 확인, 컨트롤 플레인 확인으로 갈라진다."
diagramCaption: "그림 15-1. 장애 분류 트리: 범위와 최근 변경부터 묻는다"
tags: ["incident", "troubleshooting", "runbook", "postmortem"]
quiz:
  - question: "한 서비스에서 배포 직후 오류율이 급증했다. 가장 먼저 할 일은?"
    options: ["노드를 재부팅한다", "로그를 모두 내려받아 분석한다", "직전 배포를 롤백해 영향부터 줄인다", "etcd를 복원한다"]
    answer: 2
    explanation: "최근 변경과 시점이 겹치면 롤백이 가장 빠른 완화입니다. 원인 분석은 영향을 줄인 뒤에 합니다."
  - question: "Pod가 ContainerCreating에 오래 머물 때 흔한 원인이 아닌 것은?"
    options: ["볼륨 마운트 실패(Multi-Attach 등)", "CNI가 IP를 할당하지 못함", "참조한 Secret이 없어 볼륨 생성 실패", "readinessProbe 경로 오류"]
    answer: 3
    explanation: "readinessProbe는 컨테이너가 시작된 뒤의 일입니다. ContainerCreating 단계에서는 볼륨, 네트워크(CNI), 이미지 준비 문제가 주로 원인입니다."
  - question: "Service로 접속이 안 되는데 Pod는 Running이다. 가장 먼저 확인할 것은?"
    options: ["Service의 EndpointSlice에 Pod IP가 등록되어 있는지", "노드 OS 버전", "etcd 용량", "이미지 크기"]
    answer: 0
    explanation: "엔드포인트가 비어 있으면 셀렉터 불일치나 readiness 실패입니다. 비어 있지 않다면 포트(targetPort), NetworkPolicy, DNS 순으로 확인합니다."
  - question: "노드에 DiskPressure 조건이 True일 때 kubelet의 동작으로 옳은 것은?"
    options: ["아무 일도 하지 않는다", "사용하지 않는 이미지를 정리하고, 부족하면 Pod를 축출(Evicted)한다", "노드를 자동 삭제한다", "모든 Pod를 재시작한다"]
    answer: 1
    explanation: "kubelet은 축출 임계값에 도달하면 이미지 가비지 컬렉션을 시도하고, 그래도 부족하면 우선순위·사용량에 따라 Pod를 축출합니다. 노드에는 disk-pressure taint가 붙습니다."
  - question: "Pod가 Terminating에서 멈춰 있을 때 강제 삭제 전에 확인할 것은?"
    options: ["이미지 태그", "HPA 설정", "metadata.finalizers와 Pod가 있던 노드의 상태", "Service 유형"]
    answer: 2
    explanation: "finalizer를 처리할 컨트롤러가 없거나 노드가 응답하지 않으면 삭제가 끝나지 않습니다. 원인을 확인한 뒤에 강제 삭제 여부를 판단해야 이중 실행을 피할 수 있습니다."
  - question: "포스트모템을 '비난 없는(blameless)' 방식으로 쓰는 가장 큰 이유는?"
    options: ["문서를 짧게 쓰기 위해", "법적 요구 때문", "책임자를 보호하기 위해서만", "사람이 아닌 시스템·절차의 빈틈을 찾고, 정보가 숨겨지지 않게 하기 위해"]
    answer: 3
    explanation: "개인을 탓하면 다음 장애 때 사실이 숨겨집니다. 같은 실수가 다시 가능했던 구조를 고치는 것이 목적입니다."
---

## 핵심 개념

13단계에서 장애 대응 **프로세스**(탐지 → 분류 → 완화 → 복구 → 포스트모템)를 배웠다면, 이번 단계는 그 안에서 실제로 **무엇을 보고 무엇을 하는지**입니다. 사례마다 **증상 → 진단 명령 → 원인 → 해결 → 재발 방지** 순서로 정리합니다. 명령의 세부 옵션은 [운영 현장의 kubectl 실전](/learn/ops-kubectl), 탐지와 알림은 [모니터링 심화](/learn/monitoring-in-depth)를 함께 보세요.

![장애 분류 의사결정 트리](/diagrams/step15-incident-response.svg)
*그림 15-1. 장애 분류 트리: 범위와 최근 변경부터 묻는다*

### 1) 첫 5분: 분류 질문

1. **사용자 영향이 있는가?** SLO 대시보드, 오류율, 고객 문의. → 심각도(Sev) 판정.
2. **범위는?** 한 서비스 / 한 네임스페이스 / 한 노드·한 AZ / 클러스터 전체.
3. **최근 변경은?** 배포, 설정 변경, 인증서 교체, 노드 업그레이드, 정책 변경 (`kubectl rollout history`, Argo CD 이력, 변경 캘린더).
4. **완화 수단은?** 롤백, 기능 플래그, 트래픽 우회, 확장.

```bash
# 첫 5분 스냅숏: 결과를 장애 채널에 붙여 증거로 남긴다
kubectl get nodes -o wide
kubectl get pods -A --field-selector=status.phase!=Running,status.phase!=Succeeded
kubectl get events -A --field-selector type=Warning --sort-by=.lastTimestamp | tail -30
kubectl top nodes
```

### 2) Pod 상태별 대응

![Pod 라이프사이클과 상태 전이](/diagrams/pod-lifecycle.svg)
*그림 15-2. Pod의 단계(Pending → Running → Succeeded/Failed)와 그 사이에 보이는 대표 상태들. 상태 이름이 곧 진단의 출발점이다.*

| 상태 | 증상 | 진단 명령 | 흔한 원인 | 해결 | 재발 방지 |
|---|---|---|---|---|---|
| **Pending** | 노드 미배정 | `describe pod` → FailedScheduling | requests 과다·용량 부족, taint, affinity, PVC 미바인딩, 쿼터 | requests 조정, 노드 추가, toleration·셀렉터 수정 | 용량 알림, requests 라이트사이징 |
| **ContainerCreating** | 오래 머묾 | `describe pod` 이벤트, `get events` | 볼륨 마운트 실패(Multi-Attach), CNI IP 고갈, Secret·ConfigMap 볼륨 누락 | 볼륨 분리 대기·노드 확인, CNI 점검, 참조 오브젝트 생성 | RWO 볼륨 + StatefulSet, IP 풀 모니터링 |
| **ImagePullBackOff / ErrImagePull** | 이미지 못 받음 | `describe pod` → Failed to pull | 태그 오타, 인증(imagePullSecrets), 레지스트리 장애·요청 한도 | 태그 수정, 자격 증명 연결, 미러 레지스트리 | CI에서 태그 존재 검사, 레지스트리 캐시 |
| **CrashLoopBackOff** | 반복 재시작 | `logs --previous`, Last State Exit Code | 앱 오류, 설정·환경 변수 누락, 의존 서비스 실패, liveness 과민 | 설정 수정·롤백, 프로브 조정 | 시작 시 설정 검증, startupProbe |
| **OOMKilled** | Exit 137 | `describe pod` Last State, 메모리 지표 | limits 과소, 메모리 누수, 런타임 힙 설정 | limits 상향·힙 조정, 누수 수정 | 메모리 사용률 알림(limits 대비 90%) |
| **Evicted** | 축출됨 | `get pod -o yaml`의 status.message | 노드 메모리·디스크 압박, ephemeral-storage 초과 | 노드 정리, ephemeral-storage requests·limits 설정 | 로그 순환, 노드 디스크 알림 |
| **Terminating 고착** | 삭제 안 끝남 | `get pod -o jsonpath='{.metadata.finalizers}'`, 노드 상태 | finalizer 미처리, 노드 응답 없음, 볼륨 분리 지연 | 원인 해결, 노드 사망 확인 후에만 강제 삭제 | finalizer 소유 컨트롤러 상태 감시 |
| **CreateContainerConfigError** | 컨테이너 구성 실패 | `describe pod` | ConfigMap·Secret·키 이름 오류 | 오브젝트·키 생성 또는 이름 수정 | 배포 전 참조 검사(정책 엔진, CI) |
| **Running, 0/1 Ready** | 트래픽 못 받음 | `describe pod` Readiness probe failed | 앱 미준비, 프로브 경로·포트 오류, 의존성 장애 | 프로브 수정, 의존성 복구 | readiness에 핵심 의존성만 포함 |

#### CrashLoopBackOff 진단 흐름

![CrashLoopBackOff 진단 흐름](/diagrams/crashloop-diagnosis.svg)
*그림 15-3. 종료 코드와 직전 로그가 갈림길이다. 137은 메모리, 1·2는 앱·설정, 프로브 실패 이벤트는 liveness를 의심한다.*

```bash
kubectl get pod <p> -o jsonpath='{.status.containerStatuses[0].lastState.terminated}{"\n"}'
kubectl logs <p> --previous --tail=100
kubectl describe pod <p> | grep -A3 -E "Liveness|Last State"
# 앱을 멈춘 상태로 띄워 내부를 조사 (원본 Pod는 그대로)
kubectl debug <p> -it --copy-to=<p>-debug --container=app -- sh
```

| 종료 코드 | 의미 | 먼저 볼 곳 |
|---|---|---|
| 1, 2 등 | 앱이 오류로 종료 | 직전 로그, 설정·환경 변수 |
| 137 | SIGKILL (OOMKilled 또는 외부 kill) | Reason 필드, 메모리 지표 |
| 139 | 세그멘테이션 오류(SIGSEGV) | 네이티브 라이브러리, 아키텍처(amd64/arm64) 불일치 |
| 143 | SIGTERM으로 종료 | liveness 실패로 인한 재시작, 종료 처리 |
| 126 / 127 | 명령 실행 불가 / 명령 없음 | command·args, 이미지 내용 |

### 3) 노드 장애

| 증상 | 진단 | 원인 | 해결 | 재발 방지 |
|---|---|---|---|---|
| **NotReady** | `describe node` Conditions, `kubectl debug node/…`로 kubelet·런타임 로그 | kubelet 중지, 런타임 장애, 네트워크 단절, 인증서 만료 | cordon 후 원인 조치 또는 노드 교체, Pod는 기본 약 5분 후 재생성 | 노드 자동 복구(관리형), 노드 상태 알림 |
| **MemoryPressure** | Conditions, `top nodes`, 축출 이벤트 | limits 없는 Pod, 과도한 오버커밋 | 문제 Pod 제한·이전, 노드 추가 | 모든 Pod에 메모리 requests·limits, 쿼터 |
| **DiskPressure** | Conditions, 노드 디스크 지표 | 이미지 누적, 컨테이너 로그 과다, emptyDir 남용 | 이미지 정리(kubelet GC), 로그 순환 설정, 큰 emptyDir 정리 | 디스크 사용률 알림, ephemeral-storage limits |
| **PIDPressure** | Conditions | 프로세스 폭증(포크 폭탄, 좀비) | 문제 Pod 종료 | Pod PID 제한 설정 |

```bash
kubectl describe node <node> | sed -n '/Conditions/,/Addresses/p'
kubectl get pods -A -o wide --field-selector spec.nodeName=<node>
kubectl debug node/<node> -it --image=busybox:1.36 -- chroot /host sh -c 'df -h; journalctl -u kubelet --since "-15m" | tail -50'
```

> [!NOTE]
> `chroot /host`와 `journalctl`은 노드 OS에 해당 도구가 있을 때만 동작합니다. 관리형 노드 이미지는 도구 구성이 다를 수 있으니 클라우드 사업자의 노드 진단 방법도 함께 익혀 두세요.

### 4) 네트워크 장애

![네트워크 장애 점검 순서](/diagrams/network-troubleshooting.svg)
*그림 15-4. 바깥에서 안으로: Gateway·Ingress → Service → EndpointSlice → Pod → DNS·NetworkPolicy 순서로 끊어진 곳을 찾는다.*

| 증상 | 진단 명령 | 원인 | 해결 |
|---|---|---|---|
| **Service 엔드포인트 비어 있음** | `get endpointslices -l kubernetes.io/service-name=<svc>` | 셀렉터 불일치, 모든 Pod NotReady | 레이블·셀렉터 수정, readiness 원인 해결 |
| **연결 거부** | `exec toolbox -- wget -qO- -T 3 http://<podIP>:<port>` | targetPort와 컨테이너 포트 불일치, 앱이 127.0.0.1만 바인딩 | 포트 수정, 0.0.0.0 바인딩 |
| **이름 조회 실패** | `exec toolbox -- nslookup <svc>.<ns>.svc.cluster.local`, CoreDNS 로그 | CoreDNS Pod 장애·과부하, egress 정책이 53 포트 차단 | CoreDNS 확장·재시작, DNS egress 허용 |
| **시간 초과** | NetworkPolicy 목록, 정책별 셀렉터 | 기본 거부 정책 + 허용 누락 | 필요한 ingress/egress 허용 추가 |
| **502** | Gateway·Ingress 컨트롤러 로그 | 백엔드가 연결을 끊음, 프로토콜 불일치(HTTP/HTTPS) | 백엔드 수정, 백엔드 프로토콜 설정 |
| **503** | HTTPRoute 상태 조건, 엔드포인트 | 준비된 백엔드 없음, Route가 Service를 못 찾음(ResolvedRefs=False) | 엔드포인트 복구, Route의 Service 이름·포트 수정 |
| **504** | 컨트롤러·앱 지연 지표 | 백엔드 응답 지연, 타임아웃 설정 과소 | 느린 쿼리 해결, 타임아웃·용량 조정 |

```bash
kubectl get svc,endpointslices -n <ns> -l app=<app>
kubectl get pods -n <ns> -l app=<app> -o wide
kubectl get networkpolicy -n <ns>
kubectl -n kube-system get pods -l k8s-app=kube-dns
kubectl -n kube-system logs -l k8s-app=kube-dns --tail=50
kubectl describe httproute <route> -n <ns>      # Accepted / ResolvedRefs 조건
```

### 5) 스토리지 장애

| 증상 | 진단 | 원인 | 해결 | 재발 방지 |
|---|---|---|---|---|
| **PVC Pending** | `describe pvc` 이벤트 | StorageClass 없음·오타, 지원 안 되는 접근 모드, 프로비저너 장애, 쿼터 초과, (WaitForFirstConsumer라 Pod 대기 중) | StorageClass·모드 수정, CSI 드라이버 점검 | 기본 StorageClass 지정, PVC 쿼터 알림 |
| **Multi-Attach error** | `describe pod` 이벤트 | RWO 볼륨을 다른 노드의 Pod가 사용 중(이전 Pod가 다른 노드에서 종료 지연) | 이전 Pod 종료·노드 확인 후 분리 대기 | Deployment 대신 StatefulSet, Recreate 전략 |
| **볼륨 가득 참** | 앱 로그(No space left), kubelet 볼륨 지표 | 데이터 증가, 로그를 볼륨에 기록 | PVC 확장(allowVolumeExpansion), 정리 | 볼륨 사용률 알림 80% |

### 6) 배포 실패와 롤백

```bash
kubectl rollout status deploy/<d> -n <ns> --timeout=3m || kubectl rollout undo deploy/<d> -n <ns>
kubectl get rs -n <ns> -l app=<app>                  # 새·옛 ReplicaSet의 Ready 수 비교
kubectl describe deploy/<d> -n <ns> | grep -A5 Conditions   # ProgressDeadlineExceeded 여부
```

GitOps 환경에서는 설정 저장소에서 **git revert**하고 Argo CD로 동기화하는 것이 기본입니다. selfHeal이 켜진 상태에서 `rollout undo`를 하면 곧 Git 상태로 되돌아갑니다.

### 7) 인증서 만료

| 증상 | 진단 | 해결 | 재발 방지 |
|---|---|---|---|
| 외부 사용자 TLS 오류 | `kubectl get certificate -A`(cert-manager 사용 시), Secret의 인증서 만료일 | 인증서 갱신, 발급자(Issuer) 오류 수정 | 만료 30·14·7일 전 알림 |
| kubectl `x509: certificate has expired` | kubeconfig 클라이언트 인증서·클러스터 인증서 확인 | kubeadm 클러스터: `kubeadm certs check-expiration` → `kubeadm certs renew` 후 컨트롤 플레인 구성 요소 재시작 | 정기 업그레이드(갱신 포함), 만료 점검 루틴 |
| 웹훅 호출 실패 | API Server 로그, 웹훅 서비스 인증서 | 웹훅 인증서 갱신 | 웹훅 인증서 자동 갱신 구성 |

```bash
kubectl get secret <tls-secret> -n <ns> -o jsonpath='{.data.tls\.crt}' | base64 -d | openssl x509 -noout -enddate
```

### 8) 컨트롤 플레인 지연과 자원 고갈

| 증상 | 진단 | 원인 | 해결 |
|---|---|---|---|
| kubectl 응답이 느림, 타임아웃 | API Server 지연·요청 수 지표, `kubectl get --raw='/readyz?verbose'` | 과도한 LIST·watch(잘못 만든 컨트롤러·스크립트), etcd 디스크 지연 | 문제 클라이언트 식별·제한, etcd 디스크 성능 확보 |
| etcd 경고 | etcd 지표(fsync 지연, 리더 변경), DB 크기 | 느린 디스크, 큰 오브젝트·이벤트 폭증 | 디스크 교체, 조각 모음·압축(자체 구축 시), 이벤트 폭주 원인 제거 |
| `exceeded quota` 로 생성 거부 | `describe resourcequota -n <ns>` | 네임스페이스 쿼터 도달 | 불필요 리소스 정리, 쿼터 조정 요청 |
| 웹훅으로 모든 생성 실패 | API Server 오류 메시지의 webhook 이름 | 정책 엔진·웹훅 Pod 장애 + failurePolicy: Fail | 웹훅 복구, 임시로 해당 웹훅 범위 축소(절차에 따라) |

```bash
kubectl get --raw='/readyz?verbose' | tail -5
kubectl get --raw='/livez?verbose' | tail -5
kubectl describe resourcequota -n <ns>
kubectl get validatingwebhookconfigurations,mutatingwebhookconfigurations
```

### 9) 장애 중 커뮤니케이션 템플릿

```text
[장애 공지 #1] 14:12 KST · Sev2 · 진행 중
영향: 주문 API 오류율 약 18% (14:03부터), 결제는 정상
현재 조치: 14:05 배포(order 1.4.3) 롤백 진행 중
다음 업데이트: 14:30 또는 상황 변화 시
지휘(IC): 김OO · 조치: 이OO · 공지: 박OO
장애 채널: #inc-20261204-order
```

```text
[장애 공지 #3] 14:41 KST · Sev2 · 완화됨
영향: 14:03~14:24 주문 API 오류율 최대 18%, 이후 정상(오류율 0.1% 미만)
조치: order 1.4.2로 롤백 완료(14:24), 모니터링 강화 중
남은 작업: 실패 주문 재처리 확인, 원인 분석
포스트모템: 12/9(수)까지 공유 예정
```

### 10) 포스트모템 템플릿

```text
제목: 2026-12-04 주문 API 오류율 급증 (Sev2)
작성: / 검토: / 상태: 초안

1. 요약 (3줄): 무엇이, 얼마나, 왜, 어떻게 해결되었나
2. 영향: 기간, 영향 사용자·요청 수, 에러 버짓 소진량, 매출·고객 영향
3. 타임라인 (KST): 변경 → 발생 → 탐지(알림명) → 확인 → 완화 → 복구
4. 근본 원인: 기술적 원인 + 그것이 가능했던 구조적 원인
5. 잘된 점 / 아쉬운 점 / 운이 좋았던 점
6. 후속 조치: [조치] [담당] [기한] [우선순위] — 탐지·완화·예방 각각 최소 1개
7. 지표: MTTD / MTTA / MTTR
```

## 비유로 이해하기

장애 대처는 **응급실 진료 프로토콜**과 같습니다.

- **분류 트리 = 트리아지**. 환자(서비스)가 몇 명인지, 한 병동만 아픈지 전체가 아픈지, 방금 무슨 처치(배포)를 했는지부터 묻습니다.
- **Pod 상태 = 증상 이름**. "호흡 곤란"(CrashLoopBackOff)과 "의식 없음"(NotReady 노드)은 첫 검사가 다릅니다. 상태 이름을 보고 검사 순서를 정합니다.
- **종료 코드 = 바이탈 수치**. 137은 "산소 부족(메모리)", 1은 "본인 호소(앱 오류)"처럼 방향을 알려 줍니다.
- **네트워크 점검 순서 = 혈관 추적**. 입구(Gateway)부터 말단(Pod)까지 막힌 곳을 차례로 찾습니다.
- **롤백 = 직전 약 투여 중단**. 원인 규명 전이라도 가장 의심되는 처치를 멈춥니다.
- **포스트모템 = 사례 검토 회의**. 의사 개인을 탓하지 않고, 같은 실수가 다시 일어날 수 없게 절차를 바꿉니다.

## 실습

kind 클러스터에서 네트워크·스케줄링 장애 세 가지를 재현하고 점검 순서대로 고칩니다(Pod 상태 장애 네 가지는 11단계 실습 참고).

### 1단계: 장애 시나리오 배포

```yaml
# 실습 파일: labs/step15/incident-scenarios.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: incident-lab
---
# 시나리오 A: Service 셀렉터 오타 → 엔드포인트 비어 있음
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  namespace: incident-lab
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: app
          image: nginx:1.27
          ports:
            - name: http
              containerPort: 80
          resources:
            requests:
              cpu: 20m
              memory: 32Mi
---
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: incident-lab
spec:
  selector:
    app: apii                    # 오타: 아무 Pod도 선택되지 않는다
  ports:
    - name: http
      port: 80
      targetPort: http
---
# 시나리오 B: 존재하지 않는 노드 레이블 요구 → Pending
apiVersion: apps/v1
kind: Deployment
metadata:
  name: batch
  namespace: incident-lab
spec:
  replicas: 1
  selector:
    matchLabels:
      app: batch
  template:
    metadata:
      labels:
        app: batch
    spec:
      nodeSelector:
        pool: gpu                # 이 레이블을 가진 노드가 없다
      containers:
        - name: app
          image: busybox:1.36
          command: ["sleep", "3600"]
---
# 시나리오 C: 기본 거부 NetworkPolicy → 시간 초과 (CNI가 NetworkPolicy를 지원할 때)
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-all-ingress
  namespace: incident-lab
spec:
  podSelector: {}
  policyTypes: ["Ingress"]
---
# 진단용 도구 Pod
apiVersion: v1
kind: Pod
metadata:
  name: toolbox
  namespace: incident-lab
spec:
  containers:
    - name: tools
      image: busybox:1.36
      command: ["sleep", "3600"]
```

```bash
kubectl apply -f labs/step15/incident-scenarios.yaml
kubectl config set-context --current --namespace=incident-lab
kubectl get pods -o wide
```

### 2단계: 시나리오 A — 엔드포인트 비어 있음

```bash
kubectl exec toolbox -- wget -qO- -T 3 http://api || echo "접속 실패"
kubectl get endpointslices -l kubernetes.io/service-name=api
kubectl get svc api -o jsonpath='{.spec.selector}{"\n"}'
kubectl get pods --show-labels -l app=api
```

```text
NAME        ADDRESSTYPE   PORTS     ENDPOINTS   AGE
api-x7k2p   IPv4          <unset>   <unset>     2m
{"app":"apii"}
```

해결: 셀렉터를 고칩니다(실무에서는 매니페스트를 고쳐 Git으로 반영).

```bash
kubectl patch svc api --type merge -p '{"spec":{"selector":{"app":"api"}}}'
kubectl get endpointslices -l kubernetes.io/service-name=api
```

### 3단계: 시나리오 C — NetworkPolicy 차단

```bash
kubectl exec toolbox -- wget -qO- -T 3 http://api || echo "시간 초과"
kubectl get networkpolicy
kubectl describe networkpolicy deny-all-ingress
# 해결: 차단 정책 제거 또는 필요한 허용 정책 추가
kubectl delete networkpolicy deny-all-ingress
kubectl exec toolbox -- wget -qO- -T 3 http://api | head -4
```

> [!NOTE]
> CNI가 NetworkPolicy를 지원하지 않으면 시나리오 C에서 차단이 일어나지 않습니다. 이 경우 "정책이 있는데 적용되지 않는다"는 것 자체가 점검 포인트임을 기억하세요(9단계 참고).

### 4단계: 시나리오 B — Pending

```bash
kubectl describe pod -l app=batch | sed -n '/Events/,$p'
kubectl get nodes -L pool
```

```text
Warning  FailedScheduling  0/3 nodes are available: 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: }, 2 node(s) didn't match Pod's node affinity/selector.
```

해결: 노드 레이블이 의도된 것인지, 매니페스트가 잘못된 것인지 판단합니다. 실습에서는 nodeSelector를 제거합니다.

```bash
kubectl patch deploy batch --type json -p '[{"op":"remove","path":"/spec/template/spec/nodeSelector"}]'
kubectl rollout status deploy/batch
```

### 5단계: 포스트모템 초안 쓰기

시나리오 A를 실제 장애라고 가정하고, 위 템플릿으로 포스트모템을 작성해 보세요. 후속 조치 예: "Service 셀렉터와 Deployment 레이블 일치를 CI에서 검사", "엔드포인트 0개 Service 알림 추가".

### 6단계: 정리

```bash
kubectl config set-context --current --namespace=default
kubectl delete namespace incident-lab
```

## 자주 하는 실수

- **완화보다 원인 분석을 먼저**: 사용자가 아픈 동안 로그만 읽고 있으면 MTTR이 늘어납니다. 롤백·우회부터.
- **증거 없이 재시작**: Pod를 지우면 `--previous` 로그와 상태 정보가 사라집니다. 스냅숏 명령 결과를 먼저 채널에 남기세요.
- **여러 조치를 동시에**: 무엇이 효과가 있었는지 알 수 없고 새 장애를 만들 수 있습니다. 한 번에 하나, 결과 확인 후 다음.
- **증상 하나에 결론**: 503이라고 늘 앱 문제는 아닙니다. 엔드포인트·Route 상태·정책을 순서대로 확인하세요.
- **강제 삭제로 Terminating 해결**: finalizer·노드 상태를 확인하지 않은 강제 삭제는 데이터 손상으로 이어질 수 있습니다.
- **조치 후 Git 미반영**: `kubectl patch`로 고친 값이 다음 동기화 때 되돌아가 장애가 재발합니다.
- **포스트모템 후속 조치에 담당·기한 없음**: 같은 장애가 반복됩니다.

## 정리

- 첫 5분은 **영향 → 범위 → 최근 변경 → 완화 수단** 순서의 질문과 스냅숏 명령으로 시작합니다.
- **Pod 상태 이름과 종료 코드**가 진단의 출발점이며, `describe`의 Events와 `logs --previous`가 대부분의 답을 줍니다.
- 네트워크는 **Gateway → Service → EndpointSlice → Pod → DNS·NetworkPolicy** 순서로, 노드는 **Conditions와 kubelet 로그**로, 스토리지는 **PVC 이벤트와 접근 모드**로 확인합니다.
- 장애 중에는 **정해진 템플릿으로 주기적으로 공유**하고, 끝나면 **비난 없는 포스트모템과 담당·기한이 있는 후속 조치**로 마무리합니다. 탐지를 앞당기는 방법은 [모니터링 심화](/learn/monitoring-in-depth)에서 다룹니다.
