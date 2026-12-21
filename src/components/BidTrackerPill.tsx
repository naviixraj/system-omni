'use client';

import { Minus, Plus, Ticket } from 'lucide-react';

interface BidTrackerPillProps {
  freeBids: number | null;
  maxBids?: number;
  onAdjust: (delta: number) => void;
  updating?: boolean;
}

export default function BidTrackerPill({
  freeBids,
  maxBids = 6,
  onAdjust,
  updating = false,
}: BidTrackerPillProps) {
  const count = freeBids ?? maxBids;
  const isLow = count <= 2;

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium shrink-0 ${
        isLow
          ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          : 'bg-white/[0.04] border-white/[0.1] text-neutral-200'
      }`}
      title="Free Freelancer bids remaining (auto-refills +1 every 120h, max 6)"
    >
      <Ticket size={13} className={isLow ? 'text-amber-400' : 'text-emerald-400'} />
      <span className="font-mono font-semibold tabular-nums">
        Bids: {freeBids === null ? '—' : `${count}/${maxBids}`}
      </span>
      <div className="flex items-center gap-0.5 ml-1 pl-1.5 border-l border-white/[0.1]">
        <button
          type="button"
          onClick={() => onAdjust(-1)}
          disabled={updating || freeBids === null || count <= 0}
          className="w-5 h-5 flex items-center justify-center rounded hover:bg-white/[0.1] disabled:opacity-35 cursor-pointer"
          aria-label="Decrease remaining bids"
          title="Spend / subtract 1 bid"
        >
          <Minus size={11} />
        </button>
        <button
          type="button"
          onClick={() => onAdjust(1)}
          disabled={updating || freeBids === null || count >= maxBids}
          className="w-5 h-5 flex items-center justify-center rounded hover:bg-white/[0.1] disabled:opacity-35 cursor-pointer"
          aria-label="Increase remaining bids"
          title="Restore / add 1 bid"
        >
          <Plus size={11} />
        </button>
      </div>
    </div>
  );
}
