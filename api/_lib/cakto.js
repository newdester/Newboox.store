const apiBase = 'https://api.cakto.com.br/public_api';
let tokenValue = '';
let tokenExpiresAt = 0;
let tokenRequest;

const clientId = () => String(process.env.CAKTO_CLIENT_ID || process.env.CLIENT_ID_CAKTO || '').trim();
const clientSecret = () => String(process.env.CAKTO_CLIENT_SECRET || process.env.API_CAKTO || '').trim();
const directToken = () => String(process.env.CAKTO_ACCESS_TOKEN || '').trim();
const publicOfferIds = Object.freeze({ AQUABLAST_1UN: 'xgvj2xi', AQUABLAST_2UN: '33yuz4i' });

export function caktoCredentialsConfigured() {
  return Boolean(directToken() || (clientId() && clientSecret()));
}

export function caktoWebhookSecret() {
  return String(process.env.CAKTO_WEBHOOK_SECRET || process.env.WEBHOOK_CAKTO_SECRET || '').trim();
}

export function caktoOfferIdFor(product) {
  const key = String(product?.caktoOfferKey || '').toUpperCase().replace(/[^A-Z0-9_]/g, '');
  if (!key) return '';
  return String(
    process.env[`CAKTO_OFFER_ID_${key}`] ||
    publicOfferIds[key] ||
    (key === 'AQUABLAST' ? process.env.CAKTO_AQUABLAST_OFFER_ID : '') ||
    ''
  ).trim();
}

async function accessToken() {
  const staticToken = directToken();
  if (staticToken) return staticToken;
  if (!clientId() || !clientSecret()) throw new Error('cakto_credentials_missing');
  if (tokenValue && Date.now() < tokenExpiresAt - 60_000) return tokenValue;
  if (tokenRequest) return tokenRequest;
  tokenRequest = (async () => {
    const response = await fetch(`${apiBase}/token/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId(), client_secret: clientSecret() }),
      signal: AbortSignal.timeout(7000)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || typeof result.access_token !== 'string') {
      throw Object.assign(new Error('cakto_auth_failed'), { status: response.status });
    }
    tokenValue = result.access_token;
    tokenExpiresAt = Date.now() + Math.max(60, Number(result.expires_in) || 3600) * 1000;
    return tokenValue;
  })();
  try {
    return await tokenRequest;
  } finally {
    tokenRequest = null;
  }
}

export async function caktoRequest(path, { method = 'GET', body, idempotencyKey } = {}) {
  if (!String(path).startsWith('/')) throw new Error('cakto_path_invalid');
  const token = await accessToken();
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (idempotencyKey) headers['X-Idempotency-Key'] = idempotencyKey;
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(9000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = String(result.detail || result.message || result.error || '');
    throw Object.assign(new Error(message || 'cakto_api_failed'), { status: response.status });
  }
  return result;
}

export function caktoClientReady() {
  return caktoCredentialsConfigured();
}
