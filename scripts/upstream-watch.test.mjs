import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  parseUpstreamTag,
  latestLocalBase,
  decide,
  buildIssueBody,
  trialMerge,
  issueTitle,
} from "./upstream-watch.mjs";

const localTags = [
  "v0.101.64",
  "v0.101.65-zhtw.1",
  "v0.101.65-zhtw.2",
  "v0.101.7",
  "junk",
];

test("parseUpstreamTag accepts plain releases only", () => {
  assert.deepEqual(parseUpstreamTag("v0.101.66"), [0, 101, 66]);
  assert.equal(parseUpstreamTag("v0.101.66-dev"), null);
  assert.equal(parseUpstreamTag("v0.101.66; rm -rf /"), null);
  assert.equal(parseUpstreamTag(""), null);
});

test("latestLocalBase compares numerically, not lexically", () => {
  assert.deepEqual(
    latestLocalBase(["v0.101.9-zhtw.1", "v0.101.65-zhtw.1"]),
    [0, 101, 65],
  );
  assert.equal(latestLocalBase(["v0.101.65"]), null);
});

test("same version -> no action", () => {
  const r = decide({
    upstreamTag: "v0.101.65",
    localTags,
    openIssueTitles: [],
  });
  assert.equal(r.action, "none");
});

test("older upstream -> no action", () => {
  assert.equal(
    decide({ upstreamTag: "v0.101.60", localTags, openIssueTitles: [] }).action,
    "none",
  );
});

test("newer upstream -> create with title", () => {
  const r = decide({
    upstreamTag: "v0.101.66",
    localTags,
    openIssueTitles: ["other"],
  });
  assert.equal(r.action, "create");
  assert.equal(r.version, "v0.101.66");
  assert.equal(r.localBase, "v0.101.65");
  assert.equal(r.title, issueTitle("v0.101.66"));
});

test("open issue with same title -> skip", () => {
  const r = decide({
    upstreamTag: "v0.101.66",
    localTags,
    openIssueTitles: [issueTitle("v0.101.66")],
  });
  assert.equal(r.action, "skip-existing");
});

test("prerelease upstream tag / no local tag -> no action", () => {
  assert.equal(
    decide({ upstreamTag: "v0.102.0-dev", localTags, openIssueTitles: [] })
      .action,
    "none",
  );
  assert.equal(
    decide({
      upstreamTag: "v0.102.0",
      localTags: ["v1.0.0"],
      openIssueTitles: [],
    }).action,
    "none",
  );
});

test("issue body: no conflict", () => {
  const b = buildIssueBody({
    version: "v0.101.66",
    localBase: "v0.101.65",
    merge: { conflict: false, files: [] },
    reportMd: "### 缺漏／不一致的 key（0）\n無。",
  });
  assert.match(b, /compare\/v0\.101\.65\.\.\.v0\.101\.66/);
  assert.match(b, /無衝突/);
  assert.match(b, /缺漏／不一致的 key/);
  assert.match(b, /zhtw-site\.sh --tag v0\.101\.66-zhtw\.1/);
  assert.match(b, /v0\.101\.66-zhtw\.1/);
});

test("issue body: conflict lists files and skips report", () => {
  const b = buildIssueBody({
    version: "v0.101.66",
    localBase: "v0.101.65",
    merge: { conflict: true, files: ["src/a.vue", "package.json"] },
    reportMd: "SHOULD NOT APPEAR",
  });
  assert.match(b, /有衝突/);
  assert.match(b, /`src\/a\.vue`/);
  assert.doesNotMatch(b, /SHOULD NOT APPEAR/);
});

test("trialMerge on a throwaway repo: clean, conflict, bad tag", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uw-"));
  const git = (...a) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], {
      cwd: dir,
      encoding: "utf8",
    });
  const w = (f, t) => fs.writeFileSync(path.join(dir, f), t);
  try {
    git("init", "-q", "-b", "develop");
    w("a.txt", "1\n2\n3\n");
    git("add", ".");
    git("commit", "-qm", "base");
    git("checkout", "-qb", "up1");
    w("b.txt", "new\n");
    git("add", ".");
    git("commit", "-qm", "up1");
    git("tag", "v0.0.1");
    git("checkout", "-q", "develop");
    git("checkout", "-qb", "up2");
    w("a.txt", "1\nX\n3\n");
    git("add", ".");
    git("commit", "-qm", "up2");
    git("tag", "v0.0.2");
    git("checkout", "-q", "develop");
    w("a.txt", "1\nY\n3\n");
    git("commit", "-qam", "fork change");

    const clean = trialMerge("v0.0.1", dir);
    assert.equal(clean.conflict, false);
    assert.equal(clean.error, undefined);
    git("reset", "-q", "--hard", clean.baseSha);

    const bad = trialMerge("v0.0.2", dir);
    assert.equal(bad.conflict, true);
    assert.deepEqual(bad.files, ["a.txt"]);
    assert.equal(git("status", "--porcelain").trim(), "");

    assert.throws(() => trialMerge("v0.0.1; echo hi", dir));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
