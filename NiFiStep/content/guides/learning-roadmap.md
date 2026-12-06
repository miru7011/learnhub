---
slug: learning-roadmap
title: "학습 로드맵"
description: "NiFiStep 13개 강의의 흐름, 역할별 추천 경로, 6주 학습 계획과 강의별 완료 기준"
order: 1
---

## 전체 흐름

```text
시작하기     0 실습 환경 → 1 NiFi가 데이터를 옮기는 방식 → 2 설치와 로그인
화면과 데이터 3 캔버스와 Processor 설정 → 4 속성과 Expression Language → 5 DB 연결 → 6 레코드와 스키마
실전 ETL     7 실습 A: DB → DB → 8 실습 B: CSV → DB → 9 실습 C: API → DB
운영         10 실패 처리·재시도·Provenance → 11 파라미터와 버전 관리·배포 → 12 보안·모니터링·튜닝·클러스터·백업
```

| 트랙 | 강의 | 이 트랙을 마치면 |
|---|---|---|
| 시작하기 | [0](/learn/setup) · [1](/learn/overview) · [2](/learn/install) | NiFi를 띄우고 로그인하며, FlowFile·Processor·Connection·저장소의 관계를 설명할 수 있다 |
| 화면과 데이터 | [3](/learn/web-ui) · [4](/learn/attributes-and-el) · [5](/learn/database) · [6](/learn/records) | Processor를 설정·연결하고, EL로 속성을 다루며, DB 연결 풀과 Record Reader/Writer를 만들 수 있다 |
| 실전 ETL | [7](/learn/db-to-db) · [8](/learn/file-to-db) · [9](/learn/api-to-db) | DB·파일·API 세 원본에서 PostgreSQL로 중복 없이 적재하고 psql로 검증할 수 있다 |
| 운영 | [10](/learn/error-handling) · [11](/learn/parameters-and-versioning) · [12](/learn/operations) | 실패를 설계하고, 흐름을 환경별로 배포하며, 보안·관측·튜닝·백업을 계획할 수 있다 |

## 역할별 추천 경로

| 역할 | 필수 강의 | 집중할 내용 |
|---|---|---|
| 데이터 엔지니어(흐름 개발) | 0~11 전체, 12는 3)·5) | 레코드 처리, 증분 적재, UPSERT, Jolt, 오류 처리, Parameter Context |
| 운영·플랫폼 엔지니어 | 0~3, 10~12, 7(흐름 이해용) | 설치·TLS·인증, 모니터링·알림, 튜닝, 클러스터, 백업·업그레이드 |
| 분석가·DB 담당(흐름 사용) | 0, 1, 3, 5, 7, 8 | 흐름이 무엇을 하는지 읽기, 적재 결과 검증 SQL, dead-letter 확인 |
| 1.x 사용자(2.x 전환) | 1, 2, 3, 11, 12 | 2.x 화면, Template·Variable Registry 제거와 대체, Prometheus 경로 변화, Java 21 |

## 6주 학습 계획(예시)

| 주차 | 강의 | 목표 산출물 |
|---|---|---|
| 1주 | 0~2 | Docker 실습 환경 기동, 로그인, 직접 설치 1회, 첫 흐름(GenerateFlowFile → LogAttribute) |
| 2주 | 3~4 | Processor 설정 다섯 탭 설명, RouteOnAttribute·UpdateAttribute로 속성 기반 분기 |
| 3주 | 5~6 | DBCPConnectionPool Enable, ExecuteSQL 조회, CSV → JSON 변환과 QueryRecord |
| 4주 | 7~8 | src.orders → dw.orders 증분 적재(52행, 중복 0), CSV 17행 적재 + 오류 3행 분리 |
| 5주 | 9~10 | API 3쪽 → 상품 10개 UPSERT, dead-letter 그룹, Provenance Replay |
| 6주 | 11~12 | Parameter Context·Registry 버전 관리, REST·Prometheus 모니터링, 백업·복구 훈련 |

하루 1~2시간 기준입니다. 실습 결과(행 수, 스크린샷, 내려받은 Flow Definition)를 주차별로 남겨 두면 복습과 팀 공유에 좋습니다.

## 강의별 완료 기준

| 강의 | 스스로 확인할 것 |
|---|---|
| 0 실습 환경 | `docker compose ps`에서 nifi·postgres·mockapi가 모두 running |
| 1 개요 | FlowFile의 속성과 내용, 세 저장소의 역할을 말로 설명 |
| 2 설치 | 직접 설치한 NiFi에 로그인하고 비밀번호를 바꿔 봄 |
| 3 화면 | 관계를 연결·terminate하고 Run Once·List Queue를 써 봄 |
| 4 속성과 EL | `${filename:substringBefore('.')}` 같은 식을 UpdateAttribute에 적용 |
| 5 DB 연결 | DBCPConnectionPool Enabled, 조회 결과 FlowFile 확인 |
| 6 레코드 | CSVReader + JsonRecordSetWriter로 변환, QueryRecord 관계 2개 |
| 7 DB → DB | 재실행·Clear State 후에도 dw.orders 중복 0 |
| 8 CSV → DB | 파일별 행 수 8·6·3, `dw.etl_errors` 3행, 같은 파일 재투입 시 기본키로 차단 |
| 9 API → DB | 상품 10개, uncategorized 2개, 404·연결 실패 관계 확인 |
| 10 실패 처리 | DB 중지 → 재시도 → 복구 확인, 제약 위반 → dead-letter, Replay로 수정 반영 |
| 11 버전 관리 | Commit·Show local changes·Revert·Change version 모두 실행 |
| 12 운영 | REST로 상태 조회, Prometheus 대상 UP, 백업·복구 후 상태(State) 유지 확인 |

## 막혔을 때

- 용어가 낯설면 [용어집](/guides/glossary), 함수 문법은 [Expression Language 레퍼런스](/guides/expression-language), 속성 이름은 [Processor 치트시트](/guides/processor-cheatsheet)를 먼저 찾아보세요.
- 자주 막히는 지점은 [자주 묻는 질문](/guides/faq)에 모았습니다.
- 각 강의 끝의 "자주 하는 실수" 표는 실제 오류 문구로 찾을 수 있게 썼습니다. 브라우저 찾기(Ctrl+F)로 bulletin 문장 일부를 검색해 보세요.

## 강좌 다음 단계

| 주제 | 이유 | 시작점 |
|---|---|---|
| CDC(변경 데이터 캡처) | 삭제까지 실시간 반영 | DB 로그 기반 CDC 도구와 NiFi 연계 |
| Kafka 연계 | 실시간 스트림의 버퍼·분배 | ConsumeKafka·PublishKafka와 레코드 처리 |
| Kubernetes 배포 | 2.x의 Kubernetes 기반 클러스터 조정 | 리더 선출·상태 저장 설정, 운영자(Operator) 도구 |
| Python Processor | 사내 Python 로직 재사용 | 2.x Python 개발자 가이드 |
| 흐름 테스트 자동화 | 배포 전 회귀 검증 | stage 환경 + REST API로 시작·검증 스크립트 |

> [!NOTE]
> Apache 재단이 운영하는 공식 NiFi 자격증은 없습니다. 학습 성과는 이 강좌의 실습 산출물(흐름 버전, 검증 SQL, 운영 점검표)로 보여 주는 것이 가장 확실합니다.
