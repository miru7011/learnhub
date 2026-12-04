import { C, svg, T, R, card, panel, A, P, L, pill, num, legend, begin } from './svg-lib.mjs';
export const D = {};
const LEG = [
  { kind: 'arrow', color: 'green', label: '요청·데이터 흐름' },
  { kind: 'arrow', label: '제어·참조 관계' },
  { fill: C.blueBg, stroke: C.blue, label: '쿠버네티스 오브젝트' },
];

// ── step07
begin('step07');
D['step07-config-and-secrets'] = svg({
  title: 'ConfigMap과 Secret 주입 구조',
  desc: '하나의 컨테이너 이미지에 ConfigMap(일반 설정)과 Secret(비밀번호·토큰)을 환경 변수와 볼륨 파일 두 가지 방식으로 주입한다. 외부 시크릿 저장소의 값은 External Secrets Operator가 Secret으로 동기화한다. 같은 이미지라도 dev와 prod 환경에서 주입된 설정에 따라 다르게 동작한다.',
  heading: '설정과 비밀 정보: 이미지는 하나, 설정은 환경마다',
  sub: 'ConfigMap·Secret을 환경 변수 또는 볼륨 파일로 주입한다',
  body: [
    card(40, 140, 300, 110, '외부 시크릿 저장소', ['Vault · 클라우드 Secret Manager'], { variant: 'amber' }),
    A(190, 250, 190, 290, { dash: '6 4' }),
    L(190, 272, 'External Secrets 동기화'),
    card(40, 295, 300, 120, 'Secret  db-credentials', ['DB_USER · DB_PASSWORD', 'base64 ≠ 암호화'], { variant: 'blue' }),
    card(40, 450, 300, 140, 'ConfigMap  app-config', ['APP_MODE · LOG_LEVEL', 'FEATURE_NEW_CHECKOUT', 'default.conf (파일)'], { variant: 'blue' }),
    panel(420, 130, 440, 470, 'Pod  config-demo', { variant: 'green' }),
    card(450, 180, 380, 70, '컨테이너 이미지 nginx:1.27', ['모든 환경에서 같은 이미지'], { variant: 'solid', ts: 16 }),
    card(450, 280, 380, 130, '환경 변수', ['LOG_LEVEL ← configMapKeyRef', 'DB_PASSWORD ← secretKeyRef', 'CFG_* ← envFrom'], { top: true }),
    card(450, 435, 380, 130, '볼륨 파일', ['/etc/nginx/conf.d/default.conf', '/etc/secrets/db/ (tmpfs, 0400)', 'subPath가 아니면 자동 갱신'], { top: true }),
    A(340, 340, 448, 330, { color: 'green', w: 2.5 }),
    A(340, 360, 448, 480, { color: 'green', w: 2.5 }),
    A(340, 500, 448, 360, { color: 'green', w: 2.5 }),
    A(340, 520, 448, 500, { color: 'green', w: 2.5 }),
    card(930, 140, 310, 200, 'dev 환경', ['APP_MODE=development', 'LOG_LEVEL=debug', '테스트 DB 자격 증명'], { variant: 'slate', top: true }),
    card(930, 390, 310, 200, 'prod 환경', ['APP_MODE=production', 'LOG_LEVEL=info', '운영 DB 자격 증명'], { variant: 'slate', top: true }),
    A(860, 300, 928, 240),
    A(860, 450, 928, 490),
    T(640, 630, '환경 변수: 재시작해야 반영  ·  볼륨 파일: kubelet이 주기적으로 갱신(앱이 다시 읽어야 함)', { size: 15, fill: C.slate, anchor: 'middle' }),
    legend(LEG),
  ],
});

// ── step08
begin('step08');
D['step08-storage'] = svg({
  title: 'Pod에서 실제 저장소까지의 스토리지 계층',
  desc: 'Pod는 PVC를 참조하고, PVC는 StorageClass를 통해 동적으로 생성된 PV에 바인딩되며, PV는 클라우드 디스크·NFS·로컬 디스크 같은 실제 저장소에 연결된다. StatefulSet의 Pod redis-0, redis-1, redis-2는 volumeClaimTemplates로 각자 전용 PVC를 갖는다.',
  heading: '스토리지 계층: Pod → PVC → PV → 실제 저장소',
  sub: '요청(PVC)과 공급(PV)을 분리하고, StorageClass가 그 사이를 자동으로 잇는다',
  body: [
    panel(40, 120, 560, 530, '일반 Pod의 영구 볼륨', { variant: 'white' }),
    card(80, 170, 480, 70, 'Pod  pvc-writer', ['volumes.persistentVolumeClaim: data-pvc'], { variant: 'green', ts: 16 }),
    A(320, 240, 320, 268, { w: 2.5 }),
    card(80, 270, 480, 70, 'PVC  data-pvc  (네임스페이스)', ['1Gi · ReadWriteOnce · storageClassName: standard'], { variant: 'blue', ts: 16 }),
    A(320, 340, 320, 368, { w: 2.5 }),
    card(80, 370, 480, 70, 'StorageClass  standard', ['프로비저너 · reclaimPolicy · WaitForFirstConsumer'], { variant: 'slate', ts: 16 }),
    A(320, 440, 320, 468, { w: 2.5 }),
    L(430, 460, '동적 생성'),
    card(80, 470, 480, 70, 'PV  pvc-6a1f…  (클러스터 범위)', ['실제 디스크 한 조각을 표현 · Bound'], { variant: 'blue', ts: 16 }),
    A(320, 540, 320, 568, { w: 2.5 }),
    pill(80, 572, 150, '클라우드 디스크', { variant: 'slate', h: 34 }),
    pill(245, 572, 150, 'NFS · 파일 스토리지', { variant: 'slate', h: 34 }),
    pill(410, 572, 150, '로컬 디스크', { variant: 'slate', h: 34 }),
    panel(640, 120, 600, 530, 'StatefulSet redis — Pod마다 전용 볼륨', { variant: 'blue' }),
    card(680, 165, 520, 64, 'Headless Service  redis-headless', ['redis-0.redis-headless.default.svc.cluster.local'], { variant: 'slate', ts: 15, ls: 13 }),
    ...[0, 1, 2].map((i) => [
      card(680 + i * 177, 260, 166, 80, `redis-${i}`, ['고정 이름'], { variant: 'green', ts: 16 }),
      A(763 + i * 177, 340, 763 + i * 177, 388, { w: 2.5 }),
      card(680 + i * 177, 390, 166, 80, `data-redis-${i}`, ['전용 PVC'], { variant: 'blue', ts: 15 }),
      A(763 + i * 177, 470, 763 + i * 177, 518, { w: 2.5 }),
      card(680 + i * 177, 520, 166, 70, `PV ${i}`, ['재생성돼도 재연결'], { ts: 15, ls: 12 }),
    ].join('\n')),
    T(940, 620, 'StatefulSet을 지워도 PVC는 기본적으로 남는다', { size: 14, fill: C.slate, anchor: 'middle' }),
    legend([{ kind: 'arrow', label: '참조·바인딩' }, { fill: C.blueBg, stroke: C.blue, label: '스토리지 오브젝트' }, { fill: C.greenBg, stroke: C.green, label: 'Pod' }]),
  ],
});

// ── pv-pvc-binding
begin('pvpvc');
const bsteps = [
  ['PVC 생성', 'STATUS: Pending', 'blue'],
  ['Pod 생성', 'PVC를 참조', 'green'],
  ['스케줄링', '노드·AZ 결정', 'plain'],
  ['프로비저너', 'CSI가 디스크 생성', 'slate'],
  ['PV 생성', '용량·모드 일치', 'blue'],
  ['Bound', 'PVC ↔ PV 1:1', 'solid'],
];
const pb = [];
bsteps.forEach((s, i) => {
  const x = 40 + i * 205;
  pb.push(card(x, 180, 180, 120, s[0], [s[1]], { variant: s[2] }));
  pb.push(num(x + 22, 202, i + 1, i === 5 ? { fill: C.white, textFill: C.blue } : {}));
  if (i < 5) pb.push(A(x + 180, 240, x + 203, 240, { color: 'blue', w: 2.5 }));
});
pb.push(L(552, 330, 'WaitForFirstConsumer: Pod가 배치될 노드가 정해진 뒤에 볼륨을 만든다', { size: 14, color: 'blue' }));
pb.push(panel(40, 370, 590, 270, '정적 프로비저닝', { variant: 'white' }));
pb.push(card(70, 420, 240, 90, '관리자', ['PV를 미리 생성'], { variant: 'slate' }));
pb.push(card(360, 420, 240, 90, '사용자', ['PVC 생성'], { variant: 'blue' }));
pb.push(A(310, 465, 358, 465, { both: true }));
pb.push(T(335, 560, '용량·접근 모드·StorageClass가 맞는 PV에 바인딩', { size: 14, fill: C.slate, anchor: 'middle' }));
pb.push(T(335, 590, '맞는 PV가 없으면 Pending', { size: 14, fill: C.slate, anchor: 'middle' }));
pb.push(panel(650, 370, 590, 270, '회수 정책 (PVC 삭제 시)', { variant: 'white' }));
pb.push(card(680, 420, 250, 150, 'Delete', ['PV와 실제 디스크 삭제', '동적 프로비저닝 기본값', '데이터 복구 불가'], { variant: 'red' }));
pb.push(card(960, 420, 250, 150, 'Retain', ['PV와 데이터 보존', 'STATUS: Released', '관리자가 수동 정리'], { variant: 'green' }));
pb.push(legend([{ kind: 'arrow', color: 'blue', label: '바인딩 진행 순서' }, { fill: C.blueBg, stroke: C.blue, label: '스토리지 오브젝트' }]));
D['pv-pvc-binding'] = svg({
  title: 'PV와 PVC 바인딩 과정',
  desc: '동적 프로비저닝에서 PVC가 생성되면 Pending 상태로 기다리고, PVC를 참조하는 Pod가 스케줄되어 노드가 정해지면 프로비저너가 디스크를 만들고 PV를 생성해 PVC와 1:1로 바인딩한다. 정적 프로비저닝은 관리자가 미리 만든 PV에 조건이 맞는 PVC가 바인딩된다. 회수 정책 Delete는 PVC 삭제 시 디스크까지 지우고, Retain은 보존한다.',
  heading: 'PV ↔ PVC 바인딩 과정',
  sub: '동적 프로비저닝(StorageClass) 기준, WaitForFirstConsumer 바인딩 모드',
  body: pb,
});

// ── step09
begin('step09');
function ns(x, label) {
  return [
    panel(x, 290, 560, 340, label, { variant: 'blue' }),
    card(x + 25, 340, 245, 110, 'ResourceQuota', ['네임스페이스 합계 한도', 'cpu · memory · pods'], { ts: 16 }),
    card(x + 290, 340, 245, 110, 'LimitRange', ['컨테이너 기본값', '최소 · 최대'], { ts: 16 }),
    card(x + 25, 470, 245, 135, 'RBAC', ['ServiceAccount', '← RoleBinding →', 'Role (verbs × resources)'], { ts: 16 }),
    card(x + 290, 470, 245, 135, 'NetworkPolicy', ['기본 거부(default deny)', '+ 필요한 통신만 허용', 'CNI 지원 필요'], { ts: 16 }),
  ].join('\n');
}
D['step09-security'] = svg({
  title: '네임스페이스 단위 보안 계층',
  desc: '사용자 요청은 API Server에서 인증, RBAC 인가, Pod Security Admission을 포함한 어드미션 단계를 거친다. 클러스터 안의 team-a와 team-b 네임스페이스에는 각각 ResourceQuota, LimitRange, RBAC, NetworkPolicy가 적용된다.',
  heading: '멀티 테넌시 보안: 겹겹이 쌓는 울타리',
  sub: 'API Server 관문(인증·인가·어드미션)과 네임스페이스별 정책',
  body: [
    card(40, 150, 190, 90, '개발자 · CI', ['kubectl · SA 토큰'], { variant: 'slate' }),
    A(230, 195, 288, 195, { color: 'green', w: 3 }),
    panel(290, 120, 950, 140, 'kube-apiserver 관문', { variant: 'blue' }),
    card(320, 165, 260, 75, '① 인증', ['누구인가? (인증서·토큰·OIDC)'], { ts: 16, ls: 13 }),
    A(580, 202, 618, 202, { color: 'green', w: 2.5 }),
    card(620, 165, 260, 75, '② 인가 (RBAC)', ['이 동작을 해도 되는가?'], { ts: 16, ls: 13 }),
    A(880, 202, 918, 202, { color: 'green', w: 2.5 }),
    card(920, 165, 290, 75, '③ 어드미션', ['Pod Security Admission · 정책'], { variant: 'solid', ts: 16, ls: 13 }),
    A(1065, 240, 1065, 288, { color: 'green', w: 2.5 }),
    A(1065, 260, 320, 288, { color: 'green', w: 2.5 }),
    ns(40, 'Namespace team-a  (enforce: restricted)'),
    ns(680, 'Namespace team-b  (enforce: baseline)'),
    legend([{ kind: 'arrow', color: 'green', label: '요청이 통과하는 순서' }, { fill: C.blueBg, stroke: C.blue, label: '정책 적용 경계' }]),
  ],
});

// ── rbac-relations
begin('rbac');
D['rbac-relations'] = svg({
  title: 'RBAC 구성 요소의 관계',
  desc: '주체(User, Group, ServiceAccount)는 바인딩을 통해 역할과 연결된다. 네임스페이스 범위에서는 RoleBinding이 Role 또는 ClusterRole을 주체에 연결하고 효과는 그 네임스페이스로 한정된다. 클러스터 범위에서는 ClusterRoleBinding이 ClusterRole을 클러스터 전체에 연결한다. Role은 apiGroups, resources, verbs의 허용 규칙 목록이다.',
  heading: 'RBAC: 누가(주체) · 무엇을(역할) · 어디서(바인딩 범위)',
  sub: '권한은 허용만 있고, 아무 규칙도 없으면 거부된다',
  body: [
    panel(40, 120, 300, 530, '주체 (Subject)', { variant: 'white' }),
    card(70, 170, 240, 100, 'User', ['외부 인증(인증서·OIDC)'], { variant: 'slate' }),
    card(70, 300, 240, 100, 'Group', ['예: dev-team'], { variant: 'slate' }),
    card(70, 430, 240, 120, 'ServiceAccount', ['team-a/dev-viewer', 'Pod가 쓰는 내부 계정'], { variant: 'green' }),
    panel(400, 120, 840, 250, '네임스페이스 범위  (team-a)', { variant: 'blue' }),
    card(430, 170, 300, 170, 'RoleBinding', ['dev-viewer-binding', 'subjects: [ServiceAccount]', 'roleRef: Role/pod-viewer', '(roleRef는 변경 불가)'], { variant: 'blue', top: true }),
    A(730, 255, 838, 255, { w: 2.5 }),
    L(784, 235, 'roleRef'),
    card(840, 170, 370, 170, 'Role  pod-viewer', ['apiGroups: [""], ["apps"]', 'resources: pods, pods/log, services', 'verbs: get, list, watch'], { top: true }),
    panel(400, 400, 840, 250, '클러스터 범위', { variant: 'amber' }),
    card(430, 450, 300, 170, 'ClusterRoleBinding', ['subjects: [Group]', 'roleRef: ClusterRole/view', '모든 네임스페이스에 효과'], { variant: 'amber', top: true }),
    A(730, 535, 838, 535, { w: 2.5 }),
    card(840, 450, 370, 170, 'ClusterRole', ['Node · PV 같은 클러스터 리소스', '또는 여러 네임스페이스에서', '재사용할 권한 묶음'], { top: true }),
    A(310, 490, 428, 270, { color: 'green', w: 2.5 }),
    A(310, 350, 428, 520, { color: 'green', w: 2.5 }),
    P('M 1025 450 L 1025 385 L 760 385 L 760 345 L 735 345', { dash: '5 4' }),
    L(890, 389, 'RoleBinding이 ClusterRole을 참조할 수도 있음(효과는 네임스페이스 한정)', { size: 12 }),
    legend([{ kind: 'arrow', color: 'green', label: '주체 연결' }, { kind: 'arrow', label: '역할 참조' }, { fill: C.blueBg, stroke: C.blue, label: '네임스페이스 범위' }, { fill: C.amberBg, stroke: C.amber, label: '클러스터 범위' }]),
  ],
});

// ── step10
begin('step10');
D['step10-packaging-and-gitops'] = svg({
  title: 'CI와 GitOps 기반 배포 흐름',
  desc: '개발자가 앱 저장소에 코드를 푸시하면 CI가 테스트하고 이미지를 빌드해 레지스트리에 푸시한 뒤, 설정 저장소의 이미지 태그를 갱신하는 커밋을 만든다. Argo CD는 설정 저장소의 Helm 차트나 Kustomize overlay를 감시하다가 클러스터에 동기화하고, 노드는 레지스트리에서 이미지를 받아 실행한다.',
  heading: '패키징과 GitOps: CI는 이미지까지, 배포는 Argo CD가',
  sub: '앱 저장소와 설정 저장소를 분리하면 CI가 클러스터 자격 증명을 가질 필요가 없다',
  body: [
    card(40, 170, 170, 100, '개발자', ['git push · PR'], { variant: 'slate' }),
    A(210, 220, 258, 220, { color: 'green', w: 3 }),
    card(260, 160, 210, 120, '앱 저장소', ['소스 코드', 'Dockerfile'], { variant: 'plain' }),
    A(470, 220, 518, 220, { color: 'green', w: 3 }),
    panel(520, 130, 380, 190, 'CI 파이프라인', { variant: 'blue' }),
    pill(545, 175, 100, '테스트', { h: 34 }),
    pill(660, 175, 100, '빌드', { h: 34 }),
    pill(775, 175, 100, '스캔', { h: 34 }),
    T(710, 245, '이미지 태그 = 커밋 SHA (불변)', { size: 14, fill: C.slate, anchor: 'middle' }),
    T(710, 275, 'Helm lint · kustomize build 검사', { size: 14, fill: C.slate, anchor: 'middle' }),
    A(900, 200, 988, 200, { color: 'green', w: 3 }),
    L(944, 180, 'push'),
    card(990, 150, 250, 110, '레지스트리', ['ghcr.io/org/app:3f1c2a9'], { variant: 'slate' }),
    P('M 710 320 L 710 400 L 498 400', { color: 'green', w: 3 }),
    L(610, 380, '태그 갱신 커밋·PR', { color: 'green' }),
    card(260, 360, 236, 170, '설정 저장소', ['Helm 차트 + values', '또는 Kustomize', 'base / overlays', '원하는 상태의 단일 원천'], { variant: 'blue', top: true }),
    card(580, 440, 260, 130, 'Argo CD', ['Git을 감시(pull)', 'diff → sync', 'prune · selfHeal'], { variant: 'solid' }),
    A(578, 480, 498, 450, { both: false, dash: '6 4' }),
    L(538, 500, 'watch'),
    A(840, 505, 918, 505, { color: 'green', w: 3 }),
    L(880, 485, 'apply'),
    panel(920, 330, 320, 300, '쿠버네티스 클러스터', { variant: 'green' }),
    card(945, 380, 270, 70, 'Deployment · Service', ['overlays/prod 렌더링 결과'], { ts: 15 }),
    pill(945, 470, 125, 'Pod', { variant: 'green', h: 32 }),
    pill(1090, 470, 125, 'Pod', { variant: 'green', h: 32 }),
    T(1080, 540, '드리프트가 생기면', { size: 14, fill: C.slate, anchor: 'middle' }),
    T(1080, 565, 'Git 상태로 자동 복구', { size: 14, fill: C.slate, anchor: 'middle' }),
    P('M 1115 260 L 1115 330', { dash: '6 4' }),
    L(1170, 300, 'image pull'),
    legend(LEG),
  ],
});

// ── gitops-flow
begin('gitops');
D['gitops-flow'] = svg({
  title: 'GitOps 동기화 루프',
  desc: '사람은 풀 리퀘스트로만 Git의 원하는 상태를 바꾼다. Argo CD는 주기적으로 Git과 클러스터의 현재 상태를 비교해 차이가 있으면 동기화한다. 누군가 kubectl로 클러스터를 직접 바꿔 드리프트가 생기면 selfHeal이 Git 상태로 되돌리고, Git에서 삭제된 리소스는 prune으로 정리된다. 롤백은 git revert로 한다.',
  heading: 'GitOps 동기화 루프',
  sub: '변경은 Git으로만, 클러스터는 Git을 따라간다',
  body: [
    card(40, 140, 250, 120, '개발자 · 운영자', ['풀 리퀘스트 작성', '코드 리뷰 · 승인'], { variant: 'slate' }),
    A(290, 200, 448, 200, { color: 'green', w: 3 }),
    L(370, 180, 'merge', { color: 'green' }),
    card(450, 130, 380, 150, 'Git  (원하는 상태)', ['main 브랜치의 매니페스트', '모든 변경 = 커밋 이력', '롤백 = git revert'], { variant: 'blue' }),
    card(450, 440, 380, 150, '클러스터  (현재 상태)', ['실제로 실행 중인 리소스', 'Deployment · Service · ...'], { variant: 'green' }),
    card(930, 285, 300, 150, 'Argo CD', ['① 비교(diff)', '② 동기화(sync)', '③ 상태·헬스 보고'], { variant: 'solid' }),
    P('M 830 205 Q 1080 205 1080 281', { w: 2.5 }),
    L(980, 200, 'pull · 주기적 비교'),
    P('M 1080 435 Q 1080 515 834 515', { color: 'green', w: 2.5 }),
    L(980, 520, 'apply (sync)', { color: 'green' }),
    card(40, 440, 300, 150, '드리프트 발생', ['kubectl scale · edit 로', '클러스터를 직접 변경'], { variant: 'red' }),
    A(340, 515, 448, 515, { color: 'red', w: 2.5 }),
    P('M 640 440 L 640 285', { dash: '6 4' }),
    L(640, 360, 'selfHeal: Git 값으로 되돌림 · prune: Git에서 지운 리소스 삭제', { size: 13 }),
    legend([{ kind: 'arrow', color: 'green', label: '정상 변경 경로' }, { kind: 'arrow', color: 'red', label: '드리프트(우회 변경)' }, { kind: 'arrow', label: '감시·비교' }]),
  ],
});

// ── step11
begin('step11');
D['step11-observability'] = svg({
  title: '관측 가능성의 세 기둥 수집 구조',
  desc: '클러스터의 Pod와 노드에서 나온 메트릭은 Prometheus가 수집하고 Alertmanager가 알림을 보낸다. 로그는 노드별 수집 에이전트를 거쳐 Loki로 모이고, 트레이스는 OpenTelemetry Collector를 거쳐 트레이스 저장소로 모인다. Grafana 대시보드 하나에서 세 신호를 함께 본다.',
  heading: '관측 가능성: 메트릭 · 로그 · 트레이스',
  sub: '세 신호를 각자의 경로로 모아 한 화면에서 연결해 본다',
  body: [
    panel(40, 120, 330, 530, '클러스터', { variant: 'green' }),
    card(65, 170, 280, 120, '애플리케이션 Pod', ['/metrics (RED 지표)', 'stdout 로그 · OTel SDK'], { variant: 'green' }),
    card(65, 315, 280, 95, '노드', ['node-exporter · kubelet/cAdvisor'], { ts: 16 }),
    card(65, 435, 280, 95, '오브젝트 상태', ['kube-state-metrics'], { ts: 16 }),
    card(65, 555, 280, 70, '쿠버네티스 이벤트', ['약 1시간 보관 → 외부로'], { ts: 15, ls: 12 }),
    // 메트릭 행
    T(470, 130, '메트릭', { size: 15, weight: 700, fill: C.blue }),
    card(470, 140, 230, 90, 'Prometheus', ['pull(scrape) · PromQL'], { variant: 'blue' }),
    A(345, 230, 468, 190, { color: 'green', w: 2.5 }),
    A(345, 362, 468, 200, { color: 'green', w: 2.5 }),
    A(345, 482, 468, 210, { color: 'green', w: 2.5 }),
    A(700, 185, 778, 185, { w: 2.5 }),
    card(780, 140, 210, 90, 'Alertmanager', ['묶기 · 억제 · 라우팅'], {}),
    A(990, 185, 1048, 185, { w: 2.5 }),
    card(1050, 140, 190, 90, '온콜 · 채팅', ['페이지 · 알림'], { variant: 'amber' }),
    // 로그 행
    T(470, 290, '로그', { size: 15, weight: 700, fill: C.blue }),
    card(470, 300, 230, 90, '수집 에이전트', ['Fluent Bit 등 (DaemonSet)'], {}),
    A(345, 250, 468, 340, { color: 'green', w: 2.5 }),
    A(700, 345, 778, 345, { color: 'green', w: 2.5 }),
    card(780, 300, 210, 90, 'Loki', ['레이블 인덱스 · LogQL'], { variant: 'blue' }),
    // 트레이스 행
    T(470, 450, '트레이스', { size: 15, weight: 700, fill: C.blue }),
    card(470, 460, 230, 90, 'OTel Collector', ['수신 · 가공 · 전송'], {}),
    A(345, 270, 468, 500, { color: 'green', w: 2.5 }),
    A(700, 505, 778, 505, { color: 'green', w: 2.5 }),
    card(780, 460, 210, 90, 'Tempo · Jaeger', ['스팬 트리 저장'], { variant: 'blue' }),
    // Grafana
    card(1050, 300, 190, 250, 'Grafana', ['메트릭 · 로그 · 트레이스', '하나의 대시보드에서', 'trace_id로 연결'], { variant: 'solid' }),
    A(990, 345, 1048, 380),
    A(990, 505, 1048, 470),
    P('M 585 230 L 585 270 L 1145 270 L 1145 298'),
    legend([{ kind: 'arrow', color: 'green', label: '신호 수집 경로' }, { kind: 'arrow', label: '조회·알림' }, { fill: C.blueBg, stroke: C.blue, label: '저장소' }]),
  ],
});

// ── troubleshooting-flow
begin('trouble');
const branches = [
  ['Pending', 'describe → FailedScheduling', ['자원 부족 → requests 조정·노드 추가', 'taint·affinity 불일치', 'PVC 미바인딩']],
  ['ImagePullBackOff', 'describe → Failed to pull', ['이름·태그 오타', 'imagePullSecrets 누락', '레지스트리 접근 불가']],
  ['CrashLoopBackOff', 'logs --previous · Exit Code', ['앱 오류·설정 누락', '잘못된 command', 'Exit 137 = OOMKilled → limits']],
  ['Running · 0/1 Ready', 'describe → probe failed', ['프로브 경로·포트 오류', '앱 미준비·의존 서비스', '엔드포인트에서 제외됨']],
];
const tf = [card(490, 120, 300, 80, 'kubectl get pods', ['STATUS · READY · RESTARTS'], { variant: 'solid' })];
branches.forEach((b, i) => {
  const x = 40 + i * 305;
  tf.push(P(`M 640 200 L 640 225 L ${x + 137} 225 L ${x + 137} 253`, { w: 2 }));
  tf.push(card(x, 255, 275, 80, b[0], [b[1]], { variant: i === 2 ? 'red' : i === 1 ? 'amber' : 'blue', ts: 17, ls: 13 }));
  tf.push(A(x + 137, 335, x + 137, 368));
  tf.push(card(x, 370, 275, 170, '주요 원인', b[2], { top: true, ts: 15, ls: 13 }));
});
tf.push(card(40, 570, 1200, 80, '공통 진단 순서', ['get → describe (Events · Last State) → logs --previous → top → debug  ·  재시작보다 증거 확보가 먼저'], { variant: 'slate', ts: 16 }));
D['troubleshooting-flow'] = svg({
  title: 'Pod 장애 유형별 진단 흐름',
  desc: 'kubectl get pods로 상태를 본 뒤 네 갈래로 진단한다. Pending은 describe의 FailedScheduling 이벤트로 자원 부족, taint, PVC 문제를 확인한다. ImagePullBackOff는 이미지 이름, 인증, 레지스트리 접근을 확인한다. CrashLoopBackOff는 logs --previous와 종료 코드로 앱 오류나 OOMKilled를 확인한다. Running이지만 Ready가 아니면 프로브 실패를 확인한다.',
  heading: '장애 유형별 진단 흐름',
  sub: '증상(STATUS)에 따라 먼저 볼 곳이 다르다',
  body: tf,
});
