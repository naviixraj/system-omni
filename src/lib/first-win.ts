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

export const NOISE_EXCLUSION_KEYWORDS = [
  'web development',
  'full stack',
  'fullstack',
  'no experience required',
];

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
  maxBids: 10,
  postedWithinMinutes: 30,
  requireFixedPrice: true,
  requirePaymentVerified: true,
  excludeNoise: true,
};

export interface FirstWinEvaluation {
  score: number;
  total: number;
  checks: {
    recent: boolean;
    lowBids: boolean;
    paymentVerified: boolean;
    fixedBudget: boolean;
  };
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

export function evaluateFirstWin(
  job: any,
  config: FirstWinConfig = DEFAULT_FIRST_WIN_CONFIG
): FirstWinEvaluation {
  const postedTime = job?.postedAt
    ? new Date(job.postedAt).getTime()
    : job?.createdAt
    ? new Date(job.createdAt).getTime()
    : 0;

  const windowMinutes = config.postedWithinMinutes ?? 30;
  const recent = postedTime > 0 && Date.now() - postedTime <= windowMinutes * 60 * 1000;

  const lowBids =
    typeof job?.bidCount === 'number' && job.bidCount < config.maxBids;

  const paymentVerified = Boolean(job?.paymentVerified);

  const range = inferBudgetUsd(job);
  const isFixedPrice = range ? range.isFixed : job?.budgetType === 'FIXED';
  const fixedBudget = Boolean(
    range &&
      isFixedPrice &&
      range.min >= config.minBudgetUsd &&
      range.max <= config.maxBudgetUsd
  );

  const checks = { recent, lowBids, paymentVerified, fixedBudget };
  const score = [recent, lowBids, paymentVerified, fixedBudget].filter(Boolean).length;

  return {
    score,
    total: 4,
    checks,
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
    // Also match multi-word chip if all meaningful words appear in title/description
    const tokens = lower.split(/\s+/).filter((t) => t.length > 2);
    return tokens.length > 1 && tokens.every((t) => haystack.includes(t));
  });
}

export function hasNoiseKeyword(job: any): boolean {
  const haystack = `${job?.title || ''} ${job?.description || ''}`.toLowerCase();
  return NOISE_EXCLUSION_KEYWORDS.some((kw) => haystack.includes(kw));
}
