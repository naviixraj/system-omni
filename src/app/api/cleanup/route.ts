export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cleanupExpiredLeads } from '@/lib/cleanup';

export async function POST() {
  try {
    const result = await cleanupExpiredLeads(500);
    const totalActiveLeads = await prisma.lead.count({
      where: {
        status: 'SAVED',
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    });

    return NextResponse.json({
      success: true,
      removed: result.removed,
      remainingUnverified: result.remainingUnverified,
      totalActiveLeads,
    });
  } catch (error: any) {
    console.error('Cleanup endpoint failed:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Cleanup failed' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return POST();
}
