/**
 * Ready-to-deploy Cloudflare Worker for instant (<1s) Monobank Webhook -> Push relay.
 *
 * Setup (free tier):
 * 1. Deploy this file via `wrangler deploy` or Cloudflare Dashboard -> Workers.
 * 2. Optional secrets (`wrangler secret put ...`):
 *    - FCM_SERVER_KEY or NTFY_TOPIC_URL (e.g. https://ntfy.sh/<your-private-topic>)
 * 3. Copy the Worker HTTPS URL into NeuroMint -> Settings -> Monobank -> Instant Push Webhook.
 *
 * Monobank verifies the endpoint with a GET request (expects HTTP 200),
 * then POSTs StatementItem payloads immediately upon every card operation.
 */

const CURRENCY_SYMBOLS = {
  980: '₴',
  840: '$',
  978: '€',
  643: '₽',
  985: 'zł',
  826: '£',
};

function formatAmount(minorAmount, currencyCode) {
  const isIncome = minorAmount >= 0;
  const sign = isIncome ? '+' : '−';
  const absVal = Math.abs(minorAmount) / 100;
  const formatted = Number.isInteger(absVal) ? String(absVal) : absVal.toFixed(2);
  const sym = CURRENCY_SYMBOLS[currencyCode] || '₴';
  return `${sign}${formatted} ${sym}`;
}

export default {
  async fetch(request, env) {
    // 1. Monobank Webhook handshake verification (must return 200 OK)
    if (request.method === 'GET') {
      return new Response('ok', { status: 200 });
    }

    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return new Response('Bad Request', { status: 400 });
    }

    if (payload?.type !== 'StatementItem' || !payload?.data?.statementItem) {
      return new Response('ok', { status: 200 });
    }

    const item = payload.data.statementItem;
    const amountText = formatAmount(Number(item.amount) || 0, Number(item.currencyCode) || 980);
    const merchant = String(item.description || 'Monobank').trim();
    const title = `${amountText} · ${merchant}`;
    const body = String(item.comment || (Number(item.amount) >= 0 ? 'Доход' : 'Расход')).trim();

    // Optional relay to ntfy.sh or custom push endpoint
    if (env?.NTFY_TOPIC_URL) {
      await fetch(env.NTFY_TOPIC_URL, {
        method: 'POST',
        headers: {
          Title: title,
          Priority: 'high',
          Tags: Number(item.amount) >= 0 ? 'money_with_wings' : 'credit_card',
        },
        body,
      }).catch(() => {});
    }

    // Optional relay to Firebase Cloud Messaging (HTTP v1) when configured
    if (env?.FCM_ACCESS_TOKEN && env?.FCM_PROJECT_ID && env?.FCM_DEVICE_TOKEN) {
      await fetch(
        `https://fcm.googleapis.com/v1/projects/${env.FCM_PROJECT_ID}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.FCM_ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token: env.FCM_DEVICE_TOKEN,
              notification: { title, body },
              android: { priority: 'HIGH' },
              data: {
                txId: String(item.id || ''),
                accountId: String(payload.data.account || ''),
              },
            },
          }),
        }
      ).catch(() => {});
    }

    return new Response('ok', { status: 200 });
  },
};
