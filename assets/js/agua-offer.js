import { Storefront } from './storefront.js?v=20261211-meta-events';
import { AQUABLAST_KIT, AQUABLAST_VARIANTS } from './product-catalog.js?v=agua-cakto-fedex-1';
import { setupGallery } from './product-page.js?v=4';

const gallery = setupGallery();
const form = document.querySelector('#agua-offer');
const status = document.querySelector('#offer-status');
const submit = form.querySelector('button[type="submit"]');
const quantity = () => Storefront.kitQuantityFor({ kitQuantity: form.elements.quantity.value });
const selectedProduct = () => form.elements.pack.value === 'kit'
  ? Storefront.kitById(AQUABLAST_KIT.id)
  : Storefront.kitById(AQUABLAST_VARIANTS.find(item => item.color.toLowerCase() === form.elements.color.value)?.id);
const currentCart = () => Storefront.getCart();

function renderOffer() {
  const product = selectedProduct();
  const cart = currentCart();
  const pixAvailable = Boolean(product?.caktoPixAvailable);
  document.querySelector('[data-cart-count]').textContent = String(cart?.kitQuantity || 0);
  document.querySelector('#agua-color-fieldset').hidden = form.elements.pack.value === 'kit';
  document.querySelector('#agua-selected-offer').textContent = product?.units > 1
    ? 'Kit com 2 unidades · 1 azul + 1 preto'
    : `Uma unidade · ${product?.color || 'Azul'}`;
  submit.disabled = !product;
  document.querySelector('#agua-prices').hidden = !product;
  document.querySelector('#agua-pix-method').hidden = !pixAvailable;
  document.querySelector('#agua-order-pix').hidden = !pixAvailable;
  document.querySelectorAll('[data-cakto-pix-copy]').forEach(node => { node.hidden = !pixAvailable; });
  document.querySelectorAll('[data-card-only-copy]').forEach(node => { node.hidden = pixAvailable; });
  document.querySelector('#agua-cart-note').hidden = !cart || cart.id === product?.id;
  status.textContent = product ? '' : 'Esta opção está indisponível no momento.';
  if (!product) return;

  document.querySelector('#agua-price').textContent = Storefront.brl(product.price);
  document.querySelector('#agua-pix').textContent = Storefront.brl(product.pixPrice);
  document.querySelector('#agua-installments').textContent = `Até ${product.maxInstallments}x sem juros no Mercado Pago`;
  const oneOfferTotals = Storefront.totalsFor({ ...product, kitQuantity: 1, shippingService: 'standard' });
  document.querySelector('#agua-pix-terms').textContent = `10% de desconto · economize ${Storefront.brl(oneOfferTotals.pixDiscount)} ${product.units > 1 ? 'neste kit' : 'por unidade'}`;
  const count = quantity();
  const totals = Storefront.totalsFor({ ...product, kitQuantity: count, shippingService: 'standard' });
  document.querySelector('#agua-total').hidden = count === 1;
  document.querySelector('#agua-order-total').textContent = Storefront.brl(totals.subtotal);
  document.querySelector('#agua-order-pix').textContent = `${Storefront.brl(totals.pixTotal)} no Pix`;
  gallery.showImage(product.image);
}

await Storefront.loadConfig();
const cart = currentCart();
if (cart?.id === AQUABLAST_KIT.id) {
  form.elements.pack.value = 'kit';
} else if (cart?.color) {
  form.elements.color.value = cart.color.toLowerCase();
}
if (cart) form.elements.quantity.value = String(cart.kitQuantity);
const initialProduct = selectedProduct();
if (initialProduct) {
  gallery.showImage(initialProduct.image, { ifUntouched: true });
  Storefront.track('ViewContent', initialProduct);
}
renderOffer();

form.addEventListener('change', renderOffer);
form.addEventListener('submit', event => {
  event.preventDefault();
  const product = selectedProduct();
  if (!product || submit.disabled) return;
  const count = quantity();
  const order = { ...product, kitQuantity: count, shippingService: 'standard' };
  try {
    Storefront.putCart(order);
    submit.disabled = true;
    Storefront.track('AddToCart', order, {
      num_items: product.units * count,
      contents: [{ id: product.id, quantity: count, item_price: product.price }]
    });
    location.assign(Storefront.CART_URL);
  } catch {
    submit.disabled = false;
    status.textContent = 'Não foi possível salvar sua oferta. Tente novamente.';
  }
});

window.addEventListener('pageshow', event => { if (event.persisted) renderOffer(); });
