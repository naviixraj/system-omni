export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import { adjustBidTracker, getBidTracker, setBidTracker } from '@/lib/bid-tracker';

export async function GET() {
  try {
    const tracker = await getBidTracker();
    return NextResponse.json(tracker);
  } catch (error) {
    console.error('Failed to fetch bid tracker:', error);
    return NextResponse.json({ error: 'Failed to fetch bid tracker' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const tracker =
      typeof body.freeBidsRemaining === 'number'
        ? await setBidTracker(body.freeBidsRemaining)
        : await adjustBidTracker(typeof body.delta === 'number' ? body.delta : 0);

    return NextResponse.json(tracker);
  } catch (error) {
    console.error('Failed to update bid tracker:', error);
    return NextResponse.json({ error: 'Failed to update bid tracker' }, { status: 500 });
  }
}
