import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const modal = document.getElementById("loginModal");
const settingsModal = document.getElementById("settingsModal");
const configured = !firebaseConfig.apiKey.startsWith("PASTE_");
const auth = configured ? getAuth(initializeApp(firebaseConfig)) : null;
let signup = false;
const message = document.getElementById("authMessage");

function toggleModal(target, opened) {
  if (!target) return;
  target.classList.toggle("show", opened);
  target.setAttribute("aria-hidden", String(!opened));
}
function open(opened) { toggleModal(modal, opened); }
function openSettings(opened) { toggleModal(settingsModal, opened); }
function notice(text, success = false) {
  if (!message) return;
  message.textContent = text;
  message.classList.toggle("success", success);
}
function setMode() {
  const extras = document.querySelectorAll(".signup-only");
  extras.forEach((item) => item.classList.toggle("visible", signup));
  document.getElementById("loginTitle").textContent = signup ? "회원가입" : "로그인";
  document.getElementById("authSubmit").textContent = signup ? "회원가입" : "로그인";
  document.getElementById("authToggle").textContent = signup ? "로그인으로 돌아가기" : "회원가입";
  notice("");
}

document.getElementById("profileButton")?.addEventListener("click", () => open(true));
document.getElementById("loginClose")?.addEventListener("click", () => open(false));
document.getElementById("authToggle")?.addEventListener("click", () => { signup = !signup; setMode(); });
document.getElementById("searchButton")?.addEventListener("click", () => document.getElementById("searchInput")?.focus());
document.getElementById("settingsOpen")?.addEventListener("click", () => openSettings(true));
document.getElementById("settingsClose")?.addEventListener("click", () => openSettings(false));

const savedUi = localStorage.getItem("alabwa-ui");
if (savedUi === "classic" || savedUi === "portal") document.body.dataset.ui = savedUi;

function updateUiChoices() {
  document.querySelectorAll("[data-ui-choice]").forEach((choice) => {
    const selected = choice.dataset.uiChoice === document.body.dataset.ui;
    choice.classList.toggle("selected", selected);
    choice.setAttribute("aria-checked", String(selected));
  });
}

document.querySelectorAll("[data-ui-choice]").forEach((choice) => {
  choice.addEventListener("click", () => {
    const selectedUi = choice.dataset.uiChoice;
    document.body.dataset.ui = selectedUi;
    localStorage.setItem("alabwa-ui", selectedUi);
    updateUiChoices();
  });
});

[modal, settingsModal].filter(Boolean).forEach((overlay) => {
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) toggleModal(overlay, false);
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  open(false);
  openSettings(false);
});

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
      notice("회원가입이 완료되었습니다.", true);
    } else { await signInWithEmailAndPassword(auth, email, password); notice("로그인되었습니다.", true); }
    event.target.reset(); setTimeout(() => open(false), 600);
  } catch (error) {
    const errors = { "auth/email-already-in-use": "이미 가입된 이메일입니다.", "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다.", "auth/invalid-email": "올바른 이메일을 입력해주세요.", "auth/weak-password": "비밀번호는 6자 이상 입력해주세요." };
    notice(errors[error.code] || "인증 처리 중 오류가 발생했습니다.");
  }
});
