(() => {
  const PIXEL_ID = '1513325974075745';
  const ATTRIBUTION_KEY = 'newboox_meta_attribution_v1';
  const readCookie = name => {
    const prefix = `${name}=`;
    const value = document.cookie.split(';').map(item => item.trim()).find(item => item.startsWith(prefix));
    return value ? decodeURIComponent(value.slice(prefix.length)) : '';
  };
  const readStoredAttribution = () => {
    try { return JSON.parse(localStorage.getItem(ATTRIBUTION_KEY) || '{}'); } catch { return {}; }
  };
  const captureAttribution = () => {
    const stored = readStoredAttribution();
    const query = new URLSearchParams(location.search);
    const fbclid = query.get('fbclid') || stored.fbclid || '';
    const fbc = readCookie('_fbc') || stored.fbc || (fbclid ? `fb.1.${Date.now()}.${fbclid}` : '');
    const attribution = {
      fbp: readCookie('_fbp') || stored.fbp || '',
      fbc,
      fbclid,
      utm_source: query.get('utm_source') || stored.utm_source || '',
      utm_medium: query.get('utm_medium') || stored.utm_medium || '',
      utm_campaign: query.get('utm_campaign') || stored.utm_campaign || '',
      utm_term: query.get('utm_term') || stored.utm_term || '',
      utm_content: query.get('utm_content') || stored.utm_content || '',
      sourceUrl: stored.sourceUrl || location.href,
      referrerUrl: stored.referrerUrl || document.referrer || '',
      capturedAt: stored.capturedAt || Date.now()
    };
    try { localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(attribution)); } catch {}
    return attribution;
  };
  captureAttribution();
  if (window.MetaPixel) return;
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return;
    n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n;
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    t = b.createElement(e); t.async = true; t.src = v;
    s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', PIXEL_ID);
  const pagePath = location.pathname.replace(/\/$/, '') || '/';
  if (window.META_AUTO_PAGEVIEW !== false && ['/', '/game', '/lampada', '/mel', '/agua', '/airfryer'].includes(pagePath)) {
    const eventId = `pv_${window.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`}`;
    const attribution = captureAttribution();
    fbq('track', 'PageView', {}, { eventID: eventId });
    const payload = {
      eventId,
      eventSourceUrl: `${location.origin}${pagePath}`,
      fbp: attribution.fbp,
      fbc: attribution.fbc
    };
    const sendPageView = () => fetch('/api/meta/pageview', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    sendPageView().then(response => {
      if (response.status >= 500) setTimeout(() => { sendPageView().catch(() => {}); }, 700);
    }).catch(() => { setTimeout(() => { sendPageView().catch(() => {}); }, 700); });
  }
  const content = product => ({ content_ids: [product.id], content_name: product.title, content_type: 'product', currency: product.currency || 'BRL', value: Number(product.price) });
  const funnelEvents = new Set(['ViewContent', 'AddToCart', 'InitiateCheckout', 'AddPaymentInfo']);
  const createEventId = () => `evt_${window.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`}`;
  const sendFunnelEvent = (event, parameters, eventId, userData) => {
    const attribution = captureAttribution();
    const payload = {
      eventName: event,
      eventId,
      eventSourceUrl: `${location.origin}${pagePath}`,
      parameters,
      fbp: attribution.fbp,
      fbc: attribution.fbc,
      ...(userData && typeof userData === 'object' ? { userData } : {})
    };
    const send = () => fetch('/api/meta/event', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    send().then(response => {
      if (response.status >= 500) setTimeout(() => { send().catch(() => {}); }, 700);
    }).catch(() => { setTimeout(() => { send().catch(() => {}); }, 700); });
  };
  window.MetaPixel = {
    track: (event, parameters = {}, eventId = createEventId(), userData) => {
      window.fbq?.('track', event, parameters, { eventID: eventId });
      if (funnelEvents.has(event)) sendFunnelEvent(event, parameters, eventId, userData);
      return eventId;
    },
    trackCustom: (event, parameters = {}) => window.fbq?.('trackCustom', event, parameters),
    content,
    attribution: captureAttribution
  };
  window.dispatchEvent(new Event('meta-pixel-ready'));
})();
