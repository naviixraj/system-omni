import prisma from './prisma';

const GLOBAL_EXPIRY_DAYS = 14;
const LOCAL_EXPIRY_DAYS = 30;

/**
 * Automatically removes expired discovery inbox leads (`status: 'SAVED'`)
 * while preserving all leads moved to the CRM pipeline (`QUEUED`, `PITCHED`, `WON`).
 */
export async function cleanupExpiredLeads(): Promise<number> {
  const now = Date.now();
  const globalCutoff = new Date(now - GLOBAL_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
  const localCutoff = new Date(now - LOCAL_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  try {
    const [globalResult, localResult] = await Promise.all([
      prisma.lead.deleteMany({
        where: {
          status: 'SAVED',
          leadType: 'GLOBAL',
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

    const totalRemoved = globalResult.count + localResult.count;
    if (totalRemoved > 0) {
      console.log(
        `[CLEANUP] Removed ${totalRemoved} expired SAVED leads (global: ${globalResult.count}, local: ${localResult.count}).`
      );
    }
    return totalRemoved;
  } catch (error) {
    console.error('[CLEANUP] Failed to remove expired leads:', error);
    return 0;
  }
}
