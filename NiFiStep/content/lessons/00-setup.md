---
step: 0
slug: setup
title: "실습 환경 준비"
subtitle: "Docker Compose 한 번으로 NiFi·PostgreSQL·Mock API 띄우기"
level: "초급"
duration: "60분"
objectives:
  - "Docker Compose로 NiFi 2.4.0, PostgreSQL 16, Mock API(nginx) 세 컨테이너를 띄우고 각자의 역할과 주소를 설명할 수 있다."
  - "JDBC 드라이버를 labs/drivers에 내려받고, 컨테이너 안 경로(/opt/nifi/nifi-current/drivers)와의 관계를 설명할 수 있다."
  - "https://localhost:8443/nifi 에 로그인하고 psql로 시드 데이터(customers 20행, orders 50행)를 확인한 뒤 환경을 정리·초기화할 수 있다."
diagram: "step00-setup.svg"
diagramAlt: "개발자 PC의 브라우저와 터미널이 Docker Compose로 띄운 세 컨테이너(nifi 8443, postgres 55432→5432, mockapi 18080→80)에 접속하고, 컨테이너끼리는 서비스 이름(postgres, mockapi)으로 통신하는 구조도. labs 폴더가 볼륨으로 연결된다."
diagramCaption: "그림 0-1. 실습 환경: 한 개의 Compose 네트워크 안에서 NiFi가 postgres와 mockapi를 서비스 이름으로 부른다"
tags: ["setup", "docker-compose", "postgresql", "jdbc-driver", "nifi-2"]
seeFirst:
  - label: "왼쪽 개발자 PC"
    text: "브라우저는 https://localhost:8443/nifi, 터미널(psql·DBeaver)은 localhost:55432로 들어갑니다. 바깥에서 쓰는 포트 번호입니다."
  - label: "가운데 Compose 네트워크"
    text: "nifi, postgres, mockapi 세 상자가 같은 네트워크에 있습니다. 안에서는 포트 매핑 없이 서비스 이름과 원래 포트(postgres:5432, mockapi:80)로 부릅니다."
  - label: "아래 labs 폴더"
    text: "drivers, step08/inbox, step09/api 폴더가 컨테이너 안 경로로 연결됩니다. PC에서 파일을 넣으면 NiFi가 바로 봅니다."
  - label: "오른쪽 init.sql"
    text: "postgres 컨테이너가 처음 뜰 때 한 번만 실행되어 src·dw 스키마와 시드 데이터를 만듭니다."
quiz:
  - question: "NiFi 컨테이너 안에서 PostgreSQL에 접속할 때 쓰는 JDBC URL로 옳은 것은?"
    options: ["jdbc:postgresql://localhost:55432/nifilab", "jdbc:postgresql://postgres:5432/nifilab", "jdbc:postgresql://127.0.0.1:5432/nifilab", "jdbc:postgresql://nifi:55432/nifilab"]
    answer: 1
    explanation: "컨테이너끼리는 Compose 서비스 이름과 컨테이너 내부 포트로 통신합니다. 55432는 PC(호스트)에서 들어올 때만 쓰는 포트이고, 컨테이너 안의 localhost는 NiFi 자신입니다."
  - question: "init.sql이 실행되는 시점은?"
    options: ["docker compose up을 할 때마다", "NiFi가 시작될 때", "postgres 데이터 볼륨이 비어 있는 첫 기동 때 한 번", "psql로 접속할 때"]
    answer: 2
    explanation: "postgres 이미지는 데이터 디렉터리가 비어 있을 때만 /docker-entrypoint-initdb.d/ 안의 스크립트를 실행합니다. 다시 실행하려면 docker compose down -v로 볼륨을 지워야 합니다."
  - question: "드라이버 jar를 labs/drivers에 두면 NiFi 컨테이너 안에서 보이는 경로는?"
    options: ["/opt/nifi/nifi-current/lib", "/data/inbox", "/usr/share/nginx/html", "/opt/nifi/nifi-current/drivers"]
    answer: 3
    explanation: "Compose 파일이 ../drivers를 /opt/nifi/nifi-current/drivers에 읽기 전용(ro)으로 연결합니다. 5강에서 DBCPConnectionPool의 Database Driver Location(s)에 이 경로를 넣습니다."
  - question: "브라우저에서 https://localhost:8443/nifi 를 열었을 때 인증서 경고가 나오는 이유는?"
    options: ["NiFi가 자체 서명 인증서로 HTTPS를 켜기 때문", "포트 매핑이 틀려서", "NiFi가 HTTP만 지원해서", "Docker Desktop이 꺼져 있어서"]
    answer: 0
    explanation: "NiFi 2.x는 기본으로 HTTPS를 쓰며, 별도 인증서를 주지 않으면 첫 기동 때 자체 서명 인증서를 만듭니다. 로컬 실습에서는 경고를 확인하고 진행해도 됩니다."
  - question: "실습 DB를 처음 상태(시드만 있는 상태)로 되돌리는 명령은?"
    options: ["docker compose restart postgres", "docker compose stop", "docker compose down -v 후 docker compose up -d", "docker compose pull"]
    answer: 2
    explanation: "-v는 이름 있는 볼륨(pgdata, NiFi 저장소)까지 지웁니다. 다음 up에서 빈 볼륨으로 시작하므로 init.sql이 다시 실행되고 NiFi 캔버스도 비워집니다."
  - question: "SINGLE_USER_CREDENTIALS_PASSWORD 값에 대한 설명으로 옳은 것은?"
    options: ["비어 있어도 된다", "12자 이상이어야 한다", "숫자만 써야 한다", "8자 이하여야 한다"]
    answer: 1
    explanation: "NiFi 단일 사용자 인증은 12자 이상 비밀번호를 요구합니다. 짧으면 기동 중 오류가 나고 로그인할 수 없습니다. 실습 값은 nifiStep2026!(13자)입니다."
---

## 핵심 개념

NiFi를 배울 때 가장 오래 걸리는 일은 NiFi 자체보다 **주변을 준비하는 일**입니다. 데이터를 꺼낼 DB, 넣을 DB, 호출할 API, JDBC 드라이버가 모두 있어야 첫 파이프라인을 만들 수 있습니다. 이 강좌는 이 모든 것을 **Docker Compose 파일 하나**로 묶었습니다. 명령 한 줄로 띄우고, 망가지면 한 줄로 지우고 다시 시작합니다.

![Docker Compose 실습 환경 구조](/diagrams/step00-setup.svg)
*그림 0-1. 실습 환경: 한 개의 Compose 네트워크 안에서 NiFi가 postgres와 mockapi를 서비스 이름으로 부른다*

### 왜 Docker Compose로 실습하나

| 방식 | 장점 | 단점 |
|---|---|---|
| **Docker Compose (이 강좌 기본)** | 버전 고정(NiFi 2.4.0, PostgreSQL 16), 5분 안에 준비, 지우고 다시 만들기 쉬움, 모든 수강생이 같은 주소·계정 | Docker Desktop 또는 Docker Engine이 필요 |
| 직접 설치 (2강) | 운영 서버와 같은 구조, 설정 파일을 손으로 익힘 | Java 21·DB·드라이버를 각각 설치, OS마다 경로가 다름 |

운영 서버에 NiFi를 설치하는 방법은 [설치하고 웹 화면에 로그인](/learn/install)에서 Linux·Windows 기준으로 따로 다룹니다. 1강부터 12강까지의 실습은 모두 이 Compose 환경의 값(주소·계정·테이블)을 그대로 씁니다.

### 세 컨테이너와 주소

| 서비스 | 이미지 | PC(호스트)에서 접속 | NiFi 안에서 접속 | 역할 |
|---|---|---|---|---|
| `nifi` | `apache/nifi:2.4.0` | https://localhost:8443/nifi | — | 실습의 주인공. 단일 사용자 `admin` / `nifiStep2026!` |
| `postgres` | `postgres:16` | `localhost:55432` | `postgres:5432` | DB `nifilab`, 사용자 `nifi` / `nifi_pass`. 원본(`src`)과 적재 대상(`dw`) 스키마 |
| `mockapi` | `nginx:1.27-alpine` | http://localhost:18080 | `http://mockapi/...` | 9강의 REST API 흉내. JSON 파일을 그대로 돌려줌 |

> [!NOTE]
> PostgreSQL을 호스트 **55432**번에 연 이유는 PC에 이미 PostgreSQL(5432)이 설치된 경우가 많아서입니다. 컨테이너 **안에서는** 원래 포트 5432를 그대로 씁니다. "밖에서는 55432, 안에서는 postgres:5432"를 꼭 기억하세요.

### 권장 사양

| 항목 | 최소 | 권장 |
|---|---|---|
| CPU | 2코어 | 4코어 이상 |
| 메모리 | 8GB (Docker에 4GB 할당) | 16GB (Docker에 6GB 이상) |
| 디스크 여유 | 10GB | 20GB (이미지 약 2GB + 저장소) |
| OS | Windows 10/11 + WSL 2, macOS, Linux | 같음 |

NiFi 컨테이너는 힙 1~2GB에 저장소(repository) 디스크를 씁니다. Docker Desktop의 **Settings → Resources**에서 메모리를 4GB 이상으로 맞추세요.

실습 폴더(`labs/`)의 구성은 저장소의 `labs/README.md`에 정리되어 있습니다. 강의마다 `labs/stepNN/` 폴더의 파일을 씁니다.

## 비유로 이해하기

실습 환경은 **요리 학원의 조리대 세트**와 같습니다.

- **Docker Compose 파일**은 "조리대 하나에 가스레인지·냉장고·개수대를 이렇게 배치한다"는 **설치 도면**입니다. 도면이 같으니 모든 수강생의 조리대가 똑같습니다.
- **nifi 컨테이너**는 요리사가 일하는 **가스레인지**, **postgres**는 재료가 든 **냉장고**(src 칸)이자 완성 요리를 담는 **진열대**(dw 칸), **mockapi**는 정해진 재료를 매번 똑같이 배달해 주는 **납품업체**입니다.
- **init.sql**은 첫날 냉장고에 채워 두는 **기본 재료 목록**입니다. 냉장고를 통째로 비우지(`down -v`) 않는 한 다시 채워지지 않습니다.
- **labs/drivers의 jar**는 가스레인지에 끼우는 **어댑터**입니다. 어댑터가 없으면 냉장고(DB)와 연결할 수 없습니다.

## 실습

모든 명령은 저장소의 `NiFiStep/content` 폴더에서 실행합니다.

### 1단계: Docker 확인

Windows·macOS는 Docker Desktop을 설치하고 실행합니다. Windows는 **WSL 2 기반 엔진**(Settings → General → Use the WSL 2 based engine)을 켜 두세요. Linux는 Docker Engine과 Compose 플러그인을 설치합니다.

```bash
docker version --format '{{.Server.Version}}'   # Server 버전이 나와야 엔진이 켜진 것
docker compose version                          # Compose v2 (docker-compose 하이픈 버전 아님)
wsl --status                                    # Windows: WSL 2 확인
```

```text
27.3.1
Docker Compose version v2.29.7
```

### 2단계: Compose 파일 살펴보기

```yaml
# 실습 파일: labs/step00/docker-compose.yml
# NiFiStep 실습 환경: NiFi 2.4.0 + PostgreSQL 16 + Mock API(nginx)
# 실행: docker compose -f labs/step00/docker-compose.yml up -d   (NiFiStep/content 폴더에서)
name: nifistep

services:
  nifi:
    image: apache/nifi:2.4.0
    container_name: nifistep-nifi
    ports:
      - "8443:8443"                                   # https://localhost:8443/nifi
    environment:
      SINGLE_USER_CREDENTIALS_USERNAME: admin
      SINGLE_USER_CREDENTIALS_PASSWORD: "nifiStep2026!"   # 12자 이상이어야 함
      NIFI_WEB_HTTPS_PORT: "8443"
      NIFI_WEB_PROXY_HOST: "localhost:8443,127.0.0.1:8443"  # 브라우저 주소(Host 헤더) 허용 목록
      NIFI_SENSITIVE_PROPS_KEY: "nifiStepSensitiveKey2026"  # 민감 속성 암호화 키(재시작해도 유지)
      NIFI_JVM_HEAP_INIT: "1g"
      NIFI_JVM_HEAP_MAX: "2g"
    volumes:
      - ../drivers:/opt/nifi/nifi-current/drivers:ro  # JDBC 드라이버 (5강)
      - ../step08/inbox:/data/inbox                   # CSV 입력 폴더 (8강)
      - ../step08/archive:/data/archive               # 처리 완료 보관 (8강)
      - nifi-conf:/opt/nifi/nifi-current/conf          # flow.json.gz 등 설정 보존
      - nifi-state:/opt/nifi/nifi-current/state
      - nifi-db:/opt/nifi/nifi-current/database_repository
      - nifi-flowfile:/opt/nifi/nifi-current/flowfile_repository
      - nifi-content:/opt/nifi/nifi-current/content_repository
      - nifi-provenance:/opt/nifi/nifi-current/provenance_repository
    depends_on:
      postgres:
        condition: service_healthy
    restart: unless-stopped

  postgres:
    image: postgres:16
    container_name: nifistep-postgres
    ports:
      - "55432:5432"                                  # 호스트 55432 → 컨테이너 5432
    environment:
      POSTGRES_DB: nifilab
      POSTGRES_USER: nifi
      POSTGRES_PASSWORD: nifi_pass
      TZ: Asia/Seoul
    volumes:
      - ./init.sql:/docker-entrypoint-initdb.d/init.sql:ro  # 첫 기동 때 한 번 실행
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U nifi -d nifilab"]
      interval: 5s
      timeout: 3s
      retries: 20
    restart: unless-stopped

  mockapi:
    image: nginx:1.27-alpine
    container_name: nifistep-mockapi
    ports:
      - "18080:80"                                    # http://localhost:18080/products-page-1.json
    volumes:
      - ../step09/api:/usr/share/nginx/html:ro        # 9강 JSON 응답 파일
    restart: unless-stopped

volumes:
  pgdata:
  nifi-conf:
  nifi-state:
  nifi-db:
  nifi-flowfile:
  nifi-content:
  nifi-provenance:
```

`../drivers` 같은 상대 경로는 **Compose 파일이 있는 폴더(labs/step00)** 기준이라 `labs/drivers`를 뜻합니다. 이름 있는 볼륨(`nifi-conf` 등)은 캔버스의 흐름과 큐 데이터를 컨테이너를 다시 만들어도 남겨 둡니다.

### 3단계: 시드 데이터 스크립트

```sql
-- 실습 파일: labs/step00/init.sql
-- NiFiStep 실습 DB 초기화 (postgres 컨테이너 첫 기동 때 한 번 실행)
-- src = 원본 시스템, dw = 적재 대상(데이터 웨어하우스)
CREATE SCHEMA IF NOT EXISTS src;
CREATE SCHEMA IF NOT EXISTS dw;

CREATE TABLE src.customers (
  id         int PRIMARY KEY,
  name       text NOT NULL,
  email      text,
  grade      text,
  updated_at timestamptz NOT NULL
);

CREATE TABLE src.orders (
  order_id    bigint PRIMARY KEY,
  customer_id int REFERENCES src.customers(id),
  amount      numeric(12,2) NOT NULL,
  status      text NOT NULL,
  ordered_at  timestamptz NOT NULL,
  updated_at  timestamptz NOT NULL
);

CREATE TABLE dw.customers (
  id         int PRIMARY KEY,
  name       text NOT NULL,
  email      text,
  grade      text,
  updated_at timestamptz NOT NULL,
  loaded_at  timestamptz DEFAULT now()
);

CREATE TABLE dw.orders (
  order_id    bigint PRIMARY KEY,
  customer_id int,
  amount      numeric(12,2) NOT NULL,
  status      text NOT NULL,
  ordered_at  timestamptz NOT NULL,
  updated_at  timestamptz NOT NULL,
  loaded_at   timestamptz DEFAULT now()
);

CREATE TABLE dw.sales_csv (
  sale_id     bigint PRIMARY KEY,
  store       text,
  sku         text,
  qty         int,
  price       numeric(12,2),
  sold_at     timestamptz,
  source_file text,
  loaded_at   timestamptz DEFAULT now()
);

CREATE TABLE dw.products_api (
  id         int PRIMARY KEY,
  name       text,
  price      numeric(12,2),
  category   text,
  fetched_at timestamptz DEFAULT now()
);

CREATE TABLE dw.etl_errors (
  id         bigserial PRIMARY KEY,
  flow       text,
  reason     text,
  payload    text,
  created_at timestamptz DEFAULT now()
);

-- 고객 20행
INSERT INTO src.customers (id, name, email, grade, updated_at) VALUES
  (1, '김민준', 'minjun.kim@example.com', 'GOLD', '2026-11-01 09:00:00+09'),
  (2, '이서연', 'seoyeon.lee@example.com', 'SILVER', '2026-11-01 14:00:00+09'),
  (3, '박도윤', 'doyun.park@example.com', 'BRONZE', '2026-11-02 09:00:00+09'),
  (4, '최지우', 'jiwoo.choi@example.com', 'SILVER', '2026-11-02 14:00:00+09'),
  (5, '정하준', 'hajun.jung@example.com', 'BRONZE', '2026-11-03 09:00:00+09'),
  (6, '강서윤', 'seoyun.kang@example.com', 'GOLD', '2026-11-03 14:00:00+09'),
  (7, '조시우', 'siwoo.cho@example.com', 'SILVER', '2026-11-04 09:00:00+09'),
  (8, '윤하은', 'haeun.yoon@example.com', 'BRONZE', '2026-11-04 14:00:00+09'),
  (9, '장주원', 'juwon.jang@example.com', 'SILVER', '2026-11-05 09:00:00+09'),
  (10, '임지아', 'jia.lim@example.com', 'BRONZE', '2026-11-05 14:00:00+09'),
  (11, '한유준', 'yujun.han@example.com', 'GOLD', '2026-11-06 09:00:00+09'),
  (12, '오수아', 'sua.oh@example.com', 'SILVER', '2026-11-06 14:00:00+09'),
  (13, '서건우', 'geonwoo.seo@example.com', 'BRONZE', '2026-11-07 09:00:00+09'),
  (14, '신채원', 'chaewon.shin@example.com', 'SILVER', '2026-11-07 14:00:00+09'),
  (15, '권우진', 'woojin.kwon@example.com', 'BRONZE', '2026-11-08 09:00:00+09'),
  (16, '황다은', 'daeun.hwang@example.com', 'GOLD', '2026-11-08 14:00:00+09'),
  (17, '안선우', 'sunwoo.ahn@example.com', 'SILVER', '2026-11-09 09:00:00+09'),
  (18, '송예린', 'yerin.song@example.com', 'BRONZE', '2026-11-09 14:00:00+09'),
  (19, '류준서', 'junseo.ryu@example.com', 'SILVER', '2026-11-10 09:00:00+09'),
  (20, '홍지민', 'jimin.hong@example.com', 'BRONZE', '2026-11-10 14:00:00+09');

-- 주문 50행 (order_id 1001~1050)
INSERT INTO src.orders (order_id, customer_id, amount, status, ordered_at, updated_at) VALUES
  (1001, 1, 5000.00, 'PAID', '2026-11-01 08:00:00+09', '2026-11-01 09:00:00+09'),
  (1002, 8, 42500.00, 'SHIPPED', '2026-11-01 09:13:00+09', '2026-11-01 10:13:00+09'),
  (1003, 15, 80000.00, 'PAID', '2026-11-02 10:26:00+09', '2026-11-02 11:26:00+09'),
  (1004, 2, 26000.00, 'CANCELLED', '2026-11-02 11:39:00+09', '2026-11-02 12:39:00+09'),
  (1005, 9, 63500.00, 'PENDING', '2026-11-03 12:52:00+09', '2026-11-03 13:52:00+09'),
  (1006, 16, 11000.00, 'SHIPPED', '2026-11-03 13:05:00+09', '2026-11-03 14:05:00+09'),
  (1007, 3, 47000.00, 'PAID', '2026-11-04 14:18:00+09', '2026-11-04 15:18:00+09'),
  (1008, 10, 84500.00, 'PAID', '2026-11-04 15:31:00+09', '2026-11-04 16:31:00+09'),
  (1009, 17, 32000.00, 'SHIPPED', '2026-11-05 16:44:00+09', '2026-11-05 17:44:00+09'),
  (1010, 4, 68000.00, 'PAID', '2026-11-05 17:57:00+09', '2026-11-05 18:57:00+09'),
  (1011, 11, 15500.00, 'CANCELLED', '2026-11-06 08:10:00+09', '2026-11-06 09:10:00+09'),
  (1012, 18, 53000.00, 'PENDING', '2026-11-06 09:23:00+09', '2026-11-06 10:23:00+09'),
  (1013, 5, 89000.00, 'SHIPPED', '2026-11-07 10:36:00+09', '2026-11-07 11:36:00+09'),
  (1014, 12, 36500.00, 'PAID', '2026-11-07 11:49:00+09', '2026-11-07 12:49:00+09'),
  (1015, 19, 74000.00, 'PAID', '2026-11-08 12:02:00+09', '2026-11-08 13:02:00+09'),
  (1016, 6, 20000.00, 'SHIPPED', '2026-11-08 13:15:00+09', '2026-11-08 14:15:00+09'),
  (1017, 13, 57500.00, 'PAID', '2026-11-09 14:28:00+09', '2026-11-09 15:28:00+09'),
  (1018, 20, 95000.00, 'CANCELLED', '2026-11-09 15:41:00+09', '2026-11-09 16:41:00+09'),
  (1019, 7, 41000.00, 'PENDING', '2026-11-10 16:54:00+09', '2026-11-10 17:54:00+09'),
  (1020, 14, 78500.00, 'SHIPPED', '2026-11-10 17:07:00+09', '2026-11-10 18:07:00+09'),
  (1021, 1, 26000.00, 'PAID', '2026-11-11 08:20:00+09', '2026-11-11 09:20:00+09'),
  (1022, 8, 62000.00, 'PAID', '2026-11-11 09:33:00+09', '2026-11-11 10:33:00+09'),
  (1023, 15, 9500.00, 'SHIPPED', '2026-11-12 10:46:00+09', '2026-11-12 11:46:00+09'),
  (1024, 2, 47000.00, 'PAID', '2026-11-12 11:59:00+09', '2026-11-12 12:59:00+09'),
  (1025, 9, 83000.00, 'CANCELLED', '2026-11-13 12:12:00+09', '2026-11-13 13:12:00+09'),
  (1026, 16, 30500.00, 'PENDING', '2026-11-13 13:25:00+09', '2026-11-13 14:25:00+09'),
  (1027, 3, 68000.00, 'SHIPPED', '2026-11-14 14:38:00+09', '2026-11-14 15:38:00+09'),
  (1028, 10, 14000.00, 'PAID', '2026-11-14 15:51:00+09', '2026-11-14 16:51:00+09'),
  (1029, 17, 51500.00, 'PAID', '2026-11-15 16:04:00+09', '2026-11-15 17:04:00+09'),
  (1030, 4, 89000.00, 'SHIPPED', '2026-11-15 17:17:00+09', '2026-11-15 18:17:00+09'),
  (1031, 11, 35000.00, 'PAID', '2026-11-16 08:30:00+09', '2026-11-16 09:30:00+09'),
  (1032, 18, 72500.00, 'CANCELLED', '2026-11-16 09:43:00+09', '2026-11-16 10:43:00+09'),
  (1033, 5, 20000.00, 'PENDING', '2026-11-17 10:56:00+09', '2026-11-17 11:56:00+09'),
  (1034, 12, 56000.00, 'SHIPPED', '2026-11-17 11:09:00+09', '2026-11-17 12:09:00+09'),
  (1035, 19, 93500.00, 'PAID', '2026-11-18 12:22:00+09', '2026-11-18 13:22:00+09'),
  (1036, 6, 41000.00, 'PAID', '2026-11-18 13:35:00+09', '2026-11-18 14:35:00+09'),
  (1037, 13, 77000.00, 'SHIPPED', '2026-11-19 14:48:00+09', '2026-11-19 15:48:00+09'),
  (1038, 20, 24500.00, 'PAID', '2026-11-19 15:01:00+09', '2026-11-19 16:01:00+09'),
  (1039, 7, 62000.00, 'CANCELLED', '2026-11-20 16:14:00+09', '2026-11-20 17:14:00+09'),
  (1040, 14, 8000.00, 'PENDING', '2026-11-20 17:27:00+09', '2026-11-20 18:27:00+09'),
  (1041, 1, 45500.00, 'SHIPPED', '2026-11-21 08:40:00+09', '2026-11-21 09:40:00+09'),
  (1042, 8, 83000.00, 'PAID', '2026-11-21 09:53:00+09', '2026-11-21 10:53:00+09'),
  (1043, 15, 29000.00, 'PAID', '2026-11-22 10:06:00+09', '2026-11-22 11:06:00+09'),
  (1044, 2, 66500.00, 'SHIPPED', '2026-11-22 11:19:00+09', '2026-11-22 12:19:00+09'),
  (1045, 9, 14000.00, 'PAID', '2026-11-23 12:32:00+09', '2026-11-23 13:32:00+09'),
  (1046, 16, 50000.00, 'CANCELLED', '2026-11-23 13:45:00+09', '2026-11-23 14:45:00+09'),
  (1047, 3, 87500.00, 'PENDING', '2026-11-24 14:58:00+09', '2026-11-24 15:58:00+09'),
  (1048, 10, 35000.00, 'SHIPPED', '2026-11-24 15:11:00+09', '2026-11-24 16:11:00+09'),
  (1049, 17, 71000.00, 'PAID', '2026-11-25 16:24:00+09', '2026-11-25 17:24:00+09'),
  (1050, 4, 18500.00, 'PAID', '2026-11-25 17:37:00+09', '2026-11-25 18:37:00+09');
```

`src`는 7강(DB → DB)의 원본이고, `dw.customers`·`dw.orders`는 그 적재 대상입니다. `dw.sales_csv`는 8강, `dw.products_api`는 9강, `dw.etl_errors`는 10강(실패 처리)에서 씁니다. `updated_at`이 행마다 다른 이유는 7강에서 "마지막으로 읽은 시각 이후만" 가져오는 증분 적재를 연습하기 위해서입니다.

### 4단계: JDBC 드라이버 받기

PostgreSQL JDBC 드라이버를 Maven Central에서 받아 `labs/drivers`에 둡니다. jar는 용량이 크고 라이선스가 따로 있어 저장소에는 넣지 않습니다.

```bash
# macOS · Linux · Git Bash
curl -fL -o labs/drivers/postgresql-42.7.4.jar \
  https://repo1.maven.org/maven2/org/postgresql/postgresql/42.7.4/postgresql-42.7.4.jar
ls -l labs/drivers
```

```powershell
# Windows PowerShell
Invoke-WebRequest -Uri "https://repo1.maven.org/maven2/org/postgresql/postgresql/42.7.4/postgresql-42.7.4.jar" `
  -OutFile "labs\drivers\postgresql-42.7.4.jar"
Get-ChildItem labs\drivers
```

파일 크기가 1MB 남짓이면 정상입니다. 수 KB라면 오류 HTML을 받은 것이니 URL을 다시 확인하세요. MySQL·Oracle·SQL Server 드라이버는 [DB 연결: JDBC 드라이버와 DBCPConnectionPool](/learn/database)에서 다룹니다.

### 5단계: 띄우기와 상태 확인

```bash
docker compose -f labs/step00/docker-compose.yml up -d
docker compose -f labs/step00/docker-compose.yml ps
# NiFi는 1~2분 걸린다. 아래 문구가 보이면 준비 완료 (Ctrl+C로 빠져나옴)
docker compose -f labs/step00/docker-compose.yml logs -f nifi | grep -i "started"
```

```text
NAME                IMAGE                COMMAND                  SERVICE    STATUS
nifistep-mockapi    nginx:1.27-alpine    "/docker-entrypoint.…"   mockapi    Up 2 minutes
nifistep-nifi       apache/nifi:2.4.0    "../scripts/start.sh"    nifi       Up 2 minutes
nifistep-postgres   postgres:16          "docker-entrypoint.s…"   postgres   Up 2 minutes (healthy)
...
INFO [main] ... NiFi has started. The UI is available at the following URLs:
```

로그 문구는 버전에 따라 조금 다를 수 있습니다. `started`와 `https://...:8443/nifi` 주소가 함께 보이면 준비된 것입니다.

![실습 환경 기동 순서](/diagrams/setup-sequence.svg)
*그림 0-2. 드라이버 받기 → compose up → postgres healthy → NiFi 기동 → 로그인·시드 확인 순서와 각 단계의 확인 명령*

### 6단계: 브라우저로 로그인

1. 브라우저에서 **https://localhost:8443/nifi** 를 엽니다. `http://`가 아니라 `https://`입니다.
2. "연결이 비공개로 설정되어 있지 않습니다" 같은 **인증서 경고**가 나옵니다. NiFi가 만든 자체 서명 인증서 때문입니다. **고급 → localhost(안전하지 않음)으로 이동**을 누릅니다.
3. 로그인 화면에서 Username `admin`, Password `nifiStep2026!`를 입력합니다.
4. 격자무늬 빈 캔버스와 위쪽 도구막대가 보이면 성공입니다. 화면 구성은 3강에서 자세히 봅니다.

### 7단계: 시드 데이터 확인

```bash
docker compose -f labs/step00/docker-compose.yml exec postgres \
  psql -U nifi -d nifilab -c "select 'customers' t, count(*) from src.customers union all select 'orders', count(*) from src.orders;"
docker compose -f labs/step00/docker-compose.yml exec postgres psql -U nifi -d nifilab -c "\dt dw.*"
curl http://localhost:18080/products-page-1.json   # Mock API (9강 파일이 준비된 뒤)
```

```text
     t     | count
-----------+-------
 customers |    20
 orders    |    50
(2 rows)
```

> [!TIP]
> DBeaver·DataGrip 같은 GUI 도구로 볼 때는 호스트 `localhost`, 포트 `55432`, DB `nifilab`, 사용자 `nifi`, 비밀번호 `nifi_pass`로 접속합니다.

### 8단계: 정리와 초기화

```bash
# 잠시 멈추기 (데이터·흐름 유지)
docker compose -f labs/step00/docker-compose.yml stop
# 다시 켜기
docker compose -f labs/step00/docker-compose.yml start
# 완전 초기화: 컨테이너 + 볼륨(DB 데이터, NiFi 흐름·큐) 삭제 → 다음 up에서 init.sql 재실행
docker compose -f labs/step00/docker-compose.yml down -v
```

## 자주 하는 실수

| 증상 | 원인 | 해결 |
|---|---|---|
| `Bind for 0.0.0.0:8443 failed: port is already allocated` | 다른 프로그램(다른 NiFi, 사내 툴)이 8443 사용 | 그 프로그램을 끄거나 Compose의 `"8443:8443"`을 `"9443:8443"`으로 바꾸고 `NIFI_WEB_PROXY_HOST`에도 `localhost:9443` 추가 |
| 브라우저에 `The request contained an invalid host header` | 허용되지 않은 주소(예: PC 이름, 사설 IP)로 접속 | `localhost` 또는 `127.0.0.1`로 접속하거나 `NIFI_WEB_PROXY_HOST`에 그 주소:포트를 추가 |
| 로그인이 계속 실패 | 비밀번호 오타, 또는 12자 미만 값으로 바꿈 | `docker compose logs nifi`에서 credentials 관련 오류 확인, 12자 이상으로 다시 설정 |
| psql 결과에 `relation "src.customers" does not exist` | 볼륨이 이미 있어 init.sql이 실행되지 않음 | `docker compose down -v` 후 다시 `up -d` |
| 5강에서 `ClassNotFoundException: org.postgresql.Driver` | `labs/drivers`가 비어 있거나 jar를 `up` 이후에 받음 | jar 크기 확인 후 `docker compose restart nifi`, 컨테이너 안 `ls /opt/nifi/nifi-current/drivers`로 확인 |
| NiFi 컨테이너가 반복 재시작, 로그에 `OutOfMemoryError` | Docker에 할당된 메모리 부족 | Docker Desktop 메모리를 4GB 이상으로, 또는 `NIFI_JVM_HEAP_MAX`를 `1g`로 낮춤 |
| Linux에서 8강 `/data/inbox` 쓰기 실패(`Permission denied`) | 컨테이너의 nifi 사용자(UID 1000)가 폴더에 쓸 권한 없음 | `sudo chown -R 1000:1000 labs/step08` |

> [!WARNING]
> 이 Compose 파일의 비밀번호(`nifiStep2026!`, `nifi_pass`)와 민감 속성 키는 **실습 전용**입니다. 운영 서버에는 절대 그대로 쓰지 말고, 12강의 보안 설정을 따르세요.

## 정리

- 실습 환경 = **nifi(8443) + postgres(호스트 55432 / 안에서 postgres:5432) + mockapi(호스트 18080 / 안에서 mockapi:80)**.
- NiFi 안에서 DB URL은 `jdbc:postgresql://postgres:5432/nifilab`, 드라이버 경로는 `/opt/nifi/nifi-current/drivers/postgresql-42.7.4.jar`입니다.
- `init.sql`은 빈 볼륨에서 **한 번만** 실행됩니다. 처음으로 돌아가려면 `down -v`.
- 다음 단계 [NiFi가 데이터를 옮기는 방식](/learn/overview)에서 방금 띄운 NiFi 위에 첫 흐름을 그려 봅니다.
