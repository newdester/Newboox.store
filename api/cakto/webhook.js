import { createHmac, timingSafeEqual } from 'node:crypto';
import { caktoOfferIdFor, caktoWebhookSecret } from '../_lib/cakto.js';
import { rateLimit, sendRateHeaders } from '../_lib/rate-limit.js';
import { sendMetaPurchase } from '../_lib/meta-capi.js';
import { AIRFRYER_PRODUCT, STORE_PRODUCTS } from '../../assets/js/product-catalog.js';

const header = (request, name) => String(request.headers?.[name.toLowerCase()] || '');
const sameSecret = (left, right) => {
  const a = Buffer.from(String(left || ''), 'utf8');
  const b = Buffer.from(String(right || ''), 'utf8');
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
};

function rawBodyFor(request) {
  if (Buffer.isBuffer(request.rawBody)) return request.rawBody;
  if (typeof request.rawBody === 'string') return Buffer.from(request.rawBody, 'utf8');
  if (Buffer.isBuffer(request.body)) return request.body;
  if (typeof request.body === 'string') return Buffer.from(request.body, 'utf8');
  return null;
}

function signatureIsValid(rawBody, timestamp, signature, secret) {
  const timestampNumber = Number(timestamp);
  if (!rawBody || !Number.isInteger(timestampNumber) || Math.abs(Date.now() / 1000 - timestampNumber) > 300) return false;
  const received = String(signature).split(',').map(value => value.trim()).find(value => value.startsWith('v1='));
  if (!received) return false;
  const expected = `v1=${createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex')}`;
  return sameSecret(received, expected);
}

function orderRecords(data) {
  if (Array.isArray(data)) return data.filter(item => item && typeof item === 'object');
  return data && typeof data === 'object' ? [data] : [];
}

function asMetaPayment(order, product) {
  const customer = order.customer || {};
  const address = order.address || {};
  const nameParts = String(customer.name || '').trim().split(/\s+/).filter(Boolean);
  const amount = Number(order.amount);
  const packageQuantity = Math.max(1, Math.min(10, Number(order.quantity) || 1));
  const quantity = Math.max(1, Math.min(20, Number(order.metadata?.quantity) || packageQuantity * Number(product?.units || 1)));
  const baseUrl = String(process.env.PUBLIC_BASE_URL || 'https://newboox.store').replace(/\/$/, '');
  return {
    id: String(order.id),
    metaEventId: `cakto_order_${order.id}`,
    status: order.status === 'paid' ? 'approved' : String(order.status || ''),
    transaction_amount: Number.isFinite(amount) ? amount : 0,
    currency_id: String(order.currency || product?.currency || 'BRL'),
    date_approved: order.paidAt || order.createdAt || '',
    external_reference: `cakto:${order.id}`,
    payer: { email: String(customer.email || '') },
    metadata: {
      product_id: product?.id || 'aquablast-unit-azul',
      ...(product?.color ? { color: product.color } : {}),
      quantity,
      customer_email: String(customer.email || ''),
      customer_phone: String(customer.phone || '').replace(/\D/g, '').slice(0, 15),
      customer_first_name: nameParts[0] || '',
      customer_last_name: nameParts.slice(1).join(' ').slice(0, 80),
      customer_city: String(address.city || ''),
      customer_state: String(address.state || ''),
      customer_zip: String(address.zipcode || '').replace(/\D/g, '').slice(0, 8),
      meta_fbp: String(order.fbp || ''),
      meta_fbc: String(order.fbc || ''),
      meta_source_url: `${baseUrl}${product?.url || '/agua'}`
    }
  };
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'Método não permitido.' });
  }

  const quota = rateLimit(request, 'cakto-webhook', { limit: 120, windowMs: 60_000 });
  sendRateHeaders(response, quota);
  if (!quota.allowed) return response.status(429).json({ error: 'Limite de notificações excedido.' });

  const secret = caktoWebhookSecret();
  if (!secret) return response.status(503).json({ error: 'Webhook da Cakto sem segredo configurado.' });

  const rawBody = rawBodyFor(request);
  let payload = request.body;
  if (Buffer.isBuffer(payload) || typeof payload === 'string') {
    try {
      payload = JSON.parse(payload.toString());
    } catch {
      return response.status(400).json({ error: 'Corpo inválido.' });
    }
  }
  if (!payload || typeof payload !== 'object') return response.status(400).json({ error: 'Notificação da Cakto inválida.' });

  const timestamp = header(request, 'x-cakto-timestamp');
  const signature = header(request, 'x-cakto-signature');
  const valid = timestamp || signature
    ? signatureIsValid(rawBody, timestamp, signature, secret)
    : sameSecret(payload.secret, secret);
  if (!valid) return response.status(401).json({ error: 'Assinatura ou segredo de webhook inválido.' });

  const event = String(payload.event || '');
  const records = orderRecords(payload.data);
  if (!/^[a-z0-9_]{1,64}$/.test(event) || !records.length) {
    return response.status(400).json({ error: 'Notificação da Cakto inválida.' });
  }

  const metaProducts = [...STORE_PRODUCTS.filter(product => product.id.startsWith('aquablast-')), AIRFRYER_PRODUCT];
  const productsByOfferId = new Map();
  for (const product of metaProducts) {
    const offerId = caktoOfferIdFor(product);
    if (!offerId) continue;
    productsByOfferId.set(offerId, [...(productsByOfferId.get(offerId) || []), product]);
  }
  if (event === 'purchase_approved' && productsByOfferId.size) {
    for (const order of records) {
      const offerId = String(order.offer?.id || '');
      const candidates = productsByOfferId.get(offerId) || [];
      if (order.status !== 'paid' || !candidates.length || !order.id) continue;
      const product = candidates.find(item => item.id === String(order.metadata?.product_id || '')) || candidates[0];
      const result = await sendMetaPurchase(asMetaPayment(order, product));
      if (!result.sent) {
        console.error('Cakto purchase accepted but Meta CAPI did not confirm', {
          eventId: result.eventId,
          status: result.status,
          reason: result.reason,
          error: result.error,
          fbtraceId: result.fbtraceId
        });
      }
    }
  }

  console.info('Notificação Cakto recebida', {
    event,
    orderCount: records.length,
    purchaseEvent: event === 'purchase_approved'
  });
  return response.status(200).json({ received: true });
}
