import { C, svg, T, R, card, panel, A, P, L, pill, num, legend, begin } from './svg-lib.mjs';
export const D = {};

// ── step13 Day-2 다섯 영역
begin('step13');
D['step13-production-day2'] = svg({
  title: 'Day-2 운영의 다섯 영역',
  desc: '운영 중인 클러스터를 중심으로 장애 대응(탐지·완화·포스트모템), 백업과 DR(etcd·Velero·DB 복제, RPO/RTO), 업그레이드(분기마다 한 마이너 버전, PDB·drain), 용량과 비용(HPA·VPA·노드 오토스케일러, 라이트사이징·스팟), 보안 운영(스캔·서명·정책 엔진·감사 로그) 다섯 영역이 순환한다.',
  heading: 'Day-2 운영: 배포 다음 날부터 매일 하는 일',
  sub: '다섯 영역이 서로 맞물린다. 예) 업그레이드 전 백업, 장애 후 용량 재계획',
  body: [
    card(450, 290, 380, 150, '운영 중인 클러스터', ['KubeMart prod', 'SLO · 에러 버짓이 판단 기준'], { variant: 'solid', ts: 20, ls: 15 }),
    card(40, 130, 360, 150, '장애 대응', ['탐지 → 분류(Sev1~4) → 완화', '→ 복구 → 포스트모템', '런북 · IC · 온콜'], { variant: 'red' }),
    card(880, 130, 360, 150, '백업과 DR', ['Git · etcd 스냅샷 · Velero', 'DB 백업·교차 리전 복제', 'RPO/RTO · 복원 리허설'], { variant: 'blue' }),
    card(40, 460, 360, 150, '업그레이드', ['분기마다 한 마이너 버전', '컨트롤 플레인 → 노드 풀', 'PDB · cordon · drain'], { variant: 'blue' }),
    card(880, 460, 360, 150, '용량과 비용', ['HPA · VPA · Karpenter 등', '라이트사이징 · 스팟', '유휴 자원 정리'], { variant: 'green' }),
    card(460, 540, 360, 120, '보안 운영', ['스캔 · 서명 · 정책 엔진', '시크릿 로테이션 · 감사 로그 · 패치'], { variant: 'amber' }),
    A(400, 250, 470, 300, { both: true }),
    A(880, 250, 810, 300, { both: true }),
    A(400, 500, 470, 430, { both: true }),
    A(880, 500, 810, 430, { both: true }),
    A(640, 540, 640, 442, { both: true }),
    T(640, 160, '매일 · 매주 · 매월 · 분기 루틴으로 반복', { size: 16, fill: C.slate, anchor: 'middle' }),
    T(640, 190, '(부록: 운영 점검 체크리스트)', { size: 14, fill: C.slate, anchor: 'middle' }),
    legend([{ fill: C.redBg, stroke: C.red, label: '사건 대응' }, { fill: C.blueBg, stroke: C.blue, label: '계획된 유지보수' }, { fill: C.greenBg, stroke: C.green, label: '효율' }, { fill: C.amberBg, stroke: C.amber, label: '보안' }], 700),
  ],
});

// ── incident-timeline
begin('incident');
const ph = [
  ['장애 발생', '사용자 영향 시작', C.red],
  ['탐지', '알림 발생', C.amber],
  ['확인(ack)', '온콜 응답 · Sev 판정', C.amber],
  ['완화', '롤백 · 우회 · 확장', C.blue],
  ['복구', '정상화 · 검증', C.green],
  ['포스트모템', '5영업일 내 회고', C.slate],
];
const it = [];
it.push(`<line x1="80" y1="300" x2="1200" y2="300" stroke="${C.line}" stroke-width="4"/>`);
ph.forEach((p, i) => {
  const x = 100 + i * 210;
  it.push(`<circle cx="${x}" cy="300" r="14" fill="${p[2]}"/>`);
  it.push(T(x, 260, p[0], { size: 17, weight: 700, anchor: 'middle' }));
  it.push(T(x, 340, p[1], { size: 14, fill: C.slate, anchor: 'middle', max: 200 }));
});
function bracket(x1, x2, y, label, sub) {
  return [P(`M ${x1} ${y - 12} L ${x1} ${y} L ${x2} ${y} L ${x2} ${y - 12}`, { noArrow: true, w: 2 }), T((x1 + x2) / 2, y + 26, label, { size: 15, weight: 700, anchor: 'middle', fill: C.blue }), T((x1 + x2) / 2, y + 48, sub, { size: 13, anchor: 'middle', fill: C.slate })].join('\n');
}
it.push(bracket(100, 310, 400, 'MTTD', '탐지까지 걸린 시간'));
it.push(bracket(310, 520, 400, 'MTTA', '확인까지'));
it.push(bracket(100, 940, 490, 'MTTR', '사용자 영향 시작부터 복구까지'));
it.push(card(40, 570, 380, 90, '역할 분담', ['IC(지휘) · Ops(조치) · 커뮤니케이션'], { variant: 'slate', ts: 16 }));
it.push(card(450, 570, 380, 90, '완화가 먼저', ['원인 분석은 출혈을 멈춘 뒤'], { variant: 'blue', ts: 16 }));
it.push(card(860, 570, 380, 90, '비난 없는 포스트모템', ['타임라인 · 근본 원인 · 후속 조치(담당·기한)'], { variant: 'slate', ts: 16 }));
it.push(card(40, 120, 1200, 90, '심각도', ['Sev1 결제·주문 불가 / Sev2 핵심 기능 일부 장애 / Sev3 부가 기능, 우회 가능 / Sev4 사용자 영향 없음'], { variant: 'plain', ts: 16 }));
D['incident-timeline'] = svg({
  title: '장애 대응 타임라인',
  desc: '장애 발생, 탐지, 확인, 완화, 복구, 포스트모템 순서의 타임라인. 장애 발생부터 탐지까지가 MTTD, 탐지부터 확인까지가 MTTA, 장애 발생부터 복구까지가 MTTR이다. 심각도는 Sev1부터 Sev4까지 나누고, IC·Ops·커뮤니케이션으로 역할을 나누며, 완화를 원인 분석보다 먼저 하고, 비난 없는 포스트모템으로 마무리한다.',
  heading: '장애 대응 타임라인',
  sub: '줄여야 할 시간: 탐지(MTTD) · 확인(MTTA) · 복구(MTTR)',
  body: it,
});

// ── backup-dr
begin('dr');
D['backup-dr'] = svg({
  title: '백업과 재해 복구 구조',
  desc: 'Git 설정 저장소는 원하는 상태의 원천으로 Argo CD를 통해 주 리전과 보조 리전 클러스터에 동기화된다. 주 리전에는 prod 클러스터, 관리형 DB 주 인스턴스가 있고, Velero가 리소스와 볼륨을 오브젝트 스토리지에 백업한다. 보조 리전에는 축소된 웜 스탠바이 클러스터, 교차 리전 DB 복제본, 복제된 백업 버킷이 있다. 장애 시 DB 승격, 보조 클러스터 확장, DNS 전환 순서로 복구한다.',
  heading: '백업과 DR: 무엇을, 어디에, 얼마나 빨리',
  sub: '웜 스탠바이 예시 · RPO(데이터 손실 허용) · RTO(복구 시간 허용)',
  body: [
    card(440, 120, 400, 90, 'Git 설정 저장소', ['원하는 상태의 원천 · Argo CD가 양쪽에 동기화'], { variant: 'blue', ts: 17 }),
    panel(40, 240, 560, 380, '주 리전 (운영 중)', { variant: 'green' }),
    card(70, 290, 500, 90, 'prod 클러스터', ['멀티 AZ · 정상 트래픽 100%'], { variant: 'green' }),
    card(330, 400, 240, 90, '관리형 DB (주)', ['자동 백업 · PITR'], { ts: 16 }),
    card(70, 400, 240, 90, 'Velero', ['리소스 + 볼륨 백업'], { ts: 16 }),
    card(70, 510, 500, 80, '오브젝트 스토리지 (백업 버킷)', ['etcd 스냅샷(자체 구축 시) · Velero 백업 · 암호화'], { variant: 'slate', ts: 16, ls: 13 }),
    A(190, 490, 190, 508),
    panel(680, 240, 560, 380, '보조 리전 (웜 스탠바이)', { variant: 'blue' }),
    card(710, 290, 500, 90, 'prod 클러스터 (축소)', ['Argo CD로 같은 매니페스트 동기화'], { variant: 'plain', dash: '6 4' }),
    card(710, 400, 240, 90, 'DB 복제본', ['교차 리전 복제'], { ts: 16 }),
    card(970, 400, 240, 90, '리전 장애 시', ['① DB 승격 ② 확장', '③ DNS 전환'], { variant: 'amber', ts: 16, ls: 13 }),
    card(710, 510, 500, 80, '복제된 백업 버킷', ['리전 전체 장애에도 백업 보존'], { variant: 'slate', ts: 16, ls: 13 }),
    A(570, 445, 708, 445, { color: 'green', w: 3 }),
    L(640, 425, '비동기 복제', { color: 'green' }),
    A(570, 550, 708, 550, { color: 'green', w: 3 }),
    L(640, 530, '버킷 복제', { color: 'green' }),
    A(520, 210, 320, 288, { w: 2 }),
    A(760, 210, 960, 288, { w: 2 }),
    legend([{ kind: 'arrow', color: 'green', label: '데이터 복제' }, { kind: 'arrow', label: 'GitOps 동기화' }, { fill: C.amberBg, stroke: C.amber, label: '전환 런북' }], 680),
    T(1240, 680, '복원 리허설: 매월 · 리전 전환 훈련: 분기', { size: 14, fill: C.slate, anchor: 'end' }),
  ],
});

// ── upgrade-sequence
begin('upgrade');
const us = [['사전 점검', ['제거 API · 애드온 호환', 'etcd/Velero 백업']], ['nonprod 먼저', ['같은 절차 수행', '1~2주 관찰']], ['컨트롤 플레인', ['마이너 하나씩', '1.N → 1.N+1']], ['애드온', ['CoreDNS · CNI', 'CSI · Gateway']], ['노드 풀', ['노드 하나씩 교체', '(아래 반복)']], ['검증', ['노드 버전 · SLO', '스모크 테스트']]];
const ug = [];
us.forEach((s, i) => {
  const x = 40 + i * 205;
  ug.push(card(x, 130, 185, 120, s[0], s[1], { variant: i === 2 ? 'solid' : i === 4 ? 'green' : 'blue', ts: 16, ls: 13 }));
  ug.push(num(x + 20, 150, i + 1, i === 2 ? { fill: C.white, textFill: C.blue } : {}));
  if (i < 5) ug.push(A(x + 185, 190, x + 203, 190, { color: 'blue', w: 2.5 }));
});
ug.push(panel(40, 290, 760, 190, '노드 하나당 반복 (PDB 준수)', { variant: 'green' }));
[['cordon', '신규 배치 중지'], ['drain', 'PDB 지키며 축출'], ['교체·업그레이드', 'kubelet 또는 새 노드'], ['uncordon', '배치 재개']].forEach((s, i) => {
  const x = 65 + i * 182;
  ug.push(card(x, 340, 162, 110, s[0], [s[1]], { ts: 16, ls: 13 }));
  if (i < 3) ug.push(A(x + 162, 395, x + 180, 395, { color: 'green', w: 2.5 }));
});
ug.push(P('M 870 250 L 870 270 L 420 270 L 420 288', { color: 'green', w: 2 }));
ug.push(panel(830, 290, 410, 190, '버전 스큐 (apiserver = 1.N)', { variant: 'white' }));
const sk = [['kube-apiserver', 1, 1], ['controller · scheduler', 1, 2], ['kubelet', 1, 4], ['kubectl', 0, 3]];
sk.forEach((r, i) => {
  const y = 352 + i * 31;
  ug.push(T(850, y + 17, r[0], { size: 13, fill: C.ink }));
  for (let k = 0; k < 5; k++) {
    const v = ['1.N+1', '1.N', '1.N-1', '1.N-2', '1.N-3'][k];
    const ok = r[0] === 'kubectl' ? k <= 2 : r[0] === 'kubelet' ? k >= 1 : r[0] === 'kube-apiserver' ? k === 1 : k === 1 || k === 2;
    ug.push(`<rect x="${1010 + k * 44}" y="${y}" width="40" height="22" rx="5" fill="${ok ? C.blue : C.slateBg}" stroke="${ok ? C.blue : C.line}"/>`);
    if (i === 0) ug.push(T(1030 + k * 44, 344, v, { size: 10, anchor: 'middle', fill: C.slate }));
  }
});
ug.push(card(40, 510, 1200, 140, '자주 막히는 지점', ['minAvailable = replicas 같은 과도한 PDB는 drain을 영원히 막는다', '제거된 API를 쓰는 매니페스트·Helm 릴리스는 업그레이드 직후 적용이 실패한다', 'kubelet이 apiserver보다 새 버전이면 안 된다 → 항상 컨트롤 플레인 먼저'], { variant: 'amber', ts: 16, ls: 14 }));
ug.push(legend([{ kind: 'arrow', color: 'blue', label: '업그레이드 순서' }, { fill: C.blue, stroke: C.blue, label: '허용되는 버전' }], 690));
D['upgrade-sequence'] = svg({
  title: '클러스터 업그레이드 순서',
  desc: '업그레이드는 사전 점검, nonprod 먼저, 컨트롤 플레인(마이너 버전 하나씩), 애드온, 노드 풀, 검증 순서로 진행한다. 노드 풀은 노드마다 cordon, drain(PDB 준수), 교체 또는 업그레이드, uncordon을 반복한다. 버전 스큐 정책에 따라 kubelet은 apiserver보다 새 버전이면 안 되고 최대 3 마이너 버전 이전까지 허용되며, kubectl은 ±1 마이너 버전이다.',
  heading: '클러스터 업그레이드: 순서와 버전 스큐',
  sub: '컨트롤 플레인 먼저, 노드는 하나씩, 가용성은 PDB로 지킨다',
  body: ug,
});

// ── autoscaling-layers
begin('as');
D['autoscaling-layers'] = svg({
  title: '오토스케일링 계층',
  desc: '트래픽이 늘면 HPA가 Pod 수를 늘리고, 노드에 자리가 없으면 Pod가 Pending이 된다. Cluster Autoscaler나 Karpenter가 Pending Pod를 보고 노드를 추가하면 Pod가 배치된다. VPA는 과거 사용량으로 Pod의 requests 권장값을 계산한다. 트래픽이 줄면 HPA가 Pod를 줄이고 노드 오토스케일러가 저사용 노드를 통합한다.',
  heading: '오토스케일링 계층: Pod 수 · Pod 크기 · 노드 수',
  sub: '세 계층이 연쇄적으로 동작한다. 총 반응 시간 = 노드 부팅 + 이미지 pull + 앱 기동',
  body: [
    panel(40, 120, 760, 540, '노드 계층: Cluster Autoscaler · Karpenter', { variant: 'slate' }),
    panel(70, 170, 700, 290, 'Pod 수 계층: HPA · KEDA', { variant: 'blue' }),
    ...[0, 1, 2, 3].map((i) => card(100 + i * 165, 220, 145, 80, `Pod ${i + 1}`, [i < 2 ? 'Running' : i === 2 ? '새로 추가' : 'Pending'], { variant: i < 3 ? 'green' : 'red', dash: i === 3 ? '6 4' : null, ts: 16 })),
    card(100, 330, 640, 100, 'Pod 크기 계층: VPA', ['과거 사용량 → requests 권장값 (updateMode: Off로 권장만)', 'HPA와 같은 지표를 동시에 자동 조정하지 않기'], { variant: 'plain', ts: 16, ls: 13 }),
    card(100, 490, 200, 140, '노드 A', ['가득 참'], { variant: 'slate' }),
    card(330, 490, 200, 140, '노드 B', ['가득 참'], { variant: 'slate' }),
    card(560, 490, 200, 140, '노드 C (신규)', ['Pending Pod 배치'], { variant: 'green', dash: '6 4' }),
    card(860, 120, 380, 100, '① 트래픽 증가', ['CPU · 요청 수 · 큐 길이 상승'], { variant: 'amber', ts: 16 }),
    card(860, 250, 380, 100, '② HPA가 replicas 증가', ['자리가 없는 Pod는 Pending'], { variant: 'blue', ts: 16 }),
    card(860, 380, 380, 100, '③ 노드 오토스케일러 반응', ['Pending Pod 요구에 맞는 노드 추가'], { variant: 'blue', ts: 16 }),
    card(860, 510, 380, 120, '④ Pod 배치 · 트래픽 처리', ['감소 시: Pod 축소 → 저사용 노드 통합', '대형 이벤트 전에는 사전 확장'], { variant: 'green', ts: 16 }),
    A(1050, 220, 1050, 248, { color: 'blue', w: 2.5 }),
    A(1050, 350, 1050, 378, { color: 'blue', w: 2.5 }),
    A(1050, 480, 1050, 508, { color: 'blue', w: 2.5 }),
    P('M 740 260 L 755 260 L 755 470 L 660 470 L 660 488', { color: 'green', w: 2.5, dash: '6 4' }),
    legend([{ kind: 'arrow', color: 'blue', label: '연쇄 순서' }, { fill: C.redBg, stroke: C.red, label: 'Pending(자리 없음)' }, { fill: C.greenBg, stroke: C.green, label: '새로 생긴 자원' }], 690),
  ],
});

// ── security-ops
begin('sec');
D['security-ops'] = svg({
  title: '보안 운영 파이프라인',
  desc: '빌드 단계에서 이미지를 스캔하고 SBOM을 만들고 서명한다. 레지스트리는 서명된 이미지를 보관하고 매일 재스캔한다. 어드미션 단계에서 정책 엔진과 Pod Security Admission이 서명 검증, requests 필수, latest 금지, 특권 금지를 강제한다. 런타임에서는 감사 로그와 이상 탐지로 Secret 조회, RBAC 변경, exec를 감시한다. 패치 단계에서 베이스 이미지 재빌드와 노드·클러스터 패치를 수행하며 다시 빌드로 이어진다. 시크릿 로테이션과 접근 권한 재검토는 주기적으로 수행한다.',
  heading: '보안 운영: 빌드 · 어드미션 · 런타임 · 패치의 고리',
  sub: '사람의 리뷰에 의존하던 규칙을 각 관문의 자동 검사로 옮긴다',
  body: [
    card(80, 140, 300, 150, '① 빌드', ['이미지 취약점 스캔', 'SBOM 생성 · 서명(cosign 등)', 'Critical이면 실패'], { variant: 'blue' }),
    card(490, 140, 300, 150, '② 레지스트리', ['서명된 이미지만 승격', '매일 재스캔', '허용 레지스트리 제한'], { variant: 'slate' }),
    card(900, 140, 300, 150, '③ 어드미션', ['정책 엔진(Kyverno · Gatekeeper)', 'Pod Security Admission', '서명 검증 · requests 필수'], { variant: 'solid' }),
    card(900, 430, 300, 150, '④ 런타임', ['API 감사 로그', 'Secret 조회 · RBAC 변경 · exec 탐지', '런타임 이상 탐지'], { variant: 'amber' }),
    card(490, 430, 300, 150, '⑤ 패치', ['베이스 이미지 정기 재빌드', '쿠버네티스 패치 릴리스', '노드 OS 이미지 갱신'], { variant: 'green' }),
    card(80, 430, 300, 150, '주기 작업', ['시크릿 로테이션', '접근 권한 재검토(분기)', 'Critical CVE 패치 기한 준수'], { variant: 'plain' }),
    A(380, 215, 488, 215, { color: 'blue', w: 3 }),
    A(790, 215, 898, 215, { color: 'blue', w: 3 }),
    A(1050, 290, 1050, 428, { color: 'blue', w: 3 }),
    A(900, 505, 792, 505, { color: 'blue', w: 3 }),
    P('M 640 430 L 640 360 L 230 360 L 230 294', { color: 'blue', w: 3 }),
    L(435, 360, '새 베이스 이미지로 다시 빌드', { color: 'blue' }),
    L(1050, 360, '배포 허용', { color: 'blue' }),
    T(640, 630, '정책 도입 순서: Audit로 위반 현황 파악 → 정리 → Enforce 전환', { size: 16, fill: C.slate, anchor: 'middle' }),
    legend([{ kind: 'arrow', color: 'blue', label: '보안 운영 고리' }, { fill: C.blue, stroke: C.blue, label: '차단 관문' }], 690),
  ],
});
