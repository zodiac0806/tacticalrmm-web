// 自訂（userdefined）腳本排在社群（builtin）腳本前面。
// 不 import 其他模組，方便用 node --test 直接測。

export interface SortableScript {
  name: string;
  script_type: string;
  category?: string | null;
  favorite?: boolean;
}

const isCustom = (script: SortableScript) =>
  script.script_type === "userdefined";

// 含自訂腳本的分類在前；同一組內依名稱排，「未指定」放該組最後
export function sortScriptCategories(
  categories: string[],
  scripts: SortableScript[],
  unassigned: string,
): string[] {
  const custom = new Set(
    scripts.filter(isCustom).map((s) => s.category || unassigned),
  );

  return [...categories].sort(
    (a, b) =>
      Number(custom.has(b)) - Number(custom.has(a)) ||
      Number(a === unassigned) - Number(b === unassigned) ||
      (a < b ? -1 : a > b ? 1 : 0),
  );
}

export function compareScripts(a: SortableScript, b: SortableScript): number {
  return (
    Number(isCustom(b)) - Number(isCustom(a)) || a.name.localeCompare(b.name)
  );
}

// 指令碼管理表格的「我的最愛」欄，預設遞減排序（Quasar 會把結果反向），
// 所以畫面順序是：最愛 → 自訂 → 其他，同組依名稱 A→Z
export function compareFavoriteRows(
  a: SortableScript,
  b: SortableScript,
): number {
  const rank = (s: SortableScript) =>
    Number(!!s.favorite) * 2 + Number(isCustom(s));
  return rank(a) - rank(b) || b.name.localeCompare(a.name);
}
