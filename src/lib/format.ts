const PLATFORM_LABELS: Record<string, string> = {
  UPWORK: 'Upwork',
  FREELANCER: 'Freelancer',
  FIVERR: 'Fiverr',
  'FIVERR PRO': 'Fiverr Pro',
  REMOTEOK: 'RemoteOK',
  WEWORKREMOTELY: 'WeWorkRemotely',
  HACKER_NEWS: 'Hacker News',
  OPEN_STREET_MAP: 'Local Maps',
  GOOGLE_MAPS: 'Google Maps',
  'X (TWITTER)': 'X / Twitter',
  'REDDIT (r/forhire)': 'Reddit r/forhire',
  'REDDIT (r/slavelabour)': 'Reddit r/slavelabour',
  LINKEDIN: 'LinkedIn',
  WELLFOUND: 'Wellfound',
  GURU: 'Guru',
  PEOPLEPERHOUR: 'PeoplePerHour',
};

export function formatPlatformName(platform?: string | null): string {
  if (!platform) return 'Unknown';
  if (PLATFORM_LABELS[platform]) return PLATFORM_LABELS[platform];
  return platform
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatBudget(budget?: string | null, fallback = 'Negotiable'): string {
  if (!budget) return fallback;
  const cleaned = budget
    .replace(/\bundefined\b/gi, '')
    .replace(/\bnull\b/gi, '')
    .replace(/[-–]\s*[£$₹€]?\s*$/g, '')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '–') return fallback;
  return cleaned;
}

export function formatCount(value: number | undefined | null): string {
  return (value ?? 0).toLocaleString();
}

export function formatTimeLeft(expiresAt?: string | Date | null): string | null {
  if (!expiresAt) return null;
  const target = new Date(expiresAt).getTime();
  if (isNaN(target)) return null;
  const diffMs = target - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 24) return `Ends in ${Math.max(1, hours)}h`;
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return `Ends in ${days}d`;
}

export function extractLeadEmail(job: any): string | null {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  for (const field of [job?.email, job?.contactInfo, job?.description]) {
    if (typeof field === 'string') {
      const match = field.match(emailRegex);
      if (match) return match[0];
    }
  }
  return null;
}
