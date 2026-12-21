export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET() {
  try {
    const now = new Date();
    const activeInboxWhere = {
      status: 'SAVED',
      OR: [
        { expiresAt: null },
        { expiresAt: { gt: now } },
      ],
    };

    const [discovered, queued, pitched, won, recentProjects] = await Promise.all([
      prisma.lead.count({ where: activeInboxWhere }),
      prisma.lead.count({ where: { status: 'QUEUED' } }),
      prisma.lead.count({ where: { status: 'PITCHED' } }),
      prisma.lead.count({ where: { status: 'WON' } }),
      prisma.lead.findMany({
        where: activeInboxWhere,
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
    ]);

    return NextResponse.json({
      discovered,
      active: queued + pitched + won,
      pitched,
      won,
      recentProjects,
    });
  } catch (error) {
    console.error("Failed to fetch dashboard stats:", error);
    return NextResponse.json({ error: 'Database unavailable' }, { status: 500 });
  }
}
