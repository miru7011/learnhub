---
step: 2
slug: install
title: "설치하고 웹 화면에 로그인"
subtitle: "Linux·Windows에 NiFi 2.x를 직접 설치하고 설정 파일 읽기"
level: "초급"
duration: "80분"
objectives:
  - "JDK 21과 JAVA_HOME을 준비하고, NiFi 바이너리를 내려받아 SHA-512로 검증한 뒤 압축을 풀 수 있다."
  - "nifi.properties(호스트·포트·proxy host·저장소 경로·민감 속성 키)와 bootstrap.conf(힙 메모리)의 핵심 키를 상황에 맞게 바꿀 수 있다."
  - "nifi.sh/nifi.cmd로 시작·중지·상태 확인을 하고, systemd 서비스로 등록하며, 로그 세 종류로 기동 문제를 진단할 수 있다."
diagram: "step02-install.svg"
diagramAlt: "NiFi 설치 폴더 구조도. bin(nifi.sh, nifi.cmd), conf(nifi.properties, bootstrap.conf, flow.json.gz, keystore), lib, extensions, logs(nifi-app.log, nifi-bootstrap.log, nifi-user.log)와 실행 후 생기는 저장소 폴더 4개를 보여 주고, 각 설정 파일이 무엇을 바꾸는지 화살표로 연결한다."
diagramCaption: "그림 2-1. NiFi 설치 폴더: conf의 두 파일이 동작을 정하고, logs의 세 파일이 상태를 알려 준다"
tags: ["install", "java-21", "nifi-properties", "bootstrap-conf", "systemd"]
seeFirst:
  - label: "왼쪽 bin"
    text: "nifi.sh(Linux·macOS)와 nifi.cmd(Windows)로 start·stop·status·run을 실행합니다."
  - label: "가운데 conf"
    text: "nifi.properties는 주소·포트·저장소 경로, bootstrap.conf는 Java 힙 메모리입니다. 흐름은 flow.json.gz에 저장됩니다."
  - label: "오른쪽 저장소 폴더"
    text: "처음 실행하면 flowfile·content·provenance·database 저장소 폴더가 생깁니다. 운영에서는 서로 다른 디스크에 둡니다."
  - label: "아래 logs"
    text: "nifi-app.log(동작·오류·초기 계정), nifi-bootstrap.log(기동·종료), nifi-user.log(로그인·권한) 세 개를 먼저 봅니다."
quiz:
  - question: "NiFi 2.x를 실행하는 데 필요한 Java 버전은?"
    options: ["Java 8", "Java 11", "Java 17", "Java 21"]
    answer: 3
    explanation: "NiFi 2.x는 Java 21이 필요합니다. 더 낮은 버전으로 실행하면 class file version 65.0 관련 UnsupportedClassVersionError가 납니다."
  - question: "웹 UI의 HTTPS 포트를 8443에서 9443으로 바꾸려면 어느 파일의 어떤 키를 고치는가?"
    options: ["bootstrap.conf의 java.arg.3", "nifi.properties의 nifi.web.https.port", "flow.json.gz의 port", "logback.xml의 port"]
    answer: 1
    explanation: "포트·호스트는 nifi.properties의 nifi.web.https.host/port입니다. 브라우저 주소가 달라지면 nifi.web.proxy.host도 함께 맞춥니다."
  - question: "Java 힙 메모리(-Xms/-Xmx)를 바꾸는 파일은?"
    options: ["conf/bootstrap.conf", "conf/nifi.properties", "conf/authorizers.xml", "bin/nifi-env.sh만"]
    answer: 0
    explanation: "bootstrap.conf의 java.arg.2=-Xms…, java.arg.3=-Xmx… 줄이 NiFi JVM 힙을 정합니다. 기본은 1g/1g입니다."
  - question: "처음 기동한 NiFi의 자동 생성 계정(Generated Username/Password)을 찾을 수 있는 곳은?"
    options: ["nifi-user.log", "nifi-bootstrap.log", "nifi-app.log", "conf/login.txt"]
    answer: 2
    explanation: "단일 사용자 인증에서 계정을 지정하지 않으면 첫 기동 때 nifi-app.log에 Generated Username과 Generated Password가 한 번 기록됩니다."
  - question: "포그라운드(현재 터미널)에서 NiFi를 실행해 로그를 바로 보려면?"
    options: ["nifi.sh start", "nifi.sh run", "nifi.sh status", "nifi.sh install"]
    answer: 1
    explanation: "run은 현재 터미널에 붙어서 실행하고 Ctrl+C로 끝납니다. start는 백그라운드로 띄웁니다. 컨테이너 안에서 NiFi를 돌릴 때도 run 방식이 쓰입니다."
  - question: "같은 PC의 다른 이름(예: nifi.example.local:8443)으로 접속했더니 'invalid host header' 오류가 났다. 고칠 키는?"
    options: ["nifi.web.proxy.host", "nifi.sensitive.props.key", "nifi.flowfile.repository.directory", "java.arg.3"]
    answer: 0
    explanation: "NiFi는 허용된 Host 헤더만 받습니다. 브라우저가 쓰는 호스트:포트를 nifi.web.proxy.host에 쉼표로 추가하세요."
---

## 핵심 개념

0강의 Docker Compose 환경은 실습에는 편하지만, 실제 서버에서는 NiFi를 직접 설치하고 설정 파일을 손으로 다루는 경우가 많습니다. 이 단계는 **Linux(Ubuntu)와 Windows**에서 NiFi 2.4.0을 설치하고, 설정 파일과 로그가 어디에 있고 무엇을 바꾸는지 익힙니다. 컨테이너 안의 `/opt/nifi/nifi-current`도 이 구조와 똑같습니다.

![NiFi 설치 폴더 구조](/diagrams/step02-install.svg)
*그림 2-1. NiFi 설치 폴더: conf의 두 파일이 동작을 정하고, logs의 세 파일이 상태를 알려 준다*

### 설치 전에 확인할 것

| 항목 | 요구 사항 | 확인 명령 |
|---|---|---|
| Java | **JDK 21** (Temurin, OpenJDK, Microsoft Build of OpenJDK 등) | `java -version` |
| JAVA_HOME | JDK 21 설치 폴더(bin의 상위) | `echo $JAVA_HOME` / `$env:JAVA_HOME` |
| 메모리 | 실습 4GB 이상, 운영 16GB 이상 권장 | `free -h` |
| 디스크 | 저장소용 여유 공간 (운영은 저장소별 별도 디스크 권장) | `df -h` |
| 파일 핸들(Linux) | 운영은 `nofile` 50000 이상 권장 | `ulimit -n` |
| 경로 | 공백·한글 없는 짧은 경로 (`/opt/nifi`, `C:\nifi`) | — |

### 폴더 구조

| 폴더 | 내용 |
|---|---|
| `bin/` | `nifi.sh`(Linux·macOS), `nifi.cmd`(Windows), `nifi-env.sh`/`nifi-env.cmd`(환경 변수) |
| `conf/` | `nifi.properties`, `bootstrap.conf`, `logback.xml`(로그 설정), `authorizers.xml`, `login-identity-providers.xml`, 흐름 파일 `flow.json.gz`, 자체 서명 `keystore.p12`/`truststore.p12` |
| `lib/` | NiFi 본체와 기본 NAR(확장 묶음). **직접 jar를 넣지 않습니다** (5강) |
| `extensions/` | 추가 NAR를 넣으면 실행 중에도 자동으로 읽어 들임 |
| `logs/` | `nifi-app.log`, `nifi-bootstrap.log`, `nifi-user.log` |
| 실행 후 생성 | `flowfile_repository/`, `content_repository/`, `provenance_repository/`, `database_repository/`, `state/`, `work/`, `run/` |

### nifi.properties 핵심 키

| 키 | 예시 값 | 설명 |
|---|---|---|
| `nifi.web.https.host` | `127.0.0.1` | 웹 서버가 바인딩할 주소. 기본은 자기 PC만 접속 가능. 다른 PC에서 접속하려면 서버 호스트명이나 `0.0.0.0` |
| `nifi.web.https.port` | `8443` | HTTPS 포트 |
| `nifi.web.http.port` | (비움) | HTTP는 기본 비활성. 2.x에서는 HTTPS 사용이 기본 |
| `nifi.web.proxy.host` | `nifi.example.local:8443` | 브라우저·프록시가 보내는 **Host 헤더 허용 목록**(쉼표 구분) |
| `nifi.web.proxy.context.path` | `/nifi-proxy` | 리버스 프록시 하위 경로로 서비스할 때 |
| `nifi.sensitive.props.key` | 12자 이상 임의 문자열 | 비밀번호 같은 **민감 속성을 흐름 파일 안에서 암호화**하는 키. 잃어버리면 흐름의 비밀번호를 풀 수 없음 |
| `nifi.flow.configuration.file` | `./conf/flow.json.gz` | 캔버스 흐름 저장 파일 |
| `nifi.flowfile.repository.directory` | `./flowfile_repository` | FlowFile 저장소(WAL) |
| `nifi.content.repository.directory.default` | `./content_repository` | Content 저장소 |
| `nifi.provenance.repository.directory.default` | `./provenance_repository` | Provenance 저장소 |
| `nifi.provenance.repository.max.storage.time` / `.size` | `30 days` / `10 GB` | 계보 보관 한도. 먼저 닿는 쪽 기준으로 오래된 기록 삭제 |
| `nifi.queue.backpressure.count` / `.size` | `10000` / `1 GB` | 새 Connection의 Back Pressure 기본값 |

### bootstrap.conf와 힙 메모리

`bootstrap.conf`는 NiFi를 띄우는 **부트스트랩 프로세스**의 설정입니다. 가장 자주 바꾸는 것은 힙입니다. 기본값은 `-Xms1g`, `-Xmx1g`이며, 운영에서는 서버 메모리의 절반 이하(예: 8g~16g)로 잡고 **Xms와 Xmx를 같게** 두는 것이 일반적입니다. 나머지 메모리는 운영체제 파일 캐시가 저장소 디스크를 읽는 데 씁니다.

## 비유로 이해하기

NiFi 설치는 **새 매장 오픈 준비**와 같습니다.

- **JDK 21**은 매장 건물의 **전기 공사**입니다. 전압(버전)이 맞지 않으면 어떤 기계도 켜지지 않습니다.
- **nifi.properties**는 **매장 운영 규정집**입니다. 출입문 위치(호스트·포트), 출입 허용 명단(proxy host), 창고 위치(저장소 경로), 금고 비밀번호(민감 속성 키)가 적혀 있습니다.
- **bootstrap.conf**는 **매장 면적 계약서**입니다. 작업대를 놓을 공간(힙)을 얼마나 빌릴지 정합니다.
- **logs 세 파일**은 **매장 일지**입니다. 영업 기록(app), 개점·폐점 기록(bootstrap), 출입 기록(user)이 따로 있습니다. 문제가 생기면 일지부터 펼칩니다.

## 실습

### 1단계: JDK 21 설치와 JAVA_HOME

```bash
# Ubuntu 22.04/24.04
sudo apt-get update && sudo apt-get install -y openjdk-21-jdk unzip
java -version
echo 'export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64' | sudo tee /etc/profile.d/java21.sh
source /etc/profile.d/java21.sh && echo "$JAVA_HOME"
```

```powershell
# Windows (관리자 PowerShell)
winget install --id Microsoft.OpenJDK.21 -e
# 설치 폴더 이름은 버전에 따라 다르다. 실제 폴더를 확인해 넣는다.
Get-ChildItem "C:\Program Files\Microsoft" -Directory -Filter "jdk-21*"
[Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Microsoft\jdk-21.0.5.11-hotspot", "Machine")
# 새 PowerShell 창을 열고 확인
java -version; $env:JAVA_HOME
```

```text
openjdk version "21.0.5" 2024-10-15
OpenJDK Runtime Environment (build 21.0.5+11-Ubuntu-1ubuntu124.04)
```

### 2단계: 내려받기와 SHA-512 검증

```bash
# 실습 파일: labs/step02/download-verify.sh
# NiFi 2.4.0 바이너리를 내려받고 SHA-512로 검증한 뒤 /opt/nifi 에 설치한다 (Ubuntu 기준)
set -euo pipefail
VER=2.4.0
BASE=https://archive.apache.org/dist/nifi/$VER

cd /tmp
curl -fLO "$BASE/nifi-$VER-bin.zip"
curl -fLO "$BASE/nifi-$VER-bin.zip.sha512"

# .sha512 파일에는 해시 값만 들어 있다 → "해시  파일명" 형식으로 맞춰 검증
echo "$(cat nifi-$VER-bin.zip.sha512)  nifi-$VER-bin.zip" | sha512sum -c -

# 전용 사용자와 설치 폴더 (nifi-current 링크로 버전 교체를 쉽게)
sudo useradd --system --home /opt/nifi --shell /usr/sbin/nologin nifi || true
sudo mkdir -p /opt/nifi /opt/nifi/drivers
sudo unzip -q -o nifi-$VER-bin.zip -d /opt/nifi
sudo ln -sfn /opt/nifi/nifi-$VER /opt/nifi/nifi-current
sudo chown -R nifi:nifi /opt/nifi
ls /opt/nifi/nifi-current
```

```text
nifi-2.4.0-bin.zip: OK
bin  conf  docs  extensions  lib  LICENSE  NOTICE  README
```

Windows에서는 같은 주소에서 zip과 `.sha512`를 받은 뒤 해시를 비교하고 짧은 경로에 풉니다.

```powershell
$expected = (Get-Content .\nifi-2.4.0-bin.zip.sha512).Trim().ToLower()
$actual   = (Get-FileHash .\nifi-2.4.0-bin.zip -Algorithm SHA512).Hash.ToLower()
$expected -eq $actual      # True 여야 한다
Expand-Archive .\nifi-2.4.0-bin.zip -DestinationPath C:\nifi
```

### 3단계: 설정 파일 수정

자기 PC에서만 쓰는 실습이라면 기본값으로도 충분합니다. 다른 PC에서 접속해야 하는 서버라면 아래처럼 바꿉니다. 파일 전체를 바꾸지 말고 **해당 키만** 찾아 고칩니다.

```properties
# 실습 파일: labs/step02/nifi.properties.local
# conf/nifi.properties 에서 아래 키만 찾아 값을 바꾼다 (서버 이름: nifi.example.local 가정)
nifi.web.https.host=0.0.0.0
nifi.web.https.port=8443
nifi.web.proxy.host=nifi.example.local:8443,localhost:8443
# 민감 속성 암호화 키: 12자 이상. 운영에서는 비밀 저장소에 따로 보관
nifi.sensitive.props.key=change-me-to-a-long-random-key
# 저장소를 별도 디스크로 (운영 예시: /data1, /data2, /data3)
nifi.flowfile.repository.directory=/data1/nifi/flowfile_repository
nifi.content.repository.directory.default=/data2/nifi/content_repository
nifi.provenance.repository.directory.default=/data3/nifi/provenance_repository
nifi.provenance.repository.max.storage.time=30 days
nifi.provenance.repository.max.storage.size=10 GB
```

```properties
# 실습 파일: labs/step02/bootstrap.conf.local
# conf/bootstrap.conf 의 힙 설정. 번호(java.arg.N)는 파일에 이미 있는 줄을 고친다
java.arg.2=-Xms4g
java.arg.3=-Xmx4g
```

> [!TIP]
> 민감 속성 키는 명령으로도 설정할 수 있습니다: `./bin/nifi.sh set-sensitive-properties-key <12자 이상 키>`. 이미 흐름이 있을 때 이 명령을 쓰면 기존 암호화 값도 새 키로 다시 암호화합니다.

### 4단계: 계정 지정, 시작·상태·중지

```bash
cd /opt/nifi/nifi-current
# 단일 사용자 계정 지정 (비밀번호 12자 이상). 지정하지 않으면 첫 기동 때 자동 생성
sudo -u nifi ./bin/nifi.sh set-single-user-credentials admin 'nifiStep2026!'
sudo -u nifi ./bin/nifi.sh start
sudo -u nifi ./bin/nifi.sh status
tail -f logs/nifi-app.log          # started 문구와 UI 주소가 나올 때까지 1~2분
# 계정을 지정하지 않았다면 자동 생성 값 찾기
grep -E "Generated (Username|Password)" logs/nifi-app.log
sudo -u nifi ./bin/nifi.sh stop
```

```text
Generated Username [6b1e1a8f-4c1d-4a3e-9b47-2f3a0d9c1e55]
Generated Password [k3Jd9sQ2LmP0xYv7RtW4nHbZ]
```

| 명령 | 동작 |
|---|---|
| `nifi.sh start` | 백그라운드로 기동 |
| `nifi.sh stop` | 정상 종료 (진행 중 작업을 마무리할 시간을 줌) |
| `nifi.sh status` | 실행 여부와 PID |
| `nifi.sh run` | 포그라운드 실행 (Ctrl+C로 종료) |
| `nifi.sh restart` | stop 후 start |
| `nifi.sh diagnostics <파일>` | 스레드·메모리·저장소 상태 진단 덤프 |
| `nifi.sh install` | `/etc/init.d/nifi` 서비스 스크립트 생성 (systemd 유닛을 직접 쓰는 방법을 권장) |

Windows는 `bin\nifi.cmd start`, `bin\nifi.cmd status`, `bin\nifi.cmd stop`, `bin\nifi.cmd run`, `bin\nifi.cmd set-single-user-credentials admin nifiStep2026!` 형태로 같습니다.

### 5단계: systemd 서비스로 등록 (Linux 운영)

```ini
# 실습 파일: labs/step02/nifi.service
# /etc/systemd/system/nifi.service 로 복사한 뒤: sudo systemctl daemon-reload && sudo systemctl enable --now nifi
[Unit]
Description=Apache NiFi
After=network-online.target
Wants=network-online.target

[Service]
Type=forking
User=nifi
Group=nifi
Environment=JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
WorkingDirectory=/opt/nifi/nifi-current
ExecStart=/opt/nifi/nifi-current/bin/nifi.sh start
ExecStop=/opt/nifi/nifi-current/bin/nifi.sh stop
Restart=on-failure
LimitNOFILE=50000
LimitNPROC=10000

[Install]
WantedBy=multi-user.target
```

```bash
sudo cp labs/step02/nifi.service /etc/systemd/system/nifi.service
sudo systemctl daemon-reload && sudo systemctl enable --now nifi
systemctl status nifi --no-pager
```

### 6단계: 접속과 로그 세 종류

브라우저에서 `https://<서버>:8443/nifi`에 접속해 인증서 경고를 확인하고 로그인합니다. 실행 순서와 막혔을 때 돌아갈 곳은 아래 그림과 같습니다.

![NiFi 설치와 첫 접속 순서](/diagrams/nifi-install.svg)
*그림 2-2. JDK 확인 → 압축 해제 → 설정 → 실행 → 로그인. 막히면 해당 칸의 확인 방법으로 돌아간다*

| 로그 | 언제 보나 | 예시 내용 |
|---|---|---|
| `logs/nifi-app.log` | 거의 항상. Processor 오류, Controller Service 예외, 초기 계정 | `ERROR [Timer-Driven Process Thread-3] o.a.n.p.standard.PutDatabaseRecord ...` |
| `logs/nifi-bootstrap.log` | 시작 직후 꺼질 때, 종료가 오래 걸릴 때 | `Command: /usr/lib/jvm/... -Xms4g -Xmx4g ...`, `NiFi never started. Will not restart NiFi` |
| `logs/nifi-user.log` | 로그인 실패, 권한 거부 | 인증 성공·실패와 사용자 이름 |

## 자주 하는 실수

| 증상 (로그 문구) | 원인 | 해결 |
|---|---|---|
| `java.net.BindException: Address already in use` | 8443을 다른 프로세스가 사용 | `sudo ss -ltnp \| grep 8443` (Windows: `netstat -ano \| findstr :8443`)로 확인 후 종료하거나 `nifi.web.https.port` 변경 |
| `UnsupportedClassVersionError ... class file version 65.0 ... only recognizes class file versions up to 61.0` | Java 17 이하로 실행 | JDK 21 설치, `JAVA_HOME`과 `java -version` 재확인, `bootstrap.conf`의 `java=` 줄 확인 |
| `java.nio.file.AccessDeniedException: ./flowfile_repository` | root로 한 번 실행해 폴더 소유자가 root가 됨 | `sudo chown -R nifi:nifi /opt/nifi` 후 nifi 사용자로 다시 시작 |
| 브라우저에 `The request contained an invalid host header` | 접속한 호스트:포트가 허용 목록에 없음 | `nifi.web.proxy.host`에 그 주소:포트 추가 후 재시작 |
| 다른 PC에서 접속 시 연결 거부 | `nifi.web.https.host=127.0.0.1` (기본) 또는 방화벽 | 호스트를 서버 주소/`0.0.0.0`으로, 방화벽에서 8443 허용 |
| 로그인 시 비밀번호가 맞는데 실패 | `set-single-user-credentials` 비밀번호가 12자 미만이라 반영 안 됨 | 12자 이상으로 다시 실행 후 재시작 |
| Windows에서 창이 바로 닫힘 | 경로에 공백·한글, 또는 JAVA_HOME 미설정 | `C:\nifi`처럼 짧은 경로로 옮기고 `nifi.cmd run`으로 오류 문구 확인 |

> [!WARNING]
> `nifi.sensitive.props.key`를 잊어버리면 `flow.json.gz` 안에 암호화된 DB 비밀번호 등을 다시 풀 수 없습니다. 키를 바꾸려면 반드시 `set-sensitive-properties-key` 명령을 쓰고, 키는 비밀 저장소에 따로 보관하세요.

## 정리

- NiFi 2.x는 **Java 21**이 필요합니다. 내려받은 zip은 **SHA-512**로 검증하고 `/opt/nifi/nifi-current`처럼 짧은 경로에 풉니다.
- **nifi.properties** = 주소·포트·proxy host·저장소 경로·민감 속성 키, **bootstrap.conf** = 힙 메모리.
- `nifi.sh start | stop | status | run`, Windows는 `nifi.cmd`. 운영 Linux는 **systemd 유닛**으로 등록합니다.
- 문제가 생기면 **nifi-app.log → nifi-bootstrap.log → nifi-user.log** 순서로 읽습니다.
- 다음 단계 [캔버스와 Processor 설정 창](/learn/web-ui)에서 로그인 뒤 보이는 화면을 구석구석 익힙니다.
