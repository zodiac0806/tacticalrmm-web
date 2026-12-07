// node --test scripts/test-script-sort.mjs  (needs Node >= 23.6 for .ts)
import test from "node:test";
import assert from "node:assert/strict";
import {
  sortScriptCategories,
  compareScripts,
  compareFavoriteRows,
} from "../src/utils/scriptSort.ts";

const s = (name, category, script_type, favorite = false) => ({
  name,
  category,
  script_type,
  favorite,
});

const SCRIPTS = [
  s("B-builtin", "TRMM (Win):Maintenance", "builtin"),
  s("A-builtin", "TRMM (All)", "builtin", true),
  s("Z-custom", "印表機", "userdefined"),
  s("C-custom", "軟體安裝", "userdefined"),
  s("D-custom", "", "userdefined"),
];

test("categories with custom scripts come first, unassigned last in group", () => {
  const categories = [
    "TRMM (Win):Maintenance",
    "Unassigned",
    "軟體安裝",
    "TRMM (All)",
    "印表機",
  ];
  assert.deepEqual(sortScriptCategories(categories, SCRIPTS, "Unassigned"), [
    "印表機",
    "軟體安裝",
    "Unassigned",
    "TRMM (All)",
    "TRMM (Win):Maintenance",
  ]);
});

test("custom scripts come first inside a category", () => {
  const names = [...SCRIPTS].sort(compareScripts).map((x) => x.name);
  assert.deepEqual(names, [
    "C-custom",
    "D-custom",
    "Z-custom",
    "A-builtin",
    "B-builtin",
  ]);
});

test("table default (descending): favorites, then custom, then others", () => {
  const names = [...SCRIPTS]
    .sort((a, b) => compareFavoriteRows(a, b) * -1)
    .map((x) => x.name);
  assert.deepEqual(names, [
    "A-builtin",
    "C-custom",
    "D-custom",
    "Z-custom",
    "B-builtin",
  ]);
});
