// node --test scripts/test-script-syntax.mjs  (needs Node >= 23.6 for .ts)
import test from "node:test";
import assert from "node:assert/strict";
import {
  parseScriptSyntax,
  formatArgValue,
  mergeParams,
  isMissingRequirement,
  fieldKey,
} from "../src/utils/scriptSyntax.ts";

const SAMPLE = [
  "必填 1 項（建議先加 -DryRun）",
  "【下方「環境變數」欄】打完按 Enter",
  "DEMO_KEY=XXXXX-XXXXX　★必填（-DryRun／-ShowLog 不用）。不要填在引數欄",
  "【引數欄】一項填一個，打完按 Enter",
  "-DryRun　只預覽",
  "-ShowLog　只看紀錄",
  "-UserName demo.user　★必填；帳號",
  "-Mode Check|Apply　預設 Check",
  '-PrinterName "DEMO PRINTER 1"　名稱有空格要加雙引號',
  "-Manager <伺服器 IP 或主機名>　Install 必填",
  "-AllowedFrom 192.0.2.1,192.0.2.2　逗號分隔",
  "-FirstUrl、-SecondUrl <網址>　下載網址",
  "-Days 14",
].join("\n");

const parsed = parseScriptSyntax(SAMPLE);
const byName = Object.fromEntries(parsed.fields.map((f) => [f.name, f]));
const key = (name) => fieldKey(byName[name]);

test("parses notes, kinds, placeholders and requirements", () => {
  assert.deepEqual(parsed.notes, ["必填 1 項（建議先加 -DryRun）"]);
  assert.equal(byName.DEMO_KEY.target, "env");
  assert.equal(byName.DEMO_KEY.required, true);
  assert.deepEqual(byName.DEMO_KEY.waivedBy, ["-DryRun", "-ShowLog"]);
  assert.equal(byName["-DryRun"].kind, "switch");
  assert.equal(byName["-UserName"].kind, "text");
  assert.equal(byName["-UserName"].placeholder, "demo.user");
  assert.equal(byName["-UserName"].required, true);
  assert.deepEqual(byName["-Mode"].options, ["Check", "Apply"]);
  assert.equal(byName["-PrinterName"].quote, true);
  assert.equal(byName["-PrinterName"].placeholder, "DEMO PRINTER 1");
  assert.equal(byName["-Manager"].required, false);
  assert.equal(byName["-FirstUrl"].kind, "text");
  assert.equal(byName["-SecondUrl"].kind, "text");
  assert.equal(byName["-Days"].placeholder, "14");
});

test("headerless short form", () => {
  const short = parseScriptSyntax(
    "-DryRun  只預覽\n-Url <網址>  下載網址（一般不用改）",
  );
  assert.deepEqual(
    short.fields.map((f) => [f.name, f.kind]),
    [
      ["-DryRun", "switch"],
      ["-Url", "text"],
    ],
  );
});

test("unrecognised text yields no form", () => {
  for (const text of [
    "",
    undefined,
    "（不用填任何東西）",
    "-Name <string> -Force",
    "-url https://example.com/file\n-mode on",
    "-Force  Reinstall even if present",
    "Usage:\n-DryRun  只預覽",
    "-Install 與 -Uninstall 必填其中一個",
  ]) {
    assert.equal(parseScriptSyntax(text), null, String(text));
  }
});

test("PowerShell quoting", () => {
  assert.equal(formatArgValue("demo.user", false), "demo.user");
  assert.equal(formatArgValue("D:\\Scan", false), "D:\\Scan");
  assert.equal(formatArgValue("a,b", false), "a,b");
  assert.equal(formatArgValue("a, b,", false), "a,b");
  assert.equal(formatArgValue("a,b", true), "'a,b'");
  assert.equal(formatArgValue("two words", false), "'two words'");
  assert.equal(formatArgValue("it's", false), "'it''s'");
  assert.equal(formatArgValue("x\u2019; y", false), "'x\u2019\u2019; y'");
  assert.equal(formatArgValue("$(whoami)", false), "'$(whoami)'");
  assert.equal(formatArgValue("-Force", false), "'-Force'");
  assert.equal(formatArgValue("王小明", false), "'王小明'");
});

test("merge keeps defaults and replaces same-named entries only", () => {
  const values = {
    [key("-UserName")]: " new.user ",
    [key("-Mode")]: "Apply",
    [key("-DryRun")]: true,
    [key("-ShowLog")]: false,
    [key("-Days")]: "",
    [key("DEMO_KEY")]: "p@ss word",
  };
  const result = mergeParams(
    parsed.fields,
    values,
    [
      "-Server demo.example",
      "-username old",
      "-Mode",
      "Check",
      "-Days 3",
      "-DryRun",
    ],
    ["OTHER=1", "demo_key=old"],
  );
  assert.deepEqual(result.args, [
    "-Server demo.example",
    "-Days 3",
    "-DryRun",
    "-UserName new.user",
    "-Mode Apply",
  ]);
  assert.deepEqual(result.env_vars, ["OTHER=1", "DEMO_KEY=p@ss word"]);
  assert.ok(!result.args.join(" ").includes("p@ss"));
});

test("required fields, waivers and manual entries", () => {
  const missing = (name, values = {}, args = [], env = []) =>
    isMissingRequirement(byName[name], parsed.fields, values, args, env);
  assert.equal(missing("DEMO_KEY"), true);
  assert.equal(missing("DEMO_KEY", { [key("-DryRun")]: true }), false);
  assert.equal(missing("DEMO_KEY", {}, ["-ShowLog"]), false);
  assert.equal(missing("DEMO_KEY", {}, [], ["DEMO_KEY=x"]), false);
  assert.equal(missing("-UserName"), true);
  assert.equal(missing("-UserName", {}, ["-UserName demo"]), false);

  const any = parseScriptSyntax(
    "【下方「環境變數」欄】\nDEMO_KEY=<x>　★必填（下列開關都不用）\n【引數欄】\n-DryRun　預覽",
  );
  const [env, dry] = any.fields;
  assert.equal(isMissingRequirement(env, any.fields, {}, [], []), true);
  assert.equal(
    isMissingRequirement(env, any.fields, { [fieldKey(dry)]: true }, [], []),
    false,
  );
});
