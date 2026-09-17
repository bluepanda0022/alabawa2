import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { addDoc, collection, deleteDoc, doc, getDoc, increment, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, configured, db } from "./firebase.js";

const list = document.getElementById("noticeList");
const editor = document.getElementById("noticeEditor");
const detail = document.getElementById("noticeDetail");
const form = document.getElementById("noticeForm");
const message = document.getElementById("noticeMessage");
const writeButton = document.getElementById("noticeWriteButton");
let currentUser = null;
let isAdmin = false;
let notices = [];
let requestedWriteHandled = false;
let selectedNotice = null;
let editingId = null;

function formatDate(timestamp) {
  if (!timestamp?.toDate) return "방금 전";
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(timestamp.toDate());
}
function toggle(target, opened) { target.classList.toggle("show", opened); target.setAttribute("aria-hidden", String(!opened)); }
function setMessage(text, success = false) { message.textContent = text; message.classList.toggle("success", success); }
function canManage() { return Boolean(isAdmin && currentUser); }

function renderList() {
  if (!notices.length) { list.innerHTML = '<div class="empty-board"><div><strong>등록된 공지사항이 없습니다</strong><p>새 공지가 등록되면 이곳에서 확인할 수 있습니다.</p></div></div>'; return; }
  list.replaceChildren(...notices.map((notice) => {
    const item = document.createElement("article");
    item.className = "notice-item";
    const badge = document.createElement("span"); badge.textContent = "공지";
    const title = document.createElement("strong"); title.textContent = notice.title;
    const date = document.createElement("small"); date.textContent = `${formatDate(notice.createdAt)} · 조회 ${notice.viewCount || 0}`;
    item.append(badge, title, date); item.tabIndex = 0; item.setAttribute("role", "button");
    item.addEventListener("click", () => openDetail(notice));
    item.addEventListener("keydown", (event) => { if (event.key === "Enter") openDetail(notice); });
    return item;
  }));
}

function openDetail(notice) {
  selectedNotice = notice;
  document.getElementById("noticeDetailTitle").textContent = notice.title;
  document.getElementById("noticeDetailMeta").textContent = formatDate(notice.createdAt);
  document.getElementById("noticeDetailMeta").textContent = `${formatDate(notice.createdAt)} · 조회 ${notice.viewCount || 0}`;
  if (currentUser && !sessionStorage.getItem(`alabwa-notice-view-${notice.id}`)) { sessionStorage.setItem(`alabwa-notice-view-${notice.id}`, "1"); updateDoc(doc(db, "notices", notice.id), { viewCount: increment(1) }).catch(() => {}); }
  document.getElementById("noticeDetailBody").textContent = notice.body;
  document.getElementById("noticeEditButton").hidden = !canManage();
  document.getElementById("noticeDeleteButton").hidden = !canManage();
  toggle(detail, true);
}

function openEditor(notice = null) {
  editingId = notice?.id || null;
  document.getElementById("noticeEditorTitle").textContent = editingId ? "공지 수정" : "공지 등록";
  form.querySelector("button[type=submit]").textContent = editingId ? "수정하기" : "등록하기";
  document.getElementById("noticeTitle").value = notice?.title || "";
  document.getElementById("noticeBody").value = notice?.body || "";
  setMessage(""); toggle(editor, true);
  document.getElementById("noticeTitle").focus();
}

async function checkAdmin(user) {
  isAdmin = false;
  if (user && db) {
    try { isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists(); } catch { isAdmin = false; }
  }
    writeButton.hidden = !isAdmin;
    if (isAdmin && location.hash === "#write" && !requestedWriteHandled) {
      requestedWriteHandled = true;
      history.replaceState(null, "", `${location.pathname}${location.search}`);
      openEditor();
    }
  if (selectedNotice) {
    document.getElementById("noticeEditButton").hidden = !isAdmin;
    document.getElementById("noticeDeleteButton").hidden = !isAdmin;
  }
}

writeButton.addEventListener("click", () => openEditor());
document.getElementById("noticeEditorClose").addEventListener("click", () => toggle(editor, false));
document.getElementById("noticeDetailClose").addEventListener("click", () => toggle(detail, false));
editor.addEventListener("click", (event) => { if (event.target === editor) toggle(editor, false); });
detail.addEventListener("click", (event) => { if (event.target === detail) toggle(detail, false); });
document.getElementById("noticeEditButton").addEventListener("click", () => { if (canManage() && selectedNotice) { toggle(detail, false); openEditor(selectedNotice); } });
document.getElementById("noticeDeleteButton").addEventListener("click", async () => {
  if (!canManage() || !selectedNotice || !confirm("이 공지사항을 삭제할까요?")) return;
  try { await deleteDoc(doc(db, "notices", selectedNotice.id)); toggle(detail, false); }
  catch { alert("삭제하지 못했습니다. 관리자 권한과 Firestore 규칙을 확인해주세요."); }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!canManage()) return setMessage("관리자 계정으로만 공지를 등록할 수 있습니다.");
  const submit = form.querySelector("button[type=submit]");
  const title = document.getElementById("noticeTitle").value.trim();
  const body = document.getElementById("noticeBody").value.trim();
  submit.disabled = true; setMessage(editingId ? "수정 중입니다." : "등록 중입니다.");
  try {
    if (editingId) await updateDoc(doc(db, "notices", editingId), { title, body, updatedAt: serverTimestamp() });
    else await addDoc(collection(db, "notices"), { title, body, createdBy: currentUser.uid, viewCount: 0, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    setMessage(editingId ? "수정했습니다." : "등록했습니다.", true);
    setTimeout(() => toggle(editor, false), 350);
  } catch (error) { setMessage(error.code === "permission-denied" ? "Firestore 관리자 규칙을 확인해주세요." : "저장 중 오류가 발생했습니다."); }
  finally { submit.disabled = false; }
});

if (!configured || !db) {
  list.innerHTML = '<div class="empty-board"><div><strong>Firebase 연결이 필요합니다</strong><p>관리자가 Firebase 설정을 완료하면 공지가 표시됩니다.</p></div></div>';
} else {
  onAuthStateChanged(auth, async (user) => { currentUser = user; await checkAdmin(user); });
  onSnapshot(query(collection(db, "notices"), orderBy("createdAt", "desc")), (snapshot) => {
    notices = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    renderList();
    const requestedId = new URLSearchParams(location.search).get("id");
    if (requestedId && !selectedNotice) { const requested = notices.find((item) => item.id === requestedId); if (requested) openDetail(requested); }
  }, () => { list.innerHTML = '<div class="empty-board"><div><strong>공지사항을 불러올 수 없습니다</strong><p>Firestore 보안 규칙을 확인해주세요.</p></div></div>'; });
}
