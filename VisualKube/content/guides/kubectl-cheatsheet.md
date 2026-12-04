---
slug: kubectl-cheatsheet
title: "kubectl 치트시트"
description: "강좌 전체에서 쓰는 kubectl 명령을 상황별로 모은 빠른 참조표"
order: 1
---

## 시작 전에

```bash
# 자동 완성과 짧은 별칭 (bash 기준, zsh는 completion zsh)
source <(kubectl completion bash)
alias k=kubectl
complete -o default -F __start_kubectl k

# 명령 도움말과 필드 설명
kubectl <명령> --help
kubectl explain deployment.spec.strategy --recursive
```

> [!TIP]
> `kubectl explain`은 오프라인 API 문서입니다. YAML 필드 이름이 기억나지 않을 때 가장 빠른 방법입니다.

## 컨텍스트와 네임스페이스

| 목적 | 명령 |
|---|---|
| 현재 컨텍스트 | `kubectl config current-context` |
| 컨텍스트 목록 | `kubectl config get-contexts` |
| 컨텍스트 전환 | `kubectl config use-context <이름>` |
| 기본 네임스페이스 변경 | `kubectl config set-context --current --namespace=<ns>` |
| 모든 네임스페이스 대상 | `-A` 또는 `--all-namespaces` |

## 조회

```bash
kubectl get pods                         # 기본 네임스페이스의 Pod
kubectl get pods -o wide                 # IP, 노드까지
kubectl get pods -l app=web              # 레이블 셀렉터
kubectl get pods --show-labels
kubectl get pods --field-selector=status.phase=Pending
kubectl get deploy,rs,svc,pods           # 여러 종류 한 번에
kubectl get pod <p> -o yaml              # 전체 정의(spec + status)
kubectl get pod <p> -o jsonpath='{.status.podIP}{"\n"}'
kubectl get pods -o custom-columns=NAME:.metadata.name,NODE:.spec.nodeName
kubectl get pods -w                      # 변화 실시간 관찰
kubectl api-resources                    # 리소스 종류·약어·API 그룹
```

## 생성·수정·삭제

```bash
kubectl apply -f file.yaml               # 선언적 적용 (권장)
kubectl apply -f dir/                    # 디렉터리 전체
kubectl apply -k overlays/prod           # Kustomize
kubectl diff -f file.yaml                # 적용 전 차이 미리 보기
kubectl delete -f file.yaml
kubectl create deployment web --image=nginx:1.27 --dry-run=client -o yaml > web.yaml   # YAML 초안 생성
kubectl label pod <p> tier=frontend --overwrite
kubectl annotate deploy web kubernetes.io/change-cause="설명" --overwrite
kubectl patch deploy web --type merge -p '{"spec":{"replicas":3}}'
```

## 배포와 롤아웃

```bash
kubectl scale deploy/web --replicas=5
kubectl set image deploy/web nginx=nginx:1.27
kubectl set resources deploy/web -c nginx --requests=cpu=100m,memory=128Mi
kubectl set env deploy/web LOG_LEVEL=debug
kubectl rollout status deploy/web
kubectl rollout history deploy/web
kubectl rollout undo deploy/web [--to-revision=2]
kubectl rollout restart deploy/web
kubectl rollout pause|resume deploy/web
kubectl autoscale deploy/web --min=2 --max=6 --cpu-percent=50
```

## 진단과 디버깅

```bash
kubectl describe pod <p>                 # 이벤트, Last State, 조건
kubectl logs <p> [-c 컨테이너] [-f] [--tail=100] [--since=10m]
kubectl logs <p> --previous              # 직전 컨테이너 (CrashLoopBackOff)
kubectl logs -l app=web --all-containers --prefix
kubectl get events --sort-by=.lastTimestamp
kubectl events --for pod/<p>
kubectl top nodes; kubectl top pods --containers
kubectl exec -it <p> -- sh
kubectl debug -it <p> --image=busybox:1.36 --target=<컨테이너>
kubectl debug node/<node> -it --image=busybox:1.36
kubectl port-forward svc/web 8080:80
kubectl run tmp --rm -it --image=busybox:1.36 --restart=Never -- sh
```

## 권한 확인

```bash
kubectl auth can-i create deployments -n team-a
kubectl auth can-i --list -n team-a --as=system:serviceaccount:team-a:dev-viewer
kubectl create token <serviceaccount> -n <ns> --duration=10m
```

## 노드 유지보수

```bash
kubectl cordon <node>                    # 신규 배치 중지
kubectl drain <node> --ignore-daemonsets --delete-emptydir-data
kubectl uncordon <node>
kubectl taint nodes <node> key=value:NoSchedule
kubectl taint nodes <node> key=value:NoSchedule-   # 제거
```

## 상태별 첫 명령

```text
Pending              → kubectl describe pod <p>   (Events: FailedScheduling)
ImagePullBackOff     → kubectl describe pod <p>   (Events: Failed to pull image)
CrashLoopBackOff     → kubectl logs <p> --previous
OOMKilled            → kubectl describe pod <p>   (Last State: OOMKilled, Exit Code 137)
0/1 Ready            → kubectl describe pod <p>   (Readiness probe failed)
CreateContainerConfigError → 참조한 ConfigMap/Secret 이름·키 확인
```
