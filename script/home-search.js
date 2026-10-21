import { collection, getDocs, limit, orderBy, query } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { configured, db } from "./firebase.js";
import { departmentData } from "./departments-data.js";

const input = document.getElementById("searchInput");
const button = document.getElementById("searchButton");
const panel = document.getElementById("searchResults");
const list = document.getElementById("searchResultsList");
const title = document.getElementById("searchResultsTitle");
let cachedDocuments = null;

const serviceItems = [
  { type: "메뉴", title: "홈", description: "학교 공지, 급식 식단과 시간표를 확인합니다.", href: "index.html", keywords: "홈 메인 학교 급식 식단 시간표" },
  { type: "메뉴", title: "대학·학과 검색", description: "13개 대학의 학과와 아침밥, 학식, 기숙사 정보를 확인합니다.", href: "departments.html", keywords: "학과 대학 전공 입시 입결 아침밥 학식 기숙사" },
  { type: "메뉴", title: "커뮤니티", description: "학교 생활과 진학 이야기를 나눕니다.", href: "tolk/community.html", keywords: "커뮤니티 게시판 글쓰기 학교 이야기" },
  { type: "메뉴", title: "공지사항", description: "학교와 서비스의 주요 공지를 확인합니다.", href: "notice.html", keywords: "공지 공지사항 학교 알림" },
  { type: "메뉴", title: "익명 채팅", description: "회원들이 만든 방에서 익명으로 대화합니다.", href: "chat.html", keywords: "익명 채팅 대화 채팅방" }
];
const departmentItems = departmentData.flatMap(({ university, departments }) => departments.map(([campus, college, type, department, major]) => ({
  type: "학과",
  title: department,
  description: `${university} · ${college}${major ? ` · ${major}` : ""}`,
  href: `departments.html?university=${encodeURIComponent(university)}&q=${encodeURIComponent(department)}`,
  keywords: `${university} ${campus} ${college} ${type} ${major}`
})));

function normalize(value) {
  return String(value || "").normalize("NFKC").toLocaleLowerCase("ko-KR").replace(/\s+/g, " ").trim();
}

function formatDate(timestamp) {
  const date = timestamp?.toDate?.();
  if (!date) return "";
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

async function loadDocuments() {
  if (cachedDocuments) return cachedDocuments;
  if (!configured || !db) return [];
  const [noticeSnapshot, postSnapshot] = await Promise.all([
    getDocs(query(collection(db, "notices"), orderBy("createdAt", "desc"), limit(200))),
    getDocs(query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(200)))
  ]);
  cachedDocuments = [
    ...noticeSnapshot.docs.map((item) => {
      const data = item.data();
      return { type: "공지", title: data.title || "제목 없는 공지", description: data.body || "", href: `notice.html?id=${encodeURIComponent(item.id)}`, createdAt: data.createdAt };
    }),
    ...postSnapshot.docs.map((item) => {
      const data = item.data();
      return { type: "게시글", title: data.title || "제목 없는 글", description: data.body || "", href: `tolk/community.html?id=${encodeURIComponent(item.id)}`, createdAt: data.createdAt };
    })
  ];
  return cachedDocuments;
}

function matches(item, words) {
  const searchable = normalize(`${item.title} ${item.description} ${item.keywords || ""} ${item.type}`);
  return words.every((word) => searchable.includes(word));
}

function renderResults(keyword, results, loadFailed = false) {
  panel.hidden = false;
  title.textContent = `“${keyword}” 검색 결과 ${results.length}건`;
  list.replaceChildren();
  if (!results.length) {
    const empty = document.createElement("div");
    empty.className = "search-empty";
    const strong = document.createElement("strong"); strong.textContent = "검색 결과가 없습니다.";
    const message = document.createElement("p"); message.textContent = loadFailed ? "콘텐츠 연결 상태를 확인한 뒤 다시 검색해주세요." : "검색어를 바꾸거나 더 짧게 입력해보세요.";
    empty.append(strong, message); list.append(empty);
    return;
  }
  results.slice(0, 15).forEach((result) => {
    const link = document.createElement("a"); link.href = result.href;
    const badge = document.createElement("span"); badge.textContent = result.type;
    const copy = document.createElement("div");
    const heading = document.createElement("strong"); heading.textContent = result.title;
    const description = document.createElement("p"); description.textContent = result.description || "바로가기";
    const date = document.createElement("small"); date.textContent = formatDate(result.createdAt);
    copy.append(heading, description);
    if (date.textContent) copy.append(date);
    const arrow = document.createElement("b"); arrow.textContent = "→";
    link.append(badge, copy, arrow); list.append(link);
  });
}

async function search() {
  const keyword = input.value.trim();
  if (!keyword) {
    input.focus();
    panel.hidden = true;
    return;
  }
  const words = normalize(keyword).split(" ").filter(Boolean);
  button.disabled = true;
  button.textContent = "검색 중";
  panel.hidden = false;
  title.textContent = "검색 중입니다";
  list.innerHTML = '<p class="search-loading">학과, 공지사항과 게시글을 확인하고 있습니다.</p>';
  let documents = [];
  let loadFailed = false;
  try { documents = await loadDocuments(); }
  catch { loadFailed = true; cachedDocuments = null; }
  const results = [...serviceItems, ...departmentItems, ...documents]
    .filter((item) => matches(item, words))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  renderResults(keyword, results, loadFailed);
  button.disabled = false;
  button.textContent = "검색";
}

button.addEventListener("click", search);
input.addEventListener("keydown", (event) => {
  if (event.key === "Enter") { event.preventDefault(); search(); }
  if (event.key === "Escape") panel.hidden = true;
});
document.getElementById("searchResultsClose").addEventListener("click", () => { panel.hidden = true; input.focus(); });
