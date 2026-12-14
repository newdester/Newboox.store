import { WASHER_IMAGE, WASHER_VARIANTS } from './washer-catalog.js?v=soarfly-4';

export const GAME_PRODUCT = {
  id: 'game-r36s-64gb',
  title: 'Game R36S · Console portátil 64 GB',
  image: '/assets/images/game/r36s-console.webp',
  url: '/game',
  price: 78.41,
  maxInstallments: 3,
  available: true,
  units: 1,
  currency: 'BRL'
};

export const GAME_VARIANTS = [
  { code: 'preto', color: 'Preto', image: GAME_PRODUCT.image },
  { code: 'branco', color: 'Branco', image: '/assets/images/game/r36s-branco.webp' },
  { code: 'roxo', color: 'Roxo', image: '/assets/images/game/r36s-roxo.webp' }
].map(({ code, color, image }) => ({
  ...GAME_PRODUCT,
  id: GAME_PRODUCT.id + '-' + code,
  title: GAME_PRODUCT.title + ' · ' + color,
  color,
  image
}));

export const LAMP_VARIANTS = [
  { watts: 30, price: 19.90 },
  { watts: 50, price: 24.90 },
  { watts: 60, price: 28.90 }
].map(({ watts, price }) => ({
  id: `lampada-led-${watts}w`,
  title: `Lâmpada LED de emergência · ${watts} W`,
  image: `/assets/images/lampada/${watts}w.webp`,
  url: '/lampada',
  power: `${watts} W`,
  price,
  maxInstallments: 3,
  available: true,
  units: 1,
  currency: 'BRL'
}));

const AQUABLAST_SINGLE = {
  id: 'aquablast-unit',
  title: 'AquaBlast · Lançador elétrico de água',
  url: '/agua',
  price: 66.57,
  pixPrice: 59.91,
  caktoOfferKey: 'AQUABLAST_1UN',
  maxInstallments: 10,
  available: true,
  units: 1,
  currency: 'BRL'
};

export const AQUABLAST_VARIANTS = [
  { color: 'Azul', code: 'azul', image: '/assets/images/agua/unidade-azul.webp' },
  { color: 'Preto', code: 'preto', image: '/assets/images/agua/unidade-preta.webp' }
].map(({ color, code, image }) => ({
  ...AQUABLAST_SINGLE,
  id: `${AQUABLAST_SINGLE.id}-${code}`,
  title: `${AQUABLAST_SINGLE.title} · ${color}`,
  color,
  image
}));

export const AQUABLAST_KIT = {
  id: 'aquablast-kit-2',
  title: 'AquaBlast · Kit com 2 unidades (azul + preto)',
  url: '/agua',
  image: '/assets/images/agua/kit-azul-preto.webp',
  price: 133.14,
  pixPrice: 119.82,
  caktoOfferKey: 'AQUABLAST_2UN',
  maxInstallments: 10,
  available: true,
  units: 2,
  color: '1 azul + 1 preto',
  currency: 'BRL'
};

export const AQUABLAST_PRODUCTS = [...AQUABLAST_VARIANTS, AQUABLAST_KIT];

export const AIRFRYER_PRODUCT = {
  id: 'airfryer-cookbook-usd',
  title: 'Air Fryer Cookbook: Quick & Healthy Recipes',
  image: '/assets/images/airfryer/cookbook-rec-sec-right-book-bg3.webp',
  url: '/airfryer',
  price: 9.95,
  maxInstallments: 1,
  available: true,
  units: 1,
  currency: 'USD',
  digital: true,
  caktoOfferKey: 'AIRFRYER_USD',
  caktoOfferId: 'ypg9xmq_1279594'
};

export const STORE_PRODUCTS = [
  ...WASHER_VARIANTS.map(product => ({ ...product, url: '/', image: WASHER_IMAGE })),
  GAME_PRODUCT,
  ...GAME_VARIANTS,
  ...LAMP_VARIANTS,
  ...AQUABLAST_PRODUCTS,
  {
    id: 'meleira-200ml',
    title: 'Meleira dosadora acrílica · 200 ml',
    image: '/assets/images/mel/meleira.webp',
    url: '/mel',
    price: 14.90,
    maxInstallments: 3,
    available: true,
    units: 1,
    currency: 'BRL'
  }
];
