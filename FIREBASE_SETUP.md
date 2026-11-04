# Firebase 설정

1. Firebase Console에서 프로젝트와 웹 앱을 만듭니다.
2. **Authentication → Sign-in method**에서 `이메일/비밀번호`와 `Google`을 활성화합니다. Google 제공업체의 프로젝트 지원 이메일도 선택합니다.
3. 웹 앱 구성값을 `script/firebase-config.js`에 붙여넣습니다.
4. **Authentication → Settings → Authorized domains**에 실제 배포 도메인(예: `alabwa.xyz`, Cloudflare `pages.dev` 또는 `workers.dev` 주소)을 추가합니다. 로컬 테스트에는 `localhost`도 필요합니다.
5. **Firestore Database**를 Standard, `(default)`, 프로덕션 모드로 생성합니다.
6. Firestore의 **Rules** 탭에서 프로젝트에서 정한 규칙을 게시합니다.

### Google 로그인에서 `400: redirect_uri_mismatch`가 나올 때

현재 웹 앱의 `authDomain`은 `alabwa.xyz`입니다. Cloudflare Worker가 `/__/auth/*`를 Firebase 로그인 도우미로 전달하므로, Google OAuth 클라이언트에도 **정확히** `https://alabwa.xyz/__/auth/handler`를 승인된 리디렉션 URI로 등록해야 합니다. 이 주소는 브라우저에서 직접 열어 테스트하는 페이지가 아닙니다.

1. [Firebase Console](https://console.firebase.google.com/)에서 `alabwa-5de9d` 프로젝트 → **Authentication → 로그인 방법 → Google**을 열고 **웹 클라이언트 ID**를 확인합니다. Google 제공업체가 켜져 있어야 합니다.
2. 같은 프로젝트의 [Google Cloud Console → Google Auth Platform → 클라이언트](https://console.cloud.google.com/auth/clients)에서 해당 ID와 일치하는 **웹 애플리케이션** OAuth 클라이언트를 엽니다. 메뉴가 다르게 보이면 **API 및 서비스 → 사용자 인증 정보 → OAuth 2.0 클라이언트 ID**에서 찾습니다.
3. **승인된 리디렉션 URI**에 `https://alabwa.xyz/__/auth/handler`를 **추가**하고 저장합니다. 기존의 `https://alabwa-5de9d.firebaseapp.com/__/auth/handler`는 삭제하지 않습니다. 경로 끝의 `/__/auth/handler`와 `https`까지 일치해야 합니다.
4. Firebase **Authentication → 설정 → 승인된 도메인**에 `alabwa.xyz`가 있는지도 확인합니다. 설정이 반영된 뒤 `https://alabwa.xyz`에서 Google 로그인을 다시 시도합니다. OAuth 클라이언트 설정 반영에는 몇 분에서 몇 시간이 걸릴 수 있습니다.

이 변경은 Google Cloud의 OAuth 설정에서 해야 하므로 사이트 코드를 다시 배포할 필요는 없습니다. 다른 오류 코드가 표시되면 그 코드에 맞춰 원인을 확인해야 합니다.

커뮤니티·공지·급식·시간표·익명 채팅을 사용하려면 [firestore.rules](firestore.rules) 파일 전체를 Firestore **Rules** 탭에 붙여넣고 **Publish**합니다. 아래는 같은 규칙입니다.

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }
    function isAdmin() { return signedIn() && exists(/databases/$(database)/documents/admins/$(request.auth.uid)); }
    function isOwner(userId) { return signedIn() && request.auth.uid == userId; }
    function increasesOnlyViewCount() {
      return signedIn()
          && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['viewCount'])
          && ((!resource.data.keys().hasAll(['viewCount']) && request.resource.data.viewCount == 1)
              || (resource.data.keys().hasAll(['viewCount']) && request.resource.data.viewCount == resource.data.viewCount + 1));
    }

    match /admins/{userId} { allow get: if isOwner(userId); }
    match /users/{userId} { allow get: if isOwner(userId); allow create, update, delete: if isOwner(userId); }

    match /posts/{postId} {
      allow read: if true;
      allow create: if signedIn() && request.resource.data.authorId == request.auth.uid;
      allow update: if increasesOnlyViewCount() || isAdmin() || (isOwner(resource.data.authorId) && request.resource.data.authorId == resource.data.authorId);
      allow delete: if isAdmin() || isOwner(resource.data.authorId);
    }
    match /comments/{commentId} {
      allow read: if true;
      allow create: if signedIn() && request.resource.data.authorId == request.auth.uid;
      allow update: if isAdmin() || (isOwner(resource.data.authorId) && request.resource.data.authorId == resource.data.authorId);
      allow delete: if isAdmin() || isOwner(resource.data.authorId);
    }
    match /notices/{noticeId} {
      allow read: if true;
      allow create: if isAdmin() && request.resource.data.createdBy == request.auth.uid;
      allow update: if isAdmin() || increasesOnlyViewCount();
      allow delete: if isAdmin();
    }
    match /meals/{date} { allow read: if true; allow create, update, delete: if isAdmin(); }
    match /timetables/{timetableId} { allow read: if true; allow create, update, delete: if isAdmin(); }
    match /advertisements/{advertisementId} { allow read: if true; allow create, update, delete: if isAdmin(); }
    match /chatRooms/{roomId} {
      allow read: if true;
      allow create: if signedIn() && request.resource.data.ownerId == request.auth.uid;
      allow delete: if isAdmin() || isOwner(resource.data.ownerId);
    }
    match /chatMessages/{messageId} {
      allow read: if true;
      allow create: if signedIn()
                    && exists(/databases/$(database)/documents/chatRooms/$(request.resource.data.roomId))
                    && request.resource.data.authorId == request.auth.uid;
      allow delete: if isAdmin() || isOwner(resource.data.authorId)
                    || (exists(/databases/$(database)/documents/chatRooms/$(resource.data.roomId))
                        && get(/databases/$(database)/documents/chatRooms/$(resource.data.roomId)).data.ownerId == request.auth.uid);
    }
    match /chatPresence/{presenceId} {
      allow read: if true;
      allow create, update: if signedIn() && request.resource.data.userId == request.auth.uid;
      allow delete: if isAdmin() || isOwner(resource.data.userId)
                    || (exists(/databases/$(database)/documents/chatRooms/$(resource.data.roomId))
                        && get(/databases/$(database)/documents/chatRooms/$(resource.data.roomId)).data.ownerId == request.auth.uid);
    }
  }
}
```

이 사이트는 Firebase CDN 모듈을 브라우저에서 직접 불러옵니다. Google 로그인 팝업이 차단되면 브라우저에서 팝업을 허용해야 합니다. 기존 이메일·비밀번호 회원은 **먼저 기존 계정으로 로그인 → 개인 설정 → Google 계정 연동** 순서로 진행합니다. 이렇게 연동하면 UID가 유지되어 게시글·프로필·관리자 권한이 그대로 남습니다. 같은 이메일이라는 이유만으로 서로 다른 UID의 계정을 자동 병합하지는 않습니다.

연동 화면에 오류 코드가 표시되면 다음을 확인하세요.

- `auth/unauthorized-domain`: Authentication의 **승인된 도메인**에 현재 접속 주소를 추가합니다.
- `auth/operation-not-allowed`: Authentication의 **로그인 방법**에서 Google 제공업체를 켭니다.
- `auth/requires-recent-login`: 연동 화면에 나타나는 비밀번호 확인을 마친 뒤 **Google 계정 연결하기**를 다시 누릅니다.
- `auth/credential-already-in-use`: 그 Google 계정이 이미 별도의 Firebase UID로 가입되어 있습니다. 게시글·관리자 권한이 다른 UID에 연결될 수 있으므로 사이트에서 자동 병합하거나 계정을 삭제하지 않습니다. 두 계정의 UID와 작성물을 먼저 확인한 뒤 처리 방향을 정해야 합니다.

`firebase-config.js`의 값은 웹 앱을 Firebase 프로젝트에 식별시키는 공개 설정값입니다. 서비스 계정 키, 관리자 SDK 키, 비밀번호 같은 비밀값은 이 저장소와 호스팅 설정에 절대 넣지 않습니다.

## 공지사항 관리자 지정

회원가입으로는 관리자 권한을 만들 수 없습니다. Firebase Authentication에서 먼저 관리자용 계정을 만든 뒤, 해당 사용자의 **UID**를 확인합니다. 그 다음 Firestore의 `admins` 컬렉션에 문서 ID를 그 UID로 하여 빈 문서 하나(예: `role: "admin"`)를 직접 만드세요.

이 문서는 위 규칙상 본인만 존재 여부를 읽을 수 있고, 웹사이트에서 새 관리자 문서를 만들 수는 없습니다. 해당 계정으로 로그인하면 공지사항 화면에 `공지 등록` 버튼이 나타납니다.

관리자 계정은 메인 화면에서 급식 식단, 광고를 직접 등록·수정할 수 있습니다. 수동 식단은 `meals/YYYY-MM-DD` 문서의 `breakfast`, `lunch`, `dinner` 필드에 조식·중식·석식으로 나뉘어 저장됩니다. 기존 `menu` 필드로 저장된 식단은 중식으로 불러옵니다. 시간표는 1~3학년, 각 학년 1~7반을 선택해 반별로 등록하며 `timetables/g1-c1`과 같은 문서에 각각 저장됩니다.
