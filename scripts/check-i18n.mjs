#!/usr/bin/env node
/*
 * i18n consistency check. Usage: node scripts/check-i18n.mjs [--locale zh-TW]
 *
 *  1. every locale has the same namespaces (files) and the same key set as en-US
 *  2. every key has the same {placeholder} names as en-US
 *  3. every t("...") / $t("...") key used in src/ exists in en-US
 *  4. every message compiles with @intlify/message-compiler without errors
 *
 * With --locale only that locale is compared against en-US (faster feedback
 * while translating); the src usage check (3) always runs against en-US.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { baseCompile } from "@intlify/message-compiler";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const localesDir = path.join(root, "src", "i18n", "locales");
const BASE = "en-US";
// 不提供的語系：檔案保留在 repo（方便 rebase 上游），但不載入也不檢查
const EXCLUDED = ["pt-BR"];

const args = process.argv.slice(2);
const onlyIdx = args.indexOf("--locale");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

const errors = [];
const err = (m) => errors.push(m);

function flatten(obj, prefix, out) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) flatten(v, key, out);
    else if (typeof v === "string") out.set(key, v);
    else err(`${key}: value is not a string/object`);
  }
  return out;
}

function loadLocale(locale) {
  const dir = path.join(localesDir, locale);
  const map = new Map();
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  for (const f of files) {
    const ns = f.slice(0, -5);
    let json;
    try {
      json = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    } catch (e) {
      err(`${locale}/${f}: invalid JSON (${e.message})`);
      continue;
    }
    flatten(json, ns, map);
  }
  return { files, map };
}

// {name} placeholders (named/list interpolation), ignoring literal {'x'}
function placeholders(msg) {
  const set = new Set();
  for (const m of msg.matchAll(/\{\s*([A-Za-z0-9_.]+)\s*\}/g)) set.add(m[1]);
  return [...set].sort().join(",");
}

function compileCheck(locale, key, msg) {
  try {
    baseCompile(msg, {
      onError: (e) => err(`${locale}: ${key}: ${e.message}`),
      onWarn: () => {},
    });
  } catch (e) {
    err(`${locale}: ${key}: compile failed (${e.message})`);
  }
}

const locales = fs
  .readdirSync(localesDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !EXCLUDED.includes(d.name))
  .map((d) => d.name);
if (!locales.includes(BASE)) {
  console.error(`missing base locale ${BASE}`);
  process.exit(1);
}
const base = loadLocale(BASE);
let checked = 0;

for (const locale of locales) {
  const data = locale === BASE ? base : loadLocale(locale);
  if (locale !== BASE && (!only || only === locale)) {
    for (const f of base.files) if (!data.files.includes(f)) err(`${locale}: missing file ${f}`);
    for (const f of data.files) if (!base.files.includes(f)) err(`${locale}: extra file ${f}`);
    for (const [k, v] of base.map) {
      if (!data.map.has(k)) {
        err(`${locale}: missing key ${k}`);
        continue;
      }
      const a = placeholders(v);
      const b = placeholders(data.map.get(k));
      if (a !== b) err(`${locale}: ${k}: placeholders differ (en-US {${a}} vs {${b}})`);
      const pa = v.split("|").length;
      const pb = data.map.get(k).split("|").length;
      if (pa !== pb && !/\{'\|'\}/.test(v) && !/\{'\|'\}/.test(data.map.get(k)))
        err(`${locale}: ${k}: plural segments differ (${pa} vs ${pb})`);
    }
    for (const k of data.map.keys()) if (!base.map.has(k)) err(`${locale}: extra key ${k}`);
  }
  if (!only || only === locale || locale === BASE) {
    for (const [k, v] of data.map) {
      compileCheck(locale, k, v);
      checked++;
    }
  }
}

// keys used in src
function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (p === localesDir) continue;
      walk(p, out);
    } else if (/\.(vue|ts|js)$/.test(e.name)) out.push(p);
  }
  return out;
}
const usageRe = /(?:^|[^A-Za-z0-9_.])\$?t[ce]?\(\s*(["'`])([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+)\1/g;
let usedCount = 0;
for (const file of walk(path.join(root, "src"), [])) {
  const text = fs.readFileSync(file, "utf8");
  for (const m of text.matchAll(usageRe)) {
    const line = text.slice(0, m.index).split("\n").length;
    if (/^\s*(\*|\/\/|\/\*)/.test(text.split("\n")[line - 1])) continue; // comment
    usedCount++;
    if (!base.map.has(m[2])) {
      err(`${path.relative(root, file).replace(/\\/g, "/")}:${line}: key not in ${BASE}: ${m[2]}`);
    }
  }
}

if (errors.length) {
  const shown = errors.slice(0, 200);
  console.error(shown.join("\n"));
  if (errors.length > shown.length) console.error(`... and ${errors.length - shown.length} more`);
  console.error(`\ncheck-i18n: FAILED (${errors.length} problems)`);
  process.exit(1);
}
console.log(
  `check-i18n: OK (${locales.join(", ")}; ${base.map.size} keys in ${BASE}; ${checked} messages compiled; ${usedCount} key usages in src)`,
);
