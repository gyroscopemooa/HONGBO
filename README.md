# 더홍보 (thehongbo.com)

> 앱도, 가게도, 사이트도, 물건도. 그냥 홍보하세요.
> 누구나 무엇이든 **무료로 홍보**하고, 방문자는 바로 발견해서 원래 링크로 이동하는 범용 홍보 게시판.

기획 기준 문서: [`docs/thehongbo_claude_build_prompt_v2.md`](docs/thehongbo_claude_build_prompt_v2.md) · 디자인 기준: [`docs/concept.png`](docs/concept.png)

- **스택**: Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Auth + Postgres + Storage) · Cloudflare Workers (OpenNext) · Pretendard
- **MVP 범위**: 홍보글 등록 → 메인/목록 노출 → 상세 → 외부 클릭 루프. (결제·포인트·채팅·팔로우·댓글·별점은 의도적으로 제외)

---

## 1. 바로 실행해 보기 (Supabase 없이)

환경변수가 없으면 **로컬 미리보기 모드**로 동작합니다. 데이터는 `.data/db.json` 파일에 저장되고, 첫 실행 때 운영자 초기 콘텐츠(38개)가 자동으로 들어갑니다.

```bash
npm install
npm run dev        # http://localhost:3000
```

- `/auth` 화면에 **테스트 회원 / 테스트 관리자 로그인** 버튼이 나옵니다. (개발 환경 + Supabase 미설정일 때만 표시)
- 초기화하려면 `.data` 폴더를 지우세요.

> ⚠️ 로컬 미리보기 모드는 운영용이 아닙니다. 운영 서버(`NODE_ENV=production`)에서는 테스트 로그인이 꺼지고 Google 로그인(Supabase)만 사용합니다.

## 2. 운영 설정 (Supabase + Google 로그인 + Cloudflare)

### 2-1. Supabase 프로젝트
1. [supabase.com](https://supabase.com) 에서 새 프로젝트를 만듭니다.
2. **SQL Editor** 에서 아래 두 파일 내용을 차례로 실행합니다.
   - [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) — 테이블 · 인덱스 · RLS · 함수 · 이미지 버킷(`post-images`)
   - [`supabase/seed.sql`](supabase/seed.sql) — 운영자 초기 콘텐츠(홍보글 38 · 배너 5 · 공지 4). 여러 번 실행해도 중복되지 않습니다.
3. **Project Settings → API** 에서 `Project URL`, `anon public`, `service_role` 키를 확인합니다.

### 2-2. Google 로그인
1. [Google Cloud Console](https://console.cloud.google.com) → *API 및 서비스 → 사용자 인증 정보* → **OAuth 클라이언트 ID(웹 애플리케이션)** 생성
2. *승인된 리디렉션 URI* 에는 **Supabase 콜백 주소 하나만** 넣습니다.
   `https://<프로젝트ID>.supabase.co/auth/v1/callback` (Supabase → Authentication → Sign In / Providers → Google 화면에 표시됨)
3. Supabase 의 같은 Google 설정에 클라이언트 ID / 시크릿을 넣고 Enable 합니다.
4. Supabase **Authentication → URL Configuration**
   - Site URL: 운영 도메인 (도메인 연결 전에는 `http://localhost:3000`)
   - Redirect URLs: `http://localhost:3000/auth/callback`, `https://www.thehongbo.com/auth/callback`, (테스트용) `https://thehongbo.<계정>.workers.dev/auth/callback`
5. Google 의 *OAuth 동의 화면* 을 **프로덕션으로 게시**해야 누구나 로그인할 수 있습니다.

### 2-3. 환경변수 (로컬)
`.env.example` 을 `.env.local` 로 복사해 채웁니다.

| 변수 | 설명 |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | 사이트 대표 주소 (canonical · sitemap · OG) |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase 공개 값 |
| `SUPABASE_SERVICE_ROLE_KEY` | **서버 전용 비밀 키** (절대 `NEXT_PUBLIC_` 금지) |
| `ADMIN_EMAILS` | 관리자 이메일(쉼표 구분). 이 이메일로 Google 로그인하면 `/admin` 접근 |
| `NEXT_PUBLIC_CONTACT_EMAIL` | (선택) 문의하기·광고문의 페이지에 표시할 이메일 |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | (선택) 구글 서치콘솔 HTML 태그 소유확인의 `content` 값 |
| `NEXT_PUBLIC_NAVER_SITE_VERIFICATION` | (선택) 네이버 서치어드바이저 HTML 태그 소유확인의 `content` 값 |

### 2-4. Cloudflare 배포 (Workers + OpenNext)

`@opennextjs/cloudflare` 어댑터로 Cloudflare Workers 에 배포하도록 준비되어 있습니다. (`wrangler.jsonc`, `open-next.config.ts`)
압축 후 Workers 업로드 크기는 약 1.6 MiB 로 무료 플랜 한도(3 MiB) 안입니다.

1. 코드를 GitHub 저장소에 푸시합니다.
2. Cloudflare 대시보드 → **Workers & Pages → Create → Import a repository** 로 저장소를 연결합니다.
   - Worker 이름: `hongbo` (`wrangler.jsonc` 의 `name` 과 같아야 합니다)
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx opennextjs-cloudflare deploy`
3. **Build 변수** (Settings → Build → Variables and secrets) — 빌드할 때 화면 코드에 박히는 공개 값입니다.
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, (선택) `NEXT_PUBLIC_CONTACT_EMAIL`
4. **런타임 Secret** (Worker → Settings → Variables and secrets, 유형 **Secret**) — 배포 때 지워지지 않도록 Secret 으로 등록합니다.
   - `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAILS`
   - 안전하게 `NEXT_PUBLIC_*` 값도 같은 이름의 Secret 으로 한 번 더 넣어두면 런타임에서도 읽힙니다.
5. 배포가 끝나면 `https://thehongbo.<계정>.workers.dev` 주소가 생깁니다. 도메인을 연결하기 전에는 이 주소로 테스트하세요.

> ⚠️ **무료 플랜 주의**: Workers 무료 플랜은 요청당 CPU 시간이 10ms 로 제한됩니다. 페이지에 따라 서버 렌더링이 이 한도를 넘어 `Error 1102` 가 날 수 있어요. 오류가 보이면 Workers Paid(월 $5)로 올리세요.

로컬에서 Workers 런타임(workerd)으로 미리보기: `npm run preview`

### 2-5. 도메인 연결 (Cloudflare)

1. Cloudflare 대시보드 → **Domain Registration → Register Domains** 에서 `thehongbo.com` 을 구매합니다. (원가 판매)
2. Worker → **Settings → Domains & Routes → Add → Custom domain** 에서 `www.thehongbo.com` 을 추가합니다. (DNS 는 자동 설정)
3. 루트 `thehongbo.com` → `www` 리다이렉트: Rules → Redirect Rules 에서 `thehongbo.com/*` 를 `https://www.thehongbo.com/${1}` (301)로 보냅니다. 루트 도메인에 프록시된 DNS 레코드가 필요하면 더미 A 레코드(`192.0.2.1`, 프록시 켬)를 추가합니다.
4. 도메인이 연결되면 **한 번에** 바꿉니다.
   - Cloudflare Build 변수 `NEXT_PUBLIC_SITE_URL` = `https://www.thehongbo.com` (바꾼 뒤 재배포)
   - Supabase **Site URL** = `https://www.thehongbo.com`
5. 배포 후 `https://www.thehongbo.com/sitemap.xml` 을 Google Search Console / 네이버 서치어드바이저에 제출합니다.

### 전문 서비스 카테고리

- 독립 카테고리: `/category/photography` (촬영), `/category/counseling` (심리상담), `/category/psych-test` (심리검사).
- 일반 서비스: `/category/services` (분야 및 요금 드롭다운).
- SEO용 운영자 안내 콘텐츠: `/service-guides` (16개, 실제 업체 홍보글과 구분).

## 3. 화면 · 라우트

| 경로 | 설명 |
| --- | --- |
| `/` | 메인 (히어로 · 카테고리 타일 · 인기 홍보 · 배너 · 최신 홍보글 · 랭킹 · 공지/사이드) |
| `/posts` `?sort=latest\|popular` | 전체 홍보글 |
| `/category/[slug]` | 카테고리별 (`apps` `websites` `services` `offline` `products` `content` `events` `free`) |
| `/search?q=` | 검색 (제목 · 한 줄 소개 · 상세 설명 · 태그) |
| `/region?region=서울` | 지역별 |
| `/post/[id]` | 상세 (외부 이동 CTA · 신고 · 링크 복사 · 같은 카테고리 추천) |
| `/write` · `/post/[id]/edit` | 통합 글쓰기 / 수정 (로그인 필요) |
| `/mypage` | 내 홍보 (수정 · 삭제 · 다시 홍보하기 · 닉네임) |
| `/auth` | Google 로그인 |
| `/admin` | 관리자 (홍보글 · 신고 · 사용자 · 배너 · 공지 · 초기 콘텐츠 일괄 관리) |
| `/terms` `/privacy` `/policy` `/contact` `/notices` | 약관 · 개인정보처리방침 · 운영정책 · 문의 · 공지 |

## 4. 운영 가이드

- **초기 콘텐츠(seed)**: 모든 글에 `is_seed = true` 가 붙어 있고 조회수·작성자 등은 만들지 않았습니다. 실제 글이 쌓이면 `/admin` 대시보드에서 *초기 글 모두 숨기기*(되돌릴 수 있음) 또는 *삭제*를 누르세요. 초기 글의 외부 링크는 `example.com` 자리표시자이므로, 실제 서비스로 바꾸려면 `/admin/posts` 의 *수정* 으로 링크를 교체하세요.
- **인기 홍보**: 홈과 전체/분류 목록 모두 누적 유효 조회 + 외부 클릭 × 3으로 정렬하며, 동점은 신규 등록순을 우선합니다. 운영자 큐레이션은 명시적으로 요청하는 목록에만 적용하며 광고 영역은 별도입니다. `sort=weekly`는 최근 168시간 동안 유효 조회·클릭이 발생한 글만 같은 가중치로 정렬하고, 필터를 적용한 뒤 페이지를 나눕니다.
- **노출 기간**: 일반 글은 60일 후 목록에서 내려가고(삭제 아님) 작성자가 *다시 홍보하기* 로 연장합니다. 초기 글은 만료되지 않습니다. (`LIMITS.postLifetimeDays`)
- **스팸 대응**: 계정당 10분 3개 · 하루 10개 제한, 같은 링크 반복 등록 차단, 기본 금지 키워드 필터(`src/lib/policy.ts`), 신고 → 관리자 확인 후 숨김.
- **보안**: 외부 링크는 http/https만 허용(사설 IP·localhost 차단), 링크 미리보기는 SSRF 방어 fetch(`src/lib/safe-fetch.ts`: DNS-over-HTTPS 로 대상 IP 검사), 업로드는 매직바이트 검증 + 로그인 필수, 관리자 액션은 서버에서 매번 권한 재확인, 모든 테이블 RLS 활성화.
- **이미지**: 업로드 전에 브라우저에서 16:9 · 최대 960px · webp 로 줄이므로(EXIF 제거) 서버 이미지 최적화를 쓰지 않습니다.

## 5. 스크립트

```bash
npm run dev            # 개발 서버
npm run build          # Next.js 프로덕션 빌드
npm run start          # Next.js 프로덕션 실행 (Node)
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm run preview        # Cloudflare Workers 런타임으로 빌드 + 로컬 미리보기
npm run deploy         # Cloudflare 로 직접 배포 (wrangler 로그인 필요)
npm run seed:images    # public/seed, public/defaults 이미지 재생성
npm run seed:sql       # supabase/seed.sql 재생성 (src/data/seed.ts 기준)
```

## 6. 폴더 구조

```
src/
  app/                 라우트 (페이지 · 서버 액션 · API)
  components/          UI 컴포넌트 (PostCard · PostForm · Hero · Carousel …)
  data/seed.ts         운영자 초기 콘텐츠 정의
  lib/
    store/             저장소 계층 (supabase.ts = 운영 / local.ts = 로컬 미리보기)
    validation.ts      글 입력 검증 (서버에서 다시 검증)
    safe-fetch.ts      SSRF 방어 fetch · og.ts 링크 미리보기 파싱
    auth.ts · queries.ts · policy.ts · constants.ts …
  middleware.ts        Supabase 세션 갱신 (Cloudflare 호환을 위해 엣지 방식 사용)
supabase/              migrations/0001_init.sql · seed.sql
scripts/               seed 이미지/SQL 생성 스크립트
wrangler.jsonc · open-next.config.ts   Cloudflare Workers 배포 설정
```
# 커뮤니티 게시판 운영

- 공개 게시판: `/community` (주제 필터, 제목·질문 검색, 페이지 이동)
- 관리자: `/admin/community` → 새 글 작성 → 초안 저장 또는 공개. 공개 글도 초안으로 바꾸면 비공개가 됩니다. 수정해도 URL은 유지됩니다.
- 본문은 줄바꿈을 유지하는 일반 텍스트입니다. 관련 안내는 한 줄에 `링크 문구 | URL`로 최대 8개, 서비스 연결은 별도 문구·주소로 입력합니다.
- 같은 주제의 최근 공개 글을 상세 페이지에서 자동 조회하므로 이전 글에서도 새 글로 이동할 수 있습니다. 기존 본문에 링크를 삽입하는 작업은 편집 화면에서 직접 합니다.
- `추가 확인` 메모는 관리자에게만 표시됩니다. 공개 전 미확인 사실을 검토하세요.
- 운영 배포 전에 Supabase에 `supabase/migrations/0002_community.sql`을 적용해야 합니다. 테이블은 RLS와 권한 제한으로 브라우저에서 직접 읽거나 쓸 수 없고 서버의 기존 service-role 클라이언트를 사용합니다. 마이그레이션 없이 배포하면 커뮤니티와 사이트맵 조회가 실패합니다.
- Supabase가 없는 로컬 개발에서는 `.data/community.json`에 저장합니다. 파일 쓰기 실패를 성공으로 처리하지 않습니다. 운영 환경은 Supabase를 사용하세요.
- AI에게 “지금 업데이트”, “지금 커뮤 글 작성해줘”라고 요청하면 `AGENTS.md` 기준으로 작성 → 공개 게시 → 기존 글과 관련 링크 연결 → 필요한 커밋·push·배포 → 운영 확인까지 진행합니다. ‘수동’은 사용자가 명령해 시작한다는 뜻입니다. 초안만 요청한 경우에는 발행하지 않습니다. DB 콘텐츠는 즉시 반영을 검증하고 실행 코드 변경 등 추가 배포가 필요한 경우에만 배포합니다. 유료 글쓰기 API·무인 예약 자동화, 검색 실적 자동 연동, 커뮤니티 전용 클릭·전환 집계, 댓글은 아직 구현하지 않았습니다.

## 7. 더홍보 전용 이벤트 · 자체 설문

홍보글 등록/수정에서 **더홍보 전용 이벤트 → 받는 방식**을 선택합니다.

- **말로 알리기 / 쿠폰·코드 / 외부 링크**: 기존 방식. 외부 링크에는 `utm_source=thehongbo` 표시가 붙으며 외부 페이지의 설문 응답을 저장하지 않습니다.
- **더홍보 설문**: 홍보글 내부 질문 1~5개를 생성합니다. 객관식(선택지 2~6개) 또는 단답형, 필수/선택 질문을 지원합니다.
- 방문자는 해당 홍보글의 '설문 참여하기' 버튼을 통해 별도의 외부 사이트로 가지 않고 제출합니다. 쿠키 기준 중복 제출을 제한합니다. 로그인은 선택 사항입니다.
- 작성자는 **내 홍보 → 설문 결과** 또는 **자기 홍보글 → 설문 결과 확인**에서 참여 수, 선택 비율, 단답형 답변을 확인합니다. 다른 이용자는 결과를 볼 수 없습니다.
- 이미 응답이 있다면 질문 및 선택지 구조 변경이나 다른 참여 방식으로의 전환을 차단합니다.

**운영 필수 사전 작업:** 새 테이블이 필요하므로 배포/활성화 전에 운영 Supabase SQL Editor에서 `supabase/migrations/0008_event_surveys.sql`을 실행하세요. 배포 후에도 이 마이그레이션이 누락되면 설문 방식 게시글 작성/수정 시 저장소가 준비되지 않았다는 오류를 보여주어 잘못된 설문을 공개하지 않습니다. Supabase 연결이 없는 로컬 미리보기에서는 `.data/survey-responses.json`을 사용합니다. 개인정보처리방침 및 이벤트 약관을 최종 확인하고 실제 참여·결과 조회를 테스트하세요.

**모바일 실시간 테스트:** Cloudflare 운영 배포를 반복할 필요 없이 GitHub Codespaces 등에서 `npm run dev -- --hostname 0.0.0.0`을 실행하고 포트 3000을 전달하면 휴대폰에서 개발 미리보기 URL로 접속할 수 있습니다. 파일 저장 시 Next.js HMR이 반영됩니다. 단, 개발 서버를 실행 상태로 유지해야 하고, 미리보기 URL/접근 권한을 관리해야 합니다. 실제 Supabase 연결 시 운영 데이터베이스가 아닌 별도 테스트 프로젝트를 사용하세요.
