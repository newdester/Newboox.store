import { createHash, timingSafeEqual } from 'node:crypto';
import { rateLimit, sendRateHeaders } from '../_lib/rate-limit.js';

const digest = value => createHash('sha256').update(value, 'utf8').digest();

export default function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'Método não permitido.' });
  }

  const quota = rateLimit(request, 'cakto-webhook', { limit: 120, windowMs: 60_000 });
  sendRateHeaders(response, quota);
  if (!quota.allowed) return response.status(429).json({ error: 'Limite de notificações excedido.' });

  const configuredSecret = process.env.CAKTO_WEBHOOK_SECRET;
  if (!configuredSecret) return response.status(503).json({ error: 'Webhook da Cakto sem segredo configurado.' });

  let payload = request.body;
  if (typeof payload === 'string' || Buffer.isBuffer(payload)) {
    try {
      payload = JSON.parse(payload.toString());
    } catch {
      return response.status(400).json({ error: 'Corpo inválido.' });
    }
  }

  if (typeof payload?.secret !== 'string' ||
      !timingSafeEqual(digest(configuredSecret), digest(payload.secret))) {
    return response.status(401).json({ error: 'Segredo de webhook inválido.' });
  }

  const { event, data } = payload;
  if (typeof event !== 'string' || !/^[a-z0-9_]{1,64}$/.test(event) ||
      !data || typeof data !== 'object') {
    return response.status(400).json({ error: 'Notificação da Cakto inválida.' });
  }

  console.info('Notificação Cakto recebida', {
    event,
    orderCount: Array.isArray(data) ? data.length : Number(Boolean(data.id)),
  });
  return response.status(200).json({ received: true });
}
