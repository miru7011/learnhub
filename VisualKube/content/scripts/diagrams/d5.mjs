import { C, svg, T, R, card, panel, A, P, L, pill, num, legend, begin } from './svg-lib.mjs';
export const D = {};

// ── step14 kubectl 요청 흐름
begin('step14');
D['step14-ops-kubectl'] = svg({
  title: 'kubectl 명령이 처리되는 경로',
  desc: 'kubectl은 kubeconfig에서 현재 컨텍스트의 클러스터 주소, 사용자 자격 증명, 기본 네임스페이스를 읽는다. API Server는 인증, 인가(RBAC), 어드미션(변경·검증 웹훅, Pod Security), 스키마 검증을 거친다. get 같은 읽기 요청은 etcd에서 읽어 응답하고, apply 같은 쓰기 요청은 etcd에 저장한 뒤 컨트롤러와 kubelet이 감시해 반영한다. --dry-run=server는 저장 직전에 멈춘다.',
  heading: 'kubectl 요청 흐름: kubeconfig → API Server → etcd',
  sub: '명령이 실패했다면 어느 관문에서 멈췄는지부터 본다',
  body: [
    card(40, 140, 250, 110, 'kubectl', ['get · apply · delete', '-n · --context'], { variant: 'slate' }),
    card(40, 290, 250, 170, 'kubeconfig', ['current-context', '→ cluster: 주소 · CA', '→ user: 인증서 · 토큰', '→ namespace: 기본값'], { top: true }),
    A(165, 250, 165, 288, { both: true }),
    A(290, 195, 348, 195, { color: 'green', w: 3 }),
    L(319, 175, 'HTTPS', { color: 'green' }),
    panel(350, 120, 640, 360, 'kube-apiserver', { variant: 'blue' }),
    ...[['인증', '누구인가', 'Unauthorized'], ['인가 (RBAC)', '허용되는가', 'Forbidden'], ['어드미션', '변경·검증·정책', 'denied by …'], ['스키마 검증', '필드·형식', 'Invalid']].map((s, i) => [
      card(375 + i * 150, 170, 135, 110, s[0], [s[1]], { variant: i === 2 ? 'solid' : 'plain', ts: 15, ls: 13 }),
      T(442 + i * 150, 305, `실패: ${s[2]}`, { size: 12, fill: C.red, anchor: 'middle' }),
      i < 3 ? A(510 + i * 150, 225, 523 + i * 150, 225, { color: 'green', w: 2.5 }) : '',
    ].join('\n')),
    card(375, 340, 285, 110, '읽기 (get · list · watch)', ['etcd에서 읽어 응답', 'RBAC 통과 후 바로'], { variant: 'green', ts: 15, ls: 13 }),
    card(680, 340, 285, 110, '쓰기 (apply · delete)', ['etcd에 저장', '--dry-run=server는 저장 직전 중단'], { variant: 'amber', ts: 15, ls: 13 }),
    A(990, 395, 1048, 395, { color: 'green', w: 3 }),
    card(1050, 330, 190, 130, 'etcd', ['클러스터 상태', '단일 진실 공급원'], { variant: 'blue' }),
    card(1050, 140, 190, 140, '컨트롤러 · kubelet', ['watch로 변화 감지', '→ 실제 반영'], { variant: 'plain', ts: 16 }),
    A(1145, 330, 1145, 282, { dash: '6 4' }),
    card(40, 520, 1200, 130, '오류 메시지로 위치 찾기', ['Unable to connect / x509 → kubeconfig·네트워크·인증서  ·  Unauthorized → 자격 증명 만료', 'Forbidden → RBAC (kubectl auth can-i)  ·  admission webhook denied → 정책 엔진  ·  is invalid → YAML 필드'], { variant: 'slate', ts: 16, ls: 14 }),
    legend([{ kind: 'arrow', color: 'green', label: '요청 흐름' }, { kind: 'arrow', dash: '6 4', label: 'watch' }, { fill: C.amberBg, stroke: C.amber, label: '변경이 일어나는 경로' }], 690),
  ],
});

// ── kube-context
begin('ctx');
D['kube-context'] = svg({
  title: '컨텍스트와 네임스페이스의 관계',
  desc: 'kubeconfig에는 클러스터 목록, 사용자 목록, 그리고 이 둘과 기본 네임스페이스를 묶은 컨텍스트 목록이 있다. 예를 들어 prod-readonly 컨텍스트는 prod 클러스터에 읽기 전용 사용자로 kubemart-order 네임스페이스를 기본으로 접속하고, prod-admin은 같은 클러스터에 관리자 사용자로 접속한다. current-context가 kubectl의 대상이다.',
  heading: '컨텍스트 = 클러스터 + 사용자 + 기본 네임스페이스',
  sub: '같은 클러스터라도 권한이 다른 컨텍스트를 나눠 두면 실수를 줄일 수 있다',
  body: [
    panel(40, 120, 330, 520, 'clusters', { variant: 'blue' }),
    card(70, 170, 270, 90, 'prod', ['https://prod-api…:443'], { variant: 'plain', ts: 16 }),
    card(70, 290, 270, 90, 'kind-visualkube', ['https://127.0.0.1:…'], { variant: 'plain', ts: 16 }),
    panel(910, 120, 330, 520, 'users', { variant: 'amber' }),
    card(940, 170, 270, 90, 'oncall-readonly', ['view 권한'], { variant: 'plain', ts: 16 }),
    card(940, 290, 270, 90, 'oncall-admin', ['쓰기 권한 · 사용 기록'], { variant: 'plain', ts: 16 }),
    card(940, 410, 270, 90, 'kind-visualkube', ['로컬 관리자'], { variant: 'plain', ts: 16 }),
    panel(420, 120, 440, 520, 'contexts', { variant: 'green' }),
    card(450, 170, 380, 120, '* prod-readonly', ['cluster: prod · user: oncall-readonly', 'namespace: kubemart-order'], { variant: 'green', ts: 16, ls: 13 }),
    card(450, 320, 380, 120, 'prod-admin', ['cluster: prod · user: oncall-admin', 'namespace: (없음 → default)'], { variant: 'red', ts: 16, ls: 13 }),
    card(450, 470, 380, 120, 'kind-visualkube', ['cluster: kind · user: kind', 'namespace: ops-lab'], { variant: 'plain', ts: 16, ls: 13 }),
    A(448, 220, 342, 215), A(448, 370, 342, 225), A(448, 520, 342, 335),
    A(832, 220, 938, 215), A(832, 370, 938, 335), A(832, 520, 938, 455),
    T(640, 668, '* = current-context  ·  kubectl config use-context · set-context --current --namespace', { size: 14, fill: C.slate, anchor: 'middle' }),
  ],
});

// ── drain-flow
begin('drain');
const dsteps = [['cordon', '노드 unschedulable', 'blue'], ['Pod 목록 확인', 'DaemonSet 제외', 'plain'], ['Eviction 요청', 'Pod마다 API 호출', 'plain'], ['PDB 검사', 'API Server가 판단', 'amber'], ['축출 · 재생성', '다른 노드에 새 Pod', 'green'], ['drained', '모든 Pod 이동 완료', 'solid']];
const df = [];
dsteps.forEach((s, i) => {
  const x = 40 + i * 205;
  df.push(card(x, 140, 185, 110, s[0], [s[1]], { variant: s[2], ts: 16, ls: 13 }));
  df.push(num(x + 20, 160, i + 1, i === 5 ? { fill: C.white, textFill: C.blue } : {}));
  if (i < 5) df.push(A(x + 185, 195, x + 203, 195, { color: 'blue', w: 2.5 }));
});
df.push(P('M 747 250 L 747 300 L 542 300 L 542 252', { color: 'red', w: 2.5, dash: '6 4' }));
df.push(L(645, 300, 'PDB 위반 → 거부 · 5초 후 재시도', { color: 'red' }));
df.push(panel(40, 350, 580, 290, '노드 A (drain 중)', { variant: 'amber' }));
df.push(panel(660, 350, 580, 290, '노드 B', { variant: 'green' }));
df.push(card(70, 400, 160, 70, 'web-1', ['축출 완료'], { variant: 'plain', dash: '6 4', ts: 15, ls: 12 }));
df.push(card(250, 400, 160, 70, 'web-2', ['대기 (PDB)'], { variant: 'amber', ts: 15, ls: 12 }));
df.push(card(430, 400, 160, 70, 'log-agent', ['DaemonSet: 유지'], { variant: 'slate', ts: 15, ls: 12 }));
df.push(card(690, 400, 160, 70, 'web-1 (새)', ['Ready'], { variant: 'green', ts: 15, ls: 12 }));
df.push(card(870, 400, 160, 70, 'web-3', ['Ready'], { variant: 'green', ts: 15, ls: 12 }));
df.push(P('M 150 470 L 150 490 L 770 490 L 770 474', { color: 'green', w: 2.5, dash: '6 4' }));
df.push(T(330, 520, 'PDB maxUnavailable: 1', { size: 15, weight: 700, anchor: 'middle', fill: C.amber }));
df.push(T(330, 550, 'web-1 새 Pod가 Ready가 되어야', { size: 14, anchor: 'middle', fill: C.slate }));
df.push(T(330, 575, 'web-2 축출이 허용된다', { size: 14, anchor: 'middle', fill: C.slate }));
df.push(T(950, 520, '남은 노드의 여유 용량을 먼저 확인', { size: 14, anchor: 'middle', fill: C.slate }));
df.push(T(950, 545, '(describe nodes → Allocated resources)', { size: 14, anchor: 'middle', fill: C.slate }));
df.push(legend([{ kind: 'arrow', color: 'blue', label: 'drain 진행' }, { kind: 'arrow', color: 'red', dash: '6 4', label: '재시도' }], 690));
D['drain-flow'] = svg({
  title: 'kubectl drain 동작 순서',
  desc: 'drain은 먼저 노드를 cordon해 신규 배치를 막고, DaemonSet을 제외한 Pod 목록을 만든 뒤 Pod마다 Eviction API를 호출한다. API Server는 PodDisruptionBudget을 검사해 위반이면 거부하고, drain은 5초 후 재시도한다. 허용되면 Pod가 축출되고 컨트롤러가 다른 노드에 새 Pod를 만든다. 모든 Pod가 이동하면 노드는 drained 상태가 된다.',
  heading: 'drain 동작: cordon → Eviction → PDB 검사 → 재배치',
  sub: 'drain은 Pod를 지우는 것이 아니라 "축출을 요청"하고, PDB가 속도를 조절한다',
  body: df,
});

// ── rollout-undo
begin('undo');
D['rollout-undo'] = svg({
  title: 'rollout undo 흐름',
  desc: 'Deployment는 Pod 템플릿이 바뀔 때마다 리비전별 ReplicaSet을 남긴다. 리비전 7(1.4.2)에서 리비전 8(1.4.3)로 배포했다가 문제가 생기면, rollout undo는 리비전 7 ReplicaSet의 템플릿을 Deployment에 다시 적용해 리비전 9를 만들고 그 ReplicaSet을 늘리며 리비전 8을 줄인다. GitOps 환경에서는 Git revert가 원천을 되돌리는 방법이다.',
  heading: 'rollout undo: 이전 템플릿으로 새 리비전 만들기',
  sub: '리비전 번호는 계속 증가하고, 옛 ReplicaSet은 revisionHistoryLimit만큼 남는다',
  body: [
    card(40, 140, 260, 130, 'Deployment order', ['template: order:1.4.3', 'revision 8'], { variant: 'solid' }),
    card(380, 130, 250, 90, 'RS rev 7 · 1.4.2', ['replicas 0 (보관)'], { variant: 'slate', ts: 16 }),
    card(380, 240, 250, 90, 'RS rev 8 · 1.4.3', ['replicas 4 · 오류율 ↑'], { variant: 'red', ts: 16 }),
    A(300, 205, 378, 180), A(300, 205, 378, 285),
    A(630, 230, 718, 230, { color: 'blue', w: 3 }),
    L(674, 210, 'rollout undo', { color: 'blue' }),
    card(720, 140, 520, 180, '① rev 7의 Pod 템플릿을 Deployment에 다시 적용', ['② 같은 템플릿의 ReplicaSet(옛 rev 7)이 rev 9로 승격', '③ 롤링 방식으로 rev 9를 늘리고 rev 8을 줄임', '④ rollout status로 완료 확인'], { variant: 'blue', ts: 16, ls: 14, top: true }),
    panel(40, 380, 580, 260, '결과', { variant: 'green' }),
    card(70, 430, 250, 80, 'RS rev 9 · 1.4.2', ['replicas 4 · 정상'], { variant: 'green', ts: 16 }),
    card(340, 430, 250, 80, 'RS rev 8 · 1.4.3', ['replicas 0 (보관)'], { variant: 'slate', ts: 16 }),
    T(330, 560, 'history에서 rev 7은 사라지고 rev 9로 나타난다', { size: 14, fill: C.slate, anchor: 'middle' }),
    T(330, 590, '--to-revision=<n> 으로 특정 리비전 지정 가능', { size: 14, fill: C.slate, anchor: 'middle' }),
    panel(660, 380, 580, 260, 'GitOps 환경이라면', { variant: 'amber' }),
    card(690, 430, 520, 80, 'Git에서 revert 커밋', ['설정 저장소의 이미지 태그를 1.4.2로'], { ts: 16 }),
    A(950, 510, 950, 538, { color: 'green', w: 2.5 }),
    card(690, 540, 520, 80, 'Argo CD 동기화', ['selfHeal 중에는 kubectl undo가 곧 되돌려짐'], { variant: 'plain', ts: 16 }),
    legend([{ kind: 'arrow', color: 'blue', label: '롤백 동작' }, { fill: C.redBg, stroke: C.red, label: '문제 리비전' }, { fill: C.greenBg, stroke: C.green, label: '복구된 리비전' }], 690),
  ],
});

// ── ephemeral-debug
begin('debug');
D['ephemeral-debug'] = svg({
  title: '임시 디버그 컨테이너 구조',
  desc: '실행 중인 Pod에 kubectl debug로 busybox 임시 컨테이너를 추가한다. 임시 컨테이너는 Pod의 네트워크와 볼륨을 공유하고, --target 옵션을 주면 대상 앱 컨테이너의 프로세스 네임스페이스를 공유해 ps로 앱 프로세스를 볼 수 있다. 앱 컨테이너는 재시작되지 않는다. 그 밖에 --copy-to로 Pod를 복제해 명령을 바꾸는 방법과, node 디버그로 호스트 파일시스템을 /host에 마운트하는 방법이 있다.',
  heading: 'kubectl debug: 셸 없는 컨테이너 들여다보기',
  sub: '재시작 없이 같은 Pod 안에 도구 컨테이너를 붙인다',
  body: [
    panel(40, 120, 700, 420, 'Pod order-7c9d… (실행 중, 재시작 없음)', { variant: 'blue' }),
    card(80, 180, 280, 150, '앱 컨테이너 (distroless)', ['/app/server', '셸 · 도구 없음'], { variant: 'plain', ts: 16 }),
    card(420, 180, 280, 150, '임시 컨테이너 (busybox)', ['sh · ps · wget · nslookup', '한 번 추가하면 제거 불가'], { variant: 'green', ts: 16, dash: '6 4' }),
    A(420, 255, 362, 255, { both: true, color: 'green', w: 2.5 }),
    L(390, 235, '--target', { color: 'green' }),
    pill(80, 370, 620, '공유: 네트워크(같은 IP · localhost) · 볼륨 · (--target 시) 프로세스 네임스페이스', { variant: 'light', h: 36, size: 14 }),
    T(390, 450, 'kubectl debug -it <pod> --image=busybox:1.36 --target=app -- sh', { size: 15, anchor: 'middle', fill: C.ink }),
    T(390, 485, 'restricted 네임스페이스에서는 보안 컨텍스트 조건을 만족해야 한다', { size: 13, anchor: 'middle', fill: C.slate }),
    card(790, 120, 450, 190, '복제 디버그 --copy-to', ['원본은 그대로 두고 복제 Pod 생성', '명령을 sh로 바꿔 CrashLoop 앱 조사', '조사 후 복제 Pod 반드시 삭제'], { variant: 'amber', ts: 16, top: true }),
    card(790, 350, 450, 190, '노드 디버그 node/<node>', ['호스트 네임스페이스로 Pod 실행', '노드 파일시스템이 /host에 마운트', 'kubelet 로그 · 디스크 확인'], { variant: 'slate', ts: 16, top: true }),
    card(40, 570, 1200, 80, '먼저 시도할 순서', ['logs --previous → describe → exec(셸이 있을 때) → debug --target → debug --copy-to → debug node'], { variant: 'plain', ts: 16 }),
  ],
});

// ── step15 장애 분류 트리
begin('step15');
D['step15-incident-response'] = svg({
  title: '장애 분류 의사결정 트리',
  desc: '사용자 영향을 확인해 심각도를 정한 뒤, 최근 변경이 있으면 롤백을 먼저 검토한다. 최근 변경이 없으면 범위를 본다. 한 서비스만이면 Pod 상태와 엔드포인트를, 한 노드나 한 AZ면 노드 조건과 kubelet을, 여러 서비스나 클러스터 전체면 DNS, Gateway, 컨트롤 플레인, 인증서를 확인한다.',
  heading: '장애 분류 트리',
  sub: '영향 → 최근 변경 → 범위 순서로 질문하면 첫 조치가 정해진다',
  body: [
    card(490, 120, 300, 80, '사용자 영향 확인', ['SLO · 오류율 → Sev 판정'], { variant: 'solid', ts: 17 }),
    A(640, 200, 640, 228, { w: 2.5 }),
    card(490, 230, 300, 80, '최근 변경이 있었나?', ['배포 · 설정 · 인증서 · 노드'], { variant: 'amber', ts: 17 }),
    P('M 790 270 L 960 270 L 960 228', { color: 'red', w: 2.5 }),
    L(875, 250, '예', { color: 'red' }),
    card(860, 120, 380, 106, '롤백 · 기능 플래그 끄기', ['rollout undo / git revert', '효과 없으면 아래 트리로'], { variant: 'red', ts: 16 }),
    A(640, 310, 640, 348, { w: 2.5 }),
    L(640, 330, '아니오'),
    card(490, 350, 300, 70, '영향 범위는?', [], { variant: 'blue', ts: 17 }),
    P('M 520 420 L 520 440 L 180 440 L 180 468', { w: 2.5 }),
    P('M 640 420 L 640 468', { w: 2.5 }),
    P('M 760 420 L 760 440 L 1080 440 L 1080 468', { w: 2.5 }),
    card(40, 470, 370, 180, '한 서비스', ['Pod 상태 · Events · logs --previous', 'EndpointSlice · readiness', '의존성(DB · 외부 API)', 'HPA 최대치 · 쿼터'], { top: true, ts: 17, ls: 14 }),
    card(455, 470, 370, 180, '한 노드 · 한 AZ', ['노드 Conditions(Pressure)', 'kubelet · 런타임 로그', 'cordon 후 Pod 재배치', '클라우드 AZ 상태'], { top: true, ts: 17, ls: 14 }),
    card(870, 470, 370, 180, '여러 서비스 · 전체', ['CoreDNS · Gateway 구현체', 'API Server · etcd 지연', '인증서 만료 · 웹훅 장애', 'CNI · 클라우드 장애'], { top: true, ts: 17, ls: 14 }),
    legend([{ fill: C.redBg, stroke: C.red, label: '즉시 완화' }, { fill: C.amberBg, stroke: C.amber, label: '핵심 질문' }], 690),
  ],
});

// ── pod-lifecycle
begin('lifecycle');
D['pod-lifecycle'] = svg({
  title: 'Pod 라이프사이클과 상태 전이',
  desc: 'Pod는 Pending 단계에서 스케줄링 대기(Unschedulable 시 Pending 유지), 이미지 받기(ImagePullBackOff), 컨테이너 생성(ContainerCreating, CreateContainerConfigError)을 거쳐 Running이 된다. Running 중 readiness 실패면 Ready가 아니고, 컨테이너가 계속 종료되면 CrashLoopBackOff, 메모리 초과면 OOMKilled로 재시작된다. 작업이 끝나면 Succeeded 또는 Failed, 노드 압박 시 Evicted, 삭제 요청 시 Terminating을 거친다.',
  heading: 'Pod 라이프사이클: 단계와 자주 보는 상태',
  sub: 'STATUS 열의 단어가 어느 단계의 문제인지 알면 첫 명령이 정해진다',
  body: [
    panel(40, 120, 470, 400, 'Pending 단계', { variant: 'amber' }),
    card(70, 170, 410, 70, '스케줄링 대기', ['실패 → Pending 유지 (FailedScheduling)'], { ts: 16, ls: 13 }),
    A(275, 240, 275, 266, { w: 2.5 }),
    card(70, 268, 410, 70, '이미지 받기', ['실패 → ErrImagePull · ImagePullBackOff'], { ts: 16, ls: 13 }),
    A(275, 338, 275, 364, { w: 2.5 }),
    card(70, 366, 410, 70, 'ContainerCreating', ['볼륨 · CNI · 설정 → CreateContainerConfigError'], { ts: 16, ls: 13 }),
    T(275, 485, '확인: describe pod 의 Events', { size: 14, anchor: 'middle', fill: C.amber, weight: 700 }),
    A(480, 400, 568, 300, { color: 'green', w: 3 }),
    panel(570, 120, 340, 400, 'Running 단계', { variant: 'green' }),
    card(600, 170, 280, 80, 'Running · Ready', ['트래픽 수신'], { variant: 'green', ts: 16 }),
    card(600, 270, 280, 70, 'Running · NotReady', ['readiness 실패'], { variant: 'plain', ts: 16, ls: 13 }),
    card(600, 360, 280, 70, 'CrashLoopBackOff', ['재시작 대기 (최대 5분)'], { variant: 'red', ts: 16, ls: 13 }),
    T(740, 470, '확인: logs --previous', { size: 14, anchor: 'middle', fill: '#047857', weight: 700 }),
    T(740, 495, 'Exit Code · Reason(OOMKilled)', { size: 13, anchor: 'middle', fill: C.slate }),
    panel(950, 120, 290, 400, '종료', { variant: 'slate' }),
    card(975, 170, 240, 70, 'Succeeded', ['모든 컨테이너 정상 종료'], { variant: 'plain', ts: 16, ls: 13 }),
    card(975, 255, 240, 70, 'Failed', ['비정상 종료'], { variant: 'plain', ts: 16, ls: 13 }),
    card(975, 340, 240, 70, 'Evicted', ['노드 압박 · 축출'], { variant: 'amber', ts: 16, ls: 13 }),
    card(975, 425, 240, 70, 'Terminating', ['삭제 중 · finalizer'], { variant: 'slate', ts: 16, ls: 13 }),
    A(910, 300, 973, 290, { w: 2 }),
    P('M 880 395 Q 940 395 940 305 Q 940 215 884 210', { color: 'red', w: 2, dash: '5 4' }),
    card(40, 560, 1200, 90, 'OOMKilled는 상태라기보다 종료 사유', ['메모리 limits 초과 → 커널이 kill(Exit 137) → 재시작 → 반복되면 CrashLoopBackOff로 표시'], { variant: 'red', ts: 16 }),
    legend([{ kind: 'arrow', color: 'green', label: '정상 진행' }, { kind: 'arrow', color: 'red', dash: '5 4', label: '재시작 반복' }], 690),
  ],
});

// ── crashloop-diagnosis
begin('crash');
D['crashloop-diagnosis'] = svg({
  title: 'CrashLoopBackOff 진단 흐름',
  desc: 'CrashLoopBackOff이면 먼저 logs --previous와 Last State의 종료 코드를 본다. 종료 코드 137과 Reason OOMKilled면 메모리 limits와 누수를, 1이나 2면 직전 로그의 설정·의존성 오류를, 143이면서 Liveness probe failed 이벤트가 있으면 liveness 설정을, 126이나 127이면 command와 이미지를 확인한다. 필요하면 debug --copy-to로 앱을 멈춘 채 내부를 조사한다.',
  heading: 'CrashLoopBackOff 진단 흐름',
  sub: '종료 코드와 직전 로그가 갈림길이다',
  body: [
    card(440, 120, 400, 90, 'CrashLoopBackOff', ['logs --previous · describe (Last State)'], { variant: 'red', ts: 18 }),
    P('M 640 210 L 640 240 L 190 240 L 190 268', { w: 2.5 }),
    P('M 640 240 L 490 240 L 490 268', { w: 2.5 }),
    P('M 640 240 L 790 240 L 790 268', { w: 2.5 }),
    P('M 640 240 L 1090 240 L 1090 268', { w: 2.5 }),
    ...[['Exit 137', 'Reason: OOMKilled', 'amber'], ['Exit 1 · 2', '앱 오류로 종료', 'blue'], ['Exit 143', 'Liveness probe failed', 'blue'], ['Exit 126 · 127', '실행 불가 · 명령 없음', 'blue']].map((s, i) => card(60 + i * 300, 270, 260, 80, s[0], [s[1]], { variant: s[2], ts: 17 })),
    ...[[['메모리 지표 확인(limits 대비)', 'limits 상향 · 힙 설정', '누수 의심 시 프로파일링']], [['직전 로그의 오류 문장', '환경 변수 · Secret 누락', 'DB · 외부 의존성 연결']], [['initialDelay · timeout 과소', '외부 의존성을 liveness에 넣음', 'startupProbe 추가']], [['command · args 오타', '아키텍처 불일치(arm64)', '이미지 내용 확인']]].map((s, i) => [A(190 + i * 300, 350, 190 + i * 300, 378, { w: 2 }), card(60 + i * 300, 380, 260, 140, '확인 · 조치', s[0], { top: true, ts: 15, ls: 13 })].join('\n')),
    card(40, 560, 1200, 90, '원인이 로그에 없을 때', ['kubectl debug <pod> -it --copy-to=<pod>-debug --container=app -- sh  →  앱을 띄우지 않고 파일 · 설정 · 네트워크 확인'], { variant: 'slate', ts: 16 }),
  ],
});

// ── network-troubleshooting
begin('net');
const nsteps = [['Gateway · Ingress', 'Programmed · Accepted', 'Route 조건 · 컨트롤러 로그'], ['Service', '셀렉터 · port/targetPort', 'get svc -o yaml'], ['EndpointSlice', 'Ready Pod IP 존재?', 'get endpointslices'], ['Pod', 'Ready · 포트 바인딩', 'wget podIP:port'], ['DNS', 'CoreDNS · resolv.conf', 'nslookup svc.ns.svc'], ['NetworkPolicy', '허용 규칙 · DNS egress', 'get networkpolicy']];
const nt = [];
nsteps.forEach((s, i) => {
  const x = 40 + i * 205;
  nt.push(card(x, 150, 185, 150, s[0], [s[1], s[2]], { variant: i === 0 ? 'solid' : 'blue', ts: 16, ls: 12, top: true }));
  nt.push(num(x + 20, 135, i + 1));
  if (i < 5) nt.push(A(x + 185, 225, x + 203, 225, { color: 'green', w: 2.5 }));
});
nt.push(T(640, 345, '바깥에서 안으로: 정상인 단계를 지워 가며 끊어진 곳을 찾는다', { size: 15, fill: C.slate, anchor: 'middle' }));
nt.push(panel(40, 380, 1200, 270, '응답 코드로 범위 좁히기', { variant: 'white' }));
nt.push(card(70, 430, 270, 190, '502', ['백엔드가 연결을 끊음', '프로토콜 불일치', '(HTTP ↔ HTTPS)'], { variant: 'amber', ts: 22 }));
nt.push(card(365, 430, 270, 190, '503', ['준비된 백엔드 없음', 'Route가 Service 못 찾음', '(ResolvedRefs=False)'], { variant: 'red', ts: 22 }));
nt.push(card(660, 430, 270, 190, '504', ['백엔드 응답 지연', '타임아웃 설정 과소', '느린 쿼리 · 의존성'], { variant: 'amber', ts: 22 }));
nt.push(card(955, 430, 255, 190, '시간 초과 · 거부', ['NetworkPolicy 차단', 'targetPort 불일치', '127.0.0.1 바인딩'], { variant: 'slate', ts: 20 }));
nt.push(legend([{ kind: 'arrow', color: 'green', label: '점검 순서' }], 690));
D['network-troubleshooting'] = svg({
  title: '네트워크 장애 점검 순서',
  desc: '네트워크 장애는 바깥에서 안으로 점검한다. Gateway·Ingress의 상태 조건, Service의 셀렉터와 포트, EndpointSlice에 Ready Pod IP가 있는지, Pod 자체의 준비 상태와 포트 바인딩, CoreDNS를 통한 이름 조회, NetworkPolicy 허용 규칙 순서다. 응답 코드 502는 백엔드 연결 종료나 프로토콜 불일치, 503은 준비된 백엔드 없음, 504는 백엔드 지연, 시간 초과나 연결 거부는 정책 차단이나 포트 문제를 의심한다.',
  heading: '네트워크 장애 점검 순서',
  sub: 'Gateway → Service → EndpointSlice → Pod → DNS → NetworkPolicy',
  body: nt,
});

// ── step16 모니터링 아키텍처
begin('step16');
D['step16-monitoring-in-depth'] = svg({
  title: '모니터링 아키텍처',
  desc: 'Prometheus는 ServiceMonitor와 PodMonitor로 선언된 대상(node-exporter, kube-state-metrics, kubelet/cAdvisor, 애플리케이션)을 주기적으로 스크레이프해 시계열로 저장한다. 기록 규칙과 알림 규칙(PrometheusRule)을 평가해 발생한 알림을 Alertmanager로 보내고, Alertmanager는 그룹핑·억제·무음·라우팅 후 온콜·채팅·티켓으로 전달한다. Grafana는 Prometheus, Loki, Tempo를 조회해 대시보드를 그린다. Prometheus Operator가 이 설정을 CRD로부터 생성한다.',
  heading: '모니터링 아키텍처: 스크레이프 → 저장 → 규칙 → 알림 · 대시보드',
  sub: 'kube-prometheus-stack 기준, Prometheus Operator가 CRD로 설정을 관리한다',
  body: [
    panel(40, 120, 300, 520, '수집 대상', { variant: 'green' }),
    ...[['node-exporter', '노드 OS 지표'], ['kube-state-metrics', '오브젝트 상태'], ['kubelet · cAdvisor', '컨테이너 자원'], ['애플리케이션', '/metrics (RED)']].map((s, i) => card(65, 165 + i * 115, 250, 95, s[0], [s[1]], { variant: i === 3 ? 'green' : 'plain', ts: 16 })),
    card(400, 120, 300, 80, 'Prometheus Operator', ['ServiceMonitor · PrometheusRule'], { variant: 'slate', ts: 16, ls: 13 }),
    A(550, 200, 550, 238, { dash: '6 4' }),
    card(400, 240, 300, 250, 'Prometheus', ['① 서비스 디스커버리', '② 스크레이프(pull, 30초)', '③ 시계열 저장(TSDB)', '④ 기록 규칙 · 알림 규칙 평가', '', '장기 보관은 원격 저장소로'], { variant: 'blue', top: true }),
    ...[0, 1, 2, 3].map((i) => A(315, 212 + i * 115, 398, 320 + i * 30, { color: 'green', w: 2.5 })),
    card(400, 530, 300, 110, '장기 저장소', ['Thanos · Mimir 등', '수개월 추세 · 용량 계획'], { variant: 'slate', ts: 16 }),
    A(550, 490, 550, 528, { color: 'green', w: 2 }),
    card(780, 240, 220, 130, 'Alertmanager', ['그룹핑 · 억제', '무음 · 라우팅'], { variant: 'plain' }),
    A(700, 300, 778, 300, { w: 2.5 }),
    L(739, 280, '알림'),
    ...[['온콜 호출', 'critical', 'red'], ['팀 채팅', 'warning', 'plain'], ['티켓', 'info', 'slate']].map((s, i) => card(1040, 120 + i * 95, 200, 80, s[0], [s[1]], { variant: s[2], ts: 16 })),
    A(1000, 280, 1038, 160, { w: 2 }), A(1000, 300, 1038, 255, { w: 2 }), A(1000, 320, 1038, 350, { w: 2 }),
    card(780, 430, 460, 210, 'Grafana', ['데이터 소스: Prometheus · Loki · Tempo', 'SLO → 골든 시그널 → 자원 → 의존성', '배포 주석 · 변수(namespace, service)', '대시보드 JSON은 Git으로 관리'], { variant: 'solid', top: true }),
    A(700, 440, 778, 500, { w: 2.5 }),
    L(739, 470, 'PromQL'),
    legend([{ kind: 'arrow', color: 'green', label: '지표 수집' }, { kind: 'arrow', label: '조회 · 알림' }, { kind: 'arrow', dash: '6 4', label: 'CRD → 설정 생성' }], 690),
  ],
});

// ── golden-signals
begin('golden');
D['golden-signals'] = svg({
  title: '골든 시그널과 USE·RED',
  desc: '네 가지 골든 시그널은 지연 시간, 트래픽, 오류, 포화도다. 서비스는 RED 방법(Rate 초당 요청, Errors 실패 비율, Duration 지연 분포)으로 보고 이는 트래픽·오류·지연 시간에 대응한다. 자원은 USE 방법(Utilization 사용률, Saturation 포화, Errors 오류)으로 보고 이는 포화도에 대응한다. 알림은 증상(골든 시그널, SLO)으로, 진단은 원인(USE, 상태 지표)으로 한다.',
  heading: '무엇을 볼 것인가: 골든 시그널 · RED · USE',
  sub: '알림은 증상으로, 진단은 원인으로',
  body: [
    ...[['지연 시간', 'Latency', 'p50 · p95 · p99', 'blue'], ['트래픽', 'Traffic', '초당 요청 수', 'blue'], ['오류', 'Errors', '5xx 비율 · 실패율', 'red'], ['포화도', 'Saturation', '큐 길이 · CPU · 메모리', 'amber']].map((s, i) => card(40 + i * 305, 130, 285, 150, s[0], [s[1], s[2]], { variant: s[3], ts: 22, ls: 15 })),
    panel(40, 320, 890, 200, 'RED: 요청을 처리하는 서비스', { variant: 'blue' }),
    card(70, 370, 260, 120, 'Duration', ['histogram_quantile(0.95, …)'], { ts: 17, ls: 12 }),
    card(355, 370, 260, 120, 'Rate', ['sum(rate(http_requests_total[5m]))'], { ts: 17, ls: 12 }),
    card(640, 370, 260, 120, 'Errors', ['5xx 요청 ÷ 전체 요청'], { ts: 17, ls: 13 }),
    panel(40, 540, 1200, 120, 'USE: 자원 (CPU · 메모리 · 디스크 · 네트워크)', { variant: 'amber' }),
    pill(70, 590, 350, 'Utilization: 사용률', { variant: 'amber', h: 40, size: 15 }),
    pill(445, 590, 350, 'Saturation: 대기 · 스로틀링 · 압박', { variant: 'amber', h: 40, size: 15 }),
    pill(820, 590, 390, 'Errors: 디스크 · 네트워크 오류', { variant: 'amber', h: 40, size: 15 }),
    card(960, 320, 225, 200, '알림 원칙', ['페이지: 증상(SLO 위반)', '티켓·대시보드: 원인', 'CPU 90%로만 깨우지 않기'], { variant: 'slate', ts: 18, ls: 13, top: true }),
    A(182, 280, 182, 316, { dash: '5 4' }), A(487, 280, 487, 316, { dash: '5 4' }), A(792, 280, 792, 316, { dash: '5 4' }),
    A(1212, 280, 1212, 538, { dash: '5 4' }),
  ],
});

// ── grafana-dashboard-layout
begin('grafana');
function panelBox(x, y, w, h, title, kind) {
  const out = [R(x, y, w, h, { fill: '#FFFFFF', stroke: C.line, rx: 8 }), T(x + 14, y + 26, title, { size: 14, weight: 700, max: w - 20 })];
  if (kind === 'stat') out.push(T(x + w / 2, y + h - 22, title.includes('버짓') ? '62%' : title.includes('가용성') ? '99.95%' : '1.2×', { size: 30, weight: 700, anchor: 'middle', fill: C.blue }));
  if (kind === 'line') {
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push(`${x + 16 + (i * (w - 32)) / 10},${y + h - 22 - (Math.sin(i * 1.3) + 1.2) * (h - 70) / 3}`);
    out.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="${C.blue}" stroke-width="2.5"/>`);
    out.push(`<line x1="${x + 16}" y1="${y + 48}" x2="${x + w - 16}" y2="${y + 48}" stroke="${C.red}" stroke-width="1.5" stroke-dasharray="5 4"/>`);
  }
  if (kind === 'bar') for (let i = 0; i < 6; i++) { const bh = Math.round((h - 52) * (0.35 + ((i * 37) % 50) / 80)); out.push(`<rect x="${x + 20 + i * ((w - 40) / 6)}" y="${y + h - 16 - bh}" width="${(w - 40) / 6 - 8}" height="${bh}" fill="${i === 4 ? C.amber : C.green}"/>`); }
  if (kind === 'log') for (let i = 0; i < Math.floor((h - 46) / 24); i++) out.push(R(x + 14, y + 42 + i * 24, w - 28, 16, { fill: i === 1 ? C.redBg : C.slateBg, stroke: 'none', rx: 4 }));
  return out.join('\n');
}
D['grafana-dashboard-layout'] = svg({
  title: 'Grafana 서비스 대시보드 레이아웃 예시',
  desc: '서비스 대시보드는 위에서 아래로 SLO 요약(30일 가용성, 남은 에러 버짓, 번 레이트), 골든 시그널(요청 수, 5xx 비율, p95·p99 지연, 포화도), 자원(Pod별 CPU와 requests·limits, 메모리 working set과 limits, 스로틀링, 재시작), 의존성(DB 커넥션 풀, 외부 API 지연), 로그·이벤트 순서로 배치한다. 상단에는 namespace, service, pod 변수가 있고, 그래프에는 배포 시점 주석과 임계선을 표시한다.',
  heading: 'Grafana 대시보드 레이아웃: 보는 순서 = 진단 순서',
  sub: '변수로 템플릿화하고, 배포 주석과 임계선을 함께 그린다',
  body: [
    R(40, 115, 1200, 560, { fill: C.slateBg, stroke: C.line, rx: 14 }),
    pill(60, 128, 180, 'namespace: kubemart-order', { variant: 'light', size: 12 }),
    pill(250, 128, 120, 'service: order', { variant: 'light', size: 12 }),
    pill(380, 128, 90, 'pod: All', { variant: 'light', size: 12 }),
    T(1220, 146, '① SLO  ② 골든 시그널  ③ 자원  ④ 의존성  ⑤ 로그', { size: 13, fill: C.slate, anchor: 'end' }),
    panelBox(60, 165, 280, 110, '30일 가용성', 'stat'),
    panelBox(355, 165, 280, 110, '남은 에러 버짓', 'stat'),
    panelBox(650, 165, 280, 110, '번 레이트 (1h)', 'stat'),
    panelBox(945, 165, 275, 110, '배포 이력 주석', 'bar'),
    panelBox(60, 290, 285, 140, '요청 수 (RPS)', 'line'),
    panelBox(355, 290, 285, 140, '5xx 비율', 'line'),
    panelBox(650, 290, 285, 140, 'p95 · p99 지연', 'line'),
    panelBox(945, 290, 275, 140, '포화도 (큐 길이)', 'line'),
    panelBox(60, 445, 380, 110, 'CPU vs requests', 'line'),
    panelBox(455, 445, 380, 110, '메모리 vs limits', 'line'),
    panelBox(850, 445, 370, 110, '재시작 · 스로틀링', 'bar'),
    panelBox(60, 570, 570, 95, '의존성: DB 풀 · 외부 API 지연', 'bar'),
    panelBox(645, 570, 575, 95, '오류 로그 (Loki) · Warning 이벤트', 'log'),
    legend([{ kind: 'arrow', color: 'red', dash: '5 4', label: '임계선(SLO · limits)' }, { fill: C.blue, stroke: C.blue, label: '시계열' }], 705),
  ],
});

// ── alert-routing-tree
begin('route');
D['alert-routing-tree'] = svg({
  title: 'Alertmanager 알림 라우팅 트리',
  desc: '모든 알림은 루트 경로로 들어와 alertname과 namespace로 그룹핑된다. severity가 critical이면 온콜 호출로 보내고 continue로 채팅에도 남긴다. namespace가 kubemart로 시작하면 팀 채팅으로, severity가 info면 티켓 시스템으로, 일치하는 경로가 없으면 기본 플랫폼 채팅으로 간다. 억제 규칙은 NodeNotReady가 있을 때 같은 노드의 warning을 막고, 무음은 계획 작업 중 지정한 매처의 알림을 만료 시간까지 끈다.',
  heading: 'Alertmanager 라우팅 트리',
  sub: '위에서부터 일치하는 경로로 내려가고, continue면 다음 경로도 검사한다',
  body: [
    card(440, 120, 400, 90, 'route (루트)', ['group_by: alertname, namespace'], { variant: 'solid', ts: 17 }),
    card(40, 130, 340, 150, '들어오기 전 거르기', ['억제: NodeNotReady → 같은 노드 warning 차단', '무음: 계획 작업 매처 · 만료 시간'], { variant: 'slate', ts: 16, ls: 13, top: true }),
    A(380, 165, 438, 165, { w: 2 }),
    P('M 640 210 L 640 240 L 190 240 L 190 318', { w: 2.5 }),
    P('M 640 240 L 490 240 L 490 318', { w: 2.5 }),
    P('M 640 240 L 790 240 L 790 318', { w: 2.5 }),
    P('M 640 240 L 1090 240 L 1090 318', { w: 2.5 }),
    card(60, 320, 260, 110, 'severity="critical"', ['continue: true'], { variant: 'red', ts: 16 }),
    card(360, 320, 260, 110, 'namespace=~"kubemart-.*"', ['팀 경로'], { variant: 'blue', ts: 15 }),
    card(660, 320, 260, 110, 'severity="info"', ['추세 · 기록'], { variant: 'slate', ts: 16 }),
    card(960, 320, 260, 110, '(일치 없음)', ['기본 수신자'], { variant: 'plain', ts: 16 }),
    ...[['oncall-pager', '즉시 호출 · 에스컬레이션'], ['kubemart-chat', '업무 시간 대응'], ['ticket-system', '주간 리뷰'], ['platform-chat', '플랫폼팀 확인']].map((s, i) => [A(190 + i * 300, 430, 190 + i * 300, 478, { w: 2.5, color: i === 0 ? 'red' : 'blue' }), card(60 + i * 300, 480, 260, 90, s[0], [s[1]], { variant: i === 0 ? 'red' : 'plain', ts: 16 })].join('\n')),
    P('M 320 375 L 340 375 L 340 600 L 490 600 L 490 572', { color: 'red', w: 2, dash: '6 4' }),
    L(415, 600, 'continue → 채팅에도', { color: 'red' }),
    T(640, 655, 'group_wait 30s · group_interval 5m · repeat_interval 4h', { size: 14, fill: C.slate, anchor: 'middle' }),
    legend([{ kind: 'arrow', color: 'red', label: '페이지 경로' }, { kind: 'arrow', color: 'blue', label: '일반 경로' }], 695),
  ],
});
