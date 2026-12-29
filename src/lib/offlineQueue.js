import { get, set } from "idb-keyval";
import { apiFetch, checkServerHealth } from "./api";

const QUEUE_KEY = "rude-ball-queue-v1";
let flushInFlight = false;

export async function getBallQueue() {
  return (await get(QUEUE_KEY)) || [];
}

export async function enqueueBall(matchId, payload) {
  const queue = await getBallQueue();
  const clientBallId = String(payload.clientBallId || crypto.randomUUID());
  if (queue.some((q) => q.clientBallId === clientBallId)) return queue;
  const next = [
    ...queue,
    {
      clientBallId,
      matchId,
      queuedAt: new Date().toISOString(),
      payload: { ...payload, clientBallId }
    }
  ];
  await set(QUEUE_KEY, next);
  return next;
}

export async function flushBallQueue(organiserCode) {
  if (!organiserCode || flushInFlight) {
    const q = await getBallQueue();
    return { syncedCount: 0, remaining: q.length };
  }

  const queue = await getBallQueue();
  if (queue.length === 0) return { syncedCount: 0, remaining: 0 };

  flushInFlight = true;
  try {
    // Confirm the server is awake first so we don't fail needlessly during cold start
    const awake = await checkServerHealth(5000);
    if (!awake) {
      return { syncedCount: 0, remaining: queue.length };
    }

    // Group by matchId preserving chronological sequence order
    const byMatch = new Map();
    for (const item of queue) {
      const list = byMatch.get(item.matchId) || [];
      list.push(item);
      byMatch.set(item.matchId, list);
    }

    const doneIds = new Set();
    let syncedCount = 0;

    for (const [matchId, items] of byMatch.entries()) {
      try {
        const res = await apiFetch(`/api/matches/${matchId}/balls/sync`, {
          method: "POST",
          organiserCode,
          retry: false,
          trackWake: false,
          timeoutMs: 20000,
          body: JSON.stringify({ balls: items.map((i) => i.payload) })
        });
        for (const id of [...(res?.synced || []), ...(res?.skipped || [])]) {
          doneIds.add(id);
        }
        syncedCount += (res?.synced || []).length;
      } catch {
        // Keep items queued for next flush once backend is fully ready
      }
    }

    const latestQueue = await getBallQueue();
    const remainingList = latestQueue.filter((q) => !doneIds.has(q.clientBallId));
    await set(QUEUE_KEY, remainingList);
    return { syncedCount, remaining: remainingList.length };
  } finally {
    flushInFlight = false;
  }
}
