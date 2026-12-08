export interface LiveAgent {
  agent_id: string;
  hostname: string;
}

export interface LiveRefreshDeps {
  ping: (agentId: string) => Promise<{ status: string }>;
  refreshInfo: (agentId: string) => Promise<unknown>;
  runChecks: (agentId: string) => Promise<unknown>;
}

export interface LiveRefreshResult {
  online: string[];
  offline: string[];
  // 線上但要求更新失敗，或連 ping 都沒有結果
  failed: string[];
}

// 上一輪檢查還沒跑完時後端回錯誤，這不算更新失敗
function isChecksBusy(error: unknown) {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  return String(data).startsWith("Checks are already running");
}

// 逐台即時確認；線上的才要求回報系統資訊並重跑檢查
export async function liveRefreshAgents(
  agents: LiveAgent[],
  deps: LiveRefreshDeps,
  onProgress: (done: number) => void = () => {},
  concurrency = 5,
): Promise<LiveRefreshResult> {
  const result: LiveRefreshResult = { online: [], offline: [], failed: [] };
  const queue = [...agents];
  let done = 0;

  async function refreshOne({ agent_id, hostname }: LiveAgent) {
    try {
      const { status } = await deps.ping(agent_id);
      if (status !== "online") {
        result.offline.push(hostname);
        return;
      }
      result.online.push(hostname);
      const outcomes = await Promise.allSettled([
        deps.refreshInfo(agent_id),
        deps.runChecks(agent_id).catch((error) => {
          if (!isChecksBusy(error)) throw error;
        }),
      ]);
      if (outcomes.some((o) => o.status === "rejected"))
        result.failed.push(hostname);
    } catch {
      result.failed.push(hostname);
    }
  }

  async function worker() {
    for (let agent = queue.shift(); agent; agent = queue.shift()) {
      await refreshOne(agent);
      onProgress(++done);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, agents.length) }, worker),
  );

  result.online.sort();
  result.offline.sort();
  result.failed.sort();
  return result;
}
