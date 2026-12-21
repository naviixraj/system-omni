export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { scrapeMarketplaces } from '@/lib/scrapers/marketplaces';
import { scrapeGoogleMapsDrip } from '@/lib/scrapers/google-maps';
import { scrapeSocial } from '@/lib/scrapers/social';
import { scrapeRemoteBoards } from '@/lib/scrapers/remote';
import { cleanupExpiredLeads } from '@/lib/cleanup';
import { evaluateFirstWin } from '@/lib/first-win';
import { sendHighScoreAlerts } from '@/lib/alerts';

async function executeCronCycle() {
  console.log("=== OMNI-CRON CYCLE INITIATED ===");
  const startTime = Date.now();
  const cycleStartedAt = new Date(startTime);
  
  let initialCount = 0;
  try {
    initialCount = await prisma.lead.count();
  } catch (e) {
    console.warn("Could not read initial lead count", e);
  }

  // Run ALL 4 global and local scraper modules with allSettled so one failure cannot halt others
  const moduleNames = ["Marketplaces (Freelancer/Upwork/Fiverr)", "Social (X/Reddit/LinkedIn)", "Remote Boards (RemoteOK/WWR/HN)", "Local Maps & OSM"];
  const results = await Promise.allSettled([
    scrapeMarketplaces(),
    scrapeSocial(),
    scrapeRemoteBoards(),
    scrapeGoogleMapsDrip()
  ]);

  const errors: string[] = [];
  const moduleStatuses: { [key: string]: 'SUCCESS' | 'ERROR' } = {};

  results.forEach((res, index) => {
    const mod = moduleNames[index];
    if (res.status === 'fulfilled') {
      moduleStatuses[mod] = 'SUCCESS';
    } else {
      moduleStatuses[mod] = 'ERROR';
      const reasonMsg = res.reason?.message || String(res.reason || 'Unknown error');
      console.error(`[CRON ERROR] Module '${mod}' failed:`, reasonMsg);
      errors.push(`${mod}: ${reasonMsg}`);
    }
  });

  let afterScrapeCount = initialCount;
  try {
    afterScrapeCount = await prisma.lead.count();
  } catch (e) {
    console.warn("Could not read post-scrape lead count", e);
  }

  const { removed: expiredLeadsRemoved } = await cleanupExpiredLeads(250);

  let alertsSent = 0;
  try {
    const newLeads = await prisma.lead.findMany({
      where: {
        createdAt: { gte: cycleStartedAt },
        status: 'SAVED',
        leadType: 'GLOBAL',
      },
    });

    const highScoreAlerts = newLeads
      .map((lead) => ({ lead, evalResult: evaluateFirstWin(lead) }))
      .filter((item) => item.evalResult.score >= 85)
      .map(({ lead, evalResult }) => ({
        title: lead.title,
        score: evalResult.score,
        bidCount: lead.bidCount ?? null,
        budget: lead.budget ?? null,
        platform: lead.platform,
        url: lead.url,
      }));

    if (highScoreAlerts.length > 0) {
      alertsSent = await sendHighScoreAlerts(highScoreAlerts);
    }
  } catch (alertErr) {
    console.warn('[CRON] High-score alert check failed:', alertErr);
  }

  let finalCount = afterScrapeCount;
  try {
    finalCount = await prisma.lead.count();
  } catch (e) {
    console.warn("Could not read final lead count", e);
  }

  const durationMs = Date.now() - startTime;
  const newLeadsFound = Math.max(0, afterScrapeCount - initialCount);

  return {
    success: errors.length < moduleNames.length, // considered success as long as at least 1 module ran
    message: errors.length === 0 
      ? `Omni-Cron completed successfully. Found ${newLeadsFound} new leads${expiredLeadsRemoved > 0 ? `, removed ${expiredLeadsRemoved} expired` : ''}.`
      : `Omni-Cron partially synced. ${errors.length} module(s) encountered network issues. Found ${newLeadsFound} new leads${expiredLeadsRemoved > 0 ? `, removed ${expiredLeadsRemoved} expired` : ''}.`,
    newLeadsFound,
    expiredLeadsRemoved,
    alertsSent,
    totalLeads: finalCount,
    moduleStatuses,
    errors,
    durationMs,
    timestamp: new Date().toISOString()
  };
}

export async function GET() {
  try {
    const report = await executeCronCycle();
    return NextResponse.json(report, { status: report.success ? 200 : 500 });
  } catch (error: any) {
    console.error("Critical Cron Failure:", error);
    return NextResponse.json({ 
      success: false, 
      error: error?.message || "Critical cron cycle failure",
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}

export async function POST() {
  return GET();
}
