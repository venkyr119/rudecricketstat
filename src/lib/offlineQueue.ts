import { get, set } from "idb-keyval";
import { apiFetch } from "./api";

const QUEUE_KEY = "rude-ball-queue-v1";

export interface QueuedBall {
  clientBallId: string;
  matchId: string;
  queuedAt: string;
  payload: Record<string, unknown>;
}

export async function getBallQueue(): Promise<QueuedBall[]> {
  return (await get<QueuedBall[]>(QUEUE_KEY)) || [];
}

export async function enqueueBall(matchId: string, payload: Record<string, unknown>): Promise<QueuedBall[]> {
  const queue = await getBallQueue();
  const clientBallId = String(payload.clientBallId || crypto.randomUUID());
  if (queue.some((q) => q.clientBallId === clientBallId)) return queue;
  const next: QueuedBall[] = [
    ...queue,
    { clientBallId, matchId, queuedAt: new Date().toISOString(), payload: { ...payload, clientBallId } }
  ];
  await set(QUEUE_KEY, next);
  return next;
}

export async function flushBallQueue(organiserCode: string | null): Promise<{
  syncedCount: number;
  remaining: number;
}> {
  if (!organiserCode) {
    const q = await getBallQueue();
    return { syncedCount: 0, remaining: q.length };
  }

  const queue = await getBallQueue();
  if (queue.length === 0) return { syncedCount: 0, remaining: 0 };

  // Group by matchId preserving order
  const byMatch = new Map<string, QueuedBall[]>();
  for (const item of queue) {
    const list = byMatch.get(item.matchId) || [];
    list.push(item);
    byMatch.set(item.matchId, list);
  }

  const doneIds = new Set<string>();
  let syncedCount = 0;

  for (const [matchId, items] of byMatch.entries()) {
    try {
      const res = await apiFetch<{ synced: string[]; skipped: string[]; errors: unknown[] }>(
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
      // Keep items queued for next retry
    }
  }

  const remainingList = queue.filter((q) => !doneIds.has(q.clientBallId));
  await set(QUEUE_KEY, remainingList);
  return { syncedCount, remaining: remainingList.length };
}
