import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, configured, db } from "./firebase.js";

const mealPreview = document.getElementById("mealPreview");
const timetablePreview = document.getElementById("timetablePreview");
const mealButton = document.getElementById("mealManageButton");
const timetableButton = document.getElementById("timetableManageButton");
const modal = document.getElementById("schoolDataModal");
const form = document.getElementById("schoolDataForm");
const dateField = document.getElementById("schoolDataDateField");
const dateInput = document.getElementById("schoolDataDate");
const contentInput = document.getElementById("schoolDataContent");
const message = document.getElementById("schoolDataMessage");
const advertisementPreview = document.getElementById("advertisementPreview");
const advertisementButton = document.getElementById("advertisementManageButton");
const advertisementModal = document.getElementById("advertisementModal");
const advertisementForm = document.getElementById("advertisementForm");
let isAdmin = false;
let mode = "meal";
let timetableSchedule = {};
let currentAdvertisement = null;
let requestedAdminActionHandled = false;
let unsubscribeTimetable = null;
let timetableRequestId = 0;
const timetableGridField = document.getElementById("timetableGridField");
const timetableGridEditor = document.getElementById("timetableGridEditor");
const timetableViewGrade = document.getElementById("timetableViewGrade");
const timetableViewClass = document.getElementById("timetableViewClass");
const timetableAdminGrade = document.getElementById("timetableAdminGrade");
const timetableAdminClass = document.getElementById("timetableAdminClass");
const days = ["월", "화", "수", "목", "금"];
const periods = [1, 2, 3, 4, 5, 6, 7];

function validClassNumber(value) {
  const number = Number.parseInt(value, 10);
  return Number.isInteger(number) && number >= 1 && number <= 7 ? number : 1;
}
function timetableId(grade, classNumber) { return `g${grade}-c${classNumber}`; }
function selectedViewerClass() { return { grade: Number(timetableViewGrade.value), classNumber: validClassNumber(timetableViewClass.value) }; }
function selectedAdminClass() { return { grade: Number(timetableAdminGrade.value), classNumber: validClassNumber(timetableAdminClass.value) }; }
function restoreSelectedClass() {
  const matched = (localStorage.getItem("alabwa-school-class") || "").match(/^(1|2|3)-([1-7])$/);
  const grade = matched ? Number(matched[1]) : 1;
  const classNumber = matched ? validClassNumber(matched[2]) : 1;
  timetableViewGrade.value = String(grade);
  timetableViewClass.value = String(classNumber);
}

function localDate() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}
function apiDate(value = localDate()) { return value.replaceAll("-", ""); }
function toggle(opened) { modal.classList.toggle("show", opened); modal.setAttribute("aria-hidden", String(!opened)); }
function setMessage(text, success = false) { message.textContent = text; message.classList.toggle("success", success); }
function renderText(target, text, empty, hint, emptyHint = "관리자가 등록하면 이곳에 표시됩니다.") {
  target.replaceChildren();
  const body = document.createElement("p"); body.textContent = text || empty;
  const small = document.createElement("small"); small.textContent = text ? hint : emptyHint;
  target.append(body);
  if (small.textContent) target.append(small);
}
function httpsUrl(value) {
  if (!value) return "";
  const url = new URL(value);
  if (url.protocol !== "https:") throw new Error("HTTPS 주소만 사용할 수 있습니다.");
  return url.href;
}
function renderAdvertisement(data) {
  currentAdvertisement = data;
  advertisementPreview.replaceChildren();
  if (!data) {
    const label = document.createElement("b"); label.textContent = "ADVERTISEMENT";
    const title = document.createElement("span"); title.textContent = "등록된 광고가 없습니다.";
    const description = document.createElement("small"); description.textContent = "관리자가 광고를 등록하면 이곳에 표시됩니다.";
    advertisementPreview.append(label, title, description);
    return;
  }
  let linkUrl = ""; let imageUrl = "";
  try { linkUrl = httpsUrl(data.linkUrl || ""); } catch {}
  try { imageUrl = httpsUrl(data.imageUrl || ""); } catch {}
  const content = linkUrl ? document.createElement("a") : document.createElement("div");
  content.className = "advertisement-content";
  if (linkUrl) { content.href = linkUrl; content.target = "_blank"; content.rel = "noopener sponsored"; }
  if (imageUrl) { const image = document.createElement("img"); image.src = imageUrl; image.alt = ""; image.loading = "lazy"; content.append(image); }
  const copy = document.createElement("div");
  const label = document.createElement("b"); label.textContent = "ADVERTISEMENT";
  const title = document.createElement("span"); title.textContent = data.title || "광고";
  const description = document.createElement("small"); description.textContent = data.description || "";
  copy.append(label, title, description); content.append(copy); advertisementPreview.append(content);
}
function renderMeals(meals) {
  mealPreview.replaceChildren();
  meals.forEach((meal) => {
    const section = document.createElement("section"); section.className = "meal-service";
    const heading = document.createElement("strong"); heading.textContent = meal.type || "급식";
    const menu = document.createElement("p"); menu.textContent = meal.menu || "메뉴 정보가 없습니다.";
    const calories = document.createElement("small"); calories.textContent = meal.calories || "NEIS 교육청 제공";
    section.append(heading, menu, calories); mealPreview.append(section);
  });
  const source = document.createElement("small"); source.className = "school-data-source"; source.textContent = "NEIS 교육청 API 제공"; mealPreview.append(source);
}
function subscribeManualMeal() {
  if (!db) return renderText(mealPreview, "", "오늘의 급식 정보가 없습니다.", "");
  onSnapshot(
    doc(db, "meals", localDate()),
    (snapshot) => renderText(mealPreview, snapshot.exists() ? snapshot.data().menu : "", "오늘의 급식 정보가 없습니다.", "학교 직접 등록"),
    () => renderText(mealPreview, "", "급식 정보를 불러오지 못했습니다.", "")
  );
}
async function loadMeal() {
  renderText(mealPreview, "", "오늘의 급식 정보를 불러오는 중입니다.", "", "NEIS 교육청 API 확인 중");
  try {
    const result = await fetch(`/.netlify/functions/neis?type=meal&date=${apiDate()}`, { headers: { Accept: "application/json" } });
    if (!result.ok) throw new Error("NEIS meal request failed");
    const data = await result.json();
    if (Array.isArray(data.meals) && data.meals.length) return renderMeals(data.meals);
  } catch {}
  subscribeManualMeal();
}
function renderTimetable(data) {
  const selected = selectedViewerClass();
  const schedule = data?.schedule;
  if (!schedule || !Object.keys(schedule).length) {
    renderText(timetablePreview, "", `${selected.grade}학년 ${selected.classNumber}반 시간표가 아직 등록되지 않았습니다.`, "");
    return;
  }
  const table = document.createElement("table"); table.className = "timetable-table";
  const caption = document.createElement("caption"); caption.textContent = `${selected.grade}학년 ${selected.classNumber}반 · ${data?.source === "NEIS" ? "NEIS 교육청 제공" : "학교 직접 등록"}`; table.append(caption);
  const header = document.createElement("tr");
  ["교시", ...days].forEach((day) => { const cell = document.createElement("th"); cell.textContent = day; header.append(cell); });
  table.append(header);
  periods.forEach((period) => {
    const row = document.createElement("tr"); const number = document.createElement("th"); number.textContent = String(period); row.append(number);
    days.forEach((day) => { const cell = document.createElement("td"); cell.textContent = schedule?.[day]?.[period] || "-"; row.append(cell); });
    table.append(row);
  });
  timetablePreview.replaceChildren(table);
}
function renderTimetableEditor() {
  const table = document.createElement("table");
  const header = document.createElement("tr"); ["교시", ...days].forEach((day) => { const cell = document.createElement("th"); cell.textContent = day; header.append(cell); }); table.append(header);
  periods.forEach((period) => {
    const row = document.createElement("tr"); const number = document.createElement("th"); number.textContent = `${period}`; row.append(number);
    days.forEach((day) => {
      const cell = document.createElement("td"); const input = document.createElement("input");
      input.type = "text"; input.maxLength = 20; input.placeholder = "입력"; input.dataset.day = day; input.dataset.period = String(period);
      input.value = timetableSchedule?.[day]?.[period] || ""; input.setAttribute("aria-label", `${day}요일 ${period}교시`);
      cell.append(input); row.append(cell);
    });
    table.append(row);
  });
  timetableGridEditor.replaceChildren(table);
}
function collectTimetable() {
  const schedule = {};
  timetableGridEditor.querySelectorAll("input[data-day]").forEach((input) => {
    const value = input.value.trim();
    if (!value) return;
    if (!schedule[input.dataset.day]) schedule[input.dataset.day] = {};
    schedule[input.dataset.day][input.dataset.period] = value;
  });
  return schedule;
}
async function loadExistingContent() {
  if (!db || !isAdmin) return;
  try {
    const requestedMode = mode;
    const adminClass = selectedAdminClass();
    const requestedTimetableId = timetableId(adminClass.grade, adminClass.classNumber);
    const reference = requestedMode === "meal" ? doc(db, "meals", dateInput.value) : doc(db, "timetables", requestedTimetableId);
    const snapshot = await getDoc(reference);
    if (requestedMode !== mode) return;
    if (requestedMode === "timetable") {
      const current = selectedAdminClass();
      if (timetableId(current.grade, current.classNumber) !== requestedTimetableId) return;
    }
    if (requestedMode === "meal") contentInput.value = snapshot.exists() ? snapshot.data().menu || "" : "";
    else { timetableSchedule = snapshot.exists() ? snapshot.data().schedule || {} : {}; renderTimetableEditor(); }
  } catch { if (mode === "meal") contentInput.value = ""; else { timetableSchedule = {}; renderTimetableEditor(); } }
}
function openEditor(nextMode) {
  if (!isAdmin) return;
  mode = nextMode;
  const meal = mode === "meal";
  document.getElementById("schoolDataTitle").textContent = meal ? "급식 식단 등록" : "시간표 등록";
  document.getElementById("schoolDataDescription").textContent = meal ? "날짜별로 식단을 직접 등록합니다." : "학년과 반을 선택해 시간표를 따로 등록합니다.";
  document.getElementById("schoolDataContentLabel").firstChild.textContent = "식단 내용";
  contentInput.placeholder = "예: 현미밥\n된장국\n닭갈비";
  dateField.hidden = !meal;
  dateInput.required = meal;
  document.getElementById("schoolDataContentLabel").hidden = !meal;
  contentInput.required = meal;
  timetableGridField.hidden = meal;
  dateInput.value = localDate();
  contentInput.value = "";
  if (!meal) {
    const viewerClass = selectedViewerClass();
    timetableAdminGrade.value = String(viewerClass.grade);
    timetableAdminClass.value = String(viewerClass.classNumber);
    timetableSchedule = {}; renderTimetableEditor();
  }
  setMessage(""); toggle(true); (meal ? contentInput : timetableGridEditor.querySelector("input"))?.focus();
  loadExistingContent();
}

mealButton.addEventListener("click", () => openEditor("meal"));
timetableButton.addEventListener("click", () => openEditor("timetable"));
document.getElementById("schoolDataClose").addEventListener("click", () => toggle(false));
modal.addEventListener("click", (event) => { if (event.target === modal) toggle(false); });
dateInput.addEventListener("change", () => { if (mode === "meal") loadExistingContent(); });
timetableAdminGrade.addEventListener("change", () => { if (mode === "timetable") loadExistingContent(); });
timetableAdminClass.addEventListener("change", () => {
  if (mode === "timetable") loadExistingContent();
});

async function subscribeSelectedTimetable() {
  const selected = selectedViewerClass();
  const requestId = ++timetableRequestId;
  timetableViewClass.value = String(selected.classNumber);
  localStorage.setItem("alabwa-school-class", `${selected.grade}-${selected.classNumber}`);
  if (unsubscribeTimetable) { unsubscribeTimetable(); unsubscribeTimetable = null; }
  renderText(timetablePreview, "", `${selected.grade}학년 ${selected.classNumber}반 시간표를 불러오는 중입니다.`, "", "NEIS 교육청 API 확인 중");
  try {
    const params = new URLSearchParams({ type: "timetable", date: apiDate(), grade: String(selected.grade), classNumber: String(selected.classNumber) });
    const result = await fetch(`/.netlify/functions/neis?${params}`, { headers: { Accept: "application/json" } });
    if (!result.ok) throw new Error("NEIS timetable request failed");
    const data = await result.json();
    if (requestId !== timetableRequestId) return;
    if (data.schedule && Object.keys(data.schedule).length) return renderTimetable(data);
  } catch {}
  if (requestId !== timetableRequestId) return;
  if (!db) return renderTimetable(null);
  unsubscribeTimetable = onSnapshot(
    doc(db, "timetables", timetableId(selected.grade, selected.classNumber)),
    (snapshot) => renderTimetable(snapshot.exists() ? snapshot.data() : null),
    () => renderText(timetablePreview, "", "시간표를 불러오지 못했습니다.", "")
  );
}
timetableViewGrade.addEventListener("change", subscribeSelectedTimetable);
timetableViewClass.addEventListener("change", subscribeSelectedTimetable);

advertisementButton.addEventListener("click", () => {
  if (!isAdmin) return;
  document.getElementById("advertisementTitle").value = currentAdvertisement?.title || "";
  document.getElementById("advertisementDescription").value = currentAdvertisement?.description || "";
  document.getElementById("advertisementImage").value = currentAdvertisement?.imageUrl || "";
  document.getElementById("advertisementLink").value = currentAdvertisement?.linkUrl || "";
  document.getElementById("advertisementMessage").textContent = "";
  document.getElementById("advertisementRemove").hidden = !currentAdvertisement;
  advertisementModal.classList.add("show"); advertisementModal.setAttribute("aria-hidden", "false");
});
document.getElementById("advertisementClose").addEventListener("click", () => { advertisementModal.classList.remove("show"); advertisementModal.setAttribute("aria-hidden", "true"); });
advertisementModal.addEventListener("click", (event) => { if (event.target === advertisementModal) { advertisementModal.classList.remove("show"); advertisementModal.setAttribute("aria-hidden", "true"); } });
advertisementForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = document.getElementById("advertisementMessage");
  if (!isAdmin) { status.textContent = "관리자 계정으로만 저장할 수 있습니다."; return; }
  try {
    const imageUrl = httpsUrl(document.getElementById("advertisementImage").value.trim());
    const linkUrl = httpsUrl(document.getElementById("advertisementLink").value.trim());
    await setDoc(doc(db, "advertisements", "current"), { title: document.getElementById("advertisementTitle").value.trim(), description: document.getElementById("advertisementDescription").value.trim(), imageUrl, linkUrl, updatedAt: serverTimestamp() });
    status.textContent = "광고를 저장했습니다."; status.classList.add("success");
    setTimeout(() => { advertisementModal.classList.remove("show"); advertisementModal.setAttribute("aria-hidden", "true"); }, 350);
  } catch (error) { status.textContent = error.code === "permission-denied" ? "Firestore 관리자 규칙을 확인해주세요." : (error.message || "광고 저장 중 오류가 발생했습니다."); status.classList.remove("success"); }
});
document.getElementById("advertisementRemove").addEventListener("click", async () => {
  if (!isAdmin || !currentAdvertisement || !confirm("현재 광고를 내릴까요?")) return;
  try { await deleteDoc(doc(db, "advertisements", "current")); advertisementModal.classList.remove("show"); advertisementModal.setAttribute("aria-hidden", "true"); }
  catch { document.getElementById("advertisementMessage").textContent = "광고를 내리지 못했습니다."; }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isAdmin || !db) return setMessage("관리자 계정으로만 등록할 수 있습니다.");
  const content = contentInput.value.trim();
  const schedule = mode === "timetable" ? collectTimetable() : null;
  if (mode === "meal" && !content) return setMessage("내용을 입력해주세요.");
  if (mode === "timetable" && !Object.keys(schedule).length) return setMessage("시간표에 과목을 하나 이상 입력해주세요.");
  const submit = document.getElementById("schoolDataSubmit");
  submit.disabled = true; setMessage("저장 중입니다.");
  try {
    if (mode === "meal") {
      await setDoc(doc(db, "meals", dateInput.value), { menu: content, date: dateInput.value, updatedAt: serverTimestamp() }, { merge: true });
    } else {
      const selected = selectedAdminClass();
      timetableAdminClass.value = String(selected.classNumber);
      await setDoc(doc(db, "timetables", timetableId(selected.grade, selected.classNumber)), { grade: selected.grade, classNumber: selected.classNumber, schedule, updatedAt: serverTimestamp() }, { merge: true });
    }
    setMessage("저장했습니다.", true); setTimeout(() => toggle(false), 350);
  } catch (error) { setMessage(error.code === "permission-denied" ? "Firestore 관리자 규칙을 확인해주세요." : "저장 중 오류가 발생했습니다."); }
  finally { submit.disabled = false; }
});

restoreSelectedClass();
loadMeal();
subscribeSelectedTimetable();

if (configured && db) {
  onSnapshot(doc(db, "advertisements", "current"), (snapshot) => renderAdvertisement(snapshot.exists() ? snapshot.data() : null), () => renderAdvertisement(null));
  onAuthStateChanged(auth, async (user) => {
    isAdmin = false;
    if (user) { try { isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists(); } catch { isAdmin = false; } }
    mealButton.hidden = !isAdmin; timetableButton.hidden = !isAdmin; advertisementButton.hidden = !isAdmin;
    if (isAdmin && !requestedAdminActionHandled) {
      const requestedAction = location.hash.slice(1);
      if (requestedAction === "meal") openEditor("meal");
      if (requestedAction === "timetable") openEditor("timetable");
      if (requestedAction === "advertisement") advertisementButton.click();
      if (["meal", "timetable", "advertisement"].includes(requestedAction)) {
        requestedAdminActionHandled = true;
        history.replaceState(null, "", `${location.pathname}${location.search}`);
      }
    }
  });
}
