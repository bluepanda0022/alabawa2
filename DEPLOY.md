# ALABWA 배포 안내

ALABWA는 HTML, CSS, JavaScript 정적 사이트이며 급식·시간표 조회에 서버 함수 하나를 사용합니다. Cloudflare Pages 또는 Netlify에 배포할 수 있고, 두 호스트 모두 같은 `/api/neis` 주소를 사용합니다. Firebase Authentication과 Firestore는 호스팅 업체를 옮겨도 그대로 Firebase에서 운영됩니다.

## Cloudflare Worker로 전환하기

기존 Pages 설정은 유지하고, `wrangler.worker.jsonc`로 정적 파일과 `/api/neis`를 하나의 Worker에 배포할 수 있습니다. Cloudflare의 **Workers Builds**에서 저장소를 연결했다면 다음처럼 입력합니다.

- **빌드 명령:** 비워도 됩니다. 기존에 `npm run worker:build`가 설정되어 있어도 동작합니다.
- **배포 명령:** `npm run worker:deploy`
- **루트 디렉터리:** 저장소 루트(`/`)

배포 명령이 먼저 최신 HTML, CSS, 이미지와 브라우저 JavaScript를 `dist/`에 복사한 뒤 `wrangler.worker.jsonc`로 배포합니다. 따라서 오래된 `dist/`를 실수로 올리지 않습니다. Worker 주소에서 홈과 `/api/neis?type=meal&date=20261028`을 확인한 뒤 도메인을 연결합니다.

NEIS 인증키는 새 Worker의 **설정 → 변수 및 비밀**에서 이름을 `NEIS_API_KEY`로 추가하고 **암호화**하여 저장한 후 새 배포를 실행합니다. Pages 프로젝트에 저장한 비밀값은 Worker로 자동 복사되지 않습니다. Firebase 로그인 시험에 `workers.dev` 주소를 사용한다면 Firebase Authentication의 허용 도메인에도 그 주소를 추가합니다.

## Cloudflare Pages로 옮기기

### GitHub 연결

1. GitHub에 있는 ALABWA 저장소를 Cloudflare 대시보드의 **Workers & Pages → Create application → Pages → Connect to Git**에서 연결합니다.
2. 빌드 설정은 **Build command 비움**, **Build output directory `.`**, **Root directory `/`**로 둡니다. 저장소 루트의 `wrangler.jsonc`가 Pages 설정과 Function 경로를 지정합니다.
3. 배포가 끝나면 `https://프로젝트이름.pages.dev` 주소로 홈, 로그인, 급식, 시간표를 확인합니다.

이미 저장소를 **Workers Builds**에 연결했다면 프로젝트의 **Settings → Builds → Deploy command**를 `npm run deploy`로 바꾸세요. 기본값인 `npx wrangler deploy`는 일반 Worker를 배포하려고 하므로 이 Pages 프로젝트에는 맞지 않습니다. **Build command**는 비워 둡니다. 로그에 `wrangler pages deploy should be used`가 보였다면 이 설정을 고치는 게 해결 방법입니다.

### NEIS 인증키 설정

키가 없다면 NEIS 공개 요청을 사용하므로 이 단계는 건너뛸 수 있습니다. 키를 발급받았다면 Cloudflare에서 Pages 프로젝트를 열고 **Settings → Variables and Secrets → Add**에서 다음 항목을 추가한 뒤 새 배포를 합니다.

- Variable name: `NEIS_API_KEY`
- Value: NEIS 교육정보 개방 포털에서 발급받은 인증키

로컬에서 Pages Function까지 실행하려면 `.dev.vars.example`을 `.dev.vars`로 복사해 실제 키를 넣고 `npm run cf:dev`를 실행합니다. `.dev.vars`는 Git에 올라가지 않습니다. 브라우저 JavaScript나 HTML에는 키를 넣지 않습니다.

### Firebase 로그인 도메인

Firebase Console의 **Authentication → Settings → Authorized domains**에 Cloudflare의 `프로젝트이름.pages.dev` 도메인을 추가합니다. 사용자 지정 도메인을 연결한다면 그 도메인도 추가합니다. 기존 Netlify 도메인은 Cloudflare 전환이 끝날 때까지 목록에 남겨두면 이전 사이트에서도 로그인할 수 있습니다.

### 사용자 지정 도메인 전환

먼저 `pages.dev` 주소에서 기능을 확인한 뒤 Cloudflare Pages의 **Custom domains**에서 도메인을 연결합니다. Firebase 허용 도메인 등록과 HTTPS 접속을 확인한 다음 도메인의 DNS를 Cloudflare Pages 안내대로 전환합니다. 이 DNS 변경은 프로젝트 파일에서 자동으로 할 수 없으므로 Cloudflare 대시보드에서 진행해야 합니다.

## 이후 Cloudflare 배포

GitHub 연결 방식은 `main`에 push할 때 자동 배포됩니다. 프로젝트를 Cloudflare에 먼저 만들고 Wrangler로 직접 배포하도록 설정한 경우 다음 명령을 사용할 수 있습니다.

```bash
npm run deploy
```

로그인이 필요하면 `npx wrangler login`을 먼저 실행합니다.

## Netlify로 배포 중이라면

기존 Netlify 설정도 유지되어 있습니다. Netlify 배포는 `/api/neis` 요청을 기존 Netlify Function으로 연결하므로 프론트엔드 코드를 두 벌로 관리하지 않아도 됩니다. 빌드 명령은 비우고 Publish directory는 `.`으로 둡니다.

## 로컬 실행과 확인

정적 UI만 확인하려면 다음 명령을 사용합니다.

```bash
npm run dev
```

Firebase 로그인과 Cloudflare Pages Function을 함께 확인하려면 `.dev.vars`를 준비하고 다음 명령을 사용합니다.

```bash
npm run cf:dev
```

## Firebase 점검

- Firebase Authentication의 Authorized domains에 실제 접속할 Cloudflare 도메인을 추가합니다.
- Firestore 규칙을 게시합니다.
- `script/firebase-config.js`는 브라우저용 Firebase 설정입니다. NEIS 키나 비밀번호 같은 비밀값은 넣지 않습니다.
