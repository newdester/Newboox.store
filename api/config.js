import { storeProduct, storeProducts } from './_lib/catalog.js';
import { caktoCredentialsConfigured, caktoOfferIdFor, caktoWebhookSecret } from './_lib/cakto.js';
import { SHIPPING_OPTIONS } from '../assets/js/shipping-rules.js';

const BROWSER_PIXEL_ID = '1513325974075745';

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  const product = storeProduct();
  const kits = storeProducts().map(item => ({
    ...item,
    caktoPixAvailable: Boolean(caktoCredentialsConfigured() && caktoOfferIdFor(item))
  }));
  return response.status(200).json({
    publicKey: String(process.env.MP_PUBLIC_KEY || '').trim(),
    paymentEnabled: Boolean(process.env.MP_PUBLIC_KEY && process.env.MP_ACCESS_TOKEN),
    webhookConfigured: Boolean(process.env.MP_WEBHOOK_SECRET),
    metaCapiEnabled: Boolean(process.env.META_PIXEL_ID && process.env.META_ACCESS_TOKEN),
    metaPixelMatchesBrowser: Boolean(process.env.META_PIXEL_ID && process.env.META_PIXEL_ID === BROWSER_PIXEL_ID),
    metaTestMode: Boolean(process.env.META_TEST_EVENT_CODE),
    caktoConfigured: caktoCredentialsConfigured(),
    caktoWebhookConfigured: Boolean(caktoWebhookSecret()),
    sedexConfigured: true,
    shipping: SHIPPING_OPTIONS,
    product,
    kits
  });
}
