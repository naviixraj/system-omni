export interface NicheCategory {
  id: string;
  label: string;
  keywords: string[];
}

export const NICHE_CATEGORIES: NicheCategory[] = [
  {
    id: 'frontend',
    label: 'Frontend & UI Tweaks',
    keywords: [
      'Tailwind fix',
      'CSS alignment',
      'mobile responsive',
      'Figma to HTML',
      'React component',
      'dark mode',
    ],
  },
  {
    id: 'bugfix',
    label: 'Bug Fixes & Quick Deploys',
    keywords: [
      'Vercel deploy',
      'Firebase setup',
      'GitHub Pages',
      'JavaScript error',
      'form not working',
    ],
  },
  {
    id: 'performance',
    label: 'Performance & Polish',
    keywords: [
      'PageSpeed',
      'website speed',
      'mobile optimization',
      'image compression',
      'navbar fix',
    ],
  },
  {
    id: 'quickbuild',
    label: 'Quick Builds',
    keywords: [
      'one page website',
      'student portfolio',
      'quiz app',
      'HTML email template',
      'landing page clone',
    ],
  },
];

export const SPECIFIC_STACK_TAGS = [
  'React',
  'Tailwind',
  'Firebase',
  'Vercel',
  'CSS',
  'PageSpeed',
] as const;

const SPECIFIC_TOOLS_FOR_FULLSTACK = [
  'react',
  'next',
  'tailwind',
  'firebase',
  'vercel',
  'node',
  'typescript',
  'css',
  'html',
  'figma',
  'prisma',
  'supabase',
  'postgres',
  'mongodb',
  'pagespeed',
];

const NON_INDIA_REGION_REGEX =
  /\b(?:uk|u\.k\.|united kingdom|usa|u\.s\.a\.|united states|us only|canada|germany|australia|europe|eu only|north america)\b[^.]{0,30}\b(?:only|based|residents?|citizens?|applicants?|freelancers?)\b|\b(?:only|based in|located in|residents? of)\s+(?:the\s+)?(?:uk|us|usa|canada|germany|australia|europe|uk\/canada\/germany)\b/i;

export interface FirstWinConfig {
  minBudgetUsd: number;
  maxBudgetUsd: number;
  maxBids: number;
  postedWithinMinutes: number | null; // null = any time
  requireFixedPrice: boolean;
  requirePaymentVerified: boolean;
  excludeNoise: boolean;
}

export const DEFAULT_FIRST_WIN_CONFIG: FirstWinConfig = {
  minBudgetUsd: 10,
  maxBudgetUsd: 50,
  maxBids: 20, // Exclude 20+ proposals by default; < 10 gets +25 bonus pts
  postedWithinMinutes: 120, // Exclude > 2 hours ago; < 30m gets +25 bonus pts
  requireFixedPrice: true,
  requirePaymentVerified: true,
  excludeNoise: true,
};

export interface FirstWinEvaluation {
  score: number; // 0 - 100
  checks: {
    freshness30m: boolean;
    lowBids10: boolean;
    clientTrust: boolean;
    edgeFactor: boolean;
    hasUrl: boolean;
  };
  reasons: string[];
  detectedStack: string[];
  extractedUrl: string | null;
  isInr: boolean;
  estimatedUsdRange: { min: number; max: number } | null;
  isFixedPrice: boolean;
}

const APPROX_USD_RATES: Record<string, number> = {
  '$': 1,
  'USD': 1,
  '₹': 0.012,
  'INR': 0.012,
  '£': 1.27,
  'GBP': 1.27,
  '€': 1.08,
  'EUR': 1.08,
};

export function inferBudgetUsd(job: any): { min: number; max: number; isFixed: boolean } | null {
  const budgetStr = String(job?.budget || '');
  const isHourly =
    job?.budgetType === 'HOURLY' || /\/hr\b|hourly|per hour/i.test(budgetStr);

  if (typeof job?.budgetMinUsd === 'number' && typeof job?.budgetMaxUsd === 'number') {
    return { min: job.budgetMinUsd, max: job.budgetMaxUsd, isFixed: !isHourly };
  }

  const nums = budgetStr.match(/\d[\d,]*(\.\d+)?/g);
  if (!nums || nums.length === 0) return null;

  let rate = 1;
  for (const [symbol, r] of Object.entries(APPROX_USD_RATES)) {
    if (budgetStr.includes(symbol)) {
      rate = r;
      break;
    }
  }

  const parsed = nums
    .map((n) => parseFloat(n.replace(/,/g, '')))
    .filter((n) => !isNaN(n));
  if (parsed.length === 0) return null;

  const min = Math.round(parsed[0] * rate);
  const max = Math.round((parsed[1] ?? parsed[0]) * rate);
  return { min, max, isFixed: !isHourly };
}

export function extractWebsiteUrl(text?: string | null): string | null {
  if (!text) return null;
  const match = text.match(/(?:https?:\/\/|www\.)[^\s<>"')]+/i);
  if (!match) return null;
  const raw = match[0].replace(/[.,;:!?)]+$/, '');
  return raw.startsWith('http') ? raw : `https://${raw}`;
}

export function detectStackTags(job: any): string[] {
  const haystack = `${job?.title || ''} ${job?.description || ''}`.toLowerCase();
  return SPECIFIC_STACK_TAGS.filter((tag) => haystack.includes(tag.toLowerCase()));
}

export function evaluateFirstWin(job: any): FirstWinEvaluation {
  const postedTime = job?.postedAt
    ? new Date(job.postedAt).getTime()
    : job?.createdAt
    ? new Date(job.createdAt).getTime()
    : 0;

  const ageMs = postedTime > 0 ? Date.now() - postedTime : Infinity;
  const freshness30m = ageMs <= 30 * 60 * 1000;
  const lowBids10 = typeof job?.bidCount === 'number' && job.bidCount < 10;

  const verified = Boolean(job?.paymentVerified);
  const deposit = Boolean(job?.depositMade);
  const clientTrust = verified && deposit;
  const trustPts = (verified ? 10 : 0) + (deposit ? 10 : 0);

  const isInr = /₹|\bINR\b/i.test(String(job?.budget || ''));
  const detectedStack = detectStackTags(job);
  const edgeFactor = isInr || detectedStack.length > 0;

  const extractedUrl = extractWebsiteUrl(job?.description);
  const hasUrl = Boolean(extractedUrl);

  const score =
    (freshness30m ? 25 : 0) +
    (lowBids10 ? 25 : 0) +
    trustPts +
    (edgeFactor ? 15 : 0) +
    (hasUrl ? 15 : 0);

  const reasons: string[] = [];
  if (freshness30m) reasons.push('< 30m');
  if (typeof job?.bidCount === 'number') {
    reasons.push(`${job.bidCount} Bids`);
  }
  if (verified) reasons.push(deposit ? 'Verified + Deposit' : 'Verified');
  if (isInr) reasons.push('INR');
  for (const tag of detectedStack.slice(0, 2)) {
    reasons.push(tag);
  }
  if (hasUrl) reasons.push('Has URL');

  const range = inferBudgetUsd(job);
  const isFixedPrice = range ? range.isFixed : job?.budgetType === 'FIXED';

  return {
    score,
    checks: {
      freshness30m,
      lowBids10,
      clientTrust,
      edgeFactor,
      hasUrl,
    },
    reasons,
    detectedStack,
    extractedUrl,
    isInr,
    estimatedUsdRange: range ? { min: range.min, max: range.max } : null,
    isFixedPrice,
  };
}

export function matchesNicheKeywords(job: any, selectedKeywords: string[]): boolean {
  if (selectedKeywords.length === 0) return true;
  const haystack = `${job?.title || ''} ${job?.description || ''}`.toLowerCase();
  return selectedKeywords.some((kw) => {
    const lower = kw.toLowerCase();
    if (haystack.includes(lower)) return true;
    const tokens = lower.split(/\s+/).filter((t) => t.length > 2);
    return tokens.length > 1 && tokens.every((t) => haystack.includes(t));
  });
}

export function hasNoiseKeyword(job: any): boolean {
  const haystack = `${job?.title || ''} ${job?.description || ''}`.toLowerCase();
  if (haystack.includes('no experience required')) return true;
  if (haystack.includes('web development')) return true;

  // Exclude broad "Full Stack" posts that don't mention any specific tools
  if (/\bfull[\s-]?stack\b/i.test(haystack)) {
    const hasSpecificTool = SPECIFIC_TOOLS_FOR_FULLSTACK.some((t) => haystack.includes(t));
    if (!hasSpecificTool) return true;
  }

  // Exclude explicit non-India region restrictions unless India is explicitly included
  if (NON_INDIA_REGION_REGEX.test(haystack) && !/\bindia\b/i.test(haystack)) {
    return true;
  }

  return false;
}

export const REVERSE_RISK_LINE =
  'To keep this zero-risk for you, I can build or fix the first section as a quick preview before we lock in the full milestone.';

export function buildMiniAuditSentence(job: any, extractedUrl?: string | null): string | null {
  const site = job?.websiteUrl || extractedUrl;
  const issue = job?.issueDetected;
  if (!site || !issue) return null;

  switch (issue) {
    case 'NO_WEBSITE':
      return `I checked ${site} and noticed you don't have a dedicated live website yet, which is costing you direct customer inquiries.`;
    case 'SLOW_LOAD':
      return `I ran a quick check on ${site} and noticed slow load times that are hurting mobile conversions.`;
    case 'NOT_MOBILE_FRIENDLY':
      return `I inspected ${site} on mobile and spotted layout/viewport issues that make it hard for phone visitors to navigate.`;
    case 'ERROR':
      return `I checked ${site} and noticed it is currently returning an error/downtime issue for visitors.`;
    default:
      return null;
  }
}

export function generateQuickPitch(
  job: any,
  evaluation: FirstWinEvaluation,
  options?: { reverseRisk?: boolean }
): string {
  const stackLabel =
    evaluation.detectedStack.length > 0
      ? evaluation.detectedStack.join(', ')
      : 'React, Tailwind CSS, and modern web tooling';

  const miniAudit = buildMiniAuditSentence(job, evaluation.extractedUrl);
  const siteNote = miniAudit
    ? ` ${miniAudit}`
    : evaluation.extractedUrl
    ? ` I already checked your site (${evaluation.extractedUrl}) and spotted quick fixes I can start on right away.`
    : '';

  const closingLine = options?.reverseRisk
    ? REVERSE_RISK_LINE
    : `Happy to share a quick plan or start immediately—let's connect!`;

  return (
    `Hi, I read your project "${job?.title || 'web task'}" and can complete this cleanly using ${stackLabel} within a few hours.${siteNote} ` +
    `I focus on fast, responsive, bug-free delivery with clear milestone updates so you can verify everything live before wrap-up. ` +
    closingLine
  );
}
