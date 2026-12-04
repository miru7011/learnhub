export type Block =
  | { type: "p"; text: string }
  | { type: "list"; items: string[] }
  | { type: "code"; title: string; lang: string; code: string }
  | { type: "callout"; tone: "tip" | "warn"; title: string; text: string }
  | { type: "properties"; title: string; rows: { key: string; value: string; hint: string }[] };

export interface QuizItem {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface Lesson {
  step: number;
  slug: string;
  title: string;
  subtitle: string;
  duration: string;
  diagram: string;
  diagramAlt: string;
  diagramCaption: string;
  seeFirst: { label: string; text: string }[];
  objectives: string[];
  sections: { heading: string; blocks: Block[] }[];
  troubles: { error: string; fix: string }[];
  quiz: QuizItem[];
}

export const curriculum: Lesson[] = [
  {
    step: 1,
    slug: "overview",
    title: "NiFi가 데이터를 옮기는 방식",
    subtitle: "FlowFile, Processor, Connection, Process Group",
    duration: "40분",
    diagram: "nifi-architecture.svg",
    diagramAlt: "FlowFile의 Content와 Attributes, 두 Processor, Connection 큐, 세 저장소의 관계도",
    diagramCaption: "그림 1. 데이터 한 건은 FlowFile이고, Processor 사이를 Connection 큐가 잇습니다.",
    seeFirst: [
      { label: "FlowFile", text: "옮기는 데이터 한 건입니다. 파일 바이트(Content)와 이름표(Attributes)가 붙어 있습니다." },
      { label: "Processor", text: "일을 하는 상자입니다. GetFile은 꺼내고, PutDatabaseRecord는 표에 넣습니다." },
      { label: "Connection", text: "상자 사이의 큐입니다. 개수가 쌓이면 Back Pressure로 앞 상자가 잠시 쉽니다." },
      { label: "세 저장소", text: "속성 위치, 바이트, 지나온 기록(Provenance)을 디스크에 나눠 둡니다." },
    ],
    objectives: [
      "FlowFile이 Content와 Attributes로 나뉜다는 것을 그림에서 짚습니다.",
      "Processor와 Connection이 하는 일을 한 문장으로 말합니다.",
      "Provenance가 화면의 어느 개념인지 연결합니다.",
    ],
    sections: [
      {
        heading: "NiFi는 선을 그어서 만드는 ETL입니다",
        blocks: [
          { type: "p", text: "Apache NiFi는 데이터를 꺼내서, 고치고, 다른 곳에 넣는 프로그램입니다. 코드를 한 파일로 작성하는 대신 웹 캔버스에 상자를 놓고 선으로 잇습니다. 이 방식을 Flow-Based Programming이라고 부릅니다." },
          { type: "p", text: "상자를 더블클릭하면 설정 창이 열리고, 칸에 경로·주소·계정만 채웁니다. 그래서 설치와 운영을 맡은 사람이 SQL과 설정에 익숙하면 Java를 작성하지 않고도 파이프라인을 바꿀 수 있습니다. 복잡한 변환만 스크립트 Processor로 빠져나갑니다." },
          { type: "list", items: [
            "FlowFile — 지금 흐르고 있는 데이터 한 건",
            "Processor — 그 한 건에 일을 시키는 상자",
            "Connection — 다음 상자로 넘어가기 전에 기다리는 큐",
            "Process Group — 여러 상자를 접어 둔 폴더",
            "Controller Service — DB 연결처럼 여러 상자가 나눠 쓰는 설정",
          ]},
        ],
      },
      {
        heading: "Content와 Attributes를 나눠 보는 이유",
        blocks: [
          { type: "p", text: "CSV 파일 하나를 NiFi가 집으면 FlowFile이 생깁니다. Content는 파일 내용 그대로입니다. Attributes에는 filename=orders.csv, path=/data/in, uuid=… 같은 이름표가 붙습니다. 다음 Processor는 파일을 다시 열지 않고 Attributes만 보고 분기할 수 있습니다." },
          { type: "callout", tone: "tip", title: "화면에서 확인하는 곳", text: "큐에 쌓인 FlowFile을 목록으로 연 뒤 한 건을 누르면 Attributes 탭과 Content 탭이 분리되어 있습니다. 그림의 두 칸이 그 탭입니다." },
        ],
      },
      {
        heading: "큐가 빨개도 당장 고장은 아닙니다",
        blocks: [
          { type: "p", text: "Connection에는 Back Pressure 한도가 있습니다. 기본으로 큐에 FlowFile이 약 1만 개 또는 1GB가 쌓이면 앞 Processor가 멈춥니다. 뒤 단계가 느린데 앞 단계가 계속 읽으면 디스크가 차므로, NiFi가 일부러 속도를 맞추는 장치입니다." },
          { type: "p", text: "Provenance Repository는 ‘이 파일이 GetFile을 12:01에 지나 PutDatabaseRecord에서 실패했다’는 기록입니다. 캔버스에서 데이터 계보를 열 때 읽는 저장소가 그림 오른쪽 아래 칸입니다." },
        ],
      },
    ],
    troubles: [
      { error: "큐가 빨간색이고 앞 Processor가 멈춤", fix: "Back Pressure입니다. 뒤 Processor가 Running인지, failure 관계가 연결됐는지 먼저 봅니다. 한도를 올리기 전에 소비가 멈춘 이유를 찾습니다." },
      { error: "Content를 열었더니 속성이 안 보임", fix: "같은 FlowFile 창의 Attributes 탭으로 바꿉니다. 본문과 이름표는 저장소도 다릅니다." },
    ],
    quiz: [
      { question: "FlowFile 한 건을 이루는 두 부분은 무엇입니까?", options: ["테이블과 인덱스", "Content와 Attributes", "스케줄과 캘린더", "노드와 파드"], answer: 1, explanation: "Content는 바이트이고 Attributes는 filename 같은 이름표입니다." },
      { question: "Connection이 가득한 뒤 앞 Processor가 잠시 멈추는 기능은?", options: ["Provenance", "Funnel", "Back Pressure", "Process Group"], answer: 2, explanation: "큐 한도를 넘으면 생산을 늦춰 디스크를 지킵니다." },
      { question: "데이터 계보(언제 어느 상자를 지났는지)를 보관하는 저장소는?", options: ["Content Repository", "FlowFile Repository", "Provenance Repository", "Extension 폴더"], answer: 2, explanation: "Provenance Repository가 처리 이력을 남깁니다." },
    ],
  },
  {
    step: 2,
    slug: "install",
    title: "설치하고 웹 화면에 로그인",
    subtitle: "JDK 21, nifi.properties, 첫 관리자 계정",
    duration: "70분",
    diagram: "nifi-install.svg",
    diagramAlt: "JDK 확인, 압축 해제, 설정 파일, 실행, 웹 로그인으로 이어지는 다섯 단계",
    diagramCaption: "그림 2. 1번 JDK부터 5번 로그인까지, 막히면 그 칸에 적힌 확인 방법으로 돌아갑니다.",
    seeFirst: [
      { label: "1 JDK", text: "NiFi 2는 Java 21이 필요합니다. java -version에 21이 보여야 다음으로 갑니다." },
      { label: "2 압축 해제", text: "bin, conf, lib, logs, extensions가 보이면 올바른 폴더입니다." },
      { label: "3 설정 파일", text: "포트와 호스트는 conf/nifi.properties, 메모리는 conf/bootstrap.conf 입니다." },
      { label: "4·5 실행과 로그인", text: "로그에 Started가 보인 뒤 https://127.0.0.1:8443/nifi 로 들어갑니다." },
    ],
    objectives: [
      "Java 21과 JAVA_HOME을 확인합니다.",
      "로컬 실습용 포트와 힙 메모리를 설정 파일에서 바꿉니다.",
      "초기 관리자 비밀번호를 로그에서 찾거나 다시 지정하고 UI에 로그인합니다.",
    ],
    sections: [
      {
        heading: "1. JDK 21",
        blocks: [
          { type: "p", text: "예시는 NiFi 2.4.0 바이너리입니다. 받은 압축 파일의 버전 숫자만 본인 파일에 맞추면 됩니다. 운영체제에 다른 Java가 먼저 잡혀 있으면 NiFi가 그쪽으로 뜨다가 바로 종료됩니다." },
          { type: "code", title: "Ubuntu — OpenJDK 21", lang: "bash", code: "sudo apt-get update\nsudo apt-get install -y openjdk-21-jdk\njava -version\nsudo update-alternatives --config java\n# 출력에 나온 21 경로의 부모(bin의 상위)를 JAVA_HOME으로\necho 'export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64' >> ~/.bashrc\necho 'export PATH=\"$JAVA_HOME/bin:$PATH\"' >> ~/.bashrc\nsource ~/.bashrc\njava -version" },
          { type: "code", title: "Windows — JAVA_HOME", lang: "powershell", code: "winget install Microsoft.OpenJDK.21\njava -version\n# 예: C:\\Program Files\\Microsoft\\jdk-21.0.5-hotspot\n[System.Environment]::SetEnvironmentVariable('JAVA_HOME', 'C:\\Program Files\\Microsoft\\jdk-21.0.5-hotspot', 'Machine')\n$env:JAVA_HOME = [System.Environment]::GetEnvironmentVariable('JAVA_HOME','Machine')\n$env:Path = \"$env:JAVA_HOME\\bin;\" + $env:Path\njava -version" },
          { type: "callout", tone: "warn", title: "21이 아니면 멈추기", text: "openjdk version \"21로 시작하지 않으면 압축을 풀지 않습니다. 8이나 17이 기본이면 NiFi 2 프로세스가 기동 로그에 Unsupported class file을 남기고 죽습니다." },
        ],
      },
      {
        heading: "2. 압축을 풀고 폴더를 확인",
        blocks: [
          { type: "code", title: "Ubuntu", lang: "bash", code: "sudo mkdir -p /opt/nifi\nsudo unzip nifi-2.4.0-bin.zip -d /opt/nifi\nsudo chown -R \"$USER\" /opt/nifi/nifi-2.4.0\ncd /opt/nifi/nifi-2.4.0\nls\n# bin  conf  lib  logs  extensions  README 가 보여야 합니다" },
          { type: "code", title: "Windows", lang: "powershell", code: "Expand-Archive .\\nifi-2.4.0-bin.zip -DestinationPath C:\\nifi\ncd C:\\nifi\\nifi-2.4.0\nGet-ChildItem -Name\n# bin, conf, lib, logs, extensions" },
          { type: "list", items: [
            "bin — nifi.sh / nifi.cmd",
            "conf — nifi.properties, bootstrap.conf, 인증서",
            "lib — NiFi 자체 라이브러리. JDBC jar는 여기 넣지 않습니다.",
            "logs — nifi-app.log, nifi-bootstrap.log",
            "extensions — 추가 NAR. 기본 실습에서는 비워 둡니다.",
          ]},
        ],
      },
      {
        heading: "3. 포트, 호스트, 메모리",
        blocks: [
          { type: "p", text: "로컬 실습은 자기 PC에서만 열리게 127.0.0.1로 묶습니다. 기본 HTTPS 포트는 8443입니다. 이미 쓰면 8444처럼 빈 포트로 바꿉니다. 값을 바꾼 파일은 conf/nifi.properties 입니다." },
          { type: "code", title: "conf/nifi.properties — 로컬 실습 값", lang: "properties", code: "nifi.web.https.host=127.0.0.1\nnifi.web.https.port=8443\nnifi.web.proxy.host=127.0.0.1:8443\nnifi.remote.input.host=127.0.0.1\n# HTTP는 끄고 HTTPS만 사용 (기본값 유지)\nnifi.web.http.port=" },
          { type: "code", title: "conf/bootstrap.conf — 힙", lang: "properties", code: "# 번호는 파일에 이미 있는 java.arg 번호에 맞춥니다. 없는 번호만 추가하세요.\njava.arg.2=-Xms1g\njava.arg.3=-Xmx2g" },
          { type: "callout", tone: "tip", title: "메모리가 8GB보다 작은 PC", text: "Xms512m, Xmx1g로 낮춥니다. 부족하면 로그에 OutOfMemoryError가 남고 UI가 멈춥니다." },
        ],
      },
      {
        heading: "4. 실행하고 5. 로그인",
        blocks: [
          { type: "code", title: "Ubuntu 실행과 상태", lang: "bash", code: "cd /opt/nifi/nifi-2.4.0\n./bin/nifi.sh start\n./bin/nifi.sh status\n# 기동이 끝날 때까지 1~2분. 로그를 따라갑니다.\ntail -f logs/nifi-app.log" },
          { type: "code", title: "Windows 실행", lang: "powershell", code: "cd C:\\nifi\\nifi-2.4.0\n.\\bin\\nifi.cmd start\nGet-Content .\\logs\\nifi-app.log -Wait -Tail 30" },
          { type: "p", text: "로그에 NiFi has started 와 비슷한 줄이 보이면 브라우저에서 https://127.0.0.1:8443/nifi 를 엽니다. 자체 서명이라 브라우저가 경고합니다. 로컬 실습에서는 고급 → 계속 진행으로 들어갑니다." },
          { type: "p", text: "첫 계정은 설치 직후 logs/nifi-app.log 에 한 번 찍힙니다. Generated Username 과 Generated Password 를 찾습니다. 지나쳤으면 프로세스를 멈추고 비밀번호를 다시 지정합니다." },
          { type: "code", title: "비밀번호를 직접 지정", lang: "bash", code: "./bin/nifi.sh stop\n./bin/nifi.sh set-single-user-credentials admin 'LabPassword123!'\n./bin/nifi.sh start\n# Windows는 bin\\nifi.cmd stop / set-single-user-credentials / start" },
          { type: "p", text: "로그인 뒤 빈 캔버스와 위쪽 도구막대가 보이면 이 단계는 끝난 것입니다. 상단의 상태 아이콘이 초록에 가깝고, 캔버스 가운데에 안내 문구가 있습니다." },
        ],
      },
    ],
    troubles: [
      { error: "Address already in use: 8443", fix: "다른 프로그램이 8443을 씁니다. nifi.web.https.port와 nifi.web.proxy.host의 포트를 같이 8444 등으로 바꾸고 다시 시작합니다." },
      { error: "java: command not found 또는 class file version", fix: "JAVA_HOME이 JDK 21을 가리키는지 새 터미널에서 java -version으로 확인합니다. 서비스를 그 환경에서 다시 시작합니다." },
      { error: "로그는 도는데 브라우저가 연결을 거절", fix: "기동이 끝나기 전일 수 있습니다. nifi-app.log에 started가 있는지 봅니다. host를 127.0.0.1로 뒀다면 localhost 대신 그 주소로 접속합니다." },
      { error: "Windows에서 시작 창이 바로 닫힘", fix: "cmd에서 nifi.cmd start를 실행해 오류를 읽고, 설치 경로에 공백·한글이 있으면 C:\\nifi 처럼 짧은 경로로 옮깁니다." },
    ],
    quiz: [
      { question: "이 실습의 NiFi 2를 기동하는 Java 버전은?", options: ["8", "11", "17", "21"], answer: 3, explanation: "NiFi 2 계열은 Java 21이 필요합니다." },
      { question: "로컬에서 웹 포트를 바꾸는 파일은?", options: ["conf/bootstrap.conf", "conf/nifi.properties", "lib/nifi.jar", "logs/nifi-app.log"], answer: 1, explanation: "nifi.web.https.port는 nifi.properties에 있습니다. bootstrap.conf는 힙 메모리입니다." },
      { question: "초기 비밀번호를 다시 만들 때 쓰는 명령은?", options: ["nifi.sh reset-ui", "nifi.sh set-single-user-credentials", "nifi.sh purge-queues", "nifi.sh status"], answer: 1, explanation: "stop 한 뒤 set-single-user-credentials로 사용자와 비밀번호를 지정합니다." },
    ],
  },
  {
    step: 3,
    slug: "web-ui",
    title: "웹 화면에서 상자를 넣고 선을 잇기",
    subtitle: "캔버스, 도구막대, 설정 탭, Relationship",
    duration: "60분",
    diagram: "nifi-ui.svg",
    diagramAlt: "위 도구막대, 왼쪽 Operate 팔레트, 가운데 캔버스, 오른쪽 Processor 설정 탭을 표시한 화면 지도",
    diagramCaption: "그림 3. 메뉴 이름은 이 네 구역 안에 있습니다. 오른쪽 설정창의 Properties가 다음에 가장 많이 엽니다.",
    seeFirst: [
      { label: "위 도구막대", text: "Processor, Input, Output, Process Group, Funnel을 캔버스로 끌어 옵니다." },
      { label: "왼쪽 Operate", text: "상자를 선택한 뒤 시작·정지를 누릅니다. 설정이 덜 되면 시작이 거절됩니다." },
      { label: "캔버스", text: "상자의 아래 점이 Relationship입니다. success는 초록, 비어 있는 failure는 빨간 경고로 보면 됩니다." },
      { label: "설정 탭", text: "Settings, Scheduling, Properties, Relationships, Comments. 저장은 APPLY입니다." },
    ],
    objectives: [
      "도구막대에서 Processor를 캔버스에 놓습니다.",
      "설정 창의 다섯 탭이 각각 무엇을 바꾸는지 말합니다.",
      "success와 failure를 서로 다른 다음 단계에 연결합니다.",
    ],
    sections: [
      {
        heading: "빈 캔버스에 GetFile 하나",
        blocks: [
          { type: "list", items: [
            "위 도구막대의 Processor 아이콘을 캔버스로 끌어 놓습니다.",
            "검색창에 GetFile 을 입력하고 Add를 누릅니다.",
            "생긴 상자를 더블클릭합니다. 오른쪽 그림의 설정창이 열립니다.",
            "Properties 탭에서 Input Directory에 실습 폴더를 적습니다.",
            "APPLY를 누릅니다. 창을 그냥 닫으면 저장되지 않습니다.",
          ]},
          { type: "properties", title: "GetFile — Properties 예시", rows: [
            { key: "Input Directory", value: "/data/nifi/in", hint: "읽을 폴더의 절대 경로입니다. Windows 예: C:\\nifi-lab\\in . 폴더는 미리 만들어 두어야 합니다." },
            { key: "Keep Source File", value: "true", hint: "true면 원본 파일을 남겨 실습을 반복할 수 있습니다. 운영에서 true로 두면 같은 파일을 계속 읽습니다." },
            { key: "Recurse Subdirectories", value: "false", hint: "하위 폴더까지 들어갈지는 실습에서 false로 둡니다." },
            { key: "File Filter", value: "[^\\.].*\\.csv", hint: "숨김 파일을 제외하고 csv만 집습니다. 정규식입니다." },
            { key: "Polling Interval", value: "10 sec", hint: "몇 초마다 폴더를 볼지입니다. Scheduling의 타이머와 함께 동작합니다." },
          ]},
        ],
      },
      {
        heading: "Scheduling과 Relationships",
        blocks: [
          { type: "p", text: "Scheduling 탭의 Scheduling Strategy를 Timer driven으로 두면 Run Schedule의 0 sec, 10 sec 같은 간격으로 깨어납니다. CRON driven은 0 0 * * * ? 처럼 매시 정각에만 실행할 때 씁니다. 실습은 Timer driven, 10 sec가 보기 쉽습니다." },
          { type: "p", text: "Relationships 탭에는 success와 failure가 있습니다. 자동 종료(terminate)에 체크하면 그 결과는 다음 상자로 가지 않고 버려집니다. 실습에서는 failure를 종료하지 말고, 캔버스에 LogAttribute나 Funnel을 하나 더 놓아 failure 점에서 그 상자로 선을 끕니다. 선을 끌 때 관계 이름을 체크해야 연결됩니다." },
          { type: "callout", tone: "warn", title: "시작이 안 될 때", text: "상자가 노란 느낌표이면 필수 속성이 비었거나, 연결하지 않은 Relationship이 있습니다. 왼쪽 Operate의 시작은 그 다음에 누릅니다." },
        ],
      },
      {
        heading: "Process Group과 Funnel",
        blocks: [
          { type: "p", text: "Process Group은 그림 1에서 말한 폴더입니다. 도구막대에서 끌어다 놓고 더블클릭으로 들어갑니다. 위쪽 빵부스러기로 나옵니다. Input Port와 Output Port는 그룹 안팎으로 FlowFile을 통과시키는 문입니다." },
          { type: "p", text: "Funnel은 일을 하지 않는 깔때기입니다. 여러 failure를 한곳으로 모을 때 씁니다. 모아 둔 뒤 LogAttribute로 이어 속성을 로그에 남기면 실패 원인을 읽기 쉽습니다." },
        ],
      },
    ],
    troubles: [
      { error: "GetFile이 파일을 가져오지 않음", fix: "Input Directory가 존재하는지, NiFi를 실행한 계정에 읽기 권한이 있는지, File Filter가 파일 이름과 맞는지 확인합니다. Keep Source File이 false면 한 번 읽힌 파일은 폴더에서 사라집니다." },
      { error: "'is invalid because Relationship failure is not connected'", fix: "failure를 다른 상자에 연결하거나, Relationships 탭에서 failure를 terminate로 체크한 뒤 APPLY 합니다." },
      { error: "APPLY 없이 닫았더니 값이 사라짐", fix: "설정창 아래 APPLY를 눌러야 캔버스에 반영됩니다. 다시 열어 값을 입력합니다." },
    ],
    quiz: [
      { question: "Processor 설정을 캔버스에 반영하는 버튼은?", options: ["SAVE DRAFT", "APPLY", "ENABLE", "PROVENANCE"], answer: 1, explanation: "설정창의 APPLY를 눌러야 속성이 저장됩니다." },
      { question: "매시 정각에만 실행하려면 Scheduling Strategy로 무엇을 고릅니까?", options: ["Timer driven", "CRON driven", "Primary node only", "Funnel"], answer: 1, explanation: "CRON driven과 Run Schedule의 크론 식을 같이 씁니다. Timer driven은 초 간격입니다." },
      { question: "failure를 다음 단계로 보내지 않고 버릴 때 하는 일은?", options: ["Processor를 삭제한다", "Relationships에서 해당 관계를 terminate한다", "JAVA_HOME을 지운다", "Content Repository를 지운다"], answer: 1, explanation: "연결하지 않을 관계는 terminate로 끝내야 시작이 허용됩니다." },
    ],
  },
  {
    step: 4,
    slug: "database",
    title: "DB에 붙는 연결 풀 만들기",
    subtitle: "JDBC jar와 DBCPConnectionPool",
    duration: "80분",
    diagram: "nifi-db.svg",
    diagramAlt: "Processor, DBCPConnectionPool, JDBC jar, 대상 DB가 위에서 아래로 연결된 구조",
    diagramCaption: "그림 4. 위에서 아래로 설정합니다. Processor의 칸은 풀 이름을 고르는 일만 합니다.",
    seeFirst: [
      { label: "1 Processor", text: "Database Connection Pooling Service 속성에서 만든 풀을 선택만 합니다." },
      { label: "2 DBCPConnectionPool", text: "Controller Service입니다. URL, 드라이버 클래스, jar 경로, 계정이 여기에 있습니다." },
      { label: "3 JDBC jar", text: "NiFi가 아니라 DB 회사가 제공하는 파일입니다. 디스크 경로를 Driver Location에 적습니다." },
      { label: "4 대상 DB", text: "PostgreSQL, MySQL, Oracle 중 실제로 접속할 서버입니다. 풀을 Enable 해야 연결 테스트가 됩니다." },
    ],
    objectives: [
      "JDBC jar를 NiFi lib가 아닌 별도 폴더에 두고 경로를 적습니다.",
      "DBCPConnectionPool의 필수 칸을 예시 값으로 채웁니다.",
      "서비스를 Enable 하고, 실패하면 드라이버 경로와 URL부터 확인합니다.",
    ],
    sections: [
      {
        heading: "jar를 두는 위치",
        blocks: [
          { type: "p", text: "드라이버는 NiFi의 lib에 섞지 않습니다. 업그레이드할 때 덮어쓰기 쉽고, 어느 DB용인지 구분하기 어렵습니다. /opt/nifi/drivers 또는 C:\\nifi\\drivers 를 만들어 그 절대 경로를 적습니다." },
          { type: "code", title: "PostgreSQL 드라이버 예시", lang: "bash", code: "sudo mkdir -p /opt/nifi/drivers\n# https://jdbc.postgresql.org/ 에서 postgresql-42.7.4.jar 를 받아 넣습니다\nsudo cp postgresql-42.7.4.jar /opt/nifi/drivers/\nls -l /opt/nifi/drivers/postgresql-42.7.4.jar\n# NiFi 실행 계정이 이 파일을 읽을 수 있어야 합니다" },
          { type: "list", items: [
            "PostgreSQL — org.postgresql.Driver, jdbc:postgresql://호스트:5432/데이터베이스",
            "MySQL — com.mysql.cj.jdbc.Driver, jdbc:mysql://호스트:3306/데이터베이스",
            "Oracle — oracle.jdbc.OracleDriver, jdbc:oracle:thin:@호스트:1521/서비스이름",
          ]},
        ],
      },
      {
        heading: "Controller Service 만들기",
        blocks: [
          { type: "list", items: [
            "캔버스 빈 곳에서 메뉴를 열고 Controller Settings를 선택합니다. 루트 그룹의 Controller Services 탭이 열립니다.",
            "오른쪽 + 를 누르고 DBCPConnectionPool 을 검색해 Add 합니다.",
            "톱니 아이콘으로 설정을 열고 Properties에 아래 표를 옮깁니다.",
            "APPLY 후 목록에서 번개 아이콘(Enable)을 누릅니다. 상태가 Enabled가 되어야 합니다.",
            "Validate 또는 사용하려는 Processor를 시작했을 때 오류가 없으면 연결이 된 것입니다.",
          ]},
          { type: "properties", title: "DBCPConnectionPool — 로컬 PostgreSQL 예시", rows: [
            { key: "Database Connection URL", value: "jdbc:postgresql://127.0.0.1:5432/orders", hint: "JDBC URL입니다. 포트와 데이터베이스 이름이 실제 서버와 다르면 드라이버가 맞아도 연결이 거절됩니다." },
            { key: "Database Driver Class Name", value: "org.postgresql.Driver", hint: "jar 안의 클래스 이름입니다. 파일 이름이 아닙니다. MySQL은 com.mysql.cj.jdbc.Driver 입니다." },
            { key: "Database Driver Location(s)", value: "/opt/nifi/drivers/postgresql-42.7.4.jar", hint: "서버에서 NiFi 프로세스가 읽는 절대 경로입니다. URL이 아니라 파일이어야 합니다. Windows는 C:\\nifi\\drivers\\postgresql-42.7.4.jar" },
            { key: "Database User", value: "nifi_etl", hint: "이 계정에 대상 테이블의 SELECT 또는 INSERT 권한이 있어야 합니다. 슈퍼유저를 실습 밖으로 가져가지 않습니다." },
            { key: "Password", value: "••••••••", hint: "속성 값으로 저장됩니다. 민감 값으로 표시되며 흐름을 내보낼 때 포함되지 않게 할 수 있습니다. 실습 비밀번호를 운영과 같이 쓰지 않습니다." },
            { key: "Max Wait Time", value: "500 millis", hint: "풀에서 연결을 얼마나 기다릴지입니다. DB가 꺼져 있으면 이 시간 뒤에 Processor가 failure로 보냅니다." },
            { key: "Max Total Connections", value: "8", hint: "동시에 열 연결 수입니다. 실습은 8이면 충분합니다. DB의 max_connections보다 크면 DB가 거절합니다." },
          ]},
          { type: "callout", tone: "tip", title: "레코드용 Reader / Writer", text: "표 단위로 다룰 때는 같은 Controller Services 화면에 JsonTreeReader, CSVReader, JsonRecordSetWriter도 추가합니다. ConvertRecord와 PutDatabaseRecord의 Record Reader, Record Writer 칸에서 이 서비스를 고릅니다. 서비스는 만든 뒤 Enable 해야 목록에 정상으로 나옵니다." },
        ],
      },
      {
        heading: "Enable이 실패할 때 읽는 순서",
        blocks: [
          { type: "p", text: "서비스 행 오른쪽 말풍선에 검증 오류가 나옵니다. 문구에 ClassNotFound 또는 No suitable driver가 있으면 Driver Location 경로가 틀렸거나 실행 계정이 파일을 못 읽습니다. Connection refused는 URL의 호스트·포트이고, password authentication failed는 계정입니다. 드라이버 문제와 접속 문제를 이 문장으로 가릅니다." },
        ],
      },
    ],
    troubles: [
      { error: "No suitable driver / ClassNotFoundException", fix: "Driver Class Name과 jar가 같은 DB 제품인지 확인합니다. 경로는 NiFi 서버 기준 절대 경로이고, lib에 넣었다면 Location에도 그 전체 경로를 적어야 합니다. 수정 후 Disable → Enable." },
      { error: "Connection refused 127.0.0.1:5432", fix: "DB 프로세스가 떠 있는지, listen 주소가 127.0.0.1인지 확인합니다. NiFi와 DB가 다른 머신이면 URL의 호스트를 DB 주소로 바꿉니다." },
      { error: "서비스가 Enabling에서 멈춤", fix: "nifi-app.log의 해당 시각 예외를 봅니다. 방화벽, SSL 옵션(PostgreSQL sslmode), 비밀번호 특수문자를 의심합니다. Invalid면 속성 검증 실패이므로 빨간 칸을 다시 채웁니다." },
    ],
    quiz: [
      { question: "여러 Processor가 나눠 쓰는 DB 연결 설정 타입은?", options: ["Funnel", "DBCPConnectionPool", "GetFile", "Provenance"], answer: 1, explanation: "DBCPConnectionPool은 Controller Service입니다. Processor는 그 이름을 선택만 합니다." },
      { question: "Database Driver Location에 들어가는 값은?", options: ["JDBC URL", "드라이버 jar의 디스크 경로", "테이블 이름", "NiFi 포트"], answer: 1, explanation: "jar 파일의 절대 경로입니다. URL은 Database Connection URL 칸입니다." },
      { question: "풀을 Processor에서 쓰려면 마지막에 해야 하는 일은?", options: ["서비스를 Enable 한다", "nifi.sh stop", "Funnel을 삭제한다", "Attributes를 지운다"], answer: 0, explanation: "Disabled 서비스는 Processor 속성에서 선택할 수 없거나 시작 시 실패합니다." },
    ],
  },
  {
    step: 5,
    slug: "etl-pipelines",
    title: "세 가지 ETL을 같은 뼈대로",
    subtitle: "DB, CSV, API에서 표로 넣기",
    duration: "90분",
    diagram: "nifi-etl.svg",
    diagramAlt: "원본에서 추출, 변환, PutDatabaseRecord 적재로 가고 failure는 아래로 빠지는 ETL 흐름",
    diagramCaption: "그림 5. A·B·C는 왼쪽 원본과 추출 상자만 다릅니다. 적재와 실패 분기는 같습니다.",
    seeFirst: [
      { label: "원본 세 칸", text: "A는 다른 DB 표, B는 CSV 폴더, C는 HTTP JSON입니다." },
      { label: "추출", text: "QueryDatabaseTableRecord, GetFile, InvokeHTTP 중 하나를 고릅니다." },
      { label: "변환", text: "ConvertRecord 또는 EvaluateJsonPath / JoltTransformJSON으로 표에 맞게 바꿉니다." },
      { label: "success / failure", text: "적재 성공은 종료, 실패는 로그나 재시도 큐로 아래로 빼 둡니다." },
    ],
    objectives: [
      "그림의 뼈대에 맞춰 실습 A·B·C의 Processor 이름을 배치합니다.",
      "PutDatabaseRecord가 4단계의 풀과 Record Reader를 참조하게 합니다.",
      "Provenance와 흐름 JSON 백업을 한 번씩 수행합니다.",
    ],
    sections: [
      {
        heading: "공통으로 미리 만들 대상 표",
        blocks: [
          { type: "p", text: "세 실습 모두 마지막은 같은 PostgreSQL 표입니다. 계정 nifi_etl 에 INSERT 권한이 있어야 합니다." },
          { type: "code", title: "대상 표", lang: "sql", code: "CREATE TABLE IF NOT EXISTS public.orders_in (\n  id          bigint PRIMARY KEY,\n  customer    text NOT NULL,\n  amount      numeric(12,2) NOT NULL,\n  loaded_at   timestamptz NOT NULL DEFAULT now()\n);" },
        ],
      },
      {
        heading: "실습 A — DB에서 DB로",
        blocks: [
          { type: "p", text: "원본 표 orders_src 가 있다고 가정합니다. 캔버스에 QueryDatabaseTableRecord → ConvertRecord → PutDatabaseRecord 를 놓고 success만 다음으로 잇습니다. 각 failure는 LogAttribute로 모읍니다." },
          { type: "properties", title: "QueryDatabaseTableRecord", rows: [
            { key: "Database Connection Pooling Service", value: "DBCPConnectionPool", hint: "4단계에서 Enable 해 둔 풀을 고릅니다. 원본 DB가 다르면 풀을 하나 더 만듭니다." },
            { key: "Table Name", value: "orders_src", hint: "읽을 표 이름입니다. 스키마가 필요하면 별도 속성 Database Schema에 public을 적습니다." },
            { key: "Maximum-value Columns", value: "id", hint: "다음에 이어서 읽을 때 id가 커진 행만 가져옵니다. 매번 전체를 읽게 하려면 비우고 실행 전략을 이해한 뒤 씁니다." },
            { key: "Record Writer", value: "JsonRecordSetWriter", hint: "꺼낸 행을 JSON 레코드로 넘깁니다. Writer 서비스도 Enable 상태여야 합니다." },
          ]},
          { type: "properties", title: "PutDatabaseRecord", rows: [
            { key: "Database Connection Pooling Service", value: "DBCPConnectionPool", hint: "대상 DB 풀입니다. 실습에서 원본과 같으면 같은 풀을 고릅니다." },
            { key: "Statement Type", value: "INSERT", hint: "행을 새로 넣습니다. 같은 키를 덮어쓰려면 UPSERT와 Update Keys를 따로 익힙니다." },
            { key: "Table Name", value: "orders_in", hint: "위에서 만든 대상 표입니다." },
            { key: "Record Reader", value: "JsonTreeReader", hint: "앞 단계가 넘긴 JSON을 행으로 읽습니다. 필드 이름이 표 컬럼 id, customer, amount와 같아야 합니다." },
          ]},
        ],
      },
      {
        heading: "실습 B — CSV 파일에서 DB로",
        blocks: [
          { type: "p", text: "GetFile의 Input Directory에 CSV를 둡니다. 다음을 ConvertRecord로 잇고, Record Reader는 CSVReader, Record Writer는 JsonRecordSetWriter로 둡니다. 그 다음 PutDatabaseRecord는 실습 A와 같은 속성입니다." },
          { type: "code", title: "orders.csv", lang: "text", code: "id,customer,amount\n1001,kim,12000\n1002,lee,8000" },
          { type: "callout", tone: "tip", title: "CSVReader에서 자주 켜는 값", text: "Treat First Line as Header를 true로 둡니다. 헤더 이름이 표 컬럼과 같아야 PutDatabaseRecord가 컬럼을 찾습니다." },
        ],
      },
      {
        heading: "실습 C — HTTP JSON에서 DB로",
        blocks: [
          { type: "p", text: "InvokeHTTP의 HTTP Method는 GET, HTTP URL은 https://example.internal/orders.json 처럼 실습 API 주소입니다. 응답 본문 전체가 하나의 JSON이면 EvaluateJsonPath로 필요한 배열만 뽑거나, 이미 행 배열이면 JoltTransformJSON으로 id, customer, amount 이름에 맞춘 뒤 PutDatabaseRecord로 갑니다." },
          { type: "code", title: "Jolt로 이름을 맞추는 예시 스펙", lang: "json", code: "[\n  {\n    \"operation\": \"shift\",\n    \"spec\": {\n      \"orderId\": \"id\",\n      \"buyer\": \"customer\",\n      \"total\": \"amount\"\n    }\n  }\n]" },
          { type: "p", text: "EvaluateJsonPath는 Destination을 flowfile-attribute로 두면 값이 Attributes에 들어가고, flowfile-content로 두면 본문이 바뀝니다. 표를 채울 때는 본문을 행 JSON으로 만드는 쪽이 PutDatabaseRecord와 맞습니다." },
        ],
      },
      {
        heading: "계보를 보고 흐름을 파일로 남기기",
        blocks: [
          { type: "list", items: [
            "캔버스 빈 곳 메뉴에서 Data Provenance를 엽니다.",
            "방금 처리된 사건의 Type이 RECEIVE, CREATE, SEND인지 확인합니다.",
            "한 줄을 열어 어느 Processor에서 갈라졌는지 봅니다. failure로 빠진 건 Details의 예외 문구를 읽습니다.",
            "프로세스 그룹을 우클릭해 Download flow definition으로 JSON을 저장합니다.",
            "그 파일을 백업 저장소에 넣습니다. 민감 비밀번호는 기본적으로 빠지므로, 복구 후 풀의 비밀번호는 다시 입력합니다.",
          ]},
          { type: "callout", tone: "warn", title: "retry를 자기 자신에게 연결할 때", text: "실패할 때마다 같은 데이터가 무한히 돌면 큐가 Back Pressure까지 찹니다. 재시도 횟수를 Processor의 Retry 설정으로 제한하거나, 일정 횟수 뒤 failure를 LogAttribute에서 멈추게 합니다." },
        ],
      },
    ],
    troubles: [
      { error: "PutDatabaseRecord: None of the fields were found in the table", fix: "JSON 키와 표 컬럼 이름이 다릅니다. 실습 C의 Jolt처럼 이름을 맞추거나 표 컬럼을 키와 같게 만듭니다." },
      { error: "CSV가 한 줄도 들어가지 않음", fix: "CSVReader의 헤더 옵션과 구분자(쉼표)를 확인합니다. GetFile이 파일을 이미 지웠으면 Keep Source File을 true로 두고 샘플을 다시 넣습니다." },
      { error: "InvokeHTTP가 success인데 표는 빔", fix: "HTTP 상태 200과 NiFi success는 다릅니다. 본문이 배열이 아닌 래퍼 객체면 JsonTreeReader가 행을 못 만듭니다. 응답 Content를 Provenance에서 직접 엽니다." },
      { error: "큐가 다시 빨갛고 retry가 늘어남", fix: "대상 DB 제약(중복 기본키)일 수 있습니다. 같은 id를 반복 INSERT하면 failure가 납니다. id를 바꾸거나 Statement Type을 목적에 맞게 바꿉니다." },
    ],
    quiz: [
      { question: "다른 DB 표에서 행을 꺼내는 Processor로 이 과정에서 쓰는 것은?", options: ["GetFile", "InvokeHTTP", "QueryDatabaseTableRecord", "LogAttribute"], answer: 2, explanation: "DB 원본은 QueryDatabaseTableRecord, 파일은 GetFile, HTTP는 InvokeHTTP입니다." },
      { question: "PutDatabaseRecord가 행을 읽으려면 앞에 필요한 Controller Service 역할은?", options: ["Record Reader", "Funnel", "Provenance Repository", "Process Group"], answer: 0, explanation: "JSON이면 JsonTreeReader, CSV를 바로 읽을 때는 CSVReader를 Record Reader로 지정합니다." },
      { question: "한 건이 어느 상자를 지나 실패했는지 볼 때 여는 화면은?", options: ["bootstrap.conf", "Data Provenance", "JAVA_HOME", "Funnel 색상"], answer: 1, explanation: "Data Provenance가 그림의 계보 저장소를 보여 줍니다." },
    ],
  },
];
