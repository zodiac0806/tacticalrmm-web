// node --test scripts/test-live-refresh.mjs  (needs Node >= 23.6 for .ts)
import test from "node:test";
import assert from "node:assert/strict";
import { liveRefreshAgents } from "../src/utils/liveRefresh.ts";

const agents = ["on", "off", "bad-ping", "bad-info"].map((name) => ({
  agent_id: name,
  hostname: name,
}));

test("only online agents are asked to update; failures are listed", async () => {
  const asked = [];
  const progress = [];
  const result = await liveRefreshAgents(
    agents,
    {
      ping: async (id) => {
        if (id === "bad-ping") throw new Error("x");
        return { status: id === "off" ? "offline" : "online" };
      },
      refreshInfo: async (id) => {
        asked.push(id);
        if (id === "bad-info") throw new Error("x");
      },
      runChecks: async () => {},
    },
    (done) => progress.push(done),
    2,
  );

  assert.deepEqual(result, {
    online: ["bad-info", "on"],
    offline: ["off"],
    failed: ["bad-info", "bad-ping"],
  });
  assert.deepEqual(asked.sort(), ["bad-info", "on"]);
  assert.deepEqual(progress, [1, 2, 3, 4]);
});

test("never runs more than the concurrency limit", async () => {
  let active = 0;
  let peak = 0;
  const many = Array.from({ length: 12 }, (_, i) => ({
    agent_id: `${i}`,
    hostname: `${i}`,
  }));
  await liveRefreshAgents(many, {
    ping: async () => {
      peak = Math.max(peak, ++active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active--;
      return { status: "offline" };
    },
    refreshInfo: async () => {},
    runChecks: async () => {},
  });
  assert.equal(peak, 5);
});

test("checks already running is not reported as a failure", async () => {
  const result = await liveRefreshAgents([{ agent_id: "a", hostname: "a" }], {
    ping: async () => ({ status: "online" }),
    refreshInfo: async () => {},
    runChecks: async () => {
      throw { response: { data: "Checks are already running on a" } };
    },
  });
  assert.deepEqual(result.failed, []);
});
