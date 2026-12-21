import prisma from './prisma';

export const MAX_FREE_BIDS = 6;
const REFILL_INTERVAL_MS = 120 * 60 * 60 * 1000; // 120 hours (5 days)

export interface BidTrackerState {
  freeBidsRemaining: number;
  maxBids: number;
  lastRefillAt: string;
  nextRefillAt: string | null;
}

function formatState(row: { freeBidsRemaining: number; lastRefillAt: Date }): BidTrackerState {
  const nextRefillAt =
    row.freeBidsRemaining < MAX_FREE_BIDS
      ? new Date(row.lastRefillAt.getTime() + REFILL_INTERVAL_MS).toISOString()
      : null;

  return {
    freeBidsRemaining: row.freeBidsRemaining,
    maxBids: MAX_FREE_BIDS,
    lastRefillAt: row.lastRefillAt.toISOString(),
    nextRefillAt,
  };
}

export async function getBidTracker(): Promise<BidTrackerState> {
  const now = new Date();
  let row = await prisma.bidTracker.upsert({
    where: { id: 'default' },
    create: { id: 'default', freeBidsRemaining: MAX_FREE_BIDS, lastRefillAt: now },
    update: {},
  });

  if (row.freeBidsRemaining < MAX_FREE_BIDS) {
    const elapsedMs = now.getTime() - row.lastRefillAt.getTime();
    const refills = Math.floor(elapsedMs / REFILL_INTERVAL_MS);

    if (refills > 0) {
      const newCount = Math.min(MAX_FREE_BIDS, row.freeBidsRemaining + refills);
      const newLastRefill =
        newCount >= MAX_FREE_BIDS
          ? now
          : new Date(row.lastRefillAt.getTime() + refills * REFILL_INTERVAL_MS);

      row = await prisma.bidTracker.update({
        where: { id: 'default' },
        data: {
          freeBidsRemaining: newCount,
          lastRefillAt: newLastRefill,
        },
      });
    }
  }

  return formatState(row);
}

export async function adjustBidTracker(delta: number): Promise<BidTrackerState> {
  const current = await getBidTracker();
  const nextCount = Math.max(0, Math.min(MAX_FREE_BIDS, current.freeBidsRemaining + delta));
  const now = new Date();

  // If dropping below max from 6, start the 120h refill clock from now
  const shouldResetClock = current.freeBidsRemaining >= MAX_FREE_BIDS && nextCount < MAX_FREE_BIDS;

  const updated = await prisma.bidTracker.update({
    where: { id: 'default' },
    data: {
      freeBidsRemaining: nextCount,
      ...(shouldResetClock || nextCount >= MAX_FREE_BIDS ? { lastRefillAt: now } : {}),
    },
  });

  return formatState(updated);
}

export async function setBidTracker(freeBidsRemaining: number): Promise<BidTrackerState> {
  const current = await getBidTracker();
  const clamped = Math.max(0, Math.min(MAX_FREE_BIDS, Math.round(freeBidsRemaining)));
  const now = new Date();
  const shouldResetClock = current.freeBidsRemaining >= MAX_FREE_BIDS && clamped < MAX_FREE_BIDS;

  const updated = await prisma.bidTracker.update({
    where: { id: 'default' },
    data: {
      freeBidsRemaining: clamped,
      ...(shouldResetClock || clamped >= MAX_FREE_BIDS ? { lastRefillAt: now } : {}),
    },
  });

  return formatState(updated);
}
