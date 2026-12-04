---
slug: learning-roadmap
title: "학습 로드맵과 자격증 연계"
description: "역할별 학습 경로와 CKA·CKAD·CKS 준비에 강좌 단계를 연결하는 방법"
order: 4
---

## 전체 흐름

```text
기초       0 실습 환경 → 1 서버와 VM → 2 컨테이너 → 3 쿠버네티스란 무엇인가·좋은 점
핵심       4 클러스터 구조 → 5 핵심 오브젝트 → 6 오토스케일링·무중단 배포
응용       7 설정·시크릿 → 8 스토리지 → 9 보안
운영 도구  10 Helm·Kustomize·GitOps → 11 관측 가능성·장애 대응
실무 운영  12 운영 아키텍처 → 13 Day-2 운영 → 14 운영 현장의 kubectl → 15 장애 대처 요령 → 16 모니터링 심화
```

## 역할별 추천 경로

| 역할 | 필수 단계 | 집중할 내용 |
|---|---|---|
| 백엔드·프런트엔드 개발자 | 0~7, 10, 11 | Dockerfile, Deployment·Service, 프로브, ConfigMap·Secret, Helm/Kustomize, 로그 분석 |
| DevOps·플랫폼 엔지니어 | 전체 | 클러스터 구조, RBAC·NetworkPolicy, GitOps, 관측성, 업그레이드·DR |
| SRE·운영 담당 | 3, 4, 6, 9, 11~16 | SLO·알림, 장애 대응 런북, 용량·비용, 백업·업그레이드, kubectl 실전, 장애 진단, PromQL·알림 규칙 |
| 보안 담당 | 2, 7, 9, 13 | 컨테이너 격리, Secret 관리, Pod Security, 정책 엔진, 감사 로그 |

## 주차별 학습 계획(8주 예시)

| 주차 | 단계 | 목표 산출물 |
|---|---|---|
| 1주 | 0~3 | kind 클러스터, 직접 만든 이미지로 Pod 실행, Deployment 자가 치유 확인 |
| 2주 | 4~5 | 이벤트로 요청 흐름 설명, Deployment + Service 구성 |
| 3주 | 6 | HPA 동작 확인, 롤링 업데이트·롤백, Gateway API 구성 |
| 4주 | 7~8 | ConfigMap·Secret 주입, StatefulSet + PVC |
| 5주 | 9 | 팀 네임스페이스 패키지(Quota, RBAC, NetworkPolicy, PSA) |
| 6주 | 10 | Helm 차트와 Kustomize overlay, Argo CD 동기화 |
| 7주 | 11 | 장애 4종 재현·해결, Prometheus 쿼리 작성 |
| 8주 | 12~16 | 가상 서비스 운영 설계서, 런북 3개, 운영 체크리스트, 장애 시나리오 재현, 알림 규칙 |

## 자격증 연계

CNCF와 Linux Foundation이 주관하는 쿠버네티스 자격증은 **실제 터미널에서 문제를 푸는 실기 시험**입니다. 출제 범위(커리큘럼)와 비중은 주기적으로 개정되므로, 응시 전에 반드시 공식 페이지의 최신 커리큘럼을 확인하세요.

### CKAD (Certified Kubernetes Application Developer)
애플리케이션 개발자 관점. 워크로드 설계·배포, 설정, 관측, 서비스·네트워킹 중심.

| 시험 영역(요약) | 강좌 단계 |
|---|---|
| 애플리케이션 설계와 빌드(이미지, 멀티 컨테이너 Pod, Job) | 2, 5 |
| 애플리케이션 배포(Deployment 전략, Helm, Kustomize) | 6, 10 |
| 관측과 유지보수(프로브, 로그, 디버깅, API 지원 중단 대응) | 6, 11 |
| 환경·설정·보안(ConfigMap, Secret, ServiceAccount, SecurityContext, 자원 한도) | 7, 9 |
| 서비스와 네트워킹(Service, Ingress, NetworkPolicy) | 5, 6, 9 |

### CKA (Certified Kubernetes Administrator)
클러스터 관리자 관점. 클러스터 구성·업그레이드, 스토리지, 네트워킹, 문제 해결 중심.

| 시험 영역(요약) | 강좌 단계 |
|---|---|
| 클러스터 아키텍처·설치·구성(RBAC, kubeadm, 업그레이드, etcd 백업) | 4, 9, 13 |
| 워크로드와 스케줄링(Deployment, 설정, 오토스케일링, 스케줄링 제약) | 5, 6, 7, 12 |
| 서비스와 네트워킹(Service, Gateway API·Ingress, NetworkPolicy, CoreDNS) | 5, 6, 9 |
| 스토리지(StorageClass, PV/PVC, 접근 모드) | 8 |
| 문제 해결(노드·Pod·네트워크 장애, 로그, 이벤트) | 11, 13, 14, 15 |

### CKS (Certified Kubernetes Security Specialist)
보안 전문. 일반적으로 유효한 CKA 자격을 먼저 요구합니다. 클러스터 하드닝, 공급망 보안(이미지 스캔·서명), 런타임 보안, 감사 로그를 다룹니다. 강좌의 9·13단계가 출발점입니다.

### 입문 자격증
KCNA(Kubernetes and Cloud Native Associate)는 객관식 시험으로 클라우드 네이티브 개념 전반을 다룹니다. 0~5단계(특히 3단계의 쿠버네티스 정의·원하는 상태·도입 이점과 한계)와 용어집으로 준비할 수 있습니다.

## 시험 대비 팁

> [!TIP]
> 실기 시험은 속도가 관건입니다. `kubectl create ... --dry-run=client -o yaml`로 YAML 초안을 만들고, `kubectl explain`으로 필드를 찾는 연습을 하세요. 강좌 실습을 문서 없이 다시 해 보는 것이 가장 좋은 모의고사입니다.

- 컨텍스트 전환 문제를 놓치지 않도록 문제마다 `kubectl config use-context`를 확인합니다.
- 별칭(`alias k=kubectl`)과 자동 완성을 시험 시작 직후 설정합니다.
- 공식 문서(kubernetes.io/docs) 검색 위치를 미리 익혀 둡니다. 시험 중 허용되는 참고 범위는 응시 안내를 확인하세요.
