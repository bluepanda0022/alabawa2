import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut, updateProfile } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { auth, configured } from "./firebase.js";

const modal = document.getElementById("loginModal");
const settingsModal = document.getElementById("settingsModal");
const accountModal = document.getElementById("accountModal");
const profileButton = document.getElementById("profileButton");
const userMenu = document.getElementById("userMenu");
const message = document.getElementById("authMessage");
let signup = false;
let currentUser = null;

function toggleModal(target, opened) { if (target) { target.classList.toggle("show", opened); target.setAttribute("aria-hidden", String(!opened)); } }
function open(opened) { toggleModal(modal, opened); }
function openSettings(opened) { toggleModal(settingsModal, opened); }
function openAccount(opened) { toggleModal(accountModal, opened); }
function openUserMenu(opened) { if (userMenu) userMenu.hidden = !opened; }
function notice(text, success = false) { if (message) { message.textContent = text; message.classList.toggle("success", success); } }
function setMode() {
  document.querySelectorAll(".signup-only").forEach((item) => item.classList.toggle("visible", signup));
  document.getElementById("loginTitle").textContent = signup ? "회원가입" : "로그인";
  document.getElementById("authSubmit").textContent = signup ? "회원가입" : "로그인";
  document.getElementById("authToggle").textContent = signup ? "로그인으로 돌아가기" : "회원가입";
  notice("");
}
function renderUser(user) {
  currentUser = user;
  if (!profileButton) return;
  if (!user) {
    profileButton.classList.remove("signed-in");
    profileButton.innerHTML = '<span aria-hidden="true"></span>';
    profileButton.setAttribute("aria-label", "로그인");
    return;
  }
  const name = user.displayName || "사용자";
  const initial = name.trim().slice(0, 1).toUpperCase();
  profileButton.classList.add("signed-in");
  profileButton.textContent = initial;
  profileButton.setAttribute("aria-label", `${name} 사용자 메뉴`);
  document.getElementById("userInitial").textContent = initial;
  document.getElementById("userName").textContent = name;
  document.getElementById("userEmail").textContent = user.email || "";
}

profileButton?.addEventListener("click", () => {
  if (currentUser) return openUserMenu(userMenu.hidden);
  signup = false; setMode(); open(true);
});
document.getElementById("loginClose")?.addEventListener("click", () => open(false));
document.getElementById("authToggle")?.addEventListener("click", () => { signup = !signup; setMode(); });
document.getElementById("searchButton")?.addEventListener("click", () => document.getElementById("searchInput")?.focus());
document.getElementById("settingsOpen")?.addEventListener("click", () => openSettings(true));
document.getElementById("settingsClose")?.addEventListener("click", () => openSettings(false));
document.getElementById("accountClose")?.addEventListener("click", () => openAccount(false));
document.getElementById("accountSettingsOpen")?.addEventListener("click", () => {
  if (!currentUser) return;
  document.getElementById("accountDisplayName").value = currentUser.displayName || "";
  document.getElementById("accountEmail").value = currentUser.email || "";
  document.getElementById("accountMessage").textContent = "";
  openUserMenu(false); openAccount(true);
});
document.getElementById("logoutButton")?.addEventListener("click", async () => { if (auth) await signOut(auth); openUserMenu(false); });

const savedUi = localStorage.getItem("alabwa-ui");
if (savedUi === "classic" || savedUi === "portal") document.body.dataset.ui = savedUi;
function updateUiChoices() { document.querySelectorAll("[data-ui-choice]").forEach((choice) => { const selected = choice.dataset.uiChoice === document.body.dataset.ui; choice.classList.toggle("selected", selected); choice.setAttribute("aria-checked", String(selected)); }); }
document.querySelectorAll("[data-ui-choice]").forEach((choice) => choice.addEventListener("click", () => { document.body.dataset.ui = choice.dataset.uiChoice; localStorage.setItem("alabwa-ui", choice.dataset.uiChoice); updateUiChoices(); }));

[modal, settingsModal, accountModal].filter(Boolean).forEach((overlay) => overlay.addEventListener("click", (event) => { if (event.target === overlay) toggleModal(overlay, false); }));
document.addEventListener("click", (event) => { if (userMenu && !userMenu.hidden && !event.target.closest(".header-tools")) openUserMenu(false); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") { open(false); openSettings(false); openAccount(false); openUserMenu(false); } });
if (location.hash === "#settings") openSettings(true);
if (location.hash === "#login") open(true);
updateUiChoices();

document.getElementById("loginForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!configured) return notice("Firebase 설정값을 먼저 입력해주세요.");
  const email = document.getElementById("loginId").value.trim();
  const password = document.getElementById("loginPassword").value;
  try {
    if (signup) {
      const name = document.getElementById("displayName").value.trim();
      if (!name) return notice("이름을 입력해주세요.");
      if (password !== document.getElementById("passwordConfirm").value) return notice("비밀번호가 일치하지 않습니다.");
      const result = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(result.user, { displayName: name });
      renderUser(auth.currentUser);
      notice("회원가입이 완료되었습니다.", true);
    } else { await signInWithEmailAndPassword(auth, email, password); notice("로그인되었습니다.", true); }
    event.target.reset();
    setTimeout(() => { open(false); if (sessionStorage.getItem("alabwa-return") === "community") { sessionStorage.removeItem("alabwa-return"); location.href = "tolk/community.html"; } }, 600);
  } catch (error) {
    const errors = { "auth/email-already-in-use": "이미 가입된 이메일입니다.", "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다.", "auth/invalid-email": "올바른 이메일을 입력해주세요.", "auth/weak-password": "비밀번호는 6자 이상 입력해주세요.", "auth/operation-not-allowed": "Firebase에서 이메일 로그인을 활성화해주세요.", "auth/configuration-not-found": "Firebase Authentication 설정을 먼저 완료해주세요.", "auth/unauthorized-domain": "Netlify 도메인을 Firebase 허용 도메인에 추가해주세요." };
    notice(errors[error.code] || "인증 처리 중 오류가 발생했습니다.");
  }
});

document.getElementById("accountForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser) return;
  const name = document.getElementById("accountDisplayName").value.trim();
  const accountMessage = document.getElementById("accountMessage");
  if (!name) { accountMessage.textContent = "이름을 입력해주세요."; return; }
  try {
    await updateProfile(currentUser, { displayName: name });
    renderUser(auth.currentUser);
    accountMessage.textContent = "저장했습니다."; accountMessage.classList.add("success");
  } catch { accountMessage.textContent = "저장 중 오류가 발생했습니다."; accountMessage.classList.remove("success"); }
});

if (auth) onAuthStateChanged(auth, (user) => { renderUser(user); if (location.hash === "#profile") user ? openUserMenu(true) : open(true); });
