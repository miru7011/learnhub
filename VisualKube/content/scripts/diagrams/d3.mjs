import { C, svg, T, R, card, panel, A, P, L, pill, num, legend, begin } from './svg-lib.mjs';
export const D = {};

// ── step12 운영 아키텍처
begin('step12');
const az = ['zone-a', 'zone-b', 'zone-c'];
const s11 = [
  card(40, 130, 150, 90, '사용자', ['웹 · 모바일 앱'], { variant: 'slate' }),
  A(190, 175, 228, 175, { color: 'green', w: 3 }),
  card(230, 120, 280, 110, '엣지', ['DNS (헬스 체크 장애 조치)', 'CDN · WAF'], { variant: 'amber' }),
  A(510, 175, 548, 175, { color: 'green', w: 3 }),
  card(550, 130, 260, 90, '클라우드 로드 밸런서', ['TLS · L4/L7'], { variant: 'slate' }),
  A(680, 220, 680, 266, { color: 'green', w: 3 }),
  panel(40, 245, 1200, 300, 'prod 쿠버네티스 클러스터 (3개 가용 영역)', { variant: 'blue' }),
  card(440, 268, 760, 56, 'Gateway + HTTPRoute', ['호스트·경로 라우팅 · 카나리 가중치'], { variant: 'solid', ts: 16, ls: 13 }),
];
az.forEach((z, i) => {
  const x = 70 + i * 390;
  s11.push(panel(x, 350, 360, 180, z, { variant: 'white', size: 14 }));
  ['frontend', 'catalog', 'order', 'payment'].forEach((svc, j) => {
    s11.push(pill(x + 15 + (j % 2) * 170, 390 + Math.floor(j / 2) * 42, 160, svc, { variant: 'green', h: 32 }));
  });
  s11.push(T(x + 180, 505, 'system · general · spot 노드 풀', { size: 13, fill: C.slate, anchor: 'middle' }));
});
s11.push(A(820, 324, 640, 348, { color: 'green', w: 2.5 }));
s11.push(A(600, 324, 250, 348, { color: 'green', w: 2.5 }));
s11.push(A(1040, 324, 1030, 348, { color: 'green', w: 2.5 }));
s11.push(panel(40, 565, 1200, 100, '데이터 계층 (클러스터 밖 관리형 서비스)', { variant: 'amber' }));
s11.push(pill(80, 607, 250, 'RDBMS 주 (zone-a)', { variant: 'amber', h: 34 }));
s11.push(pill(345, 607, 250, '대기 복제본 (zone-b)', { variant: 'slate', h: 34 }));
s11.push(pill(610, 607, 180, '캐시', { variant: 'slate', h: 34 }));
s11.push(pill(805, 607, 180, '메시지 큐', { variant: 'slate', h: 34 }));
s11.push(pill(1000, 607, 210, '오브젝트 스토리지', { variant: 'slate', h: 34 }));
s11.push(A(640, 545, 640, 600, { color: 'green', w: 2.5 }));
s11.push(card(850, 120, 390, 110, '운영 원칙', ['AZ 하나가 빠져도 피크를 견디는 replicas', '상태는 관리형 서비스에 · 변경은 GitOps로'], { variant: 'slate', ts: 16, ls: 13 }));
s11.push(legend([{ kind: 'arrow', color: 'green', label: '사용자 요청 흐름' }, { fill: C.greenBg, stroke: C.green, label: '서비스 Pod (AZ별 분산)' }, { fill: C.amberBg, stroke: C.amber, label: '클러스터 밖 구성 요소' }], 700));
D['step12-production-operations'] = svg({
  title: 'KubeMart 운영 아키텍처 전체도',
  desc: '사용자가 DNS, CDN, WAF로 구성된 엣지와 클라우드 로드 밸런서를 거쳐 prod 클러스터의 Gateway로 들어온다. 클러스터는 zone-a, zone-b, zone-c 세 가용 영역에 frontend, catalog, order, payment 서비스 Pod를 고르게 분산한다. 서비스는 클러스터 밖의 관리형 RDBMS(주와 대기 복제본), 캐시, 메시지 큐, 오브젝트 스토리지와 연결된다.',
  heading: 'KubeMart 운영 아키텍처',
  sub: '엣지 → 로드 밸런서 → Gateway → 멀티 AZ 서비스 → 관리형 데이터 계층',
  body: s11,
});

// ── env-topology
begin('env');
D['env-topology'] = svg({
  title: '환경과 클러스터 토폴로지',
  desc: 'nonprod 클러스터에는 dev와 stage 네임스페이스가 팀별로 있고, prod 클러스터는 독립되어 운영 전용 네임스페이스만 가진다. 관리 클러스터의 Argo CD와 공용 모니터링 백엔드가 두 클러스터를 관리한다. 변경은 dev에서 stage를 거쳐 prod로 승격되며, 클러스터 업그레이드는 항상 nonprod에서 먼저 한다.',
  heading: '환경 분리: prod는 독립 클러스터, 비운영은 네임스페이스',
  sub: '같은 매니페스트(base)에 환경별 overlay만 다르게',
  body: [
    panel(40, 120, 1200, 140, '관리 클러스터 (선택)', { variant: 'slate' }),
    card(80, 165, 330, 75, 'Argo CD', ['설정 저장소 → 각 클러스터 동기화'], { variant: 'solid', ts: 16, ls: 13 }),
    card(475, 165, 330, 75, '설정 저장소 (Git)', ['overlays/dev · stage · prod'], { variant: 'blue', ts: 16, ls: 13 }),
    card(870, 165, 330, 75, '공용 모니터링 백엔드', ['장기 메트릭 · 로그 · 트레이스'], { ts: 16, ls: 13 }),
    A(475, 202, 412, 202, { dash: '6 4' }),
    panel(40, 310, 650, 330, 'nonprod 클러스터', { variant: 'blue' }),
    card(70, 360, 280, 120, 'dev 네임스페이스', ['dev-order · dev-catalog …', '자동 동기화 · 작은 크기'], { variant: 'plain', ts: 16 }),
    card(380, 360, 280, 120, 'stage 네임스페이스', ['stage-order · stage-catalog …', 'prod 축소판 · E2E 테스트'], { variant: 'plain', ts: 16 }),
    A(350, 420, 378, 420, { color: 'blue', w: 3 }),
    T(365, 520, '클러스터 업그레이드·애드온 변경은 항상 여기서 먼저', { size: 14, fill: C.slate, anchor: 'middle' }),
    T(365, 550, '쓰기 권한: 서비스팀(dev) · CI 봇', { size: 14, fill: C.slate, anchor: 'middle' }),
    panel(740, 310, 500, 330, 'prod 클러스터', { variant: 'green' }),
    card(770, 360, 440, 120, 'kubemart-* 네임스페이스', ['kubemart-order · kubemart-catalog …', '멀티 AZ · PDB · 승인 게이트'], { variant: 'plain', ts: 16 }),
    T(990, 520, '사람의 쓰기 권한 없음 · GitOps로만 변경', { size: 14, fill: C.slate, anchor: 'middle' }),
    T(990, 550, '비상시 break-glass 계정(사용 기록·사후 검토)', { size: 14, fill: C.slate, anchor: 'middle' }),
    A(660, 420, 768, 420, { color: 'blue', w: 3 }),
    L(714, 400, '승격', { color: 'blue' }),
    A(245, 240, 245, 308, { w: 2 }),
    A(245, 240, 990, 308, { w: 2 }),
    L(560, 280, 'sync'),
    legend([{ kind: 'arrow', color: 'blue', label: '승격(dev → stage → prod)' }, { kind: 'arrow', label: 'GitOps 동기화' }]),
  ],
});

// ── cicd-pipeline
begin('cicd');
const ci1 = [['풀 리퀘스트', ['리뷰 · 단위 테스트', '린트 · SAST']], ['CI 빌드', ['main 병합 시', '이미지 빌드']], ['보안 검사', ['취약점 스캔', 'Critical이면 실패']], ['SBOM · 서명', ['cosign 등으로 서명', '공급망 증명']], ['레지스트리', ['태그 = 커밋 SHA', '불변 이미지']]];
const ci2 = [['dev 자동 반영', ['CI 봇이 태그 커밋', 'Argo CD 자동 동기화']], ['stage 승격', ['통합·E2E 통과', '팀 승인 PR']], ['prod 승인 게이트', ['서비스 오너 승인', '변경 동결 확인']], ['Argo CD 동기화', ['overlays/prod', 'diff → sync']], ['카나리 배포', ['5 → 25 → 50 → 100%', '지표 분석 · 자동 중단']]];
const cp = [];
cp.push(T(48, 145, 'CI: 검증된 불변 이미지 만들기', { size: 16, weight: 700, fill: C.blue }));
ci1.forEach((s, i) => {
  const x = 40 + i * 245;
  cp.push(card(x, 160, 215, 130, s[0], s[1], { variant: i === 4 ? 'slate' : 'blue' }));
  cp.push(num(x + 22, 182, i + 1));
  if (i < 4) cp.push(A(x + 215, 225, x + 243, 225, { color: 'green', w: 3 }));
});
cp.push(P('M 1137 290 L 1137 330 L 147 330 L 147 398', { color: 'green', w: 3 }));
cp.push(T(170, 385, 'CD: GitOps로 단계적 반영', { size: 16, weight: 700, fill: '#047857' }));
cp.push(T(240, 385, '', { size: 1 }));
ci2.forEach((s, i) => {
  const x = 40 + i * 245;
  cp.push(card(x, 400, 215, 130, s[0], s[1], { variant: i === 2 ? 'amber' : i === 4 ? 'solid' : 'green' }));
  cp.push(num(x + 22, 422, i + 6, i === 4 ? { fill: C.white, textFill: C.blue } : {}));
  if (i < 4) cp.push(A(x + 215, 465, x + 243, 465, { color: 'green', w: 3 }));
});
cp.push(P('M 1137 530 L 1137 635 L 634 635', { color: 'red', w: 2.5, dash: '6 4' }));
cp.push(L(880, 635, '분석 실패 → 자동 중단 · 롤백', { color: 'red' }));
cp.push(card(40, 600, 590, 70, '롤백 경로', ['카나리 abort 또는 설정 저장소에서 git revert'], { variant: 'red', ts: 15, ls: 13 }));
cp.push(legend([{ kind: 'arrow', color: 'green', label: '정상 흐름' }, { kind: 'arrow', color: 'red', dash: '6 4', label: '실패 시 되돌리기' }, { fill: C.amberBg, stroke: C.amber, label: '사람의 승인' }], 700));
D['cicd-pipeline'] = svg({
  title: 'CI/CD와 GitOps 파이프라인',
  desc: 'CI 단계는 풀 리퀘스트 리뷰와 테스트, main 병합 시 이미지 빌드, 취약점 스캔, SBOM 생성과 서명, 커밋 SHA 태그로 레지스트리 푸시까지다. CD 단계는 dev 자동 반영, 통합 테스트 후 stage 승격, 서비스 오너 승인 게이트를 거친 prod 승격, Argo CD 동기화, 카나리 배포 순서다. 카나리 분석이 실패하면 자동 중단하고 git revert로 되돌린다.',
  heading: '배포 파이프라인: 코드 푸시부터 운영 반영까지',
  sub: 'CI는 이미지와 태그까지, CD는 GitOps와 점진적 배포가 맡는다',
  body: cp.filter((x) => !x.includes('font-size="1"')),
});

// ── canary-traffic
begin('canary');
const stepsC = [5, 25, 50, 100];
const cv = [];
cv.push(T(48, 150, '트래픽 비율', { size: 15, weight: 700, fill: C.slate }));
stepsC.forEach((w, i) => {
  const y = 170 + i * 105;
  const full = 760;
  const cw = Math.round((full * w) / 100);
  cv.push(T(48, y + 42, `${i + 1}단계`, { size: 16, weight: 700 }));
  if (cw < full) cv.push(`<rect x="${130 + cw}" y="${y + 15}" width="${full - cw}" height="44" fill="${C.slateBg}" stroke="${C.line}"/>`);
  cv.push(`<rect x="130" y="${y + 15}" width="${cw}" height="44" fill="${C.blue}"/>`);
  if (w < 100) cv.push(T(130 + cw + (full - cw) / 2, y + 43, `안정 버전 ${100 - w}%`, { size: 15, anchor: 'middle', fill: C.slate }));
  cv.push(T(w >= 25 ? 130 + cw / 2 : 130 + cw + 12, y + 43, `카나리 ${w}%`, { size: 15, weight: 700, anchor: w >= 25 ? 'middle' : 'start', fill: w >= 25 ? C.white : C.blue }));
  if (w === 5) cv.push(T(260, y + 43, '', { size: 1 }));
  cv.push(card(920, y + 5, 320, 64, w === 100 ? '승격 완료' : w === 50 ? '분석 + 사람 승인' : '분석 (5~10분 관찰)', [w === 100 ? '구 버전 축소 · 다음 배포 준비' : '오류율 · p99 지연 · 포화도'], { variant: w === 100 ? 'green' : w === 50 ? 'amber' : 'plain', ts: 15, ls: 13 }));
  cv.push(A(890, y + 37, 918, y + 37, { w: 2 }));
  if (i < 3) cv.push(A(1080, y + 69, 1080, y + 108, { color: 'green', w: 2.5 }));
});
cv.push(card(130, 600, 760, 70, '중단 조건 예: 카나리 오류율이 안정 버전보다 1%p 이상 높음 · p99 지연 20% 이상 악화', [], { variant: 'red', ts: 15 }));
cv.push(A(920, 635, 892, 635, { color: 'red', w: 2.5 }));
cv.push(T(1080, 640, '하나라도 실패하면 즉시 0%로', { size: 14, fill: C.red, anchor: 'middle' }));
cv.push(legend([{ fill: C.blue, stroke: C.blue, label: '카나리(새 버전)' }, { fill: C.slateBg, stroke: C.line, label: '안정 버전' }], 700));
D['canary-traffic'] = svg({
  title: '카나리 배포 트래픽 비율 변화',
  desc: '카나리 배포는 새 버전에 트래픽 5%를 보내고 오류율, p99 지연 시간, 포화도를 분석한 뒤 25%, 50%로 늘린다. 50% 단계에서는 사람의 승인을 거치고, 100%가 되면 승격이 완료된다. 어느 단계에서든 중단 조건을 넘으면 즉시 0%로 되돌린다.',
  heading: '카나리 배포: 트래픽을 조금씩 옮기며 검증',
  sub: '각 단계에서 지표를 분석하고, 기준을 넘으면 자동으로 중단한다',
  body: cv.filter((x) => !x.includes('font-size="1"')),
});

// ── observability-pipeline
begin('obs');
D['observability-pipeline'] = svg({
  title: '관측성 스택 데이터 흐름',
  desc: '애플리케이션은 RED 지표를 /metrics로 노출하고 JSON 로그를 표준 출력으로 쓰며 OpenTelemetry SDK로 트레이스를 보낸다. Prometheus는 ServiceMonitor로 선언된 대상을 수집해 장기 저장소로 원격 저장하고 알림 규칙을 평가해 Alertmanager로 보낸다. 노드별 로그 에이전트는 로그를 Loki로, OTel Collector는 트레이스를 Tempo로 보낸다. Grafana는 공통 레이블과 trace_id로 세 신호를 연결해 보여 준다.',
  heading: '관측성 스택: 수집 → 저장 → 보기·알림',
  sub: '공통 레이블(service · team · env · version)로 세 신호를 넘나든다',
  body: [
    panel(40, 120, 300, 540, '서비스 Pod', { variant: 'green' }),
    card(65, 170, 250, 100, '/metrics', ['RED: 요청 수 · 오류 · 지연'], { variant: 'green', ts: 16 }),
    card(65, 300, 250, 100, 'stdout 로그', ['JSON 한 줄 · trace_id 포함'], { variant: 'green', ts: 16 }),
    card(65, 430, 250, 100, 'OTel SDK', ['스팬 생성 · 컨텍스트 전파'], { variant: 'green', ts: 16 }),
    card(65, 560, 250, 75, '공통 레이블', ['service · team · env · version'], { variant: 'slate', ts: 15, ls: 13 }),
    card(400, 160, 240, 120, 'Prometheus', ['ServiceMonitor로 대상 선언', '알림 규칙 평가'], { variant: 'blue' }),
    A(315, 220, 398, 220, { color: 'green', w: 3 }),
    L(357, 200, 'scrape', { color: 'green' }),
    card(400, 300, 240, 100, '로그 에이전트', ['DaemonSet (노드마다)'], {}),
    A(315, 350, 398, 350, { color: 'green', w: 3 }),
    card(400, 430, 240, 100, 'OTel Collector', ['배치 · 샘플링 · 전송'], {}),
    A(315, 480, 398, 480, { color: 'green', w: 3 }),
    card(700, 130, 240, 80, '장기 메트릭 저장소', ['Thanos · Mimir 등'], { variant: 'blue', ts: 15 }),
    card(700, 230, 240, 80, 'Alertmanager', ['묶기 · 억제 · 라우팅'], { ts: 16 }),
    A(640, 195, 698, 172, { color: 'green', w: 2.5 }),
    A(640, 245, 698, 268, { w: 2.5 }),
    card(700, 310 + 20, 240, 80, 'Loki', ['로그 저장 · LogQL'], { variant: 'blue', ts: 16 }),
    A(640, 360, 698, 365, { color: 'green', w: 2.5 }),
    card(700, 440, 240, 80, 'Tempo', ['트레이스 저장'], { variant: 'blue', ts: 16 }),
    A(640, 480, 698, 480, { color: 'green', w: 2.5 }),
    card(1000, 130, 240, 400, 'Grafana', ['서비스 표준 대시보드', '트래픽 · 오류율', 'p50/p95/p99 지연', '포화도', '', '메트릭 → 로그 → 트레이스', '클릭 한 번으로 이동'], { variant: 'solid' }),
    A(940, 170, 998, 200),
    A(940, 370, 998, 370),
    A(940, 480, 998, 460),
    card(700, 560, 540, 80, '온콜 · 채팅 · 티켓', ['Alertmanager의 라우팅 결과 (그림 11-6 참고)'], { variant: 'amber', ts: 16 }),
    P('M 940 285 L 970 285 L 970 558', { w: 2 }),
    legend([{ kind: 'arrow', color: 'green', label: '신호 데이터 흐름' }, { kind: 'arrow', label: '조회 · 알림' }, { fill: C.blueBg, stroke: C.blue, label: '저장소' }], 700),
  ],
});

// ── alerting-oncall
begin('alert');
D['alerting-oncall'] = svg({
  title: '알림 라우팅과 온콜 흐름',
  desc: 'PrometheusRule의 알림이 발생하면 Alertmanager가 알림을 묶고 억제 규칙을 적용한 뒤 심각도와 팀 레이블로 라우팅한다. severity=page는 온콜 호출 도구로, 팀 레이블은 팀 채팅 채널로, severity=ticket은 티켓 시스템으로 간다. 페이지는 1차 온콜이 5분 안에 확인하지 않으면 15분 후 2차 온콜, 이어서 팀 리드로 에스컬레이션되며 모든 페이지에는 런북 링크가 붙는다.',
  heading: '알림 라우팅과 온콜',
  sub: '사용자 영향이 있을 때만 사람을 깨우고, 나머지는 채팅과 티켓으로',
  body: [
    card(40, 150, 230, 130, 'PrometheusRule', ['SLO 번 레이트', '재시작 · 인증서 만료'], { variant: 'blue' }),
    A(270, 215, 318, 215, { w: 2.5 }),
    card(320, 130, 300, 170, 'Alertmanager', ['group_by: alertname, team', '억제: page가 뜨면 ticket 억제', '라우팅: severity · team'], { variant: 'solid' }),
    P('M 620 170 L 690 170 L 690 160 L 728 160', { color: 'red', w: 2.5 }),
    P('M 620 215 L 728 215', { w: 2.5 }),
    P('M 620 260 L 690 260 L 690 270 L 728 270', { w: 2.5 }),
    card(730, 115, 230, 60, 'severity=page', ['온콜 호출 도구'], { variant: 'red', ts: 15, ls: 13 }),
    card(730, 185, 230, 60, 'team=order', ['팀 채팅 채널'], { variant: 'plain', ts: 15, ls: 13 }),
    card(730, 255, 230, 60, 'severity=ticket', ['티켓 시스템'], { variant: 'slate', ts: 15, ls: 13 }),
    panel(40, 360, 1200, 270, '에스컬레이션 (페이지 알림)', { variant: 'amber' }),
    card(70, 410, 260, 110, '1차 온콜', ['5분 내 확인(ack)', '런북 따라 1차 대응'], { variant: 'plain' }),
    A(330, 465, 418, 465, { color: 'red', w: 2.5 }),
    L(374, 445, '15분 무응답', { color: 'red' }),
    card(420, 410, 260, 110, '2차 온콜', ['자동 호출', '함께 대응'], {}),
    A(680, 465, 768, 465, { color: 'red', w: 2.5 }),
    L(724, 445, '추가 무응답', { color: 'red' }),
    card(770, 410, 230, 110, '팀 리드', ['Sev 판정 · IC 지정'], {}),
    card(1030, 410, 180, 110, '런북 링크', ['모든 페이지에', '대시보드 링크도'], { variant: 'blue' }),
    T(640, 575, '주간 로테이션 · 인수인계 노트 · 매주 알림 품질 리뷰(오탐 제거)', { size: 15, fill: C.slate, anchor: 'middle' }),
    P('M 960 160 L 1000 160 L 1000 340 L 200 340 L 200 408', { color: 'red', w: 2.5 }),
    card(1010, 130, 230, 170, '번 레이트 알림', ['1시간 창에서', '버짓 소모 속도 14.4배', '= 30일 버짓의 2%를', '1시간에 소모'], { variant: 'slate', ts: 16, ls: 13 }),
    legend([{ kind: 'arrow', color: 'red', label: '페이지(즉시 호출) 경로' }, { kind: 'arrow', label: '일반 라우팅' }], 700),
  ],
});
