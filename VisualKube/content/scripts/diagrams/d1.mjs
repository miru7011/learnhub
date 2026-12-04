import { C, svg, T, R, card, panel, A, P, L, pill, num, legend, begin } from './svg-lib.mjs';
export const D = {};
const LEG = [
  { kind: 'arrow', color: 'green', label: '요청·트래픽 흐름' },
  { kind: 'arrow', label: '제어·관리 관계' },
  { fill: C.blueBg, stroke: C.blue, label: '쿠버네티스 구성 요소' },
];

// ── step00
begin('step00');
D['step00-setup'] = svg({
  title: '로컬 실습 환경 구조',
  desc: '개발자 PC의 kubectl이 kubeconfig의 현재 컨텍스트를 읽고, Docker 컨테이너로 만든 kind 클러스터의 API Server에 HTTPS 요청을 보낸다. 클러스터는 control-plane 노드 1개와 worker 노드 2개로 구성된다.',
  heading: '로컬 실습 환경: kubectl → kubeconfig → kind 클러스터',
  sub: 'kind는 쿠버네티스 노드를 Docker 컨테이너로 만든다',
  body: [
    panel(40, 130, 420, 520, '개발자 PC (Windows · macOS · Linux)'),
    card(70, 190, 360, 110, 'kubectl', ['명령을 REST 요청으로 변환', 'kubectl get nodes'], { variant: 'blue' }),
    card(70, 360, 360, 130, 'kubeconfig', ['~/.kube/config', 'clusters · users · contexts', 'current-context: kind-visualkube'], {}),
    A(250, 300, 250, 352),
    L(250, 330, '접속 정보 읽기'),
    card(70, 540, 360, 80, '컨테이너 엔진', ['Docker Desktop · Docker Engine · Podman'], { variant: 'slate' }),
    panel(520, 130, 720, 520, 'kind 클러스터 "visualkube" (Docker 컨테이너 3개)', { variant: 'blue' }),
    card(550, 190, 660, 170, 'visualkube-control-plane', [], { variant: 'plain', top: true }),
    pill(570, 240, 140, 'API Server', { h: 34 }),
    pill(725, 240, 110, 'etcd', { h: 34, variant: 'slate' }),
    pill(850, 240, 140, 'Scheduler', { h: 34, variant: 'slate' }),
    pill(1005, 240, 185, 'Controller Manager', { h: 34, variant: 'slate' }),
    T(1190, 335, 'kubelet · containerd · CoreDNS', { size: 14, fill: C.slate, anchor: 'end' }),
    card(550, 410, 315, 210, 'visualkube-worker', ['kubelet', 'containerd (CRI)', 'kube-proxy'], { top: true }),
    pill(612, 560, 190, 'Pod  ·  nginx:1.27', { variant: 'green' }),
    card(895, 410, 315, 210, 'visualkube-worker2', ['kubelet', 'containerd (CRI)', 'kube-proxy'], { top: true }),
    pill(957, 560, 190, 'Pod  ·  nginx:1.27', { variant: 'green' }),
    P('M 430 245 L 500 245 L 500 257 L 562 257', { color: 'green', w: 3 }),
    L(480, 224, 'HTTPS (REST)', { color: 'green' }),
    A(640, 274, 700, 405),
    A(640, 274, 1040, 405),
    legend(LEG),
  ],
});

// ── step01
begin('step01');
function stack(x, title, layers, note, variant) {
  const out = [panel(x, 130, 370, 470, title, { variant })];
  let y = 540;
  for (const l of layers) {
    out.push(card(x + 25, y - l.h, 320, l.h - 8, l.t, l.s ? [l.s] : [], { variant: l.v ?? 'plain', ts: 15, ls: 13 }));
    y -= l.h;
  }
  out.push(T(x + 185, 630, note, { size: 15, fill: C.slate, anchor: 'middle' }));
  return out.join('\n');
}
D['step01-single-server-and-vm'] = svg({
  title: '물리 서버, 가상 머신, 컨테이너 구조 비교',
  desc: '물리 서버는 하나의 OS 위에 여러 앱이 섞여 의존성 충돌과 장애 전파가 생긴다. 가상 머신은 하이퍼바이저 위에 VM마다 게스트 OS를 두어 격리는 강하지만 무겁다. 컨테이너는 하나의 호스트 커널을 공유하며 격리된 프로세스로 실행되어 가볍다.',
  heading: '격리 단위의 진화: 물리 서버 → 가상 머신 → 컨테이너',
  sub: '아래에서 위로 쌓이는 계층을 비교해 보자',
  body: [
    stack(40, '① 물리 서버 한 대', [
      { t: '하드웨어', s: 'CPU · 메모리 · 디스크', h: 80, v: 'slate' },
      { t: '운영체제 (OS)', s: '라이브러리 공유', h: 80 },
      { t: '앱 A · 앱 B · 앱 C', s: '같은 OS에 섞여 실행', h: 130, v: 'amber' },
    ], '의존성 충돌 · 장애 전파 · 자원 낭비', 'slate'),
    stack(455, '② 가상 머신(VM)', [
      { t: '하드웨어', s: 'CPU · 메모리 · 디스크', h: 80, v: 'slate' },
      { t: '하이퍼바이저', s: 'ESXi · KVM · Hyper-V', h: 80 },
      { t: '게스트 OS × 3', s: 'VM마다 커널 하나씩', h: 90, v: 'blue' },
      { t: 'VM1 앱 · VM2 앱 · VM3 앱', s: '강한 격리', h: 90 },
    ], '강한 격리 · 무거운 게스트 OS · 느린 부팅', 'slate'),
    stack(870, '③ 컨테이너', [
      { t: '하드웨어 (또는 VM)', s: '클라우드 노드는 대개 VM', h: 80, v: 'slate' },
      { t: '호스트 OS 커널 하나', s: 'namespace · cgroup', h: 80 },
      { t: '컨테이너 런타임', s: 'containerd · CRI-O', h: 80, v: 'blue' },
      { t: '컨테이너 A · B · C', s: '격리된 프로세스', h: 100, v: 'green' },
    ], '가벼움 · 빠른 기동 · 커널 공유', 'green'),
    A(415, 365, 450, 365, { color: 'blue', w: 3 }),
    A(830, 365, 865, 365, { color: 'blue', w: 3 }),
    legend([
      { fill: C.amberBg, stroke: C.amber, label: '충돌 위험 구간' },
      { fill: C.blueBg, stroke: C.blue, label: '격리 계층' },
      { fill: C.greenBg, stroke: C.green, label: '격리된 실행 단위' },
    ]),
  ],
});

// ── step02
begin('step02');
function layers(x, y, w, items) {
  return items.map((it, i) => R(x, y + i * 44, w, 38, { fill: it.f, stroke: it.s, rx: 8 }) + '\n' + T(x + w / 2, y + i * 44 + 25, it.t, { size: 14, anchor: 'middle', fill: it.tf ?? C.ink, max: w - 10 })).join('\n');
}
const baseLayers = [
  { t: 'COPY index.html', f: C.blueBg, s: C.blue },
  { t: 'nginx 설정 레이어', f: C.slateBg, s: C.line },
  { t: '패키지 레이어', f: C.slateBg, s: C.line },
  { t: '베이스 OS 레이어 (alpine)', f: C.slateBg, s: C.line },
];
D['step02-containers'] = svg({
  title: 'Dockerfile에서 컨테이너까지',
  desc: 'Dockerfile을 docker build로 빌드하면 읽기 전용 레이어가 쌓인 이미지가 된다. 이미지를 레지스트리에 push하고 노드가 pull해 실행하면, 맨 위에 쓰기 가능한 컨테이너 레이어가 추가된다. 컨테이너는 namespace로 격리되고 cgroup으로 자원이 제한된다.',
  heading: 'Dockerfile → 이미지 레이어 → 레지스트리 → 컨테이너',
  sub: '이미지는 읽기 전용 레이어의 묶음, 컨테이너는 그 위에 쓰기 레이어를 얹은 격리된 프로세스',
  body: [
    card(40, 170, 250, 250, 'Dockerfile', ['FROM nginx:1.27-alpine', 'COPY index.html ...', 'EXPOSE 80', 'CMD ["nginx", ...]'], { top: true, ls: 14 }),
    A(290, 295, 345, 295, { w: 2.5 }),
    L(318, 270, 'build'),
    panel(350, 130, 290, 330, '이미지 vk-hello:1.0.0', { variant: 'blue' }),
    layers(375, 180, 240, baseLayers),
    T(495, 380, '모두 읽기 전용', { size: 14, fill: C.slate, anchor: 'middle' }),
    T(495, 405, '같은 레이어는 공유·캐시', { size: 14, fill: C.slate, anchor: 'middle' }),
    A(640, 295, 700, 295, { w: 2.5 }),
    L(670, 270, 'push'),
    card(705, 230, 200, 130, '레지스트리', ['Docker Hub · GHCR', '사내 Harbor 등'], { variant: 'slate' }),
    A(905, 295, 950, 295, { w: 2.5 }),
    L(928, 270, 'pull'),
    panel(955, 130, 285, 400, '컨테이너 (실행 중)', { variant: 'green' }),
    layers(975, 175, 245, [{ t: '쓰기 가능 컨테이너 레이어', f: C.greenBg, s: C.green }, ...baseLayers]),
    T(1097, 420, '삭제하면 쓰기 레이어도 사라짐', { size: 13, fill: C.slate, anchor: 'middle' }),
    pill(975, 445, 115, 'namespace', { variant: 'blue' }),
    pill(1105, 445, 115, 'cgroup', { variant: 'slate' }),
    T(1032, 500, '보이는 범위', { size: 13, fill: C.slate, anchor: 'middle' }),
    T(1162, 500, '쓸 수 있는 양', { size: 13, fill: C.slate, anchor: 'middle' }),
    card(40, 560, 1200, 90, '태그와 다이제스트', ['nginx:1.27 (태그: 다른 이미지로 옮겨질 수 있음)  ·  nginx@sha256:… (다이제스트: 내용 해시라 절대 바뀌지 않음)  ·  latest 사용 금지'], { variant: 'slate', ts: 16 }),
    legend([
      { fill: C.blueBg, stroke: C.blue, label: '이번 빌드에서 추가된 레이어' },
      { fill: C.greenBg, stroke: C.green, label: '컨테이너 쓰기 레이어' },
      { fill: C.slateBg, stroke: C.line, label: '베이스 이미지에서 물려받은 레이어' },
    ]),
  ],
});

// ── step04
begin('step04');
D['step04-cluster-architecture'] = svg({
  title: '쿠버네티스 클러스터 구조도',
  desc: 'Control Plane에는 API Server, etcd, Scheduler, Controller Manager, cloud-controller-manager가 있다. Worker Node 2개에는 kubelet, kube-proxy, 컨테이너 런타임과 Pod가 있다. 모든 구성 요소는 API Server를 통해서만 통신하며, etcd에 접근하는 것은 API Server뿐이다.',
  heading: '쿠버네티스 클러스터: Control Plane과 Worker Node',
  sub: '모든 통신은 API Server를 중심으로 이루어진다',
  body: [
    card(40, 150, 180, 90, '사용자', ['kubectl · CI · UI'], { variant: 'slate' }),
    panel(250, 120, 990, 250, 'Control Plane', { variant: 'blue' }),
    card(560, 165, 370, 80, 'kube-apiserver', ['인증 · 인가 · 어드미션 · 검증'], { variant: 'solid' }),
    card(280, 165, 220, 80, 'etcd', ['클러스터 상태 저장소'], { variant: 'blue' }),
    card(280, 270, 260, 80, 'kube-scheduler', ['Pod → 노드 배정'], {}),
    card(570, 270, 300, 80, 'kube-controller-manager', ['조정 루프 (Deployment 등)'], {}),
    card(900, 270, 320, 80, 'cloud-controller-manager', ['LB · 노드 · 라우트 연동'], {}),
    A(560, 205, 502, 205, { both: true }),
    A(620, 245, 440, 268, { both: true }),
    A(745, 245, 720, 268, { both: true }),
    A(870, 245, 1040, 268, { both: true }),
    P('M 220 195 L 235 195 L 235 108 L 745 108 L 745 163', { color: 'green', w: 3 }),
    L(480, 108, 'HTTPS 요청', { color: 'green' }),
    panel(250, 410, 480, 250, 'Worker Node 1'),
    panel(760, 410, 480, 250, 'Worker Node 2'),
    card(275, 455, 200, 64, 'kubelet', ['노드 에이전트'], { ts: 16, ls: 13 }),
    card(500, 455, 205, 64, 'kube-proxy', ['Service 규칙'], { ts: 16, ls: 13 }),
    card(275, 535, 430, 50, '컨테이너 런타임 (containerd, CRI)', [], { variant: 'slate', ts: 15 }),
    pill(275, 605, 135, 'Pod', { variant: 'green', h: 32 }),
    pill(425, 605, 135, 'Pod', { variant: 'green', h: 32 }),
    pill(575, 605, 130, 'Pod', { variant: 'green', h: 32 }),
    card(785, 455, 200, 64, 'kubelet', ['노드 에이전트'], { ts: 16, ls: 13 }),
    card(1010, 455, 205, 64, 'kube-proxy', ['Service 규칙'], { ts: 16, ls: 13 }),
    card(785, 535, 430, 50, '컨테이너 런타임 (containerd, CRI)', [], { variant: 'slate', ts: 15 }),
    pill(785, 605, 200, 'Pod', { variant: 'green', h: 32 }),
    pill(1015, 605, 200, 'Pod', { variant: 'green', h: 32 }),
    P('M 560 232 L 555 232 L 555 392 L 420 392 L 420 453'),
    P('M 885 245 L 885 392 L 940 392 L 940 453'),
    L(720, 392, 'kubelet: watch · 상태 보고'),
    legend(LEG),
  ],
});

// ── request-flow
begin('request-flow');
const steps = [
  ['kubectl apply', 'YAML → HTTPS 요청'],
  ['API Server', '인증 → 인가 → 어드미션'],
  ['etcd 저장', '원하는 상태 기록'],
  ['Deployment 컨트롤러', 'ReplicaSet 생성'],
  ['ReplicaSet 컨트롤러', 'Pod 오브젝트 생성(Pending)'],
  ['Scheduler', '노드 선택 · 바인딩'],
  ['kubelet + CRI', '이미지 pull · 컨테이너 실행'],
  ['상태 보고 · 엔드포인트', 'Running · Ready → Service 연결'],
];
const rf = [];
steps.forEach((s, i) => {
  const row = i < 4 ? 0 : 1;
  const col = row === 0 ? i : 7 - i;
  const x = 40 + col * 305;
  const y = row === 0 ? 170 : 420;
  rf.push(card(x, y, 265, 130, s[0], [s[1]], { variant: i === 1 ? 'solid' : i === 6 ? 'green' : 'blue' }));
  rf.push(i === 1 ? num(x + 24, y + 24, i + 1, { fill: C.white, textFill: C.blue }) : num(x + 24, y + 24, i + 1));
});
for (let c = 0; c < 3; c++) rf.push(A(40 + c * 305 + 265, 235, 40 + (c + 1) * 305 - 2, 235, { color: 'green', w: 3 }));
rf.push(P('M 1092 300 L 1092 360 L 1092 418', { color: 'green', w: 3 }));
for (let c = 3; c > 0; c--) rf.push(A(40 + c * 305, 485, 40 + (c - 1) * 305 + 267, 485, { color: 'green', w: 3 }));
rf.push(T(640, 345, '각 구성 요소는 API Server를 watch하다가 자기 차례의 변화를 발견하면 행동한다', { size: 15, fill: C.slate, anchor: 'middle' }));
rf.push(T(640, 600, 'kubectl get events -w 로 ScalingReplicaSet → SuccessfulCreate → Scheduled → Pulling → Started 순서를 직접 확인할 수 있다', { size: 14, fill: C.slate, anchor: 'middle' }));
rf.push(legend([{ kind: 'arrow', color: 'green', label: '처리 순서' }, { fill: C.blueBg, stroke: C.blue, label: '컨트롤 플레인 단계' }, { fill: C.greenBg, stroke: C.green, label: '노드에서 실행' }]));
D['request-flow'] = svg({
  title: 'kubectl apply 요청 흐름',
  desc: 'kubectl apply부터 컨테이너 실행까지 8단계: kubectl 요청, API Server의 인증·인가·어드미션, etcd 저장, Deployment 컨트롤러의 ReplicaSet 생성, ReplicaSet 컨트롤러의 Pod 생성, Scheduler의 노드 배정, kubelet과 CRI의 컨테이너 실행, 상태 보고와 Service 엔드포인트 등록.',
  heading: '요청 흐름: kubectl apply부터 컨테이너 실행까지',
  sub: '모든 단계가 "감시하고, 차이를 발견하면, 조정한다"는 같은 패턴으로 움직인다',
  body: rf,
});

// ── step05
begin('step05');
D['step05-core-objects'] = svg({
  title: 'Deployment, ReplicaSet, Pod, Service 관계도',
  desc: 'Deployment가 ReplicaSet을 만들고, ReplicaSet이 app: web 레이블을 가진 Pod 3개를 유지한다. Service는 같은 레이블 셀렉터로 Pod를 찾아 클라이언트 트래픽을 분산한다.',
  heading: '핵심 오브젝트: 소유 관계와 레이블 셀렉터',
  sub: '오브젝트는 이름이 아니라 레이블로 서로를 찾는다',
  body: [
    card(40, 150, 300, 110, 'Deployment  web', ['replicas: 3 · 롤링 업데이트', 'image: nginx:1.27'], { variant: 'solid' }),
    A(190, 260, 190, 318, { w: 2.5 }),
    L(190, 292, '생성·관리'),
    card(40, 320, 300, 110, 'ReplicaSet  web-5c7b…', ['개수 유지 (원하는 3 = 현재 3)', 'selector: app=web'], { variant: 'blue' }),
    P('M 340 375 L 400 375 L 400 210 L 448 210'),
    P('M 340 375 L 448 375'),
    P('M 340 375 L 400 375 L 400 540 L 448 540'),
    L(395, 455, '생성'),
    ...[0, 1, 2].map((i) => card(450, 150 + i * 165, 330, 120, `Pod  web-…-${['2kq9x', '8vnmz', 'tx4pl'][i]}`, ['labels: app=web, tier=frontend', `IP 10.244.${i + 1}.7  ·  ${i === 1 ? 'worker2' : 'worker'}`], { variant: 'green' })),
    card(940, 300, 290, 150, 'Service  web', ['type: ClusterIP', 'selector: app=web', 'web.default.svc.cluster.local'], { variant: 'blue' }),
    A(938, 340, 782, 210, { color: 'green', w: 2.5 }),
    A(938, 375, 782, 375, { color: 'green', w: 2.5 }),
    A(938, 410, 782, 540, { color: 'green', w: 2.5 }),
    card(980, 150, 210, 80, '클라이언트', ['다른 Pod · 외부 요청'], { variant: 'slate' }),
    A(1085, 230, 1085, 298, { color: 'green', w: 3 }),
    card(940, 500, 290, 130, 'EndpointSlice', ['Ready인 Pod IP만 등록', 'kube-proxy가 규칙으로 변환'], { variant: 'slate' }),
    A(1085, 450, 1085, 498, { dash: '5 4' }),
    legend(LEG),
  ],
});

// ── service-routing
begin('service-routing');
function row(y, label, nodes) {
  const out = [panel(40, y, 1200, 150, label, { variant: 'white' })];
  let x = 70;
  const w = nodes.length === 3 ? 330 : nodes.length === 4 ? 245 : 200;
  const gap = (1140 - nodes.length * w) / (nodes.length - 1);
  nodes.forEach((n, i) => {
    out.push(card(x, y + 50, w, 80, n[0], [n[1]], { variant: n[2] ?? 'plain', ts: 16, ls: 13 }));
    if (i < nodes.length - 1) out.push(A(x + w, y + 90, x + w + gap - 2, y + 90, { color: 'green', w: 3 }));
    x += w + gap;
  });
  return out.join('\n');
}
D['service-routing'] = svg({
  title: 'Service 유형별 트래픽 경로',
  desc: 'ClusterIP는 클러스터 내부 Pod가 가상 IP와 DNS 이름으로 접근한다. NodePort는 외부에서 노드IP와 30000~32767 범위 포트로 들어와 Service를 거쳐 Pod로 간다. LoadBalancer는 클라우드 로드 밸런서가 NodePort를 거쳐 Service와 Pod로 전달한다.',
  heading: 'Service 유형별 트래픽 경로',
  sub: 'ClusterIP 위에 NodePort가, NodePort 위에 LoadBalancer가 쌓인다',
  body: [
    row(120, 'ClusterIP (기본): 클러스터 내부 전용', [['클라이언트 Pod', 'wget http://web'], ['Service web', '10.96.142.17:80', 'blue'], ['Pod × 3', 'targetPort 80', 'green']]),
    row(295, 'NodePort: 노드IP:포트로 외부 노출', [['외부 클라이언트', '브라우저 · curl'], ['노드IP:30080', '모든 노드에 같은 포트', 'slate'], ['Service', 'ClusterIP 포함', 'blue'], ['Pod × 3', 'targetPort 80', 'green']]),
    row(470, 'LoadBalancer: 클라우드 LB 자동 생성', [['사용자', '인터넷'], ['클라우드 LB', 'EXTERNAL-IP', 'slate'], ['노드IP:NodePort', '자동 할당', 'slate'], ['Service', 'ClusterIP 포함', 'blue'], ['Pod × 3', 'Ready인 Pod만', 'green']]),
    legend([{ kind: 'arrow', color: 'green', label: '트래픽 흐름' }, { fill: C.blueBg, stroke: C.blue, label: 'Service (가상 IP · DNS)' }, { fill: C.greenBg, stroke: C.green, label: '셀렉터로 고른 Pod' }]),
  ],
});

// ── step06
begin('step06');
D['step06-autoscaling-and-rollout'] = svg({
  title: 'Gateway에서 Pod까지의 트래픽과 HPA 자동 확장',
  desc: '사용자 트래픽은 Gateway와 HTTPRoute를 거쳐 Service로, Service에서 Deployment의 Pod로 전달된다. metrics-server가 kubelet에서 CPU 사용량을 모으고, HPA가 이를 읽어 Deployment의 replicas를 2개에서 5개로 늘린다. readinessProbe를 통과한 Pod만 트래픽을 받는다.',
  heading: '트래픽 경로와 HPA 자동 확장',
  sub: 'Gateway → HTTPRoute → Service → Pod, 그리고 지표를 보고 replicas를 조정하는 HPA',
  body: [
    card(40, 170, 170, 100, '사용자', ['shop.local'], { variant: 'slate' }),
    A(210, 220, 258, 220, { color: 'green', w: 3 }),
    card(260, 150, 230, 140, 'Gateway', ['리스너 HTTP :80', 'GatewayClass 구현체'], { variant: 'blue' }),
    A(490, 220, 538, 220, { color: 'green', w: 3 }),
    card(540, 150, 230, 140, 'HTTPRoute', ['host: shop.local', 'PathPrefix / → shop:80'], { variant: 'blue' }),
    A(770, 220, 818, 220, { color: 'green', w: 3 }),
    card(820, 150, 180, 140, 'Service', ['shop', 'Ready Pod만'], { variant: 'blue' }),
    panel(40, 340, 960, 300, 'Deployment shop', { variant: 'green' }),
    ...[0, 1, 2, 3, 4].map((i) => card(65 + i * 185, 400, 165, 110, `Pod ${i + 1}`, [i < 2 ? '기존' : '새로 추가', 'readiness ✓'], { variant: i < 2 ? 'green' : 'plain', dash: i < 2 ? null : '6 4' })),
    P('M 910 290 L 910 320 L 215 320 L 215 398', { color: 'green', w: 2.5 }),
    P('M 910 320 L 400 320 L 400 398', { color: 'green', w: 2.5 }),
    T(520, 560, 'replicas 2 → 5  ·  사용률 = 현재 사용량 ÷ requests.cpu', { size: 15, fill: C.slate, anchor: 'middle' }),
    T(520, 590, 'desired = ceil(현재 replicas × 현재값 ÷ 목표값)', { size: 15, fill: C.slate, anchor: 'middle' }),
    card(1050, 150, 190, 120, 'metrics-server', ['kubelet에서', 'CPU·메모리 수집'], {}),
    A(1145, 270, 1145, 338),
    L(1145, 305, 'metrics.k8s.io'),
    card(1050, 340, 190, 160, 'HPA', ['autoscaling/v2', 'CPU 목표 50%', 'min 2 · max 6'], { variant: 'solid' }),
    A(1050, 470, 1003, 470, { w: 2.5 }),
    L(1145, 535, 'replicas 조정 → Deployment'),
    legend(LEG),
  ],
});

// ── hpa-control-loop
begin('hpa');
D['hpa-control-loop'] = svg({
  title: 'HPA 제어 루프',
  desc: 'kubelet이 컨테이너 자원 사용량을 측정하고, metrics-server가 이를 모아 metrics API로 제공한다. HPA 컨트롤러는 주기적으로 지표를 읽어 원하는 replicas를 계산하고 Deployment의 scale을 갱신한다. ReplicaSet이 Pod를 늘리거나 줄이면 Pod당 부하가 바뀌고 다시 측정된다.',
  heading: 'HPA 제어 루프',
  sub: '측정 → 계산 → 조정 → 다시 측정을 주기적으로 반복한다',
  body: [
    card(500, 130, 280, 110, '① 측정', ['kubelet(cAdvisor)이 컨테이너', 'CPU·메모리 사용량 측정'], { variant: 'blue' }),
    card(900, 300, 300, 120, '② 수집', ['metrics-server가 모아서', 'metrics.k8s.io API로 제공'], { variant: 'blue' }),
    card(500, 480, 280, 120, '③ 계산', ['HPA 컨트롤러가 지표를 읽고', '원하는 replicas 계산'], { variant: 'solid' }),
    card(80, 300, 300, 120, '④ 조정', ['Deployment scale 갱신 →', 'ReplicaSet이 Pod 증감'], { variant: 'green' }),
    P('M 780 185 Q 1050 185 1050 296', { w: 2.5 }),
    P('M 1050 420 Q 1050 540 784 540', { w: 2.5 }),
    P('M 500 540 Q 230 540 230 424', { w: 2.5 }),
    P('M 230 300 Q 230 185 496 185', { color: 'green', w: 2.5 }),
    L(230, 215, 'Pod당 부하 변화', { color: 'green' }),
    card(450, 290, 380, 140, '계산식', ['ceil(4 × 90% ÷ 60%) = 6', '허용 오차 내 변화는 무시', '축소는 안정화 창(기본 300초) 후'], { variant: 'slate', ts: 16 }),
    legend([{ kind: 'arrow', label: '제어 루프' }, { kind: 'arrow', color: 'green', label: '부하 변화가 다시 측정됨' }]),
  ],
});

// ── rolling-update
begin('rolling');
const phases = [
  ['시작', ['v1', 'v1', 'v1', null], '사용 가능 3'],
  ['v2 1개 추가', ['v1', 'v1', 'v1', 'v2s'], 'surge +1'],
  ['v2 Ready → v1 1개 종료', ['v1', 'v1', 'v2', null], '사용 가능 3'],
  ['반복', ['v1', 'v2', 'v2', 'v2s'], 'surge +1'],
  ['완료', ['v2', 'v2', 'v2', null], '사용 가능 3'],
];
const ru = [];
phases.forEach((p, i) => {
  const x = 40 + i * 244;
  ru.push(panel(x, 130, 224, 470, p[0], { variant: i === 4 ? 'green' : 'white', size: 15 }));
  p[1].forEach((v, j) => {
    const y = 185 + j * 85;
    if (!v) { ru.push(R(x + 22, y, 180, 66, { fill: '#FFFFFF', stroke: '#E2E8F0', dash: '4 4', rx: 10 })); return; }
    const isNew = v.startsWith('v2');
    ru.push(card(x + 22, y, 180, 66, isNew ? 'v2 (nginx:1.27)' : 'v1 (nginx:1.26)', [v === 'v2s' ? '기동 중 · readiness 대기' : 'Ready'], { variant: isNew ? 'blue' : 'slate', ts: 14, ls: 12, dash: v === 'v2s' ? '6 4' : null }));
  });
  ru.push(T(x + 112, 545, p[2], { size: 14, fill: C.slate, anchor: 'middle' }));
  if (i < 4) ru.push(A(x + 224, 365, x + 242, 365, { color: 'blue', w: 2.5 }));
});
ru.push(card(40, 620, 1200, 50, 'replicas 3 · maxSurge 1 (최대 4개 동시 존재) · maxUnavailable 0 (사용 가능 Pod가 3 아래로 내려가지 않음)', [], { variant: 'slate', ts: 15 }));
D['rolling-update'] = svg({
  title: '롤링 업데이트 진행 단계',
  desc: 'replicas 3, maxSurge 1, maxUnavailable 0 설정에서 v1 Pod 3개가 v2로 교체되는 과정. v2 Pod 하나를 추가하고 Ready가 되면 v1 Pod 하나를 종료하는 과정을 반복해, 업데이트 중에도 사용 가능한 Pod가 항상 3개 유지된다.',
  heading: '롤링 업데이트: 하나 늘리고, 준비되면 하나 줄이기',
  sub: '새 ReplicaSet은 늘리고 옛 ReplicaSet은 줄인다. 옛 ReplicaSet은 롤백을 위해 0개로 남는다',
  body: ru,
});
