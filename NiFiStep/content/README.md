# NiFiStep 콘텐츠 계약 (Advisor 확정, 2026-12-04)

목표: NiFiStep을 VisualKube(`Y:\NextJs\LearnHub\VisualKube\content`)와 같은 구조로 바꾼다.
TypeScript 데이터(`NiFiStep/content/curriculum.ts`)를 Markdown 강의 파일로 옮기고, 5단계 → 13단계(0~12)로 늘리고, 가이드·실습 파일·다이어그램을 추가한다.

## 폴더
```
NiFiStep/content/
  lessons/NN-slug.md      강의 13개 (00~12)
  guides/<slug>.md        가이드 6개
  labs/stepNN/...         본문에서 쓰는 실습 파일(YAML·SQL·CSV·JSON·properties·sh)
  diagrams/*.svg          그림 (기존 5개 유지 + 새 그림)
  overview.ts             홈 소개 데이터 (유지)
```

## 커리큘럼 (slug 고정 — 링크가 이 slug를 쓴다)
| step | 파일 | 제목(예시) | 트랙 | 담당 |
|---|---|---|---|---|
| 0 | 00-setup.md | 실습 환경 준비 (Docker Compose로 NiFi·PostgreSQL·Mock API) | 시작하기 | W2 |
| 1 | 01-overview.md | NiFi가 데이터를 옮기는 방식 | 시작하기 | W2 |
| 2 | 02-install.md | 설치하고 웹 화면에 로그인 (Linux/Windows 직접 설치) | 시작하기 | W2 |
| 3 | 03-web-ui.md | 캔버스와 Processor 설정 창 | 화면과 데이터 | W2 |
| 4 | 04-attributes-and-el.md | FlowFile 속성과 Expression Language | 화면과 데이터 | W2 |
| 5 | 05-database.md | DB 연결: JDBC 드라이버와 DBCPConnectionPool | 화면과 데이터 | W2 |
| 6 | 06-records.md | Record Reader/Writer와 스키마 | 화면과 데이터 | W2 |
| 7 | 07-db-to-db.md | 실습 A: DB → DB 증분 적재 | 실전 ETL | W3 |
| 8 | 08-file-to-db.md | 실습 B: CSV 파일 → DB | 실전 ETL | W3 |
| 9 | 09-api-to-db.md | 실습 C: REST API(JSON) → DB | 실전 ETL | W3 |
| 10 | 10-error-handling.md | 실패 처리·재시도·Provenance | 운영 | W3 |
| 11 | 11-parameters-and-versioning.md | Parameter Context와 Flow 버전 관리·배포 | 운영 | W3 |
| 12 | 12-operations.md | 운영: 보안·모니터링·성능 튜닝·클러스터·백업 | 운영 | W3 |

트랙(사이드바·로드맵 묶음): 시작하기 0–2, 화면과 데이터 3–6, 실전 ETL 7–9, 운영 10–12.

## 강의 파일 frontmatter (YAML, VisualKube 스키마 + seeFirst)
```yaml
---
step: 5                      # 파일 번호와 같아야 함
slug: database               # 파일명 slug와 같아야 함 (소문자·숫자·하이픈)
title: "..."
subtitle: "..."
level: "초급"                # 초급 | 중급 | 고급
duration: "80분"
objectives:                  # 정확히 3개
  - "..."
diagram: "step05-database.svg"     # content/diagrams 안 파일명, 반드시 존재
diagramAlt: "..."
diagramCaption: "그림 5-1. ..."
tags: ["dbcp", "jdbc"]
seeFirst:                    # 3~5개. 그림을 먼저 읽는 안내 (라벨 + 한두 문장)
  - label: "..."
    text: "..."
quiz:                        # 5개 이상, options 정확히 4개, answer는 0부터
  - question: "..."
    options: ["...", "...", "...", "..."]
    answer: 1
    explanation: "..."
---
```

## 강의 본문 (Markdown, GFM)
- `##` 섹션 5개가 이 순서로 반드시 존재: `## 핵심 개념`, `## 비유로 이해하기`, `## 실습`, `## 자주 하는 실수`, `## 정리`. 그 아래 `###`는 자유.
- `## 자주 하는 실수`는 VisualKube처럼 표(증상 | 원인 | 해결) 또는 `### 증상` 소제목 목록. 실제 NiFi 오류 문구(로그·bulletin 문장)를 넣는다.
- `## 정리`는 핵심 요약 불릿 + 다음 단계 링크.
- 그림: `![대체 텍스트](/diagrams/파일명.svg)` 다음 줄에 `*그림 N-M. 캡션*`. 강의당 그림 2개 이상(frontmatter diagram 포함) 권장. 경로는 `/diagrams/...` 로 쓰고 웹이 `/diagrams/nifistep/...`로 바꾼다.
- 알림 상자: `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]` (GitHub 문법).
- 강의 간 링크: `[제목](/learn/<slug>)`, 가이드 링크: `[제목](/guides/<slug>)`. 웹이 `/nifistep/...`로 바꾼다. 존재하는 slug만.
- 실습 파일: 코드 블록 첫 줄 주석 `# 실습 파일: labs/step07/incremental.sql` (SQL은 `-- 실습 파일: ...`, JSON은 코드블록 위 한 줄 문장 "실습 파일: `labs/...`"). 그 파일이 `content/labs/` 아래에 같은 내용으로 존재해야 한다.
- "어디를 클릭하고 어떤 값을 넣는지"를 구체적으로: Processor 속성은 표(속성 | 값 | 설명)로, 예시 값은 실습 환경 값 그대로.
- 분량: 강의당 250~450줄. 문체는 VisualKube와 같은 존댓말 설명체.

## 가이드 파일 frontmatter
```yaml
---
slug: glossary
title: "용어집"
description: "..."
order: 1
---
```
가이드 6개 (W3): `learning-roadmap`(order 1), `glossary`(2), `faq`(3), `expression-language`(4, EL 함수 레퍼런스), `processor-cheatsheet`(5, 용도별 Processor·Controller Service 표), `operations-checklist`(6, 운영 점검표 + nifi.sh·toolkit·REST API 명령).

## 실습 환경 (모든 강의가 이 값을 쓴다 — W2가 labs/step00에 만든다)
- `labs/step00/docker-compose.yml` 서비스:
  - `nifi`: `apache/nifi:2.4.0`, 호스트 `8443:8443`, 환경변수 `SINGLE_USER_CREDENTIALS_USERNAME=admin`, `SINGLE_USER_CREDENTIALS_PASSWORD=nifiStep2026!` (12자 이상), `NIFI_WEB_HTTPS_PORT=8443`, 볼륨 `../drivers:/opt/nifi/nifi-current/drivers:ro`, `../step08/inbox:/data/inbox`, `../step08/archive:/data/archive`
  - `postgres`: `postgres:16`, DB `nifilab`, 사용자 `nifi` / 비밀번호 `nifi_pass`, 호스트 `55432:5432`, `./init.sql`을 `/docker-entrypoint-initdb.d/`에 마운트
  - `mockapi`: `nginx:1.27-alpine`, `../step09/api`를 `/usr/share/nginx/html:ro`로, 호스트 `18080:80`. NiFi 안에서 주소는 `http://mockapi/products-page-1.json` 형식
- NiFi 안에서 DB URL: `jdbc:postgresql://postgres:5432/nifilab`. 드라이버: `labs/drivers/postgresql-42.7.4.jar` (커밋하지 않음 — 받는 명령만 제공, `labs/drivers/.gitkeep`과 README 한 줄)
- `labs/step00/init.sql` 테이블 (W2가 만들고 W3가 쓴다):
  - `src.customers(id int PK, name text, email text, grade text, updated_at timestamptz)` — 시드 20행
  - `src.orders(order_id bigint PK, customer_id int, amount numeric(12,2), status text, ordered_at timestamptz, updated_at timestamptz)` — 시드 50행
  - `dw.customers` (src와 같은 열 + `loaded_at timestamptz default now()`)
  - `dw.orders` (src와 같은 열 + `loaded_at`)
  - `dw.sales_csv(sale_id bigint PK, store text, sku text, qty int, price numeric(12,2), sold_at timestamptz, source_file text, loaded_at timestamptz default now())`
  - `dw.products_api(id int PK, name text, price numeric(12,2), category text, fetched_at timestamptz default now())`
  - `dw.etl_errors(id bigserial PK, flow text, reason text, payload text, created_at timestamptz default now())`
- 실습 파일 소유: W2 = labs/step00~step06, labs/drivers; W3 = labs/step07~step12 (step08/inbox 샘플 CSV, step09/api JSON 포함).

## NiFi 버전 사실 (2.x 기준으로 쓴다. 1.x 내용 쓰지 말 것)
- Java 21 필요. 기본 HTTPS 8443, 단일 사용자 인증. 첫 기동 시 `logs/nifi-app.log`에 Generated Username/Password, 또는 `./bin/nifi.sh set-single-user-credentials <user> <password>` (비밀번호 12자 이상).
- 2.0에서 Template, Variable Registry 제거 → Flow Definition(JSON) 내보내기와 Parameter Context 사용.
- 2.x UI는 새 프런트엔드: 전역 메뉴(우측 상단 ☰)에서 Controller Settings, Parameter Contexts, Flow Configuration History, Summary, Bulletin Board, Data Provenance. Controller Service는 Process Group 설정(Configure → Controller Services)에서 만드는 것이 기본.
- Python Processor 지원(2.x), 레지스트리 클라이언트로 NiFi Registry 및 GitHub/GitLab Flow Registry Client 사용 가능.
- 확실하지 않은 메뉴 이름·속성 이름은 지어내지 말고 공식 문서(nifi.apache.org/docs) 또는 NiFi 소스에서 확인한다. 확인할 수 없으면 일반적 표현으로 쓴다.

## 다이어그램
- VisualKube SVG 관례를 따른다(`VisualKube/content/diagrams/step04-cluster-architecture.svg` 참고): `viewBox="0 0 1280 720"`, `role="img"`, `<title>`/`<desc>` 한글, 폰트 `'Pretendard','Noto Sans KR',system-ui,sans-serif`, 흰 배경, 제목 28px / 부제 16px, 둥근 상자, 화살표 marker.
- NiFi 강조색 `#E36B1A`(주황), 보조 `#0F172A` 글자 / `#475569` 설명 / `#CBD5E1` 테두리, 성공 `#10B981`, 실패 `#B91C1C`.
- 강의 대표 그림 파일명 `stepNN-<slug>.svg`. 기존 5개(nifi-architecture, nifi-install, nifi-ui, nifi-db, nifi-etl)는 지우지 말고 본문 보조 그림으로 재사용 가능.
- 각 SVG는 XML로 파싱 가능해야 한다(`&`는 `&amp;`).
