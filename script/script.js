let auth = null;
let db = null;
let configured = false;
let createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, getAdditionalUserInfo, GoogleAuthProvider, linkWithCredential, linkWithPopup, onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, reload, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile;
let collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where;

const modal = document.getElementById("loginModal");
const settingsModal = document.getElementById("settingsModal");
const accountModal = document.getElementById("accountModal");
const profileButton = document.getElementById("profileButton");
const userMenu = document.getElementById("userMenu");
const message = document.getElementById("authMessage");
let signup = false;
let currentUser = null;
let profileBio = "";
let pendingGoogleCredential = null;
let pendingGoogleEmail = "";

const hasProvider = (user, providerId) => Boolean(user?.providerData?.some((provider) => provider.providerId === providerId));
function googleErrorMessage(error) {
  return ({
    "auth/popup-closed-by-user": "Google 로그인 창이 닫혔습니다.",
    "auth/cancelled-popup-request": "다른 로그인 창이 열려 있습니다.",
    "auth/popup-blocked": "팝업이 차단되었습니다. 브라우저에서 팝업을 허용해주세요.",
    "auth/unauthorized-domain": "현재 접속한 도메인을 Firebase Authentication의 승인된 도메인에 추가해주세요.",
    "auth/operation-not-allowed": "Firebase Authentication에서 Google 로그인 제공업체를 활성화해주세요.",
    "auth/provider-already-linked": "이미 Google 계정이 연동되어 있습니다.",
    "auth/credential-already-in-use": "선택한 Google 계정이 이미 다른 ALABWA 회원 계정으로 등록되어 있습니다. 게시글과 권한 보호를 위해 자동으로 합치지 않습니다.",
    "auth/email-already-in-use": "같은 이메일로 별도 계정이 등록되어 있습니다. 자동으로 합치지 않습니다.",
    "auth/account-exists-with-different-credential": "같은 이메일의 다른 로그인 방식이 있습니다. 기존 계정으로 먼저 로그인해주세요.",
    "auth/network-request-failed": "네트워크 연결을 확인한 뒤 다시 시도해주세요.",
    "auth/operation-not-supported-in-this-environment": "로그인 팝업을 지원하지 않는 환경입니다. HTTPS 주소로 접속해주세요.",
    "auth/requires-recent-login": "보안을 위해 다시 로그인한 뒤 시도해주세요."
  })[error?.code] || "Google 인증을 완료하지 못했습니다. 잠시 후 다시 시도해주세요.";
}

function renderGoogleLinkStatus(user) {
  const linked = hasProvider(user, "google.com");
  const googleEmail = user?.providerData?.find((provider) => provider.providerId === "google.com")?.email;
  setText("googleLinkStatus", linked ? `${googleEmail || "Google 계정"}으로 로그인할 수 있습니다. 게시글과 권한은 현재 계정에 그대로 연결됩니다.` : "연동하면 현재 계정의 게시글·프로필·관리자 권한을 유지한 채 Google로도 로그인할 수 있습니다.");
  const button = document.getElementById("googleLinkButton");
  if (button) button.hidden = linked;
  const badge = document.getElementById("googleLinkBadge");
  if (badge) { badge.textContent = linked ? "연동 완료" : "미연동"; badge.classList.toggle("linked", linked); }
  const steps = document.getElementById("googleLinkSteps");
  if (steps) steps.hidden = linked;
  if (linked) document.getElementById("googleReauthPanel")?.setAttribute("hidden", "");
  const usesPassword = hasProvider(user, "password");
  const passwordField = document.getElementById("withdrawPasswordField");
  if (passwordField) passwordField.hidden = Boolean(user && !usesPassword && linked);
  const withdrawButton = document.getElementById("withdrawConfirm");
  if (withdrawButton) withdrawButton.textContent = user && !usesPassword && linked ? "Google로 재인증하고 탈퇴" : "탈퇴를 확정합니다";
}

function renderMemberAccess(visible) {
  if (!userMenu) return;
  let button = document.getElementById("memberDashboardOpen");
  if (!button) {
    button = document.createElement("button");
    button.id = "memberDashboardOpen";
    button.type = "button";
    button.textContent = "내 대시보드";
    button.addEventListener("click", () => { location.href = `${location.pathname.includes("/tolk/") ? "../" : ""}member.html`; });
    document.getElementById("logoutButton")?.before(button);
  }
  button.hidden = !visible;
}

function renderAdminAccess(visible) {
  if (!userMenu) return;
  let button = document.getElementById("adminDashboardOpen");
  if (!button) {
    button = document.createElement("button");
    button.id = "adminDashboardOpen";
    button.type = "button";
    button.textContent = "관리자 대시보드";
    button.addEventListener("click", () => { location.href = `${location.pathname.includes("/tolk/") ? "../" : ""}admin.html`; });
    document.getElementById("logoutButton")?.before(button);
  }
  button.hidden = !visible;
}

function toggleModal(target, opened) { if (target) { target.classList.toggle("show", opened); target.setAttribute("aria-hidden", String(!opened)); } }
function open(opened) { toggleModal(modal, opened); }
function openAccount(opened) { toggleModal(accountModal, opened); }
function openUserMenu(opened) { if (userMenu) userMenu.hidden = !opened; }
function notice(text, success = false) { if (message) { message.textContent = text; message.classList.toggle("success", success); } }
function setText(id, text) { const element = document.getElementById(id); if (element) element.textContent = text; }
function setMode() {
  document.querySelectorAll(".signup-only").forEach((item) => item.classList.toggle("visible", signup));
  const displayName = document.getElementById("displayName");
  const passwordConfirm = document.getElementById("passwordConfirm");
  const password = document.getElementById("loginPassword");
  if (displayName) displayName.required = signup;
  if (passwordConfirm) passwordConfirm.required = signup;
  if (password) {
    password.autocomplete = signup ? "new-password" : "current-password";
    password.minLength = signup ? 12 : 0;
    password.placeholder = signup ? "12자 이상" : "";
  }
  document.getElementById("loginTitle").textContent = signup ? "회원가입" : "로그인";
  document.getElementById("authDescription").textContent = signup ? "이메일 또는 Google 계정으로 가입하세요." : "이메일 또는 Google 계정으로 로그인하세요.";
  document.getElementById("authSubmit").textContent = signup ? "회원가입" : "로그인";
  setText("googleAuthButtonText", signup ? "Google 계정으로 회원가입" : "Google로 로그인");
  setText("googleAuthHint", signup ? "Google 계정을 선택하면 별도의 이메일·비밀번호 입력 없이 회원 계정이 만들어집니다." : "기존 이메일 계정에 Google을 연결하려면 먼저 이메일로 로그인한 뒤 개인 설정을 이용하세요.");
  document.getElementById("authToggle").textContent = signup ? "이미 계정이 있으신가요? 로그인" : "계정이 없으신가요? 회원가입";
  const passwordReset = document.getElementById("passwordReset");
  if (passwordReset) passwordReset.hidden = signup;
  notice("");
}
function renderUser(user) {
  currentUser = user;
  renderGoogleLinkStatus(user);
  if (!profileButton) return;
  if (!user) {
    renderMemberAccess(false);
    renderAdminAccess(false);
    profileButton.classList.remove("signed-in");
    profileButton.innerHTML = '<span aria-hidden="true"></span>';
    profileButton.setAttribute("aria-label", "로그인");
    document.getElementById("portalGuest")?.removeAttribute("hidden");
    document.getElementById("portalMember")?.setAttribute("hidden", "");
    return;
  }
  const name = user.displayName || "사용자";
  renderMemberAccess(true);
  const initial = name.trim().slice(0, 1).toUpperCase();
  profileButton.classList.add("signed-in");
  profileButton.textContent = initial;
  profileButton.setAttribute("aria-label", `${name} 사용자 메뉴`);
  document.getElementById("userInitial").textContent = initial;
  document.getElementById("userName").textContent = name;
  document.getElementById("userEmail").textContent = user.email || "";
  document.getElementById("portalGuest")?.setAttribute("hidden", "");
  document.getElementById("portalMember")?.removeAttribute("hidden");
  setText("portalUserInitial", initial);
  setText("portalUserName", name);
  setText("portalUserEmail", user.email || "");
  setText("portalUserBio", profileBio || "자기소개를 작성해보세요.");
}

async function loadProfile(user) {
  profileBio = "";
  if (!user || !db || !getDoc) return;
  try {
    const snapshot = await getDoc(doc(db, "users", user.uid));
    profileBio = snapshot.exists() ? (snapshot.data().bio || "") : "";
  } catch { profileBio = ""; }
  if (auth.currentUser?.uid === user.uid) renderUser(user);
}

function openAccountSettings() {
  if (!currentUser) return;
  document.getElementById("accountDisplayName").value = currentUser.displayName || "";
  document.getElementById("accountEmail").value = currentUser.email || "";
  document.getElementById("accountBio").value = profileBio;
  document.getElementById("accountUi").value = document.body.dataset.ui || "classic";
  document.getElementById("accountMessage").textContent = "";
  document.getElementById("googleLinkMessage").textContent = "";
  document.getElementById("googleReauthPanel").hidden = true;
  document.getElementById("googleReauthPassword").value = "";
  renderGoogleLinkStatus(currentUser);
  document.getElementById("withdrawPanel").hidden = true;
  openUserMenu(false); openAccount(true);
  if (reload && auth?.currentUser?.uid === currentUser.uid) {
    const user = auth.currentUser;
    reload(user).then(() => { if (auth.currentUser?.uid === user.uid) renderGoogleLinkStatus(user); }).catch(() => {});
  }
}

function handleProfileButton() {
  if (currentUser) {
    const mobileInterface = window.matchMedia("(max-width: 900px), (hover: none) and (pointer: coarse) and (max-width: 1024px)").matches;
    const onMemberDashboard = location.pathname.endsWith("/member.html") || location.pathname.endsWith("member.html");
    if (mobileInterface && !onMemberDashboard) {
      location.href = `${location.pathname.includes("/tolk/") ? "../" : ""}member.html`;
      return;
    }
    return openUserMenu(userMenu.hidden);
  }
  signup = false; setMode(); open(true);
}
if (profileButton) profileButton.onclick = handleProfileButton;
document.getElementById("loginClose")?.addEventListener("click", () => open(false));
document.getElementById("authToggle")?.addEventListener("click", () => { signup = !signup; setMode(); });
document.getElementById("googleLoginButton")?.addEventListener("click", async (event) => {
  if (!configured || !auth || !signInWithPopup) return notice("Firebase 연결을 준비 중입니다. 잠시 후 다시 시도해주세요.");
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const result = await signInWithPopup(auth, new GoogleAuthProvider());
    const isNewUser = getAdditionalUserInfo(result)?.isNewUser === true;
    pendingGoogleCredential = null;
    pendingGoogleEmail = "";
    notice(isNewUser ? "Google 계정으로 회원가입이 완료되었습니다." : "Google 계정으로 로그인했습니다.", true);
    setTimeout(() => open(false), 600);
  } catch (error) {
    if (error.code === "auth/account-exists-with-different-credential") {
      pendingGoogleCredential = GoogleAuthProvider.credentialFromError(error);
      pendingGoogleEmail = (error.customData?.email || error.email || "").toLowerCase();
      signup = false;
      setMode();
      if (pendingGoogleEmail) document.getElementById("loginId").value = pendingGoogleEmail;
      notice("같은 이메일의 기존 계정이 있습니다. 먼저 이메일·비밀번호로 로그인하면 Google 계정을 연동합니다.");
    } else notice(googleErrorMessage(error));
  } finally { button.disabled = false; }
});
document.getElementById("googleLinkButton")?.addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const linkMessage = document.getElementById("googleLinkMessage");
  if (!currentUser || !auth?.currentUser || currentUser.uid !== auth.currentUser.uid || !linkWithPopup) {
    linkMessage.textContent = "로그인 상태를 확인할 수 없습니다. 다시 로그인한 뒤 시도해주세요.";
    return;
  }
  const originalUid = auth.currentUser.uid;
  button.disabled = true;
  linkMessage.classList.remove("success");
  linkMessage.textContent = "Google 계정 연동을 진행 중입니다.";
  try {
    const provider = new GoogleAuthProvider();
    if (currentUser.email) provider.setCustomParameters({ login_hint: currentUser.email });
    const result = await linkWithPopup(auth.currentUser, provider);
    if (result.user.uid !== originalUid) throw new Error("계정 식별자가 변경되어 연동 상태를 확인할 수 없습니다.");
    renderUser(result.user);
    linkMessage.textContent = "Google 계정이 연결되었습니다. 기존 계정의 게시글과 권한을 그대로 사용할 수 있습니다.";
    linkMessage.classList.add("success");
  } catch (error) {
    console.error("Google 계정 연동 실패", error.code || "unknown");
    linkMessage.textContent = `${googleErrorMessage(error)}${error.code ? ` (${error.code})` : ""}`;
    if (error.code === "auth/requires-recent-login") document.getElementById("googleReauthPanel").hidden = false;
  }
  finally { button.disabled = false; }
});
document.getElementById("googleReauthButton")?.addEventListener("click", async (event) => {
  const password = document.getElementById("googleReauthPassword").value;
  const linkMessage = document.getElementById("googleLinkMessage");
  if (!currentUser || !hasProvider(currentUser, "password")) { linkMessage.textContent = "이 계정은 이메일·비밀번호로 다시 로그인한 뒤 연동해주세요."; return; }
  if (!password) { linkMessage.textContent = "현재 비밀번호를 입력해주세요."; return; }
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await reauthenticateWithCredential(currentUser, EmailAuthProvider.credential(currentUser.email, password));
    document.getElementById("googleReauthPassword").value = "";
    document.getElementById("googleReauthPanel").hidden = true;
    linkMessage.textContent = "본인 확인이 완료되었습니다. Google 계정 연결하기를 다시 눌러주세요.";
    linkMessage.classList.add("success");
  } catch (error) {
    linkMessage.classList.remove("success");
    linkMessage.textContent = error.code === "auth/invalid-credential" || error.code === "auth/wrong-password" ? "비밀번호가 올바르지 않습니다." : googleErrorMessage(error);
  } finally { button.disabled = false; }
});
document.getElementById("passwordReset")?.addEventListener("click", async (event) => {
  const email = document.getElementById("loginId")?.value.trim();
  if (!email) return notice("이메일을 입력한 뒤 비밀번호 재설정을 눌러주세요.");
  if (!document.getElementById("loginId")?.checkValidity()) return notice("올바른 이메일 주소를 입력해주세요.");
  if (!configured || !auth || !sendPasswordResetEmail) return notice("Firebase 연결을 확인해주세요.");
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await sendPasswordResetEmail(auth, email);
    notice("비밀번호 재설정이 가능한 계정이라면 안내 메일이 발송됩니다. 받은편지함을 확인해주세요.", true);
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      notice("비밀번호 재설정이 가능한 계정이라면 안내 메일이 발송됩니다. 받은편지함을 확인해주세요.", true);
      return;
    }
    const errors = {
      "auth/invalid-email": "올바른 이메일을 입력해주세요.",
      "auth/too-many-requests": "요청이 너무 많습니다. 잠시 후 다시 시도해주세요."
    };
    notice(errors[error.code] || "재설정 메일을 보내지 못했습니다.");
  } finally { button.disabled = false; }
});
document.getElementById("searchButton")?.addEventListener("click", () => document.getElementById("searchInput")?.focus());
document.getElementById("accountClose")?.addEventListener("click", () => openAccount(false));
document.getElementById("accountSettingsOpen")?.addEventListener("click", () => {
  openAccountSettings();
});
document.getElementById("logoutButton")?.addEventListener("click", async () => { if (auth && signOut) await signOut(auth); openUserMenu(false); });
document.getElementById("portalLoginButton")?.addEventListener("click", () => { signup = false; setMode(); open(true); });
document.getElementById("portalAccountButton")?.addEventListener("click", openAccountSettings);
document.getElementById("portalLogoutButton")?.addEventListener("click", async () => { if (auth && signOut) await signOut(auth); });

const savedUi = localStorage.getItem("alabwa-ui");
if (savedUi === "classic" || savedUi === "portal") document.body.dataset.ui = savedUi;

[modal, settingsModal, accountModal].filter(Boolean).forEach((overlay) => overlay.addEventListener("click", (event) => { if (event.target === overlay) toggleModal(overlay, false); }));
document.addEventListener("click", (event) => { if (userMenu && !userMenu.hidden && !event.target.closest(".header-tools")) openUserMenu(false); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") { open(false); openAccount(false); openUserMenu(false); } });
if (location.hash === "#login") open(true);
if (location.hash === "#profile") {
  setTimeout(() => {
    if (currentUser) openUserMenu(true);
    else { signup = false; setMode(); open(true); }
  }, 500);
}

document.getElementById("loginForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!configured || !auth || !createUserWithEmailAndPassword) return notice("Firebase 연결을 준비 중입니다. 잠시 후 다시 시도해주세요.");
  const email = document.getElementById("loginId").value.trim();
  const password = document.getElementById("loginPassword").value;
  let closeAuth = true;
  try {
    if (signup) {
      const name = document.getElementById("displayName").value.trim();
      if (!name) return notice("이름을 입력해주세요.");
      if (password.length < 12) return notice("비밀번호는 12자 이상 입력해주세요.");
      if (password !== document.getElementById("passwordConfirm").value) return notice("비밀번호가 일치하지 않습니다.");
      const result = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(result.user, { displayName: name });
      renderUser(auth.currentUser);
      notice("회원가입이 완료되었습니다.", true);
    } else {
      const result = await signInWithEmailAndPassword(auth, email, password);
      if (pendingGoogleCredential && pendingGoogleEmail === result.user.email?.toLowerCase()) {
        try {
          await linkWithCredential(result.user, pendingGoogleCredential);
          notice("기존 계정에 Google 로그인을 연동했습니다.", true);
        } catch (linkError) {
          notice(`로그인은 완료됐지만 Google 연동은 실패했습니다. 개인 설정에서 다시 시도해주세요. ${googleErrorMessage(linkError)}`);
          closeAuth = false;
        }
        pendingGoogleCredential = null;
        pendingGoogleEmail = "";
      } else notice("로그인되었습니다.", true);
    }
    event.target.reset();
    sessionStorage.removeItem("alabwa-return");
    if (closeAuth) setTimeout(() => open(false), 600);
  } catch (error) {
    const errors = { "auth/email-already-in-use": "가입을 완료하지 못했습니다. 이미 계정이 있다면 로그인 또는 비밀번호 재설정을 이용해주세요.", "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다.", "auth/invalid-email": "올바른 이메일을 입력해주세요.", "auth/weak-password": "비밀번호는 12자 이상 입력해주세요.", "auth/too-many-requests": "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.", "auth/operation-not-allowed": "Firebase에서 이메일 로그인을 활성화해주세요.", "auth/configuration-not-found": "Firebase Authentication 설정을 먼저 완료해주세요.", "auth/unauthorized-domain": "현재 접속한 도메인을 Firebase 허용 도메인에 추가해주세요." };
    notice(errors[error.code] || "인증 처리 중 오류가 발생했습니다.");
  }
});

document.getElementById("accountForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser) return;
  const name = document.getElementById("accountDisplayName").value.trim();
  const bio = document.getElementById("accountBio").value.trim();
  const accountMessage = document.getElementById("accountMessage");
  const selectedUi = document.getElementById("accountUi").value;
  if (!name) { accountMessage.textContent = "이름을 입력해주세요."; return; }

  // 홈 화면 스타일은 개인 기기의 선택값이므로 Firebase와 관계없이 바로 적용한다.
  document.body.dataset.ui = selectedUi;
  localStorage.setItem("alabwa-ui", selectedUi);

  const nameChanged = name !== (currentUser.displayName || "");
  const bioChanged = bio !== profileBio;
  if (!nameChanged && !bioChanged) {
    accountMessage.textContent = "화면 스타일을 적용했습니다.";
    accountMessage.classList.add("success");
    return;
  }

  if (!db || !setDoc || !updateProfile) {
    accountMessage.textContent = "화면 스타일은 적용되었습니다. 프로필 기능 연결을 확인해주세요.";
    accountMessage.classList.remove("success");
    return;
  }

  try {
    if (nameChanged) await updateProfile(currentUser, { displayName: name });
    if (bioChanged) await setDoc(doc(db, "users", currentUser.uid), { bio, updatedAt: serverTimestamp() }, { merge: true });
    profileBio = bio;
    renderUser(auth.currentUser);
    accountMessage.textContent = "저장했습니다."; accountMessage.classList.add("success");
  } catch {
    renderUser(auth?.currentUser || currentUser);
    accountMessage.textContent = "화면 스타일은 적용되었습니다. 프로필 저장은 실패했습니다.";
    accountMessage.classList.remove("success");
  }
});

document.getElementById("withdrawOpen")?.addEventListener("click", () => {
  document.getElementById("withdrawPanel").hidden = false;
  if (hasProvider(currentUser, "password")) document.getElementById("withdrawPassword").focus();
});

async function removeOwnDocuments(name, userId) {
  if (!db || !getDocs) return;
  const snapshot = await getDocs(query(collection(db, name), where("authorId", "==", userId)));
  await Promise.all(snapshot.docs.map((item) => deleteDoc(item.ref)));
}

document.getElementById("withdrawConfirm")?.addEventListener("click", async () => {
  const withdrawMessage = document.getElementById("withdrawMessage");
  const password = document.getElementById("withdrawPassword").value;
  const googleOnly = currentUser && !hasProvider(currentUser, "password") && hasProvider(currentUser, "google.com");
  if (!currentUser || (!googleOnly && !password)) { withdrawMessage.textContent = "현재 비밀번호를 입력해주세요."; return; }
  if (!db || !EmailAuthProvider) { withdrawMessage.textContent = "Firebase 연결을 준비 중입니다. 잠시 후 다시 시도해주세요."; return; }
  if (!confirm("계정과 본인의 게시글·댓글을 삭제합니다. 계속할까요?")) return;
  try {
    withdrawMessage.textContent = "본인 작성물을 삭제하고 있습니다.";
    if (googleOnly) await reauthenticateWithPopup(currentUser, new GoogleAuthProvider());
    else await reauthenticateWithCredential(currentUser, EmailAuthProvider.credential(currentUser.email, password));
    await Promise.all([removeOwnDocuments("posts", currentUser.uid), removeOwnDocuments("comments", currentUser.uid)]);
    if (db) await deleteDoc(doc(db, "users", currentUser.uid));
    await deleteUser(currentUser);
    openAccount(false);
    alert("회원 탈퇴가 완료되었습니다.");
  } catch (error) {
    const errors = { "auth/invalid-credential": "비밀번호가 올바르지 않습니다.", "auth/wrong-password": "비밀번호가 올바르지 않습니다." };
    withdrawMessage.textContent = errors[error.code] || googleErrorMessage(error);
  }
});

async function initializeFirebase() {
  try {
    const [authSdk, firestoreSdk, firebase] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js"),
      import("./firebase.js")
    ]);
    ({ createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, getAdditionalUserInfo, GoogleAuthProvider, linkWithCredential, linkWithPopup, onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, reload, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile } = authSdk);
    ({ collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } = firestoreSdk);
    ({ auth, db, configured } = firebase);
    if (auth) onAuthStateChanged(auth, async (user) => {
      renderUser(user);
      loadProfile(user);
      let isAdmin = false;
      if (user && db && getDoc) {
        try { isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists(); } catch { isAdmin = false; }
      }
      renderAdminAccess(isAdmin);
      if (location.hash === "#profile" && user) openUserMenu(true);
    });
  } catch (error) {
    console.error("Firebase 초기화 실패", error);
  }
}

initializeFirebase();
