# Firebase 설정

1. Firebase Console에서 프로젝트와 웹 앱을 만듭니다.
2. **Authentication → Sign-in method**에서 `이메일/비밀번호`를 활성화합니다.
3. 웹 앱 구성값을 `script/firebase-config.js`에 붙여넣습니다.
4. **Authentication → Settings → Authorized domains**에 Netlify 배포 도메인을 추가합니다.
5. **Firestore Database**를 Standard, `(default)`, 프로덕션 모드로 생성합니다.
6. Firestore의 **Rules** 탭에서 프로젝트에서 정한 규칙을 게시합니다.

커뮤니티를 사용하려면 다음 규칙을 그대로 게시합니다.

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /posts/{postId} {
      allow read: if true;
      allow create: if request.auth != null
                    && request.resource.data.authorId == request.auth.uid;
      allow update, delete: if request.auth != null
                            && resource.data.authorId == request.auth.uid;
    }

    match /comments/{commentId} {
      allow read: if true;
      allow create: if request.auth != null
                    && request.resource.data.authorId == request.auth.uid;
      allow update, delete: if request.auth != null
                            && resource.data.authorId == request.auth.uid;
    }

    match /users/{userId} {
      allow get: if request.auth != null && request.auth.uid == userId;
      allow create, update, delete: if request.auth != null
                                    && request.auth.uid == userId;
    }
  }
}
```

이 사이트는 Firebase CDN 모듈을 브라우저에서 직접 불러오는 정적 사이트입니다. 따라서 Netlify의 Node 빌드나 `npm install`은 필요 없습니다.

`firebase-config.js`의 값은 웹 앱을 Firebase 프로젝트에 식별시키는 공개 설정값입니다. 서비스 계정 키, 관리자 SDK 키, 비밀번호 같은 비밀값은 이 저장소와 Netlify에 절대 넣지 않습니다.

회원가입으로는 관리자 권한을 만들 수 없습니다. 관리자 계정은 다음 단계에서 별도 관리자 목록과 Firestore 보안 규칙으로 분리합니다.
