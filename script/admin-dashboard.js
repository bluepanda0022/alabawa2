import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { collection, doc, getCountFromServer, getDoc, getDocs, limit, orderBy, query } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, configured, db } from "./firebase.js";

const loading = document.getElementById("adminLoading");
const denied = document.getElementById("adminDenied");
const content = document.getElementById("adminContent");
const feedback = document.getElementById("adminFeedback");
let activeUser = null;

function localDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function showState(state, user = null) {
  loading.hidden = state !== "loading";
  denied.hidden = state !== "denied";
  content.hidden = state !== "ready";
  const loginButton = document.getElementById("adminLoginButton");
  if (state === "denied") {
    document.getElementById("adminDeniedTitle").textContent = user ? "관리자 권한이 없습니다" : "관리자 로그인이 필요합니다";
    document.getElementById("adminDeniedMessage").textContent = user ? "현재 계정은 일반 회원입니다. 관리자 계정으로 다시 로그인해주세요." : "관리자 계정으로 로그인한 뒤 이용할 수 있습니다.";
    loginButton.textContent = user ? "프로필 메뉴 열기" : "로그인하기";
  }
}

function formatDate(timestamp) {
  const date = timestamp?.toDate?.();
  if (!date) return "날짜 없음";
  return new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

async function countCollection(name, targetId) {
  try {
    const result = await getCountFromServer(collection(db, name));
    document.getElementById(targetId).textContent = result.data().count.toLocaleString("ko-KR");
  } catch {
    document.getElementById(targetId).textContent = "-";
  }
}

async function recentDocuments(name) {
  try {
    return (await getDocs(query(collection(db, name), orderBy("createdAt", "desc"), limit(5)))).docs;
  } catch {
    const snapshot = await getDocs(collection(db, name));
    return snapshot.docs.sort((a, b) => (b.data().createdAt?.seconds || 0) - (a.data().createdAt?.seconds || 0)).slice(0, 5);
  }
}

function renderRecent(targetId, documents, type) {
  const target = document.getElementById(targetId);
  if (!documents.length) {
    target.innerHTML = `<p class="admin-empty">등록된 ${type === "notice" ? "공지" : "게시글"}이 없습니다.</p>`;
    return;
  }
  target.replaceChildren(...documents.map((snapshot) => {
    const item = snapshot.data();
    const link = document.createElement("a");
    link.href = type === "notice" ? `notice.html?id=${encodeURIComponent(snapshot.id)}` : `tolk/community.html?id=${encodeURIComponent(snapshot.id)}`;
    const copy = document.createElement("span");
    const title = document.createElement("strong"); title.textContent = item.title || "제목 없는 글";
    const meta = document.createElement("small"); meta.textContent = `${formatDate(item.createdAt)} · 조회 ${(item.viewCount || 0).toLocaleString("ko-KR")}`;
    copy.append(title, meta);
    const arrow = document.createElement("b"); arrow.textContent = "→";
    link.append(copy, arrow);
    return link;
  }));
}

async function loadHomeStatus() {
  const [meal, timetables, advertisement] = await Promise.all([
    getDoc(doc(db, "meals", localDate())),
    getDocs(collection(db, "timetables")),
    getDoc(doc(db, "advertisements", "current"))
  ]);
  const mealStatus = document.getElementById("adminMealStatus");
  const timetableStatus = document.getElementById("adminTimetableStatus");
  const advertisementStatus = document.getElementById("adminAdvertisementStatus");
  const timetableCount = timetables.docs.filter((item) => /^g[1-3]-c[1-7]$/.test(item.id)).length;
  mealStatus.textContent = meal.exists() && meal.data().menu ? "등록됨" : "미등록";
  timetableStatus.textContent = timetableCount ? `${timetableCount}/21개 반 등록` : "미등록";
  advertisementStatus.textContent = advertisement.exists() ? "게시 중" : "미게시";
  [mealStatus, timetableStatus, advertisementStatus].forEach((element) => element.classList.toggle("missing", /미등록|미게시/.test(element.textContent)));
  timetableStatus.classList.toggle("missing", timetableCount < 21);
}

async function loadDashboard() {
  feedback.textContent = "운영 정보를 불러오는 중입니다.";
  await Promise.all([
    countCollection("posts", "adminPostCount"),
    countCollection("comments", "adminCommentCount"),
    countCollection("notices", "adminNoticeCount"),
    countCollection("chatRooms", "adminRoomCount"),
    loadHomeStatus(),
    recentDocuments("notices").then((items) => renderRecent("adminRecentNotices", items, "notice")),
    recentDocuments("posts").then((items) => renderRecent("adminRecentPosts", items, "post"))
  ]);
  feedback.textContent = `마지막 확인: ${new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date())}`;
}

document.getElementById("adminLoginButton").addEventListener("click", () => document.getElementById("profileButton")?.click());
document.getElementById("adminRefresh").addEventListener("click", () => loadDashboard().catch(() => { feedback.textContent = "운영 정보를 새로 불러오지 못했습니다."; }));

if (!configured || !auth || !db) {
  showState("denied");
  document.getElementById("adminDeniedTitle").textContent = "Firebase 연결이 필요합니다";
  document.getElementById("adminDeniedMessage").textContent = "Firebase 설정을 확인한 뒤 다시 접속해주세요.";
} else {
  onAuthStateChanged(auth, async (user) => {
    activeUser = user;
    showState("loading");
    if (!user) return showState("denied");
    try {
      const admin = await getDoc(doc(db, "admins", user.uid));
      if (!admin.exists()) return showState("denied", user);
      showState("ready", user);
      document.getElementById("adminWelcome").textContent = `${user.displayName || user.email || "관리자"}님, 사이트 운영 현황입니다.`;
      await loadDashboard().catch(() => { feedback.textContent = "일부 운영 정보를 불러오지 못했습니다. 잠시 후 새로고침해주세요."; });
    } catch {
      showState("denied", activeUser);
      document.getElementById("adminDeniedMessage").textContent = "관리자 권한을 확인하지 못했습니다. Firestore 연결과 규칙을 확인해주세요.";
    }
  });
}
