import { get, set } from "idb-keyval";
import { apiFetch } from "./api";
const QUEUE_KEY = "rude-ball-queue-v1";
async function getBallQueue() {
  return await get(QUEUE_KEY) || [];
}
async function enqueueBall(matchId, payload) {
  const queue = await getBallQueue();
  const clientBallId = String(payload.clientBallId || crypto.randomUUID());
  if (queue.some((q) => q.clientBallId === clientBallId)) return queue;
  const next = [
    ...queue,
    { clientBallId, matchId, queuedAt: (/* @__PURE__ */ new Date()).toISOString(), payload: { ...payload, clientBallId } }
  ];
  await set(QUEUE_KEY, next);
  return next;
}
async function flushBallQueue(organiserCode) {
  if (!organiserCode) {
    const q = await getBallQueue();
    return { syncedCount: 0, remaining: q.length };
  }
  const queue = await getBallQueue();
  if (queue.length === 0) return { syncedCount: 0, remaining: 0 };
  const byMatch = /* @__PURE__ */ new Map();
  for (const item of queue) {
    const list = byMatch.get(item.matchId) || [];
    list.push(item);
    byMatch.set(item.matchId, list);
  }
  const doneIds = /* @__PURE__ */ new Set();
  let syncedCount = 0;
  for (const [matchId, items] of byMatch.entries()) {
    try {
      const res = await apiFetch(
        `/api/matches/${matchId}/balls/sync`,
        {
          method: "POST",
          organiserCode,
          body: JSON.stringify({ balls: items.map((i) => i.payload) })
        }
      );
      for (const id of [...res.synced, ...res.skipped]) doneIds.add(id);
      syncedCount += res.synced.length;
    } catch {
    }
  }
  const remainingList = queue.filter((q) => !doneIds.has(q.clientBallId));
  await set(QUEUE_KEY, remainingList);
  return { syncedCount, remaining: remainingList.length };
}
export {
  enqueueBall,
  flushBallQueue,
  getBallQueue
};
