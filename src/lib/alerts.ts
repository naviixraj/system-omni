import { formatBudget, formatPlatformName } from './format';

export interface HighScoreLeadAlert {
  title: string;
  score: number;
  bidCount: number | null;
  budget: string | null;
  platform: string;
  url: string;
}

export async function sendHighScoreAlerts(alerts: HighScoreLeadAlert[]): Promise<number> {
  if (alerts.length === 0) return 0;

  const discordUrl = process.env.DISCORD_WEBHOOK_URL?.trim();
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const telegramChatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!discordUrl && !(telegramToken && telegramChatId)) {
    console.warn(
      `[ALERTS] ${alerts.length} lead(s) scored 85+, but DISCORD_WEBHOOK_URL and TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID are not configured. Skipping webhook.`
    );
    return 0;
  }

  let sent = 0;

  for (const lead of alerts) {
    const bidsText = typeof lead.bidCount === 'number' ? `${lead.bidCount} bids` : 'N/A';
    const budgetText = formatBudget(lead.budget);
    const platformText = formatPlatformName(lead.platform);

    const tasks: Promise<void>[] = [];

    if (discordUrl) {
      const content = [
        `**${lead.title}**`,
        `Score: **${lead.score}/100** | Bids: **${bidsText}** | Budget: **${budgetText}** | Platform: **${platformText}**`,
        lead.url,
      ].join('\n');

      tasks.push(
        fetch(discordUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content }),
          signal: AbortSignal.timeout(5000),
        })
          .then((res) => {
            if (!res.ok) console.warn(`[ALERTS] Discord webhook returned ${res.status}`);
          })
          .catch((err) => {
            console.warn('[ALERTS] Discord webhook failed:', err?.message || err);
          })
      );
    }

    if (telegramToken && telegramChatId) {
      const text = [
        `🔥 ${lead.title}`,
        `Score: ${lead.score}/100 | Bids: ${bidsText} | Budget: ${budgetText} | Platform: ${platformText}`,
        lead.url,
      ].join('\n');

      tasks.push(
        fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: telegramChatId,
            text,
            disable_web_page_preview: true,
          }),
          signal: AbortSignal.timeout(5000),
        })
          .then((res) => {
            if (!res.ok) console.warn(`[ALERTS] Telegram webhook returned ${res.status}`);
          })
          .catch((err) => {
            console.warn('[ALERTS] Telegram webhook failed:', err?.message || err);
          })
      );
    }

    await Promise.allSettled(tasks);
    sent++;
  }

  return sent;
}
