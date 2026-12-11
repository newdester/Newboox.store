import QRCode from 'qrcode';
import { caktoCredentialsConfigured, caktoOfferIdFor, caktoRequest } from '../_lib/cakto.js';
import { paymentAmount, quantityFrom, shippingAmount, shippingServiceFrom, storeProduct } from '../_lib/catalog.js';
import { rateLimit, sendRateHeaders } from '../_lib/rate-limit.js';

const clean = (value, limit = 160) => String(value || '').trim().slice(0, limit);
const digits = value => String(value || '').replace(/\D/g, '');
const clientIp = request => String(request.headers?.['x-forwarded-for'] || request.socket?.remoteAddress || '').split(',')[0].trim().slice(0, 64);

function normalizedPhone(value) {
  const number = digits(value);
  if (number.length === 10 || number.length === 11) return `55${number}`;
  return number;
}

function publicMeta(attribution = {}) {
  const result = {};
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']) {
    const value = clean(attribution[key], 200);
    if (value) result[key] = value;
  }
  return result;
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'Método não permitido.' });
  }
  const quota = rateLimit(request, 'cakto-pix', { limit: 5, windowMs: 60_000 });
  sendRateHeaders(response, quota);
  if (!quota.allowed) return response.status(429).json({ error: 'Muitas tentativas. Aguarde um minuto antes de tentar novamente.' });
  if (!caktoCredentialsConfigured()) return response.status(503).json({ error: 'Pix da Cakto ainda não está configurado neste deploy.' });

  const body = request.body || {};
  const product = storeProduct(body.productId || '');
  if (!product) return response.status(422).json({ error: 'Selecione um produto disponível antes de pagar.' });
  const offerId = caktoOfferIdFor(product);
  if (!offerId) return response.status(503).json({ error: 'A oferta Pix deste produto ainda não foi vinculada na Cakto.' });

  const quantity = quantityFrom(body.quantity);
  const units = Number(product.units || 1) * quantity;
  if (!Number.isInteger(units) || units < 1 || units > 20) return response.status(422).json({ error: 'A quantidade selecionada não é válida.' });
  const shippingService = shippingServiceFrom(body.shippingService);
  const aquaFedexOnly = product.id.startsWith('aquablast-');
  if ((aquaFedexOnly && shippingService !== 'fedex') || (!aquaFedexOnly && shippingService === 'fedex')) {
    return response.status(422).json({ error: aquaFedexOnly ? 'Esta oferta utiliza exclusivamente FedEx grátis.' : 'FedEx não está disponível para esta oferta.' });
  }
  const shipping = shippingAmount(product, quantity, shippingService);
  if (shippingService === 'sedex' && shipping > 0) {
    return response.status(422).json({ error: 'O Pix da Cakto está disponível com a entrega padrão grátis. Para usar o SEDEX, escolha cartão de crédito.' });
  }

  const customer = body.customer || {};
  const name = clean(customer.name, 120);
  const email = clean(customer.email, 160).toLowerCase();
  const phone = normalizedPhone(customer.phone);
  const tax = digits(customer.tax);
  const postalCode = digits(customer.zip).slice(0, 8);
  const state = clean(customer.state, 8).toUpperCase().replace(/^BR-/, '');
  const city = clean(customer.city, 90);
  const street = clean(customer.address, 140);
  const number = clean(customer.number, 24);
  const neighborhood = clean(customer.neighborhood, 90);
  const complement = clean(customer.complement, 90);
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || !/^55\d{10,11}$/.test(phone) || tax.length !== 11) {
    return response.status(422).json({ error: 'Confira nome, e-mail, telefone e CPF para gerar o Pix.' });
  }
  if (postalCode.length !== 8 || !/^[A-Z]{2}$/.test(state) || !city || !street || !number || !neighborhood) {
    return response.status(422).json({ error: 'Complete o endereço de entrega, incluindo o bairro, antes de gerar o Pix.' });
  }
  const fingerprint = clean(body.fingerprint, 120);
  if (!fingerprint) return response.status(422).json({ error: 'Não foi possível validar esta sessão de pagamento. Atualize a página e tente novamente.' });
  const idempotencyKey = clean(body.idempotencyKey || request.headers?.['x-idempotency-key'], 255);
  if (idempotencyKey.length < 8) return response.status(400).json({ error: 'Identificador da tentativa de pagamento inválido.' });

  const expectedAmount = paymentAmount(product, quantity, shippingService, 'pix');
  const payload = {
    paymentMethod: 'pix',
    customer: {
      name,
      email,
      phone,
      fingerprint,
      docType: 'cpf',
      docNumber: tax,
      ip: clientIp(request)
    },
    items: [{ offerId, quantity, offerType: 'main' }],
    address: {
      country: 'BR',
      state,
      city,
      zipcode: postalCode,
      street,
      neighborhood,
      number,
      ...(complement ? { complement } : {})
    },
    metadata: {
      ...publicMeta(body.attribution),
      product_id: product.id,
      quantity: units,
      kit_quantity: quantity,
      ...(product.color ? { color: product.color } : {})
    }
  };

  try {
    const order = await caktoRequest('/payments/', { method: 'POST', body: payload, idempotencyKey });
    const pixCode = String(order.pix?.qrCode || '');
    if (!order.id || !pixCode || !['waiting_payment', 'processing', 'authorized'].includes(String(order.status || '').toLowerCase())) {
      return response.status(502).json({ error: 'A Cakto não retornou um Pix válido para esta tentativa. Confira a oferta e tente novamente.' });
    }
    const amount = Number(order.amount);
    const baseAmount = Number(order.baseAmount);
    const fees = Number(order.fees || 0);
    if (!Number.isFinite(amount) || Math.abs(amount - expectedAmount) > 0.009) {
      console.error('Cakto Pix amount differs from storefront total', {
        productId: product.id,
        expectedAmount,
        returnedAmount: Number.isFinite(amount) ? amount : null
      });
      return response.status(409).json({ error: 'O valor configurado na oferta Cakto não corresponde ao total exibido. A cobrança não foi liberada; confira o preço da oferta e as taxas cobradas do comprador.' });
    }
    let qrCodeBase64 = '';
    try {
      const dataUrl = await QRCode.toDataURL(pixCode, { width: 280, margin: 1, errorCorrectionLevel: 'M' });
      qrCodeBase64 = dataUrl.split(',')[1] || '';
    } catch {}
    return response.status(200).json({
      provider: 'cakto',
      orderId: String(order.id),
      paymentId: String(order.id),
      status: 'pending',
      amount: Number.isFinite(amount) ? amount : expectedAmount,
      baseAmount: Number.isFinite(baseAmount) ? baseAmount : expectedAmount,
      fees: Number.isFinite(fees) ? fees : 0,
      currency: 'BRL',
      pix: {
        qr_code: pixCode,
        qr_code_base64: qrCodeBase64,
        expirationDate: String(order.pix?.expirationDate || '')
      }
    });
  } catch (error) {
    const reason = String(error.message || '').slice(0, 240);
    console.error('Cakto Pix creation failed', { status: Number(error.status) || 0, reason });
    const status = Number(error.status) === 429 ? 429 : Number(error.status) === 403 ? 403 : Number(error.status) === 400 ? 422 : 502;
    const offerRejected = /items:.*(offer|oferta).*(not found|não encontr|inativ|produto)/i.test(reason);
    const accountBlocked = /(producer|creator|produtor|conta).*(blocked|bloquead)/i.test(reason);
    const message = Number(error.status) === 401 || reason === 'cakto_auth_failed'
      ? 'A Cakto não aceitou as credenciais desta integração. Confira CLIENT_ID_CAKTO e API_CAKTO na Vercel.'
      : Number(error.status) === 403
        ? 'A chave da Cakto precisa das permissões Pagamentos (payments) e Escrita (write).'
        : Number(error.status) === 400
          ? offerRejected
            ? 'A Cakto não encontrou uma oferta AquaBlast ativa nesta conta. Confira se o ID da oferta Pix corresponde ao produto correto e se ela continua ativa.'
            : accountBlocked
              ? 'A conta Cakto está bloqueada ou ainda não habilitada para criar cobranças Pix. Confira o status da conta Cakto Banking no painel.'
              : reason && reason !== 'cakto_api_failed'
                ? `A Cakto rejeitou os dados do Pix: ${reason}. Confira a oferta e os dados de cobrança.`
                : 'A Cakto rejeitou a cobrança (HTTP 400), mas não enviou um detalhe legível. Confira a oferta ativa e o status da conta Cakto.'
          : 'Não foi possível gerar o Pix da Cakto agora. Confira as credenciais, escopos e a oferta vinculada.';
    return response.status(status).json({ error: message });
  }
}
