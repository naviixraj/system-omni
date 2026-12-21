export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET() {
  try {
    // STRICT DEDUPLICATION: Only show leads that have NOT been moved to the Pipeline yet.
    // In our schema, new leads default to "SAVED". 
    // When added to pipeline, they become "QUEUED", "PITCHED", or "WON".
    const now = new Date();
    const jobs = await prisma.lead.findMany({
      where: {
        status: 'SAVED', // 'SAVED' is the prisma default status for brand new leads
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: now } },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });
    
    return NextResponse.json(jobs);
  } catch (error) {
    console.error("Failed to fetch live jobs:", error);
    return NextResponse.json([], { status: 200 }); 
  }
}
