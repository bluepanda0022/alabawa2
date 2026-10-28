const headerTools = document.querySelector(".header-tools");
const oldProfile = headerTools?.querySelector(".profile-button");

if (headerTools && oldProfile && !document.getElementById("profileButton")) {
  const profileButton = document.createElement("button");
  profileButton.className = "profile-button";
  profileButton.id = "profileButton";
  profileButton.type = "button";
  profileButton.setAttribute("aria-label", "프로필");
  profileButton.innerHTML = '<span aria-hidden="true"></span>';
  oldProfile.replaceWith(profileButton);

  headerTools.insertAdjacentHTML("beforeend", `
    <section class="user-menu" id="userMenu" aria-label="사용자 메뉴" hidden>
      <div class="user-summary"><span class="user-avatar" id="userInitial" aria-hidden="true">A</span><div><strong id="userName">ALABWA 사용자</strong><small id="userEmail"></small></div></div>
      <button id="accountSettingsOpen" type="button">개인 설정</button>
      <button id="logoutButton" type="button">로그아웃</button>
    </section>`);

  document.body.insertAdjacentHTML("beforeend", `
    <div class="login-overlay" id="loginModal" aria-hidden="true">
      <section class="login-modal" role="dialog" aria-modal="true" aria-labelledby="loginTitle">
        <button id="loginClose" type="button" class="close-button" aria-label="로그인 창 닫기">×</button>
        <h2 id="loginTitle">로그인</h2><p id="authDescription">ALABWA에 로그인해보세요.</p>
        <form id="loginForm">
          <label class="signup-only">이름<input id="displayName" autocomplete="name"></label>
          <label>이메일<input id="loginId" type="email" autocomplete="email" required></label>
          <label>비밀번호<input id="loginPassword" type="password" autocomplete="current-password" required></label>
          <label class="signup-only">비밀번호 확인<input id="passwordConfirm" type="password" autocomplete="new-password"></label>
          <label class="signup-only consent-field"><input id="termsConsent" type="checkbox"><span><a href="${location.pathname.includes("/tolk/") ? "../" : ""}terms.html" target="_blank">이용약관</a>에 동의합니다.</span></label>
          <label class="signup-only consent-field"><input id="privacyConsent" type="checkbox"><span><a href="${location.pathname.includes("/tolk/") ? "../" : ""}privacy.html" target="_blank">개인정보 수집·이용</a>에 동의합니다.</span></label>
          <p class="auth-message" id="authMessage" aria-live="polite"></p><button type="submit" id="authSubmit">로그인</button>
        </form>
        <div class="google-auth-section"><span class="auth-divider">또는</span><button class="google-auth-button" id="googleLoginButton" type="button"><span class="google-mark" aria-hidden="true">G</span>Google로 로그인</button><label class="google-consent"><input id="googleConsent" type="checkbox"> <span>Google 로그인·가입 시 <a href="${location.pathname.includes("/tolk/") ? "../" : ""}terms.html" target="_blank">이용약관</a>과 <a href="${location.pathname.includes("/tolk/") ? "../" : ""}privacy.html" target="_blank">개인정보 처리방침</a>에 동의합니다.</span></label><small>기존 회원은 이메일로 로그인한 뒤 개인 설정에서 Google 계정을 연동해주세요.</small></div>
        <button class="auth-toggle" id="authToggle" type="button">회원가입</button>
        <button class="auth-reset" id="passwordReset" type="button">비밀번호를 잊으셨나요?</button>
      </section>
    </div>
    <div class="login-overlay" id="accountModal" aria-hidden="true">
      <section class="login-modal account-modal" role="dialog" aria-modal="true" aria-labelledby="accountTitle">
        <button id="accountClose" type="button" class="close-button" aria-label="개인 설정 창 닫기">×</button>
        <h2 id="accountTitle">개인 설정</h2><p>프로필 정보와 화면 스타일을 관리할 수 있습니다.</p>
        <form id="accountForm">
          <label>이름<input id="accountDisplayName" autocomplete="name" maxlength="30" required></label>
          <label>이메일<input id="accountEmail" type="email" disabled></label>
          <label>자기소개<textarea id="accountBio" maxlength="160" placeholder="나를 짧게 소개해주세요."></textarea></label>
          <label>화면 스타일<select id="accountUi"><option value="classic">UI 1 · 기본형</option><option value="portal">UI 2 · 포털형</option></select></label>
          <p class="auth-message" id="accountMessage" aria-live="polite"></p><button type="submit">저장하기</button>
        </form>
        <section class="account-provider" aria-labelledby="googleLinkTitle">
          <div class="provider-heading"><span class="provider-icon" aria-hidden="true">G</span><div><strong id="googleLinkTitle">Google 계정</strong><small>기존 ALABWA 계정에 로그인 방법 추가</small></div><span class="provider-badge" id="googleLinkBadge">미연동</span></div>
          <p class="provider-status" id="googleLinkStatus">연동 상태를 확인하고 있습니다.</p>
          <ol class="provider-steps" id="googleLinkSteps"><li>현재 이메일 계정으로 로그인한 상태를 유지하세요.</li><li>아래 버튼을 눌러 연결할 Google 계정을 선택하세요.</li></ol>
          <button class="google-auth-button provider-connect-button" id="googleLinkButton" type="button"><span class="google-mark" aria-hidden="true">G</span>Google 계정 연결하기</button>
          <div class="provider-reauth" id="googleReauthPanel" hidden><p>보안을 위해 현재 비밀번호로 한 번 더 확인해야 합니다.</p><label>현재 비밀번호<input id="googleReauthPassword" type="password" autocomplete="current-password"></label><button id="googleReauthButton" type="button">본인 확인</button></div>
          <p class="auth-message provider-message" id="googleLinkMessage" aria-live="polite"></p>
        </section>
        <section class="account-danger"><strong>회원 탈퇴</strong><p>계정과 본인이 작성한 게시글·댓글이 삭제되며 복구할 수 없습니다.</p><button id="withdrawOpen" type="button">회원 탈퇴하기</button><div id="withdrawPanel" hidden><label id="withdrawPasswordField">현재 비밀번호<input id="withdrawPassword" type="password" autocomplete="current-password" placeholder="비밀번호 재확인"></label><button id="withdrawConfirm" type="button">탈퇴를 확정합니다</button><p class="auth-message" id="withdrawMessage" aria-live="polite"></p></div></section>
      </section>
    </div>`);

  await import("./script.js?v=20261028-google-link");
}
