import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { collection, doc, getDoc, getDocs, query, where } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, configured, db } from "./firebase.js";

const loading = document.getElementById("memberLoading");
const denied = document.getElementById("memberDenied");
const content = document.getElementById("memberContent");
const feedback = document.getElementById("memberFeedback");
const categories = { free: "자유", question: "질문", info: "정보" };

function showState(state) {
  loading.hidden = state !== "loading";
  denied.hidden = state !== "denied";
  content.hidden = state !== "ready";
}

function formatDate(timestamp, fallback = "날짜 없음") {
  const date = timestamp?.toDate?.() || (timestamp ? new Date(timestamp) : null);
  if (!date || Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

function sortedDocuments(snapshot) {
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

function renderPosts(posts) {
  const target = document.getElementById("memberRecentPosts");
  document.getElementById("memberPostCount").textContent = posts.length.toLocaleString("ko-KR");
  if (!posts.length) {
    target.innerHTML = '<p class="admin-empty">아직 작성한 게시글이 없습니다.</p>';
    return;
  }
  target.replaceChildren(...posts.slice(0, 6).map((post) => {
    const link = document.createElement("a");
    link.href = `tolk/community.html?id=${encodeURIComponent(post.id)}`;
    const copy = document.createElement("span");
    const title = document.createElement("strong"); title.textContent = post.title || "제목 없는 글";
    const meta = document.createElement("small"); meta.textContent = `${categories[post.category] || "자유"} · ${formatDate(post.createdAt)} · 조회 ${post.viewCount || 0}${post.isAnonymous ? " · 익명" : ""}`;
    copy.append(title, meta);
    const arrow = document.createElement("b"); arrow.textContent = "→";
    link.append(copy, arrow);
    return link;
  }));
}

function renderComments(comments) {
  const target = document.getElementById("memberRecentComments");
  document.getElementById("memberCommentCount").textContent = comments.length.toLocaleString("ko-KR");
  if (!comments.length) {
    target.innerHTML = '<p class="admin-empty">아직 작성한 댓글이 없습니다.</p>';
    return;
  }
  target.replaceChildren(...comments.slice(0, 6).map((comment) => {
    const link = document.createElement("a");
    link.href = `tolk/community.html?id=${encodeURIComponent(comment.postId || "")}`;
    const copy = document.createElement("span");
    const body = document.createElement("strong"); body.textContent = comment.body || "내용 없는 댓글";
    const meta = document.createElement("small"); meta.textContent = `${formatDate(comment.createdAt)}${comment.isAnonymous ? " · 익명" : ""}`;
    copy.append(body, meta);
    const arrow = document.createElement("b"); arrow.textContent = "→";
    link.append(copy, arrow);
    return link;
  }));
}

async function loadMemberData(user) {
  const [profile, posts, comments, admin] = await Promise.all([
    getDoc(doc(db, "users", user.uid)),
    getDocs(query(collection(db, "posts"), where("authorId", "==", user.uid))),
    getDocs(query(collection(db, "comments"), where("authorId", "==", user.uid))),
    getDoc(doc(db, "admins", user.uid))
  ]);
  const name = user.displayName || "사용자";
  document.getElementById("memberAvatar").textContent = name.trim().slice(0, 1).toUpperCase();
  document.getElementById("memberName").textContent = name;
  document.getElementById("memberEmail").textContent = user.email || "";
  document.getElementById("memberBio").textContent = profile.exists() && profile.data().bio ? profile.data().bio : "자기소개를 작성해보세요.";
  document.getElementById("memberJoinedAt").textContent = formatDate(user.metadata.creationTime, "-");
  document.getElementById("memberAdminLink").hidden = !admin.exists();
  renderPosts(sortedDocuments(posts));
  renderComments(sortedDocuments(comments));
  feedback.textContent = `마지막 확인: ${new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit" }).format(new Date())}`;
}

document.getElementById("memberLoginButton").addEventListener("click", () => document.getElementById("profileButton")?.click());
document.getElementById("memberSettingsButton").addEventListener("click", () => document.getElementById("accountSettingsOpen")?.click());
document.getElementById("memberLogoutButton").addEventListener("click", () => document.getElementById("logoutButton")?.click());

if (!configured || !auth || !db) {
  showState("denied");
} else {
  onAuthStateChanged(auth, async (user) => {
    showState("loading");
    if (!user) return showState("denied");
    showState("ready");
    try {
      await loadMemberData(user);
    } catch {
      feedback.textContent = "내 활동 정보를 불러오지 못했습니다. Firestore 연결을 확인해주세요.";
    }
  });
}
