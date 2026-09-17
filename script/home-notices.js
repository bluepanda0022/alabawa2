import { collection, limit, onSnapshot, orderBy, query } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { configured, db } from "./firebase.js";

const preview = document.getElementById("noticePreview");

function formatDate(timestamp) {
  if (!timestamp?.toDate) return "방금 등록됨";
  return new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric" }).format(timestamp.toDate());
}

function render(items) {
  if (!preview) return;
  if (!items.length) {
    preview.innerHTML = "<p>등록된 학교 공지가 없습니다.</p><small>새 공지는 이곳에 표시됩니다.</small>";
    return;
  }
  preview.replaceChildren(...items.map((item) => {
    const link = document.createElement("a");
    link.href = `notice.html?id=${encodeURIComponent(item.id)}`;
    link.className = "notice-preview-item";
    const title = document.createElement("strong");
    title.textContent = item.title;
    const date = document.createElement("small");
    date.textContent = formatDate(item.createdAt);
    link.append(title, date);
    return link;
  }));
}

if (!configured || !db) {
  render([]);
} else {
  onSnapshot(query(collection(db, "notices"), orderBy("createdAt", "desc"), limit(3)), (snapshot) => {
    render(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  }, () => { if (preview) preview.innerHTML = "<p>공지사항을 불러올 수 없습니다.</p><small>잠시 후 다시 시도해주세요.</small>"; });
}

function showState(state) {
  if (!preview) return;
  if (state === "loading") {
    preview.innerHTML = "<p>공지사항을 불러오는 중입니다...</p>";
  } else if (state === "error") {
    preview.innerHTML = "<p>공지사항을 불러올 수 없습니다.</p><small>잠시 후 다시 시도해주세요.</small>";
  }
}