---
slug: processor-cheatsheet
title: "Processor·Controller Service 치트시트"
description: "용도별(수집·변환·라우팅·적재·유틸리티) Processor, Controller Service, Reporting Task·Parameter Provider·Registry Client를 핵심 속성과 관계로 정리"
order: 5
---

NiFi 2.x 표준 배포판 기준으로 강좌에서 쓰거나 실무에서 자주 만나는 구성 요소를 용도별로 묶었습니다. 정확한 속성 목록은 NiFi 화면에서 구성 요소를 우클릭 → **View Documentation**, 또는 nifi.apache.org의 Components 문서에서 버전에 맞춰 확인하세요.

> [!TIP]
> 같은 일을 하는 Processor가 여러 개면 **이름에 Record가 붙은 쪽**(QueryDatabaseTableRecord, ExecuteSQLRecord, PutDatabaseRecord 등)을 먼저 고려하세요. FlowFile 하나에 여러 행을 담아 처리하므로 효율이 좋습니다.

## 수집 (데이터 가져오기)

| Processor | 용도 | 핵심 속성 | 관계 | 강의 |
|---|---|---|---|---|
| QueryDatabaseTableRecord | 표 증분 조회 | Table Name, Maximum-value Columns, Fetch Size, Max Rows Per FlowFile, Record Writer | success | 7 |
| GenerateTableFetch | 페이지 단위 SELECT 문 생성 | Table Name, Partition Size, Maximum-value Columns | success, failure | 7 |
| ExecuteSQLRecord | SQL 실행 결과를 레코드로 | SQL Query(비우면 내용 실행), Record Writer, Max Rows Per FlowFile | success, failure | 7 |
| ExecuteSQL | SQL 결과를 Avro로(레코드 아님) | SQL Query | success, failure | 5 |
| ListFile + FetchFile | 폴더의 파일 목록 + 내용 읽기 | Input Directory, File Filter, Minimum File Age / File to Fetch, Completion Strategy | success / success, not.found, permission.denied, failure | 8 |
| GetFile | 폴더에서 바로 읽기(상태 없음) | Input Directory, File Filter, Keep Source File | success | 8 |
| ListSFTP + FetchSFTP | SFTP 서버 파일 | Hostname, Remote Path, 인증 | success 등 | — |
| ListS3 + FetchS3Object | S3 객체 | Bucket, Region, AWS Credentials Provider 서비스 | success 등 | — |
| InvokeHTTP | HTTP 호출 | HTTP Method, HTTP URL, Connection/Socket Read Timeout | Response, Original, Retry, No Retry, Failure | 9 |
| ListenHTTP | HTTP로 데이터 받기(서버) | Listening Port, Base Path | success | — |
| ConsumeKafka | Kafka 토픽 소비 | Kafka Connection Service, Topics, Group ID, Record Reader/Writer | success 등 | — |
| GenerateFlowFile | 테스트·시작용 FlowFile 생성 | Custom Text, File Size, 동적 속성(속성으로 붙음) | success | 9, 10 |

## 변환 (모양·내용 바꾸기)

| Processor | 용도 | 핵심 속성 | 관계 | 강의 |
|---|---|---|---|---|
| ConvertRecord | 형식 변환(CSV → JSON 등) | Record Reader, Record Writer | success, failure | 6 |
| QueryRecord | 레코드에 SQL | Record Reader/Writer, 동적 속성 = SQL | 동적 이름들, original, failure | 6, 8 |
| UpdateRecord | 필드 값 바꾸기 | Replacement Value Strategy, 동적 속성 `/필드` = 값 | success, failure | 6 |
| ValidateRecord | 스키마 검증·행 분리 | Schema Access Strategy, Schema Text, Strict Type Checking, Validation Details Attribute Name | valid, invalid, failure | 8 |
| PartitionRecord | 필드 값별로 FlowFile 나누기 | 동적 속성 = RecordPath | success, original, failure | — |
| MergeRecord | 작은 FlowFile을 묶기 | Minimum/Maximum Number of Records, Max Bin Age | merged, original, failure | — |
| SplitRecord | 레코드 N개씩 나누기 | Records Per Split | splits, original, failure | — |
| JoltTransformJSON | JSON 구조 변환 | Jolt Transform(Chain 등), Jolt Specification | success, failure | 9 |
| JoltTransformRecord | 레코드에 Jolt | Record Reader/Writer, Jolt Specification | success, failure, original | — |
| EvaluateJsonPath | JSON 값 → 속성 또는 내용 | Destination, Return Type, 동적 속성 = JsonPath | matched, unmatched, failure | 9 |
| SplitJson | JSON 배열 원소마다 FlowFile | JsonPath Expression | split, original, failure | 9 |
| ReplaceText | 텍스트 치환·덮어쓰기 | Replacement Strategy, Evaluation Mode, Search Value, Replacement Value | success, failure | 10 |
| ExtractText | 정규식 결과 → 속성 | 동적 속성 = 정규식 | matched, unmatched | — |
| UpdateAttribute | 속성 추가·변경 | 동적 속성 = EL 값 | success | 4, 9, 10 |
| CompressContent | 압축·해제 | Mode, Compression Format | success, failure | — |

## 라우팅·흐름 제어

| Processor | 용도 | 핵심 속성 | 관계 | 강의 |
|---|---|---|---|---|
| RouteOnAttribute | 속성 조건으로 나누기 | Routing Strategy, 동적 속성 = EL 조건 | 동적 이름들, unmatched | 4, 9 |
| RouteOnContent | 내용 정규식으로 나누기 | Match Requirement, 동적 속성 = 정규식 | 동적 이름들, unmatched | — |
| RouteText | 줄 단위로 나누기 | Routing Strategy, Matching Strategy | 동적, unmatched, original | — |
| RetryFlowFile | 여러 단계 묶음 재시도 횟수 관리 | Retry Attribute, Maximum Retries, Penalize Retries | retry, retries_exceeded, failure | 10 |
| ControlRate | 처리 속도 제한 | Rate Control Criteria, Maximum Rate, Time Duration | success, failure | — |
| DistributeLoad | 여러 갈래로 분배 | Number of Relationships, Distribution Strategy | 1, 2, … | — |
| Wait / Notify | 다른 흐름의 신호를 기다림 | Release Signal Identifier, 분산 캐시 서비스 | success, wait, expired, failure | — |
| DetectDuplicate | 중복 FlowFile 걸러내기 | Cache Entry Identifier, 분산 캐시 서비스 | non-duplicate, duplicate, failure | — |

## 적재 (데이터 보내기)

| Processor | 용도 | 핵심 속성 | 관계 | 강의 |
|---|---|---|---|---|
| PutDatabaseRecord | 레코드를 표에 | Statement Type, Database Type, Schema/Table Name, Update Keys, Unmatched Field/Column Behavior | success, retry, failure | 7~10 |
| PutSQL | FlowFile 내용의 SQL 실행 | JDBC Connection Pool, Batch Size | success, retry, failure | — |
| PutFile | 로컬 디스크에 쓰기 | Directory, Conflict Resolution Strategy, Create Missing Directories | success, failure | 10 |
| PutSFTP / PutS3Object | 원격 저장소에 쓰기 | 서버·버킷, 경로 | success, failure 등 | — |
| PublishKafka | Kafka로 보내기 | Kafka Connection Service, Topic Name, Record Reader/Writer | success, failure | — |
| InvokeHTTP (POST/PUT) | API로 보내기 | HTTP Method, HTTP URL, Request Content-Type | 9강의 다섯 관계 | 9 |
| PutEmail | 메일 발송 | SMTP Hostname, From, To | success, failure | — |

## 유틸리티·디버깅

| Processor | 용도 | 팁 |
|---|---|---|
| LogAttribute | 속성·내용을 로그로 | 디버깅 끝나면 제거(로그 폭증) |
| LogMessage | 정해진 메시지를 로그로 | Log Level 선택 |
| DebugFlow | 실패·지연을 일부러 만듦 | 오류 처리 흐름 테스트 |
| Funnel(구성 요소) | 여러 연결 합치기 | 임시 보관 지점으로도 사용 |

## Controller Service

| 서비스 | 용도 | 핵심 속성 | 강의 |
|---|---|---|---|
| DBCPConnectionPool | JDBC 연결 풀 | Database Connection URL, Database Driver Class Name, Database Driver Location(s), Database User, Password, Max Total Connections | 5 |
| HikariCPConnectionPool | 다른 구현의 JDBC 풀 | DBCP와 비슷 | — |
| CSVReader / CSVRecordSetWriter | CSV 읽기·쓰기 | Schema Access Strategy, Treat First Line as Header, Value Separator, Quote Character | 6, 8 |
| JsonTreeReader / JsonRecordSetWriter | JSON 읽기·쓰기 | Schema Access Strategy, Starting Field Strategy, Timestamp Format / Output Grouping | 6, 8, 9 |
| AvroReader / AvroRecordSetWriter | Avro 읽기·쓰기 | Use Embedded Avro Schema / Schema Write Strategy | 7 |
| XMLReader / XMLRecordSetWriter | XML 읽기·쓰기 | Expect Records as Array, 루트 태그 이름 | — |
| AvroSchemaRegistry | NiFi 안의 스키마 저장소 | 동적 속성 = 스키마 이름·텍스트 | 6 |
| StandardSSLContextService | TLS 설정(keystore·truststore) | Keystore/Truststore Filename·Password·Type | 12 |
| StandardRestrictedSSLContextService | 최신 TLS 프로토콜만 허용하는 SSL 서비스 | 위와 같음 | 12 |
| MapCacheServer / MapCacheClientService | 분산 캐시(Wait/Notify, DetectDuplicate) | Port, Server Hostname | — |
| Kafka3ConnectionService | Kafka 연결 | Bootstrap Servers, 보안 설정 | — |
| AWSCredentialsProviderControllerService | AWS 자격 증명 | Access Key/Secret 또는 역할 | — |

## Reporting Task · Parameter Provider · Registry Client

| 종류 | 예 | 위치 | 강의 |
|---|---|---|---|
| Reporting Task | SiteToSiteBulletinReportingTask, SiteToSiteStatusReportingTask, SiteToSiteProvenanceReportingTask, MonitorDiskUsage, MonitorMemory | 전역 메뉴 → Controller Settings → Reporting Tasks | 12 |
| (제거됨) | PrometheusReportingTask → `/nifi-api/flow/metrics/prometheus` 사용 | — | 12 |
| Parameter Provider | EnvironmentVariableParameterProvider, FileParameterProvider, 클라우드 비밀 저장소용 | Controller Settings → Parameter Providers | 11 |
| Flow Registry Client | NifiRegistryFlowRegistryClient, GitHubFlowRegistryClient, GitLabFlowRegistryClient | Controller Settings → Registry Clients | 11 |

## 흐름 패턴별 조합

| 하고 싶은 일 | 조합 |
|---|---|
| DB 표 증분 복제 | QueryDatabaseTableRecord → PutDatabaseRecord(UPSERT) |
| 큰 표 초기 적재 | GenerateTableFetch → (Round robin) → ExecuteSQLRecord → PutDatabaseRecord |
| 폴더 CSV 적재 | ListFile → FetchFile(Move File) → ValidateRecord → QueryRecord → PutDatabaseRecord |
| API 페이지 수집 | GenerateFlowFile → InvokeHTTP → EvaluateJsonPath → JoltTransformJSON → PutDatabaseRecord (+ RouteOnAttribute → UpdateAttribute 루프) |
| 실패 보관 | UpdateAttribute(error.*) → Output Port → dead-letter(PutFile + ReplaceText + PutDatabaseRecord) |
| 작은 파일 묶어 보내기 | MergeRecord → CompressContent → PutS3Object |
