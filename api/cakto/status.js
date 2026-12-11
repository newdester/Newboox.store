import { caktoCredentialsConfigured, caktoRequest } from '../_lib/cakto.js';
import { rateLimit, sendRateHeaders } from '../_lib/rate-limit.js';

const STATUS = {
  paid: 'approved',
  waiting_payment: 'pending',
  processing: 'in_process',
  authorized: 'in_process',
  partially_paid: 'pending',
  refused: 'rejected',
  blocked: 'rejected',
  canceled: 'cancelled',
  expired: 'expired',
  timeout: 'expired',
  refunded: 'refunded',
  chargedback: 'charged_back',
  prechargeback: 'in_process'
};

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Método não permitido.' });
  }
  const quota = rateLimit(request, 'cakto-status', { limit: 30, windowMs: 60_000 });
  sendRateHeaders(response, quota);
  if (!quota.allowed) return response.status(429).json({ error: 'Muitas consultas. Aguarde alguns instantes.' });
  if (!caktoCredentialsConfigured()) return response.status(503).json({ error: 'Consulta de Pix da Cakto indisponível.' });
  const id = String(request.query?.orderId || request.query?.paymentId || '');
  if (!/^[a-zA-Z0-9_-]{8,255}$/.test(id)) return response.status(400).json({ error: 'Identificador de pagamento inválido.' });
  try {
    const order = await caktoRequest(`/orders/${encodeURIComponent(id)}/`);
    const rawStatus = String(order.status || '').toLowerCase();
    return response.status(200).json({
      provider: 'cakto',
      orderId: String(order.id || id),
      paymentId: String(order.id || id),
      status: STATUS[rawStatus] || 'pending',
      statusDetail: rawStatus,
      amount: Number(order.amount) || 0,
      currency: String(order.currency || 'BRL')
    });
  } catch (error) {
    console.error('Cakto order lookup failed', { status: Number(error.status) || 0 });
    return response.status(Number(error.status) === 404 ? 404 : 502).json({ error: 'Não foi possível consultar o status do Pix.' });
  }
}
