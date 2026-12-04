export const nifiOverview = {
  title: "그림으로 따라 하는 Apache NiFi",
  lead: "NiFi는 파일, 데이터베이스, API에서 데이터를 꺼내 고친 뒤 다른 곳에 넣는 도구입니다. 코드를 한 파일로 쓰지 않고, 웹 캔버스에 상자를 놓고 선으로 잇습니다. 이 페이지는 NiFi가 무엇인지, 적용할 때 어느 부분을 어떻게 쓰는지 먼저 보여 줍니다. 설치 명령과 설정 칸은 아래 단계 강의에서 다룹니다.",
  what: [
    "한 건의 데이터는 FlowFile입니다. 파일 바이트는 Content, filename 같은 이름표는 Attributes로 나뉩니다.",
    "일을 하는 상자가 Processor입니다. 폴더에서 꺼내는 GetFile, 표에서 읽는 QueryDatabaseTableRecord, HTTP를 부르는 InvokeHTTP, 표에 넣는 PutDatabaseRecord가 대표입니다.",
    "상자 사이 선이 Connection입니다. 큐가 너무 차면 앞 상자가 잠시 쉬는 Back Pressure가 걸립니다. 이건 고장이 아니라 속도를 맞추는 장치입니다.",
  ],
  benefits: [
    { title: "흐름을 화면에서 바꿉니다", text: "경로, SQL, URL은 Processor 속성에 있습니다. 적용 후에도 상자를 더블클릭해 값을 고치고 APPLY 하면 다음 실행부터 반영됩니다." },
    { title: "속도가 다른 시스템을 잇습니다", text: "DB가 느려도 파일 수집을 멈추지 않습니다. Connection 큐가 완충하고, 한도가 넘으면 앞단계를 늦춥니다." },
    { title: "한 건의 경로를 되돌릴 수 있습니다", text: "Provenance에 어느 Processor를 언제 지났는지 남습니다. 적재 실패 건은 failure 선으로 빼고, 그 기록에서 원인 문구를 읽습니다." },
  ],
  parts: [
    {
      name: "FlowFile",
      when: "파일 하나, 표의 행 묶음, API 응답처럼 지금 옮기는 데이터 한 건이 생길 때",
      how: "Content 탭에서 본문을 보고, Attributes 탭에서 filename, path, uuid를 봅니다. 다음 상자는 본문을 다시 열지 않고 이름표만으로 분기할 수 있습니다.",
      gain: "본문과 이름표가 분리되어 있어, 큰 파일을 복사하지 않고도 조건 분기가 됩니다.",
    },
    {
      name: "Processor",
      when: "꺼내거나, 형식을 바꾸거나, 목적지에 넣을 때",
      how: "캔버스에 끌어 놓고 더블클릭합니다. 실습의 뼈대는 추출(GetFile, QueryDatabaseTableRecord, InvokeHTTP) → 변환(ConvertRecord, JoltTransformJSON) → 적재(PutDatabaseRecord)입니다. 저장은 APPLY입니다.",
      gain: "원본만 바뀌고 적재 상자는 그대로 둡니다. DB·CSV·API 세 실습이 같은 끝 상자를 씁니다.",
    },
    {
      name: "Connection",
      when: "한 상자의 결과를 다음 상자로 넘길 때",
      how: "상자 아래의 success 점은 다음 단계로, failure 점은 LogAttribute나 Funnel로 잇습니다. 연결하지 않을 관계는 설정에서 terminate 합니다.",
      gain: "실패 건이 성공 데이터와 섞이지 않습니다. 큐 개수로 어디가 막혔는지 바로 보입니다.",
    },
    {
      name: "Controller Service",
      when: "DB 접속이나 CSV/JSON 해석처럼 여러 상자가 같은 설정을 쓸 때",
      how: "캔버스 메뉴의 Controller Settings에서 DBCPConnectionPool을 만들고 URL, 드라이버 클래스, jar 경로, 계정을 넣은 뒤 Enable 합니다. Processor는 그 이름만 고릅니다.",
      gain: "비밀번호와 드라이버 경로를 상자마다 반복하지 않습니다. 풀 하나만 고치면 그 풀을 쓰는 상자가 같이 바뀝니다.",
    },
    {
      name: "Process Group",
      when: "추출, 변환, 적재가 길어져 캔버스가 한 화면에 안 들어올 때",
      how: "그룹 상자로 접고, 안쪽은 Input Port와 Output Port로 드나들게 합니다. 밖에서는 그룹 하나가 하나의 단계처럼 보입니다.",
      gain: "운영 중인 수집과 실험 중인 변환을 폴더처럼 나눠, 실수로 전체를 멈추지 않게 합니다.",
    },
    {
      name: "Provenance",
      when: "들어간 줄 알았던 행이 표에 없거나, 같은 파일이 반복될 때",
      how: "캔버스 메뉴에서 Data Provenance를 열고 해당 건의 RECEIVE, CREATE, SEND와 오류 문구를 봅니다. 흐름 전체는 Download flow definition으로 JSON 백업합니다.",
      gain: "로그 파일만 뒤지지 않고, 그 한 건이 멈춘 상자를 지정해 다시 처리합니다.",
    },
  ],
};
