import { AIRFRYER_PRODUCT } from './product-catalog.js?v=airfryer-2';

const checkoutLinks = [...document.querySelectorAll('[data-airfryer-checkout]')];
const statusNodes = [...document.querySelectorAll('[data-airfryer-status]')];
const formatPrice = new Intl.NumberFormat('en-US', { style: 'currency', currency: AIRFRYER_PRODUCT.currency });
const productData = {
  content_ids: [AIRFRYER_PRODUCT.id],
  content_name: AIRFRYER_PRODUCT.title,
  content_type: 'product',
  currency: AIRFRYER_PRODUCT.currency,
  value: AIRFRYER_PRODUCT.price,
  num_items: 1,
  contents: [{ id: AIRFRYER_PRODUCT.id, quantity: 1, item_price: AIRFRYER_PRODUCT.price }]
};

document.querySelectorAll('[data-airfryer-price]').forEach(node => { node.textContent = formatPrice.format(AIRFRYER_PRODUCT.price); });
window.addEventListener('meta-pixel-ready', () => {
  window.MetaPixel?.track('ViewContent', productData);
}, { once: true });
if (window.MetaPixel) window.MetaPixel.track('ViewContent', productData);

const offerId = String(AIRFRYER_PRODUCT.caktoOfferId || '').trim();
if (offerId) {
  const checkoutUrl = 'https://pay.cakto.com.br/' + encodeURIComponent(offerId);
  checkoutLinks.forEach(link => {
    link.href = checkoutUrl;
    link.removeAttribute('aria-disabled');
    link.addEventListener('click', () => { window.MetaPixel?.track('InitiateCheckout', productData); });
  });
  statusNodes.forEach(node => { node.textContent = 'Secure international checkout by Cakto.'; });
} else {
  checkoutLinks.forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      const node = link.closest('section')?.querySelector('[data-airfryer-status]') || statusNodes[0];
      if (node) node.textContent = 'The Cakto offer has not been linked yet. Please check back soon.';
    });
  });
}
