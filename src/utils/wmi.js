// WMI 資產資料的顯示輔助（純函式，不依賴 Vue）

const TITLE_KEYS = ["Caption", "Name", "Model"];

const GUID_RE = /^\{?[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}\}?$/i;
const HEX_RE = /^(0x)?[0-9a-f]{8,}$/i;
const MAC_RE = /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i;
const TOKEN_RE = /^[A-Za-z0-9._:+-]{6,}$/;

export function isEmptyValue(v) {
  return (
    v === null ||
    v === undefined ||
    (typeof v === "string" && v.trim() === "") ||
    (Array.isArray(v) && v.every(isEmptyValue))
  );
}

// info: 外層陣列 → 內層陣列 → 物件；攤平成物件陣列
export function flattenInstances(info) {
  if (info === null || typeof info !== "object") return [];
  return (Array.isArray(info) ? info : [info])
    .flat()
    .filter((o) => o !== null && typeof o === "object" && !Array.isArray(o));
}

export function instanceTitle(obj, index) {
  for (const k of TITLE_KEYS) {
    if (!isEmptyValue(obj[k])) return String(obj[k]);
  }
  return `#${index + 1}`;
}

// boolLabels: { yes, no }；回傳顯示用字串（空值為「—」）
export function formatValue(v, boolLabels) {
  if (isEmptyValue(v)) return "—";
  if (typeof v === "boolean") return v ? boolLabels.yes : boolLabels.no;
  if (Array.isArray(v)) {
    return v
      .filter((x) => !isEmptyValue(x))
      .map((x) => formatValue(x, boolLabels))
      .join(", ");
  }
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

// 判斷是否以等寬代碼樣式呈現：路徑、GUID、十六進位、MAC、含數字的英數代碼
export function isCodeLike(str) {
  if (typeof str !== "string" || str === "—") return false;
  const parts = str.split(", ");
  if (parts.length > 1) return parts.every(isCodeLike);
  const s = str.trim();
  if (/[\\/{]/.test(s)) return true;
  if (GUID_RE.test(s) || MAC_RE.test(s)) return true;
  // 純數字（如位元組數）不算代碼；十六進位要有 0x 或 a-f 字母
  if (HEX_RE.test(s) && /^0x|[a-f]/i.test(s)) return true;
  if (TOKEN_RE.test(s) && /\d/.test(s) && /[A-Za-z.:+-]/.test(s)) return true;
  return false;
}

// 欄位依序平均分成兩欄（前半、後半）
export function splitColumns(entries) {
  const half = Math.ceil(entries.length / 2);
  return [entries.slice(0, half), entries.slice(half)].filter((c) => c.length);
}
