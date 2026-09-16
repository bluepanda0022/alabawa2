# Netlify 배포

이 프로젝트는 순수 HTML/CSS/JavaScript 정적 사이트입니다. 별도 빌드 명령이나 서버 실행이 필요 없습니다.

## 로컬에서 기능 확인하기

`index.html`을 파일로 직접 열면 Firebase 모듈과 로그인 기능이 동작하지 않습니다. 터미널에서 아래를 실행한 뒤 `http://localhost:5500`으로 접속합니다.

```bash
npm run dev
```

VS Code에서는 실행 및 디버그에서 **ALABWA: 로컬 서버 시작**을 실행한 뒤, **ALABWA: 로컬 화면 열기**를 선택하면 됩니다.

## 최초 한 번만 설정

1. GitHub에서 비어 있는 저장소를 만듭니다. README, `.gitignore`, 라이선스는 추가하지 않습니다.
2. 터미널에서 프로젝트 폴더를 연 뒤 아래 명령을 실행합니다. `GITHUB_저장소_URL`은 GitHub의 저장소 주소로 바꿉니다.

```bash
git init
git add README.md
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/bluepanda0022/alabawa.git
git push -u origin main
```

3. Netlify에서 **Add new project → Import an existing project → GitHub**를 선택해 해당 저장소를 연결합니다.
4. Build command는 비워 두고, Publish directory는 `.`으로 둡니다. `netlify.toml`이 이 값을 이미 지정합니다.
5. **Deploy site**를 누릅니다.

## 이후 배포

변경 사항을 GitHub에 올리면 Netlify가 자동 배포합니다.

```bash
git add .
git commit -m "변경 내용"
git push
```

Netlify Deploys 화면에서 같은 배포를 **Publish deploy** 버튼으로 다시 게시할 수도 있습니다.

## 배포 전 Firebase 확인

- Firebase Authentication의 Authorized domains에 Netlify 도메인을 등록합니다.
- Firestore 규칙을 게시합니다.
- `script/firebase-config.js`의 웹 설정값은 클라이언트용 식별자이며 공개되어도 됩니다. 비밀번호나 관리자 키는 이 프로젝트에 넣지 않습니다.
