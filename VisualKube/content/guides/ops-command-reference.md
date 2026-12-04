---
slug: ops-command-reference
title: "상황별 운영 명령 레퍼런스"
description: "운영 현장에서 상황별로 바로 찾아 쓰는 kubectl·helm·도구 명령 100선"
order: 6
---

자세한 사용 시점과 주의점은 [운영 현장의 kubectl 실전](/learn/ops-kubectl), 증상별 조합은 [장애 대처 요령](/learn/incident-response)을 참고하세요. `<ns>`, `<pod>` 같은 꺾쇠 표기는 실제 값으로 바꿉니다.

> [!WARNING]
> 변경 명령(⚠ 표시)은 실행 전에 `kubectl config current-context`와 네임스페이스를 확인하고, 가능하면 `kubectl diff` 또는 `--dry-run=server`로 먼저 확인하세요. GitOps로 관리되는 리소스는 Git에서 변경하는 것이 원칙입니다.

## 컨텍스트와 접속

| 상황 | 명령 | 설명 |
|---|---|---|
| 지금 어느 클러스터인지 확인 | `kubectl config current-context` | 모든 작업의 첫 명령 |
| 컨텍스트 목록 | `kubectl config get-contexts` | `*`가 현재 컨텍스트 |
| 클러스터 전환 | `kubectl config use-context <ctx>` | 운영 컨텍스트는 이름으로 구분 |
| 기본 네임스페이스 변경 | `kubectl config set-context --current --namespace=<ns>` | 작업 후 되돌리기 |
| 현재 설정만 보기 | `kubectl config view --minify` | 인증 정보는 가려짐 |
| 다른 kubeconfig 파일 사용 | `KUBECONFIG=~/.kube/prod.yaml kubectl get nodes` | 파일 분리로 실수 방지 |
| 내가 누구로 인증되었나 | `kubectl auth whoami` | 사용자·그룹 확인 |
| API Server 상태 | `kubectl get --raw='/readyz?verbose'` | 구성 요소별 준비 상태 |
| 클러스터 기본 정보 | `kubectl cluster-info` | API Server·CoreDNS 주소 |
| 클라이언트·서버 버전 | `kubectl version` | 스큐 ±1 마이너 확인 |

## 조회

| 상황 | 명령 | 설명 |
|---|---|---|
| Pod 목록과 배치 노드 | `kubectl get pods -o wide -n <ns>` | IP·노드·재시작 |
| 전체 비정상 Pod | `kubectl get pods -A --field-selector=status.phase!=Running,status.phase!=Succeeded` | 장애 스냅숏 |
| 레이블로 필터 | `kubectl get pods -l app=<app>,version=<v>` | 범위 좁히기 |
| 레이블 함께 보기 | `kubectl get pods --show-labels` | 셀렉터 점검 |
| 레이블을 열로 표시 | `kubectl get nodes -L topology.kubernetes.io/zone` | AZ 분포 |
| 재시작 많은 순 정렬 | `kubectl get pods --sort-by=.status.containerStatuses[0].restartCount` | 문제 Pod 찾기 |
| 최근 생성 순 정렬 | `kubectl get pods --sort-by=.metadata.creationTimestamp` | 방금 바뀐 것 |
| 원하는 열만 | `kubectl get pods -o custom-columns=NAME:.metadata.name,NODE:.spec.nodeName` | 보고서용 |
| 특정 필드 추출 | `kubectl get pod <pod> -o jsonpath='{.status.podIP}'` | 스크립트용 |
| 전체 정의 | `kubectl get deploy <d> -o yaml` | spec + status |
| 변화 관찰 | `kubectl get pods -w` | 실시간 |
| 여러 종류 한 번에 | `kubectl get deploy,rs,svc,pods -l app=<app>` | 소유 관계 확인 |
| 이미지 목록 | `kubectl get pods -o jsonpath='{..image}' \| tr ' ' '\n' \| sort -u` | 버전 점검 |
| 리소스 종류·약어 | `kubectl api-resources` | API 그룹 확인 |
| 필드 문서 | `kubectl explain deploy.spec.strategy` | 오프라인 문서 |

## 상세·이벤트·로그

| 상황 | 명령 | 설명 |
|---|---|---|
| Pod 상태 이유 | `kubectl describe pod <pod> -n <ns>` | Events·Last State |
| 네임스페이스 최근 이벤트 | `kubectl get events -n <ns> --sort-by=.lastTimestamp` | 시간순 |
| 클러스터 경고 이벤트 | `kubectl get events -A --field-selector type=Warning` | 장애 스냅숏 |
| 특정 오브젝트 이벤트 | `kubectl events -n <ns> --for pod/<pod>` | 범위 지정 |
| 로그 보기 | `kubectl logs <pod> -c <container>` | 컨테이너 지정 |
| 직전 컨테이너 로그 | `kubectl logs <pod> --previous` | CrashLoopBackOff |
| 최근 10분 로그 | `kubectl logs deploy/<d> --since=10m` | 범위 제한 |
| 실시간 로그 | `kubectl logs -f <pod> --timestamps` | 따라가기 |
| 여러 Pod 로그 | `kubectl logs -l app=<app> --all-containers --prefix --tail=50` | 접두사로 구분 |
| 여러 Pod 로그(도구) | `stern <app> -n <ns>` | 색상 구분·자동 추적 |
| 종료 사유 추출 | `kubectl get pod <pod> -o jsonpath='{.status.containerStatuses[*].lastState.terminated.reason}'` | OOMKilled 확인 |

## 실행·접속·디버그

| 상황 | 명령 | 설명 |
|---|---|---|
| 컨테이너 셸 | `kubectl exec -it <pod> -c <container> -- sh` | 감사 로그에 남음 |
| 명령 한 번 실행 | `kubectl exec <pod> -- cat /etc/resolv.conf` | DNS 설정 확인 |
| 내부 서비스 임시 접속 | `kubectl port-forward svc/<svc> 8080:80 -n <ns>` | 관리 UI·DB |
| 파일 복사 | `kubectl cp <ns>/<pod>:/tmp/dump ./dump -c <container>` | 컨테이너에 tar 필요 |
| 임시 디버그 컨테이너 | `kubectl debug -it <pod> --image=busybox:1.36 --target=<container>` | distroless 조사 |
| Pod 복제 디버그 | `kubectl debug <pod> -it --copy-to=<pod>-debug --container=<c> -- sh` | 조사 후 삭제 |
| 노드 디버그 | `kubectl debug node/<node> -it --image=busybox:1.36` | /host에 노드 파일시스템 |
| 임시 클라이언트 Pod | `kubectl run tmp --rm -it --image=busybox:1.36 --restart=Never -- sh` | 네트워크 테스트 |
| DNS 확인 | `kubectl exec <tool> -- nslookup <svc>.<ns>.svc.cluster.local` | CoreDNS 점검 |
| Service 응답 확인 | `kubectl exec <tool> -- wget -qO- -T 3 http://<svc>.<ns>` | 연결 점검 |

## 배포 운영

| 상황 | 명령 | 설명 |
|---|---|---|
| 적용 전 차이 | `kubectl diff -f <file>` | 변경 미리 보기 |
| 서버 검증만 | `kubectl apply -f <file> --dry-run=server` | 정책·어드미션 포함 |
| ⚠ 적용 | `kubectl apply -f <file>` | 선언적 적용 |
| ⚠ Kustomize 적용 | `kubectl apply -k overlays/<env>` | 환경별 overlay |
| 렌더링 결과 보기 | `kubectl kustomize overlays/<env>` | 적용 없음 |
| 롤아웃 진행 확인 | `kubectl rollout status deploy/<d> --timeout=5m` | 완료 대기 |
| 리비전 이력 | `kubectl rollout history deploy/<d>` | change-cause 확인 |
| 특정 리비전 내용 | `kubectl rollout history deploy/<d> --revision=<n>` | 템플릿 비교 |
| ⚠ 직전으로 롤백 | `kubectl rollout undo deploy/<d>` | GitOps면 git revert |
| ⚠ 특정 리비전으로 | `kubectl rollout undo deploy/<d> --to-revision=<n>` | |
| ⚠ 롤링 재시작 | `kubectl rollout restart deploy/<d>` | 설정 재로딩 |
| ⚠ 롤아웃 일시 정지·재개 | `kubectl rollout pause deploy/<d>` / `resume` | 변경 묶기 |
| ⚠ 이미지 변경 | `kubectl set image deploy/<d> <c>=<image>:<tag>` | 긴급 시 |
| ⚠ 환경 변수 변경 | `kubectl set env deploy/<d> KEY=value` | 롤링 재시작 발생 |
| ⚠ 자원 변경 | `kubectl set resources deploy/<d> -c <c> --requests=cpu=200m` | 라이트사이징 |
| ⚠ 수동 확장 | `kubectl scale deploy/<d> --replicas=<n>` | HPA가 덮어쓸 수 있음 |
| ⚠ HPA 생성 | `kubectl autoscale deploy/<d> --min=2 --max=10 --cpu-percent=60` | 실무는 YAML |
| HPA 상태 | `kubectl get hpa -A` / `kubectl describe hpa <h>` | 현재·목표 지표 |
| 변경 사유 기록 | `kubectl annotate deploy/<d> kubernetes.io/change-cause="<사유>" --overwrite` | history에 표시 |

## 노드 운영

| 상황 | 명령 | 설명 |
|---|---|---|
| 노드 상태 | `kubectl get nodes -o wide` | Ready·버전·IP |
| 노드 조건 | `kubectl describe node <node>` | Pressure·Allocated |
| 노드의 Pod | `kubectl get pods -A --field-selector spec.nodeName=<node>` | 영향 범위 |
| ⚠ 신규 배치 중지 | `kubectl cordon <node>` | |
| ⚠ Pod 축출 | `kubectl drain <node> --ignore-daemonsets --delete-emptydir-data` | PDB 준수 |
| ⚠ 배치 재개 | `kubectl uncordon <node>` | |
| ⚠ taint 추가 | `kubectl taint nodes <node> key=value:NoSchedule` | 전용 노드 |
| ⚠ taint 제거 | `kubectl taint nodes <node> key=value:NoSchedule-` | 끝에 `-` |
| ⚠ 노드 레이블 | `kubectl label nodes <node> pool=<name> --overwrite` | 셀렉터용 |
| 노드 자원 사용 | `kubectl top nodes` | metrics-server |
| Pod 자원 사용 | `kubectl top pods -n <ns> --containers --sort-by=memory` | 컨테이너별 |
| PDB 상태 | `kubectl get pdb -A` | ALLOWED DISRUPTIONS |

## 네트워크·스토리지

| 상황 | 명령 | 설명 |
|---|---|---|
| Service와 엔드포인트 | `kubectl get svc,endpointslices -n <ns>` | 비어 있으면 셀렉터·readiness |
| Service 셀렉터 | `kubectl get svc <svc> -o jsonpath='{.spec.selector}'` | 레이블 비교 |
| NetworkPolicy 목록 | `kubectl get networkpolicy -n <ns>` | 차단 원인 |
| CoreDNS 상태 | `kubectl -n kube-system get pods -l k8s-app=kube-dns` | DNS 장애 |
| CoreDNS 로그 | `kubectl -n kube-system logs -l k8s-app=kube-dns --tail=50` | |
| Gateway 상태 | `kubectl get gateway -A` / `kubectl describe httproute <r>` | Programmed·Accepted |
| PVC 상태 | `kubectl get pvc -A` | Pending·Bound |
| PVC 이벤트 | `kubectl describe pvc <pvc>` | 프로비저닝 실패 이유 |
| PV와 회수 정책 | `kubectl get pv` | Delete·Retain |
| StorageClass | `kubectl get storageclass` | 기본값·바인딩 모드 |

## 권한·보안

| 상황 | 명령 | 설명 |
|---|---|---|
| 내 권한 확인 | `kubectl auth can-i <verb> <resource> -n <ns>` | yes/no |
| 내 권한 전체 | `kubectl auth can-i --list -n <ns>` | |
| 다른 주체 권한 점검 | `kubectl auth can-i get secrets --as=system:serviceaccount:<ns>:<sa> -n <ns>` | 가장 권한 필요 |
| 역할 바인딩 찾기 | `kubectl get rolebindings,clusterrolebindings -A -o wide` | 주체 확인 |
| ⚠ 짧은 수명 토큰 | `kubectl create token <sa> -n <ns> --duration=10m` | 외부 연동 |
| 네임스페이스 PSA 레이블 | `kubectl get ns <ns> --show-labels` | enforce 수준 |
| 쿼터 사용량 | `kubectl describe resourcequota -n <ns>` | exceeded quota |
| 웹훅 목록 | `kubectl get validatingwebhookconfigurations` | 생성 거부 원인 |
| TLS 인증서 만료일 | `kubectl get secret <s> -o jsonpath='{.data.tls\.crt}' \| base64 -d \| openssl x509 -noout -enddate` | 만료 점검 |

## 정리·삭제

| 상황 | 명령 | 설명 |
|---|---|---|
| ⚠ Pod 재생성 | `kubectl delete pod <pod>` | 컨트롤러가 새로 만듦 |
| ⚠ 매니페스트 기준 삭제 | `kubectl delete -f <file>` | 범위 명확 |
| finalizer 확인 | `kubectl get <kind> <name> -o jsonpath='{.metadata.finalizers}'` | Terminating 고착 |
| ⚠ 강제 삭제(최후 수단) | `kubectl delete pod <pod> --grace-period=0 --force` | 노드 사망 확인 후에만 |
| 완료된 Job 정리 | `kubectl delete jobs -n <ns> --field-selector status.successful=1` | 범위 확인 후 |

## Helm·GitOps

| 상황 | 명령 | 설명 |
|---|---|---|
| 릴리스 목록 | `helm list -A` | 버전·상태 |
| 릴리스 이력 | `helm history <release> -n <ns>` | 리비전 |
| 적용될 매니페스트 | `helm template <release> <chart> -f values.yaml` | 렌더링만 |
| 실제 적용된 값 | `helm get values <release> -n <ns>` | 사용자 지정 값 |
| ⚠ 업그레이드 | `helm upgrade --install <release> <chart> -n <ns> -f values.yaml` | |
| ⚠ 롤백 | `helm rollback <release> <rev> -n <ns>` | |
| Argo CD 앱 상태 | `kubectl get applications -n argocd` | Synced·Healthy |
