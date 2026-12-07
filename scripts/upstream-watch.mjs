#!/usr/bin/env node
/*
 * Upstream watcher helpers for .github/workflows/upstream-watch.yml.
 * Pure logic is exported (tested by scripts/upstream-watch.test.mjs); the CLI
 * below is a thin wrapper. It never pushes anything and never talks to the
 * network itself (the workflow uses `gh` for that).
 *
 *   decide      --upstream <tag> --local-tags <file> --issues <file> [--out <file>]
 *                 -> JSON {action: none|skip-existing|create, ...}; also appends
 *                    action/version/title to $GITHUB_OUTPUT when set
 *   trial-merge --upstream <tag> [--out <file>]
 *                 -> merges the (already fetched) upstream tag into the current
 *                    checkout, records conflicts, then resets. JSON result.
 *   body        --upstream <tag> --merge <json> [--report <md file>] [--out <file>]
 *                 -> issue body markdown
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const UPSTREAM_REPO = "amidaware/tacticalrmm-web";
export const FORK_REPO = "zodiac0806/tacticalrmm-web";
const UPSTREAM_TAG_RE = /^v(\d+)\.(\d+)\.(\d+)$/;
const ZHTW_TAG_RE = /^v(\d+)\.(\d+)\.(\d+)-zhtw\.(\d+)$/;

/** "v0.101.66" -> [0,101,66], anything else (dev/rc/garbage) -> null */
export function parseUpstreamTag(tag) {
  const m = UPSTREAM_TAG_RE.exec(String(tag ?? "").trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function compareVersions(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  return 0;
}

/** Highest upstream base version among this repo's `v<base>-zhtw.<n>` tags, or null. */
export function latestLocalBase(tags) {
  let best = null;
  for (const t of tags) {
    const m = ZHTW_TAG_RE.exec(String(t).trim());
    if (!m) continue;
    const v = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (!best || compareVersions(v, best) > 0) best = v;
  }
  return best;
}

export function issueTitle(tag) {
  return `上游前端 ${tag} 已發布，繁中版需要升級`;
}

/**
 * upstreamTag: latest upstream release tag; localTags: this repo's tags;
 * openIssueTitles: titles of currently open issues.
 */
export function decide({ upstreamTag, localTags, openIssueTitles }) {
  const up = parseUpstreamTag(upstreamTag);
  if (!up)
    return {
      action: "none",
      reason: `upstream tag not a plain release: ${upstreamTag}`,
    };
  const local = latestLocalBase(localTags);
  if (!local) return { action: "none", reason: "no local *-zhtw.* tag found" };
  const tag = `v${up.join(".")}`;
  if (compareVersions(up, local) <= 0) {
    return {
      action: "none",
      reason: `up to date (local base v${local.join(".")}, upstream ${tag})`,
    };
  }
  const title = issueTitle(tag);
  if (openIssueTitles.some((t) => t.trim() === title)) {
    return {
      action: "skip-existing",
      version: tag,
      title,
      reason: "open issue already exists",
    };
  }
  return {
    action: "create",
    version: tag,
    title,
    localBase: `v${local.join(".")}`,
  };
}

const md = (s) => String(s).replace(/`/g, "'");

/**
 * merge: {conflict: bool, files: string[], error?: string, baseSha?: string}
 * reportMd: output of `check-i18n.mjs --report` (may be empty/null)
 */
export function buildIssueBody({ version, localBase, merge, reportMd }) {
  const ver = version.replace(/^v/, "");
  const cmp = localBase
    ? `https://github.com/${UPSTREAM_REPO}/compare/${localBase}...${version}`
    : `https://github.com/${UPSTREAM_REPO}/releases/tag/${version}`;
  const lines = [];
  lines.push(
    `上游 \`${UPSTREAM_REPO}\` 已發布 **${version}**。繁中測試站的前端基準仍是 ${localBase ?? "舊版"}，`,
  );
  lines.push(
    `Tactical 升級後部署腳本 \`zhtw-site.sh\` 會拒絕把舊基準的 tag 裝到新版本，需要升級繁中版。`,
  );
  lines.push("");
  lines.push(`- 版本差異：${cmp}`);
  lines.push(
    `- 上游 release：https://github.com/${UPSTREAM_REPO}/releases/tag/${version}`,
  );
  lines.push("");
  lines.push("## 試合併結果（runner 上，未 push 任何東西）");
  if (merge.error) {
    lines.push(`試合併失敗：${md(merge.error)}`);
  } else if (merge.conflict) {
    lines.push(`**有衝突**（${merge.files.length} 個檔案）：`);
    for (const f of merge.files) lines.push(`- \`${md(f)}\``);
    lines.push("");
    lines.push(
      "因有衝突，未執行 i18n 檢查；解完衝突後請在本機跑 `node scripts/check-i18n.mjs --report`。",
    );
  } else {
    lines.push("**無衝突**，可直接 merge。");
  }
  if (!merge.error && !merge.conflict) {
    lines.push("");
    lines.push("## i18n 檢查（`check-i18n.mjs --report`）");
    lines.push(
      reportMd && reportMd.trim() ? reportMd.trim() : "（沒有輸出報告）",
    );
  }
  lines.push("");
  lines.push("## 升級步驟");
  lines.push(
    `1. 本機在 \`develop\` 開分支，\`git fetch upstream tag ${version}\` 後 \`git merge ${version}\`（或 rebase），解衝突。`,
  );
  lines.push(
    "2. 補新字串翻譯：新增 `en-US` key 與 `zh-TW` 對應（術語照 `docs/zh-TW-glossary.md`），把上方列出的硬編碼字串改走 `$t`。",
  );
  lines.push(
    "3. full 檢查全綠：`npm run lint -- --max-warnings=0`、`npm run check:i18n`、`npx quasar build`。",
  );
  lines.push(
    `4. 發 PR 到 \`${FORK_REPO}\`（**不要**對上游開 PR），CI 通過後合併。`,
  );
  lines.push(
    `5. 打 tag \`v${ver}-zhtw.1\` 並等 release 的 tarball 與 sha256 產出。`,
  );
  lines.push(
    `6. 在 .195 執行：\`zhtw-site.sh --tag v${ver}-zhtw.1\`，並確認 https://rmm-zh.neric.dev 可登入、語言為繁中。`,
  );
  lines.push("");
  lines.push("_此 issue 由 `.github/workflows/upstream-watch.yml` 自動建立。_");
  return lines.join("\n");
}

/** Merge `ref` into the current checkout, record conflicts, restore the tree. */
export function trialMerge(ref, cwd = process.cwd()) {
  if (!parseUpstreamTag(ref)) throw new Error(`refusing odd tag: ${ref}`);
  const git = (args, opts = {}) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=upstream-watch",
        "-c",
        "user.email=upstream-watch@users.noreply.github.com",
        ...args,
      ],
      {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        ...opts,
      },
    );
  const baseSha = git(["rev-parse", "HEAD"]).trim();
  const result = { baseSha, conflict: false, files: [] };
  try {
    git(["merge", "--no-edit", "--no-ff", ref]);
  } catch (e) {
    const files = git(["diff", "--name-only", "--diff-filter=U"])
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (files.length) {
      result.conflict = true;
      result.files = files;
      try {
        git(["merge", "--abort"]);
      } catch {
        /* nothing to abort */
      }
      // Re-merge cleanly is pointless; leave the tree at base for the conflict case.
    } else {
      result.error = String(e.stderr || e.message)
        .trim()
        .split("\n")
        .slice(-3)
        .join(" ");
    }
  }
  return result;
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) out[argv[i].slice(2)] = argv[++i];
  }
  return out;
}
const lines = (file) =>
  fs
    .readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

function emit(obj, outFile) {
  const text = JSON.stringify(obj, null, 2);
  if (outFile) fs.writeFileSync(outFile, text + "\n");
  else console.log(text);
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const a = parseArgs(rest);
  if (cmd === "decide") {
    const res = decide({
      upstreamTag: a.upstream,
      localTags: lines(a["local-tags"]),
      openIssueTitles:
        a.issues && fs.existsSync(a.issues) ? lines(a.issues) : [],
    });
    emit(res, a.out);
    console.error(
      `upstream-watch: ${res.action}${res.reason ? ` (${res.reason})` : ""}`,
    );
    if (process.env.GITHUB_OUTPUT) {
      const kv = [`action=${res.action}`];
      if (res.version) kv.push(`version=${res.version}`);
      if (res.localBase) kv.push(`local_base=${res.localBase}`);
      fs.appendFileSync(process.env.GITHUB_OUTPUT, kv.join("\n") + "\n");
    }
  } else if (cmd === "trial-merge") {
    const res = trialMerge(a.upstream);
    emit(res, a.out);
    if (process.env.GITHUB_OUTPUT) {
      fs.appendFileSync(
        process.env.GITHUB_OUTPUT,
        `conflict=${res.conflict}\nmerge_error=${Boolean(res.error)}\nbase_sha=${res.baseSha}\n`,
      );
    }
  } else if (cmd === "body") {
    const merge = JSON.parse(fs.readFileSync(a.merge, "utf8"));
    const reportMd =
      a.report && fs.existsSync(a.report)
        ? fs.readFileSync(a.report, "utf8")
        : "";
    const body = buildIssueBody({
      version: a.upstream,
      localBase: a["local-base"],
      merge,
      reportMd,
    });
    if (a.out) fs.writeFileSync(a.out, body + "\n");
    else console.log(body);
  } else {
    console.error("usage: upstream-watch.mjs decide|trial-merge|body ...");
    process.exit(2);
  }
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
)
  main();
