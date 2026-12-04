# VisualKube — 그림으로 배우는 쿠버네티스

서버 기초부터 쿠버네티스 실무 운영까지, 아키텍처 그림·실습·퀴즈로 단계별로 배우는 학습 사이트입니다.
Google 로그인, 학습 진행률 저장, 강의별 Q&A, 자료실(마크다운 + 첨부 파일)을 제공합니다.

| 구성 | 위치 | 포트 | 기술 |
| --- | --- | --- | --- |
| 웹 | `web/` | **8703** | Next.js 16 (App Router, TypeScript, Tailwind v4) |
| API | `server/` | **8704** | Express 5 + TypeScript (tsx), zod, pino |
| DB | 사내 PostgreSQL | — | 테이블 접두사 `vk_` (공유 DB) |
| 콘텐츠 | `content/` | — | 강의·가이드 마크다운, 다이어그램 SVG |

브라우저는 `http://localhost:8703` 하나만 씁니다. Next가 `/api/*` 를 `http://localhost:8704/api/*` 로 프록시(rewrite)하므로 쿠키가 같은 출처에서 동작합니다.
구조·콘텐츠 계약·테이블 정의는 [`docs/설계서.md`](docs/설계서.md) 를 따릅니다.

## 처음 실행하기

```bash
npm install            # 루트(concurrently)
npm run install:all    # server, web 의존성
# 환경 변수 파일 준비 (아래 '환경 변수' 참고)
npm run migrate        # vk_ 테이블 생성(멱등)
npm run dev            # API(8704) + 웹(8703) 동시 실행
```

운영 모드: `npm run build` 후 `npm run start`.

## Google 로그인 설정 (필수)

Google Cloud Console → API 및 서비스 → 사용자 인증 정보 → 해당 OAuth 2.0 웹 클라이언트에서
**승인된 JavaScript 원본**에 `http://localhost:8703` 을 추가해야 합니다. 추가하지 않으면 로그인 버튼이 `origin_mismatch` 오류를 냅니다.
(배포 도메인을 쓰면 그 원본도 추가합니다.) 서버는 ID 토큰의 audience 를 `GOOGLE_CLIENT_ID` 로 검증합니다.

## 환경 변수

### `server/.env` (git 제외 — `server/.env.example` 복사)

| 변수 | 설명 |
| --- | --- |
| `PORT` | API 포트 (8704) |
| `PGHOST` `PGPORT` `PGDATABASE` `PGUSER` | PostgreSQL 접속 정보 |
| `PGPASSWORD` | DB 비밀번호. `$ % @ !` 등이 있으면 **작은따옴표로 감쌉니다** (`PGPASSWORD='...'`). 연결 문자열이 아니라 개별 필드로 전달하므로 URL 인코딩은 필요 없습니다. |
| `GOOGLE_CLIENT_ID` | Google OAuth 웹 클라이언트 ID |
| `JWT_SECRET` | 세션 쿠키 서명 키(32자 이상). `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` |
| `ADMIN_EMAILS` | 쉼표로 구분한 관리자 이메일(모든 글 수정·삭제 가능) |
| `AUTH_DEV_LOGIN` | `true` 면 `POST /api/auth/dev-login` 활성(E2E 전용). `NODE_ENV=production` 이면 항상 꺼집니다. |
| `ALLOWED_ORIGINS` | 선택. 변경 요청의 Origin 허용 목록(기본 `http://localhost:8703,http://127.0.0.1:8703`) |
| `UPLOAD_DIR` | 선택. 첨부 파일 저장 폴더(기본 `server/uploads`, git 제외) |
| `RATE_LIMIT_DISABLED` | 선택. 테스트용으로 rate limit 끄기 |

### `web/.env.local` (git 제외 — `web/.env.example` 복사)

| 변수 | 설명 |
| --- | --- |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | 서버의 `GOOGLE_CLIENT_ID` 와 같은 값 |
| `API_ORIGIN` | 선택. `/api` 프록시 대상(기본 `http://localhost:8704`) |
| `CONTENT_DIR` | 선택. 콘텐츠 루트(기본 `../content`) |

## 스크립트 (루트)

| 명령 | 내용 |
| --- | --- |
| `npm run dev` | API + 웹 개발 서버 동시 실행 |
| `npm run build` | API 타입 검사 + 웹 프로덕션 빌드 (다이어그램 복사 포함) |
| `npm run start` | API + 웹 운영 모드 실행 |
| `npm run migrate` | DB 마이그레이션(`server/src/db/migrations/*.sql`, `vk_schema_migrations` 기록) |
| `npm run lint` / `npm run typecheck` | 정적 검사 |
| `npm test` | 서버 단위/계약 테스트(in-memory) + 웹 단위 테스트 |
| `npm run test:integration` | 실제 PostgreSQL 대상 마이그레이션 + CRUD 스모크(테스트 데이터 자동 삭제) |
| `npm run test:e2e` | Playwright E2E. 서버가 떠 있지 않으면 API(`AUTH_DEV_LOGIN=true`)와 웹(빌드 후 start)을 직접 띄웁니다. 처음 한 번 `npx --prefix web playwright install chromium` 필요. 결과 스크린샷: `web/test-results/screens/` |

> E2E 는 이미 떠 있는 서버를 재사용합니다. 떠 있는 API 서버가 `AUTH_DEV_LOGIN=false` 이면 로그인 시나리오가 실패하므로, 그때는 서버를 내리고 실행하세요.
> E2E 가 만든 계정(`dev:e2e-*`)과 그 데이터·첨부 파일은 종료 시 `npm --prefix server run e2e:cleanup` 으로 삭제됩니다.

## API 요약 (`/api`)

오류 응답 형식은 항상 `{ "error": { "code": "...", "message": "..." } }` 입니다.

- `GET /health` — DB ping 포함. DB 불가 시 503 `{status:"degraded"}`
- 인증: `POST /auth/google {credential}`, `GET /auth/me`, `POST /auth/logout`, `POST /auth/dev-login`(개발 전용)
- 진행률: `GET /progress`, `PUT|DELETE /progress/:slug`, `POST /progress/sync`, `POST /quiz-results`
- Q&A: `GET|POST /questions`, `GET|PATCH|DELETE /questions/:id`, `POST /questions/:id/answers`, `POST /questions/:id/accept`, `PATCH|DELETE /answers/:id`
- 자료: `GET|POST /documents`(multipart, 첨부 최대 10MB), `GET|PATCH|DELETE /documents/:id`, `GET /documents/:id/file`
- `GET /me/activity`

보안: helmet, rate limit(인증·작성 API 강화), httpOnly·SameSite=Lax 세션 쿠키(7일), 변경 요청 Origin 검사, zod 입력 검증, 파라미터 바인딩 SQL, 사용자 마크다운 sanitize, 업로드 MIME·확장자 허용 목록과 경로 탈출 방지, 로그의 쿠키·비밀번호 마스킹.

## 콘텐츠

- 강의: `content/lessons/NN-slug.md` — 단계 수는 고정이 아니며 파일 개수만큼 사이드바·로드맵·진행률에 반영됩니다. 로드맵 트랙 구분은 `web/src/lib/content/tracks.ts` 의 step 범위 상수로 바꿉니다.
- 가이드: `content/guides/*.md`
- 다이어그램: `content/diagrams/*.svg` → `predev`/`prebuild` 때 `web/public/diagrams` 로 복사
- frontmatter 가 계약과 다르면 빌드가 파일명과 필드를 밝힌 오류로 멈춥니다.
