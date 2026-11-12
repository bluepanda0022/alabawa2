import { departmentData } from "./departments-data.js";

const universityLife = {
  "서울대학교": { shortName: "서울대", meal: "4,000~6,000원", dormitory: "0" },
  "고려대학교": { shortName: "고려대", meal: "6,000원", dormitory: "0" },
  "연세대학교": { shortName: "연세대", meal: "2,500~5,000원", dormitory: "0" },
  "서강대학교": { shortName: "서강대", meal: "4,000~7,000원", dormitory: "0" },
  "성균관대학교": { shortName: "성균관대", meal: "4,000~6,000원", dormitory: "0" },
  "한양대학교": { shortName: "한양대", meal: "4,800원", dormitory: "0" },
  "중앙대학교": { shortName: "중앙대", meal: "5,500원", dormitory: "0" },
  "경희대학교": { shortName: "경희대", meal: "5,000~6,500원", dormitory: "0" },
  "한국외국어대학교": { shortName: "한국외대", meal: "3,500~5,500원", dormitory: "0" },
  "건국대학교": { shortName: "건국대", meal: "5,000~6,000원", dormitory: "0" },
  "홍익대학교": { shortName: "홍익대", meal: "4,500~6,000원", dormitory: "0" },
  "국민대학교": { shortName: "국민대", meal: "4,000~6,000원", dormitory: "0" },
  "세종대학교": { shortName: "세종대", meal: "5,000~6,000원", dormitory: "0" }
};

const universityWebsites = {
  "서울대학교": "https://www.snu.ac.kr/",
  "고려대학교": "https://www.korea.ac.kr/ko/index.do",
  "연세대학교": "https://www.yonsei.ac.kr/",
  "서강대학교": "https://www.sogang.ac.kr/",
  "성균관대학교": "https://www.skku.edu/",
  "한양대학교": "https://www.hanyang.ac.kr/",
  "중앙대학교": "https://www.cau.ac.kr/index.do",
  "경희대학교": "https://www.khu.ac.kr/",
  "한국외국어대학교": "https://www.hufs.ac.kr/hufs/index.do",
  "건국대학교": "https://www.konkuk.ac.kr/",
  "홍익대학교": "https://www.hongik.ac.kr/kr/main.do",
  "국민대학교": "https://www.kookmin.ac.kr/user/index.do",
  "세종대학교": "https://www.sejong.ac.kr/kor/index.do"
};

const universities = Object.keys(universityLife);
const rows = departmentData.flatMap(({ university, departments }) => departments.map(([campus, college, type, department, major]) => ({ university, campus, college, type, department, major })));
const pageSize = 48;
const topicKeywords = ["컴퓨터", "경영", "경제", "심리", "미디어", "디자인", "교육", "의학"];
let visibleCount = pageSize;
let selectedDepartment = null;

const lifeGrid = document.getElementById("universityLifeGrid");
const form = document.getElementById("departmentSearchForm");
const keyword = document.getElementById("departmentKeyword");
const universityFilter = document.getElementById("universityFilter");
const collegeFilter = document.getElementById("collegeFilter");
const resultCount = document.getElementById("departmentResultCount");
const results = document.getElementById("departmentResults");
const activeSchool = document.getElementById("departmentActiveSchool");
const moreButton = document.getElementById("departmentMore");
const detail = document.getElementById("departmentDetail");
const incompleteNotice = document.getElementById("departmentIncompleteNotice");
const incompleteCheckbox = document.getElementById("departmentIncompleteCheckbox");
const incompleteNoticeStorageKey = "departmentIncompleteNoticeDismissedUntil";

function nextLocalMidnight() {
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime();
}

function noticeDismissedToday() {
  try {
    const dismissedUntil = Number(localStorage.getItem(incompleteNoticeStorageKey));
    if (Number.isFinite(dismissedUntil) && dismissedUntil > Date.now()) return true;
    localStorage.removeItem(incompleteNoticeStorageKey);
    localStorage.removeItem("departmentIncompleteNoticeDismissed");
  } catch {}
  return false;
}

function saveNoticePreference() {
  try {
    if (incompleteCheckbox.checked) localStorage.setItem(incompleteNoticeStorageKey, String(nextLocalMidnight()));
    else localStorage.removeItem(incompleteNoticeStorageKey);
  } catch {}
}

function closeIncompleteNotice() {
  saveNoticePreference();
  incompleteNotice.close();
}

document.getElementById("departmentIncompleteClose").addEventListener("click", closeIncompleteNotice);
document.getElementById("departmentIncompleteConfirm").addEventListener("click", closeIncompleteNotice);
incompleteNotice.addEventListener("close", saveNoticePreference);
if (!noticeDismissedToday()) incompleteNotice.showModal();
const universityWebsiteLink = document.createElement("a");
universityWebsiteLink.className = "department-official-link";
universityWebsiteLink.target = "_blank";
universityWebsiteLink.rel = "noopener noreferrer";
universityWebsiteLink.textContent = "대학 공식 홈페이지 ↗";
document.querySelector(".department-detail-actions").append(universityWebsiteLink);

function normalize(value) {
  return String(value || "").normalize("NFKC").toLocaleLowerCase("ko-KR").replace(/\s+/g, " ").trim();
}

function option(value, label = value) {
  const element = document.createElement("option");
  element.value = value;
  element.textContent = label;
  return element;
}

function createLifeCard(university) {
  const info = universityLife[university];
  const button = document.createElement("button");
  button.type = "button";
  button.className = "university-life-card";
  button.dataset.university = university;
  button.setAttribute("aria-pressed", "false");

  const heading = document.createElement("span");
  heading.className = "university-card-heading";
  const title = document.createElement("strong");
  title.textContent = info.shortName;
  const count = document.createElement("small");
  count.textContent = `${rows.filter((row) => row.university === university).length}개 학과 정보`;
  heading.append(title, count);

  const details = document.createElement("dl");
  [["아침밥", "1,000원의 아침밥"], ["학식", info.meal], ["기숙사", info.dormitory]].forEach(([term, description]) => {
    const group = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = term;
    dd.textContent = description;
    group.append(dt, dd);
    details.append(group);
  });
  button.append(heading, details);
  button.addEventListener("click", () => {
    universityFilter.value = universityFilter.value === university ? "" : university;
    refreshColleges();
    visibleCount = pageSize;
    render();
    document.querySelector(".department-browser").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  return button;
}

function refreshColleges() {
  const previous = collegeFilter.value;
  const source = universityFilter.value ? rows.filter((row) => row.university === universityFilter.value) : rows;
  const colleges = [...new Set(source.map((row) => row.college).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko"));
  collegeFilter.replaceChildren(option("", "전체 단과대학"), ...colleges.map((college) => option(college)));
  collegeFilter.value = colleges.includes(previous) ? previous : "";
}

function currentRows() {
  const words = normalize(keyword.value).split(" ").filter(Boolean);
  return rows.filter((row) => {
    if (universityFilter.value && row.university !== universityFilter.value) return false;
    if (collegeFilter.value && row.college !== collegeFilter.value) return false;
    if (!words.length) return true;
    const searchable = normalize(`${row.university} ${universityLife[row.university]?.shortName || ""} ${row.campus} ${row.college} ${row.type} ${row.department} ${row.major}`);
    return words.every((word) => searchable.includes(word));
  });
}

function createDepartmentCard(row) {
  const article = document.createElement("article");
  article.className = "department-result-card";
  const meta = document.createElement("div");
  const university = document.createElement("span");
  university.textContent = row.university;
  const campus = document.createElement("small");
  campus.textContent = row.campus;
  meta.append(university, campus);
  const title = document.createElement("h3");
  const officialLink = document.createElement("a");
  officialLink.href = universityWebsites[row.university];
  officialLink.target = "_blank";
  officialLink.rel = "noopener noreferrer";
  officialLink.textContent = row.department;
  officialLink.setAttribute("aria-label", `${row.department} — ${row.university} 공식 홈페이지 열기 (새 창)`);
  title.append(officialLink);
  const college = document.createElement("p");
  college.textContent = `${row.college} · ${row.type}`;
  article.append(meta, title, college);
  if (row.major) {
    const major = document.createElement("strong");
    major.textContent = `전공 · ${row.major}`;
    article.append(major);
  }
  const openButton = document.createElement("button");
  openButton.type = "button";
  openButton.className = "department-detail-open";
  openButton.textContent = "학과 자세히 보기";
  openButton.addEventListener("click", () => openDepartment(row));
  article.append(openButton);
  return article;
}

function openDepartment(row) {
  selectedDepartment = row;
  universityWebsiteLink.href = universityWebsites[row.university];
  universityWebsiteLink.setAttribute("aria-label", `${row.university} 공식 홈페이지 열기 (새 창)`);
  document.getElementById("departmentDetailTitle").textContent = row.department;
  document.getElementById("departmentDetailUniversity").textContent = `${row.university} · ${row.campus}`;
  const info = document.getElementById("departmentDetailInfo");
  info.replaceChildren(...[["단과대학", row.college], ["구분", row.type], ["세부 전공", row.major || "별도 전공 표기 없음"]].map(([term, value]) => {
    const group = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = term;
    dd.textContent = value;
    group.append(dt, dd);
    return group;
  }));
  detail.showModal();
}

function syncUrl() {
  const url = new URL(location.href);
  [["q", keyword.value.trim()], ["university", universityFilter.value], ["college", collegeFilter.value]].forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  });
  history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

function renderActiveSchool() {
  const university = universityFilter.value;
  activeSchool.hidden = !university;
  if (!university) return activeSchool.replaceChildren();
  const info = universityLife[university];
  const title = document.createElement("strong");
  title.textContent = university;
  const copy = document.createElement("span");
  copy.textContent = `1,000원의 아침밥 · 학식 ${info.meal} · 기숙사 ${info.dormitory}`;
  activeSchool.replaceChildren(title, copy);
}

function render() {
  const filtered = currentRows();
  syncUrl();
  resultCount.textContent = `총 ${filtered.length.toLocaleString("ko-KR")}건`;
  renderActiveSchool();
  document.querySelectorAll(".university-life-card").forEach((card) => {
    const selected = card.dataset.university === universityFilter.value;
    card.classList.toggle("selected", selected);
    card.setAttribute("aria-pressed", String(selected));
  });
  results.replaceChildren();
  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "department-empty";
    const title = document.createElement("strong");
    title.textContent = "검색 결과가 없습니다.";
    const copy = document.createElement("p");
    copy.textContent = "검색어 또는 선택한 조건을 바꿔보세요.";
    empty.append(title, copy);
    results.append(empty);
  } else {
    results.append(...filtered.slice(0, visibleCount).map(createDepartmentCard));
  }
  moreButton.hidden = filtered.length <= visibleCount;
  if (!moreButton.hidden) moreButton.textContent = `학과 더 보기 (${Math.min(pageSize, filtered.length - visibleCount)}건)`;
}

lifeGrid.append(...universities.map(createLifeCard));
universityFilter.append(...universities.map((university) => option(university, universityLife[university].shortName)));
document.getElementById("universityCount").textContent = universities.length.toLocaleString("ko-KR");
document.getElementById("departmentCount").textContent = rows.length.toLocaleString("ko-KR");
document.getElementById("collegeCount").textContent = new Set(rows.map((row) => `${row.university}:${row.college}`).filter((value) => !value.endsWith(":"))).size.toLocaleString("ko-KR");
document.getElementById("departmentTopicList").append(...topicKeywords.map((topic) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = topic;
  button.addEventListener("click", () => {
    keyword.value = topic;
    visibleCount = pageSize;
    render();
  });
  return button;
}));

const initialParams = new URLSearchParams(location.search);
keyword.value = initialParams.get("q") || "";
const requestedUniversity = initialParams.get("university") || "";
if (universities.includes(requestedUniversity)) universityFilter.value = requestedUniversity;
refreshColleges();
const requestedCollege = initialParams.get("college") || "";
if ([...collegeFilter.options].some((item) => item.value === requestedCollege)) collegeFilter.value = requestedCollege;
render();

form.addEventListener("submit", (event) => { event.preventDefault(); visibleCount = pageSize; render(); });
keyword.addEventListener("input", () => { visibleCount = pageSize; render(); });
universityFilter.addEventListener("change", () => { refreshColleges(); visibleCount = pageSize; render(); });
collegeFilter.addEventListener("change", () => { visibleCount = pageSize; render(); });
document.getElementById("departmentReset").addEventListener("click", () => {
  form.reset();
  refreshColleges();
  visibleCount = pageSize;
  render();
  keyword.focus();
});
moreButton.addEventListener("click", () => { visibleCount += pageSize; render(); });
document.getElementById("departmentDetailClose").addEventListener("click", () => detail.close());
detail.addEventListener("click", (event) => {
  const bounds = detail.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) detail.close();
});
document.getElementById("compareDepartment").addEventListener("click", () => {
  if (!selectedDepartment) return;
  keyword.value = selectedDepartment.department;
  universityFilter.value = "";
  refreshColleges();
  visibleCount = pageSize;
  detail.close();
  render();
  document.querySelector(".department-browser").scrollIntoView({ behavior: "smooth", block: "start" });
});
document.getElementById("viewUniversityLife").addEventListener("click", () => {
  if (!selectedDepartment) return;
  universityFilter.value = selectedDepartment.university;
  refreshColleges();
  visibleCount = pageSize;
  detail.close();
  render();
  document.getElementById("universityLifeSection").scrollIntoView({ behavior: "smooth", block: "start" });
});
