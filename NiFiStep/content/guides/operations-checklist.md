---
slug: operations-checklist
title: "운영 점검표와 명령 모음"
description: "배포 전·일일·주간·장애 시 NiFi 점검 항목과 nifi.sh·nifi-toolkit CLI·REST API(curl) 명령 모음"
order: 6
---

10~12강의 내용을 운영 습관으로 옮기기 위한 점검표입니다. 조직 상황에 맞게 항목을 더하거나 빼서 쓰세요. 명령의 주소·계정은 실습 환경(`https://localhost:8443`, `admin`) 기준입니다.

> [!TIP]
> 사람이 매번 눈으로 확인하는 항목은 점차 자동화(Prometheus 알림, CI 검사, 스크립트)로 옮기고, 점검표에는 판단이 필요한 항목만 남기는 것이 목표입니다.

## 배포 전

- [ ] 흐름이 Flow Registry에 커밋되어 있고, 운영에 올릴 버전 번호와 변경 이유가 기록되어 있다
- [ ] 개발 그룹에 로컬 변경(`*`)이 남아 있지 않다
- [ ] 환경마다 다른 값(주소·계정·경로)이 모두 Parameter Context에 있고 흐름에 하드코딩된 값이 없다
- [ ] 대상 환경에 **같은 이름**의 Parameter Context가 있고, 새로 추가된 파라미터와 sensitive 값이 채워져 있다
- [ ] 모든 관계가 연결되었거나 의도적으로 terminate되었고, failure가 dead-letter로 간다
- [ ] 재시도에 횟수·백오프가 설정되어 있고 자기 자신으로의 무한 루프가 없다
- [ ] 목록·조회 Processor(ListFile, QueryDatabaseTableRecord, GenerateTableFetch)의 Execution이 클러스터에서 Primary node다
- [ ] PutDatabaseRecord의 Statement Type·Update Keys·Unmatched Column Behavior가 대상 표와 맞는다
- [ ] 필요한 JDBC 드라이버·NAR이 대상 NiFi에 같은 경로로 있다
- [ ] 검증(stage) 환경에서 같은 버전으로 테스트 데이터를 흘리고 결과를 SQL로 확인했다
- [ ] 반영 시간에 원본·대상 시스템 작업(배치, 점검)과 겹치지 않는다
- [ ] 되돌리기 방법(Change version 대상 버전)과 담당자가 정해져 있다

## 반영 직후 (30분)

- [ ] 그룹 Start 후 Invalid·Disabled 구성 요소가 없다
- [ ] Bulletin Board에 새 ERROR가 없다
- [ ] 첫 실행의 처리 건수가 예상과 맞다(Summary의 In/Out, 대상 표 count)
- [ ] dead-letter 그룹과 `dw.etl_errors`에 새 행이 늘지 않는다
- [ ] 큐가 정상적으로 비워진다(Back Pressure 없음)

## 일일

- [ ] 전체 상태: 실행·중지·Invalid 개수가 어제와 같다(`flow/status`)
- [ ] Bulletin Board의 ERROR·WARN을 훑고 반복되는 메시지에 대응 티켓을 만든다
- [ ] dead-letter 건수와 이유를 확인하고, 재처리 또는 원인 수정 담당을 정한다
- [ ] Back Pressure 임계값의 80%를 넘는 Connection이 없다
- [ ] 힙 사용률과 GC 정지가 평소 범위다(`system-diagnostics`)
- [ ] content·flowfile·provenance 저장소 디스크 사용률이 85% 미만이다
- [ ] 증분 흐름의 최근 적재 시각이 기대 주기 안에 있다(예: `max(loaded_at)`)
- [ ] 클러스터라면 모든 노드가 Connected이고 Primary·Coordinator가 정상이다

## 주간·월간

- [ ] 백업(`conf`, `state`)이 성공했고, 분기마다 **복구 훈련**을 한다
- [ ] 원본과 대상의 행 수·합계를 대사(reconciliation)해 증분 누락이 없는지 확인한다
- [ ] Provenance·content 저장소 보관 설정이 디스크 여유와 감사 요구에 맞다
- [ ] 쓰지 않는 Process Group·Controller Service·파라미터를 정리한다
- [ ] 인증서 만료일(keystore·truststore·외부 API)이 30일 이상 남았다
- [ ] 사용자·그룹·정책을 검토해 퇴사·이동 인원의 권한을 회수한다
- [ ] NiFi·드라이버 보안 업데이트와 지원 중단 경고 로그를 확인하고 업그레이드 계획을 세운다

## 장애 시: 증상별 첫 확인

| 증상 | 먼저 볼 것 | 흔한 원인 | 첫 조치 |
|---|---|---|---|
| 화면 접속 불가 | `nifi.sh status`, `logs/nifi-app.log`, 디스크 여유 | 프로세스 종료, 힙 부족, 디스크 가득, 인증서 만료 | 로그의 마지막 예외 확인 후 원인 해결·재시작 |
| `invalid host header` | 접속 주소 | `nifi.web.proxy.host` 누락 | 주소 추가 후 재시작 |
| 큐 적체·Back Pressure | 큐 뒤 Processor 상태·bulletin | 멈춤, 외부 시스템 지연, 재시도 대기 | 원인 해결 → 처리량 조정 → 임계값은 마지막 |
| 데이터가 안 들어옴 | 원본 Processor의 상태(View State), 실행 여부, Run Schedule | 상태 최대값, 파일 필터, 권한 | 원본 확인, 필요 시 Clear State |
| dead-letter 급증 | `dw.etl_errors`의 reason, Provenance | 대상 스키마 변경, 제약 위반, API 응답 변화 | 흐름 일시 중지, 원인 수정 후 재처리 |
| DB 연결 오류 | Controller Service 상태, bulletin | DB 장애, 비밀번호 변경, 연결 수 한도 | DB 확인, 파라미터 갱신, Max Total Connections |
| 힙 부족(OutOfMemoryError) | 큰 FlowFile, Split 사용 여부, 힙 설정 | 거대 FlowFile 메모리 처리 | 레코드 처리·배치 크기 조정, 힙 조정 |
| 노드 Disconnected | Cluster 화면, 노드 로그, 네트워크 | 노드 과부하, 네트워크, 흐름 불일치 | 원인 해결 후 Connect, 필요하면 Offload |

장애 중에는 **증거를 먼저 남기고**(bulletin 캡처, `nifi.sh diagnostics`, 관련 로그) 한 번에 한 가지씩 조치합니다.

## nifi.sh 명령 (직접 설치)

```bash
cd /opt/nifi/nifi-current        # 설치 위치
./bin/nifi.sh start              # 백그라운드 시작
./bin/nifi.sh stop               # 정상 종료
./bin/nifi.sh restart
./bin/nifi.sh status             # 실행 여부와 PID
./bin/nifi.sh run                # 포그라운드 실행(문제 확인용)
./bin/nifi.sh diagnostics --verbose /tmp/nifi-diag.txt   # 스레드·저장소·설정 진단 덤프
./bin/nifi.sh set-single-user-credentials admin 'new-password-12+'   # 단일 사용자 비밀번호 변경
./bin/nifi.sh set-sensitive-properties-key 'new-sensitive-key'       # 민감 속성 키 변경
tail -f logs/nifi-app.log        # 애플리케이션 로그
tail -f logs/nifi-user.log       # 로그인·권한 로그
```

Docker 실습 환경에서는 다음과 같이 씁니다.

```bash
docker compose -f labs/step00/docker-compose.yml ps
docker compose -f labs/step00/docker-compose.yml logs -f --tail=200 nifi
docker compose -f labs/step00/docker-compose.yml exec nifi ./bin/nifi.sh status
docker compose -f labs/step00/docker-compose.yml restart nifi
```

## nifi-toolkit CLI

NiFi 2.x 툴킷은 별도로 내려받으며, 1.x의 TLS Toolkit·Encrypt-Config 같은 도구는 제거되었고 **CLI**가 중심입니다. CLI의 인증 방식(클라이언트 인증서, 토큰)은 버전 문서에서 확인하세요.

```bash
cd nifi-toolkit-2.4.0
./bin/cli.sh -h                                  # 명령 목록
./bin/cli.sh nifi current-user -p nifi.props     # 접속 확인
./bin/cli.sh nifi get-root-id -p nifi.props      # 최상위 그룹 id
./bin/cli.sh nifi pg-list -p nifi.props          # Process Group 목록
./bin/cli.sh nifi pg-status -pgid <id> -p nifi.props
./bin/cli.sh nifi pg-start -pgid <id> -p nifi.props
./bin/cli.sh nifi pg-stop -pgid <id> -p nifi.props
./bin/cli.sh nifi list-reg-clients -p nifi.props # Registry Client 목록
./bin/cli.sh nifi pg-get-version -pgid <id> -p nifi.props
./bin/cli.sh registry list-buckets -p registry.props
./bin/cli.sh registry list-flows -b <bucket-id> -p registry.props
```

`nifi.props`에는 `baseUrl=https://localhost:8443`, `keystore`, `keystoreType`, `keystorePasswd`, `keyPasswd`, `truststore`, `truststoreType`, `truststorePasswd` 같은 키를 둡니다. 명령 옵션 이름은 `./bin/cli.sh <명령> -h`로 확인합니다.

## REST API (curl)

모든 요청은 토큰을 먼저 받습니다. `-k`는 실습용 자체 서명 인증서 때문이며 운영에서는 `--cacert`로 CA를 지정합니다.

```bash
NIFI=https://localhost:8443
TOKEN=$(curl -sk -X POST "$NIFI/nifi-api/access/token" \
  --data-urlencode 'username=admin' --data-urlencode "password=$NIFI_PASSWORD")
H="Authorization: Bearer $TOKEN"
```

| 목적 | 명령 |
|---|---|
| 버전 정보 | `curl -sk -H "$H" $NIFI/nifi-api/flow/about` |
| 전체 상태(스레드·큐·실행/중지/Invalid 수) | `curl -sk -H "$H" $NIFI/nifi-api/flow/status` |
| 힙·저장소 사용률 | `curl -sk -H "$H" $NIFI/nifi-api/system-diagnostics` |
| Bulletin 목록 | `curl -sk -H "$H" $NIFI/nifi-api/flow/bulletin-board` |
| 최상위 그룹 정보 | `curl -sk -H "$H" $NIFI/nifi-api/flow/process-groups/root` |
| 그룹 상태 | `curl -sk -H "$H" $NIFI/nifi-api/flow/process-groups/<id>/status` |
| 그룹 전체 시작 | `curl -sk -X PUT -H "$H" -H 'Content-Type: application/json' -d '{"id":"<id>","state":"RUNNING"}' $NIFI/nifi-api/flow/process-groups/<id>` |
| 그룹 전체 중지 | 위와 같고 `"state":"STOPPED"` |
| Processor 상태(State) 보기 | `curl -sk -H "$H" $NIFI/nifi-api/processors/<id>/state` |
| Processor 상태 지우기(멈춘 뒤) | `curl -sk -X POST -H "$H" $NIFI/nifi-api/processors/<id>/state/clear-requests` |
| 큐 비우기 요청 | `curl -sk -X POST -H "$H" $NIFI/nifi-api/flowfile-queues/<connection-id>/drop-requests` |
| Flow Definition 내려받기 | `curl -sk -H "$H" $NIFI/nifi-api/process-groups/<id>/download -o flow.json` |
| Parameter Context 목록 | `curl -sk -H "$H" $NIFI/nifi-api/flow/parameter-contexts` |
| Controller 설정(스레드 풀) | `curl -sk -H "$H" $NIFI/nifi-api/controller/config` |
| 클러스터 노드 | `curl -sk -H "$H" $NIFI/nifi-api/controller/cluster` |
| Prometheus 메트릭 | `curl -sk -H "$H" $NIFI/nifi-api/flow/metrics/prometheus` |

강좌의 스크립트 `labs/step12/nifi-api.sh`(상태·진단·bulletin), `labs/step11/promote.sh`(내려받기·올리기), `labs/step12/backup.sh`·`restore.sh`(백업·복구)를 함께 쓰세요. 요청 본문에 버전(revision)이 필요한 API는 먼저 GET으로 현재 revision을 읽어 넣어야 합니다.

## 관련 강의

- [실패 처리·재시도·Provenance](/learn/error-handling): dead-letter, Bulletin, Provenance, Back Pressure 대처 순서
- [Parameter Context와 Flow 버전 관리·배포](/learn/parameters-and-versioning): 승격 절차와 되돌리기
- [운영: 보안·모니터링·성능 튜닝·클러스터·백업](/learn/operations): 보안 설정, 메트릭, 튜닝 표, 백업·업그레이드
