const NEIS_BASE_URL = "https://open.neis.go.kr/hub";
const EDUCATION_OFFICE_CODE = "N10";
const SCHOOL_CODE = "8140052";

function jsonResponse(status, body, cache = false) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cache ? "public, max-age=900, s-maxage=21600, stale-while-revalidate=86400" : "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function validDate(value) {
  if (!/^\d{8}$/.test(value || "")) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(4, 6));
  const day = Number(value.slice(6, 8));
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function compactDate(date) {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}${String(date.getUTCDate()).padStart(2, "0")}`;
}

function weekRange(value) {
  const date = new Date(`${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T00:00:00Z`);
  const weekday = date.getUTCDay() || 7;
  const monday = new Date(date); monday.setUTCDate(date.getUTCDate() - weekday + 1);
  const friday = new Date(monday); friday.setUTCDate(monday.getUTCDate() + 4);
  return { from: compactDate(monday), to: compactDate(friday) };
}

function schoolTerm(value) {
  const calendarYear = Number(value.slice(0, 4));
  const month = Number(value.slice(4, 6));
  return { year: month < 3 ? calendarYear - 1 : calendarYear, semester: month >= 3 && month <= 7 ? 1 : 2 };
}

function rowsFrom(payload, dataset) {
  const result = payload?.[dataset];
  if (!Array.isArray(result)) return [];
  return result.find((section) => Array.isArray(section.row))?.row || [];
}

function cleanMeal(value) {
  return String(value || "")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .trim();
}

async function requestNeis(dataset, parameters, key) {
  const url = new URL(`${NEIS_BASE_URL}/${dataset}`);
  const common = { Type: "json", pIndex: "1", pSize: "100", ATPT_OFCDC_SC_CODE: EDUCATION_OFFICE_CODE, SD_SCHUL_CODE: SCHOOL_CODE };
  if (key) common.KEY = key;
  Object.entries({ ...common, ...parameters }).forEach(([name, value]) => url.searchParams.set(name, String(value)));
  // NEIS는 Type=json 쿼리로 응답 형식을 결정하며, 별도 Accept 헤더가 있으면 간헐적으로 500을 반환한다.
  const upstream = await fetch(url);
  if (!upstream.ok) throw new Error(`NEIS HTTP ${upstream.status}`);
  return upstream.json();
}

export async function handleNeisRequest(request, env = {}) {
  if (request.method !== "GET") return jsonResponse(405, { error: "GET 요청만 사용할 수 있습니다." });
  const parameters = new URL(request.url).searchParams;
  const type = parameters.get("type");
  const date = parameters.get("date");
  const key = env.NEIS_API_KEY?.trim() || "";
  if (!validDate(date)) return jsonResponse(400, { error: "date는 YYYYMMDD 형식이어야 합니다." });

  try {
    if (type === "meal") {
      const payload = await requestNeis("mealServiceDietInfo", { MLSV_FROM_YMD: date, MLSV_TO_YMD: date }, key);
      const meals = rowsFrom(payload, "mealServiceDietInfo").map((row) => ({
        type: row.MMEAL_SC_NM || "급식",
        menu: cleanMeal(row.DDISH_NM),
        calories: row.CAL_INFO || ""
      }));
      return jsonResponse(200, { source: "NEIS", date, meals }, true);
    }

    if (type === "timetable") {
      const grade = Number(parameters.get("grade"));
      const classNumber = Number(parameters.get("classNumber"));
      if (![1, 2, 3].includes(grade) || !Number.isInteger(classNumber) || classNumber < 1 || classNumber > 7) {
        return jsonResponse(400, { error: "학년은 1~3, 반은 1~7 범위여야 합니다." });
      }
      const range = weekRange(date);
      const term = schoolTerm(date);
      const payload = await requestNeis("hisTimetable", { AY: term.year, SEM: term.semester, GRADE: grade, CLASS_NM: classNumber, TI_FROM_YMD: range.from, TI_TO_YMD: range.to }, key);
      const rows = rowsFrom(payload, "hisTimetable");
      const schedule = {};
      const dayNames = ["일", "월", "화", "수", "목", "금", "토"];
      rows.forEach((row) => {
        if (!validDate(row.ALL_TI_YMD)) return;
        const rowDate = new Date(`${row.ALL_TI_YMD.slice(0, 4)}-${row.ALL_TI_YMD.slice(4, 6)}-${row.ALL_TI_YMD.slice(6, 8)}T00:00:00Z`);
        const day = dayNames[rowDate.getUTCDay()];
        const period = Number(row.PERIO);
        if (!["월", "화", "수", "목", "금"].includes(day) || !Number.isInteger(period)) return;
        if (!schedule[day]) schedule[day] = {};
        schedule[day][period] = row.ITRT_CNTNT || "-";
      });
      return jsonResponse(200, { source: "NEIS", grade, classNumber, from: range.from, to: range.to, schedule }, true);
    }

    return jsonResponse(400, { error: "지원하지 않는 조회 유형입니다." });
  } catch (error) {
    console.error("NEIS request failed", error);
    return jsonResponse(502, { error: "교육청 정보를 불러오지 못했습니다." });
  }
}
