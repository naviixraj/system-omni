import prisma from './prisma';

const GLOBAL_FALLBACK_EXPIRY_DAYS = 7;
const LOCAL_EXPIRY_DAYS = 30;
const FREELANCER_PREFIX = 'https://www.freelancer.com/projects/';

async function pruneGhostFreelancerLeads(
  now: Date,
  batchLimit: number
): Promise<{ removed: number; remainingUnverified: number }> {
  let removed = 0;

  try {
    const whereClause = {
      status: 'SAVED',
      platform: 'FREELANCER',
      url: { startsWith: FREELANCER_PREFIX },
      OR: [{ expiresAt: null }, { expiresAt: { lte: now } }],
    };

    const candidates = await prisma.lead.findMany({
      where: whereClause,
      select: { id: true, url: true },
      orderBy: { createdAt: 'asc' },
      take: batchLimit,
    });

    if (candidates.length === 0) {
      return { removed: 0, remainingUnverified: 0 };
    }

    const batches: typeof candidates[] = [];
    for (let i = 0; i < candidates.length; i += 50) {
      batches.push(candidates.slice(i, i + 50));
    }

    const nowMs = now.getTime();

    await Promise.all(
      batches.map(async (batch) => {
        const seoToLeadId = new Map<string, string>();
        const params = new URLSearchParams({ compact: 'true' });

        for (const lead of batch) {
          const seoUrl = lead.url.slice(FREELANCER_PREFIX.length).replace(/\/+$/, '');
          if (seoUrl) {
            seoToLeadId.set(seoUrl, lead.id);
            params.append('seo_urls[]', seoUrl);
          }
        }

        if (seoToLeadId.size === 0) return;

        try {
          const res = await fetch(
            `https://www.freelancer.com/api/projects/0.1/projects/?${params.toString()}`,
            { signal: AbortSignal.timeout(7000) }
          );
          if (!res.ok) return;

          const data = await res.json();
          if (data.status !== 'success' || !Array.isArray(data.result?.projects)) return;

          const seenSeo = new Set<string>();
          const idsToDelete: string[] = [];
          const updates: Array<{ id: string; postedAt: Date | null; expiresAt: Date }> = [];

          for (const p of data.result.projects) {
            const seo = String(p.seo_url || '').replace(/\/+$/, '');
            if (!seo) continue;
            seenSeo.add(seo);

            const leadId = seoToLeadId.get(seo);
            if (!leadId) continue;

            const postedAt = p.time_submitted ? new Date(p.time_submitted * 1000) : null;
            const bidDays = typeof p.bidperiod === 'number' && p.bidperiod > 0 ? p.bidperiod : 7;
            const expiresAt = postedAt
              ? new Date(postedAt.getTime() + bidDays * 24 * 60 * 60 * 1000)
              : new Date(nowMs + bidDays * 24 * 60 * 60 * 1000);

            const isClosedOrExpired =
              Boolean(p.deleted) ||
              p.status !== 'active' ||
              (p.frontend_project_status && p.frontend_project_status !== 'open') ||
              expiresAt.getTime() <= nowMs;

            if (isClosedOrExpired) {
              idsToDelete.push(leadId);
            } else {
              updates.push({ id: leadId, postedAt, expiresAt });
            }
          }

          for (const [seo, leadId] of seoToLeadId.entries()) {
            if (!seenSeo.has(seo)) {
              idsToDelete.push(leadId);
            }
          }

          if (idsToDelete.length > 0) {
            const del = await prisma.lead.deleteMany({
              where: { id: { in: idsToDelete }, status: 'SAVED' },
            });
            removed += del.count;
          }

          if (updates.length > 0) {
            await Promise.all(
              updates.map((u) =>
                prisma.lead.update({
                  where: { id: u.id },
                  data: {
                    ...(u.postedAt ? { postedAt: u.postedAt } : {}),
                    expiresAt: u.expiresAt,
                  },
                })
              )
            );
          }
        } catch (err) {
          console.warn('[CLEANUP] Freelancer batch verification skipped:', err);
        }
      })
    );

    const remainingUnverified = await prisma.lead.count({ where: whereClause });
    return { removed, remainingUnverified };
  } catch (error) {
    console.warn('[CLEANUP] Ghost Freelancer cleanup failed:', error);
    return { removed, remainingUnverified: 0 };
  }
}

/**
 * Automatically removes expired discovery inbox leads (`status: 'SAVED'`)
 * and verifies previously listed Freelancer projects against the live API,
 * while preserving all leads moved to the CRM pipeline (`QUEUED`, `PITCHED`, `WON`).
 */
export async function cleanupExpiredLeads(batchLimit = 250): Promise<{
  removed: number;
  remainingUnverified: number;
}> {
  const now = new Date();
  const nowMs = now.getTime();
  const globalCutoff = new Date(nowMs - GLOBAL_FALLBACK_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
  const localCutoff = new Date(nowMs - LOCAL_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  try {
    const [expiredByDeadline, staleGlobalResult, staleLocalResult] = await Promise.all([
      prisma.lead.deleteMany({
        where: {
          status: 'SAVED',
          expiresAt: { lte: now },
        },
      }),
      prisma.lead.deleteMany({
        where: {
          status: 'SAVED',
          leadType: 'GLOBAL',
          expiresAt: null,
          OR: [
            { postedAt: { lt: globalCutoff } },
            { postedAt: null, createdAt: { lt: globalCutoff } },
          ],
        },
      }),
      prisma.lead.deleteMany({
        where: {
          status: 'SAVED',
          leadType: 'LOCAL',
          createdAt: { lt: localCutoff },
        },
      }),
    ]);

    const { removed: ghostRemoved, remainingUnverified } = await pruneGhostFreelancerLeads(
      now,
      batchLimit
    );

    const totalRemoved =
      ghostRemoved +
      expiredByDeadline.count +
      staleGlobalResult.count +
      staleLocalResult.count;

    if (totalRemoved > 0) {
      console.log(
        `[CLEANUP] Removed ${totalRemoved} expired/ghost SAVED leads (ghosts: ${ghostRemoved}, deadline: ${expiredByDeadline.count}, staleGlobal: ${staleGlobalResult.count}, staleLocal: ${staleLocalResult.count}). Remaining unverified: ${remainingUnverified}`
      );
    }

    return { removed: totalRemoved, remainingUnverified };
  } catch (error) {
    console.error('[CLEANUP] Failed to remove expired leads:', error);
    return { removed: 0, remainingUnverified: 0 };
  }
}
