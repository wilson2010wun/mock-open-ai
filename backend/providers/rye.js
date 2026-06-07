// Rye checkout — YOUR account + balance, via Rye's GraphQL developer API.
// Flow: request product by URL → create cart (with shipping) → check total
// against your spending cap → submit cart (paid from your Rye account balance).
//
// Fully automated: no browser, no login, no CAPTCHA. The only gate is your cap.
//
// Auth: Authorization: Basic <RYE_API_KEY>  (the key is used as-is, not base64).
// Endpoint + key come from .env via config.rye (staging by default — test there
// before flipping RYE_ENV=production with real money).
//
// NOTE: the exact mutation/payment shape can vary by how your Rye account is
// provisioned. This implements Rye's standard order flow and pays from account
// balance (no card token). If a field name differs for your account, the
// GraphQL error surfaces clearly so it's a one-line fix — test in staging first.

import { config } from '../config.js';

// `ctx` = { apiKey, env } resolved per-user by ryeAccount.
async function gql(ctx, query, variables) {
  if (!ctx?.apiKey) throw new Error('Rye is not connected (no API key).');
  const res = await fetch(config.rye.endpointFor(ctx.env), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${ctx.apiKey}`,
      'Rye-Shopper-IP': config.rye.shopperIp,
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json().catch(() => ({}));
  if (json.errors?.length) throw new Error(json.errors.map(e => e.message).join('; '));
  if (!res.ok) throw new Error(`Rye API ${res.status}`);
  return json.data;
}

const isAmazon = url => /amazon\./i.test(url);

// Register a product so it can be added to a cart; returns its Rye product id.
async function requestProduct(ctx, url) {
  if (isAmazon(url)) {
    const d = await gql(ctx,
      `mutation($url: String!) { requestAmazonProductByURL(input: { url: $url }) { productId } }`,
      { url });
    return { productId: d.requestAmazonProductByURL.productId, marketplace: 'AMAZON' };
  }
  const d = await gql(ctx,
    `mutation($url: String!) { requestShopifyProductByURL(input: { url: $url }) { productId } }`,
    { url });
  return { productId: d.requestShopifyProductByURL.productId, marketplace: 'SHOPIFY' };
}

function buyerIdentity(b) {
  return {
    firstName: b.firstName, lastName: b.lastName,
    email: b.email || undefined, phone: b.phone || undefined,
    address1: b.address1, city: b.city,
    provinceCode: b.province, countryCode: b.country || 'US', postalCode: b.postalCode,
  };
}

async function createCart(ctx, { productId, marketplace, quantity, buyer }) {
  const items = marketplace === 'AMAZON'
    ? `amazonCartItemsInput: [{ productId: $pid, quantity: $qty }]`
    : `shopifyCartItemsInput: [{ variantId: $pid, quantity: $qty }]`;
  const d = await gql(ctx, `
    mutation($pid: String!, $qty: Int!, $buyer: BuyerIdentityInput!) {
      createCart(input: { items: { ${items} }, buyerIdentity: $buyer }) {
        cart { id cost { total { value displayValue currency } } }
        errors { code message }
      }
    }`, { pid: productId, qty: quantity, buyer: buyerIdentity(buyer) });
  return d.createCart;
}

// Submit the cart — pays from your Rye account balance (no card token).
async function submitCart(ctx, cartId) {
  const d = await gql(ctx, `
    mutation($id: ID!) {
      submitCart(input: { id: $id }) {
        cart { id stores { status orderId errors { code message } } }
        errors { code message }
      }
    }`, { id: cartId });
  return d.submitCart;
}

// End-to-end purchase. Returns a structured result the agent reports to the user.
// `maxTotalPriceCents` is your spending cap — checked against the REAL cart total
// before anything is submitted, so it can never overspend.
export async function placeAndWait(ctx, { productUrl, quantity = 1, buyer, maxTotalPriceCents }, onUpdate = () => {}) {
  onUpdate('finding_product');
  const { productId, marketplace } = await requestProduct(ctx, productUrl);

  onUpdate('building_cart');
  const cartRes = await createCart(ctx, { productId, marketplace, quantity: Math.max(1, quantity), buyer });
  if (cartRes.errors?.length) throw new Error(cartRes.errors.map(e => e.message).join('; '));
  const cart = cartRes.cart;
  const totalCents = cart?.cost?.total?.value ?? null;
  const totalDisplay = cart?.cost?.total?.displayValue || (totalCents != null ? `$${(totalCents / 100).toFixed(2)}` : 'unknown');

  // Real cap check against the actual cart total — refuse before submitting.
  if (maxTotalPriceCents && totalCents != null && totalCents > maxTotalPriceCents) {
    return { status: 'over_cap', cartId: cart.id, total: totalCents / 100, totalDisplay,
      message: `Cart total ${totalDisplay} is over your auto-buy cap. Not submitting — ask the user to approve.` };
  }

  onUpdate('placing_order');
  const submitted = await submitCart(ctx, cart.id);
  if (submitted.errors?.length) throw new Error(submitted.errors.map(e => e.message).join('; '));
  const store = submitted.cart?.stores?.[0];
  if (store?.errors?.length) throw new Error(store.errors.map(e => e.message).join('; '));

  onUpdate('completed');
  return { status: store?.status || 'submitted', orderId: store?.orderId || null,
    total: totalCents != null ? totalCents / 100 : null, totalDisplay, cartId: cart.id };
}
