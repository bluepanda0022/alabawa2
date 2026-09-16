import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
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
let isAdmin = false;
let mode = "meal";
let timetableSchedule = {};
const timetableGridField = document.getElementById("timetableGridField");
const timetableGridEditor = document.getElementById("timetableGridEditor");
const days = ["월", "화", "수", "목", "금"];
const periods = [1, 2, 3, 4, 5, 6, 7];

function localDate() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}
function toggle(opened) { modal.classList.toggle("show", opened); modal.setAttribute("aria-hidden", String(!opened)); }
function setMessage(text, success = false) { message.textContent = text; message.classList.toggle("success", success); }
function renderText(target, text, empty, hint) {
  target.replaceChildren();
  const body = document.createElement("p"); body.textContent = text || empty;
  const small = document.createElement("small"); small.textContent = text ? hint : "관리자가 등록하면 이곳에 표시됩니다.";
  target.append(body, small);
}
function renderTimetable(data) {
  const schedule = data?.schedule;
  if (!schedule || !Object.keys(schedule).length) {
    renderText(timetablePreview, data?.content || "", "등록된 시간표가 없습니다.", "현재 등록된 시간표");
    return;
  }
  const table = document.createElement("table"); table.className = "timetable-table";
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
    const reference = requestedMode === "meal" ? doc(db, "meals", dateInput.value) : doc(db, "timetables", "current");
    const snapshot = await getDoc(reference);
    if (requestedMode !== mode) return;
    if (requestedMode === "meal") contentInput.value = snapshot.exists() ? snapshot.data().menu || "" : "";
    else { timetableSchedule = snapshot.exists() ? snapshot.data().schedule || {} : {}; renderTimetableEditor(); }
  } catch { if (mode === "meal") contentInput.value = ""; else { timetableSchedule = {}; renderTimetableEditor(); } }
}
function openEditor(nextMode) {
  if (!isAdmin) return;
  mode = nextMode;
  const meal = mode === "meal";
  document.getElementById("schoolDataTitle").textContent = meal ? "급식 식단 등록" : "시간표 등록";
  document.getElementById("schoolDataDescription").textContent = meal ? "날짜별로 식단을 직접 등록합니다." : "현재 적용할 시간표를 직접 등록합니다.";
  document.getElementById("schoolDataContentLabel").firstChild.textContent = "식단 내용";
  contentInput.placeholder = "예: 현미밥\n된장국\n닭갈비";
  dateField.hidden = !meal;
  dateInput.required = meal;
  document.getElementById("schoolDataContentLabel").hidden = !meal;
  contentInput.required = meal;
  timetableGridField.hidden = meal;
  dateInput.value = localDate();
  contentInput.value = "";
  if (!meal) { timetableSchedule = {}; renderTimetableEditor(); }
  setMessage(""); toggle(true); (meal ? contentInput : timetableGridEditor.querySelector("input"))?.focus();
  loadExistingContent();
}

mealButton.addEventListener("click", () => openEditor("meal"));
timetableButton.addEventListener("click", () => openEditor("timetable"));
document.getElementById("schoolDataClose").addEventListener("click", () => toggle(false));
modal.addEventListener("click", (event) => { if (event.target === modal) toggle(false); });
dateInput.addEventListener("change", () => { if (mode === "meal") loadExistingContent(); });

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
      await setDoc(doc(db, "timetables", "current"), { schedule, updatedAt: serverTimestamp() }, { merge: true });
    }
    setMessage("저장했습니다.", true); setTimeout(() => toggle(false), 350);
  } catch (error) { setMessage(error.code === "permission-denied" ? "Firestore 관리자 규칙을 확인해주세요." : "저장 중 오류가 발생했습니다."); }
  finally { submit.disabled = false; }
});

if (!configured || !db) {
  renderText(mealPreview, "", "오늘의 급식 정보가 없습니다.", "");
  renderText(timetablePreview, "", "등록된 시간표가 없습니다.", "");
} else {
  onSnapshot(doc(db, "meals", localDate()), (snapshot) => renderText(mealPreview, snapshot.exists() ? snapshot.data().menu : "", "오늘의 급식 정보가 없습니다.", "오늘의 식단"));
  onSnapshot(doc(db, "timetables", "current"), (snapshot) => renderTimetable(snapshot.exists() ? snapshot.data() : null));
  onAuthStateChanged(auth, async (user) => {
    isAdmin = false;
    if (user) { try { isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists(); } catch { isAdmin = false; } }
    mealButton.hidden = !isAdmin; timetableButton.hidden = !isAdmin;
  });
}
