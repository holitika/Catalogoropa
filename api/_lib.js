const crypto = require('crypto');
const { put, list, del } = require('@vercel/blob');

const CATALOG_PATH = 'catalogo/catalog.json';
const EMPTY = {
  settings: {
    storeName: 'Mi tienda de ropa',
    tagline: 'Ropa seleccionada. Pide por WhatsApp.',
    whatsapp: '',
    conditions:
      'Pago por transferencia una vez confirmado el pedido.\nRevisa la talla y la descripción antes de pedir.\nCada prenda es única: se reserva al confirmar el pago.\nCoordinamos el despacho o retiro por WhatsApp.'
  },
  products: [],
  updatedAt: 0
};

function checkPin(req) {
  const pin = process.env.ADMIN_PIN || '';
  const got = String(req.headers['x-pin'] || '');
  if (!pin || got.length !== pin.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(pin));
}

async function denyIfBadPin(req, res) {
  if (checkPin(req)) return false;
  await new Promise(r => setTimeout(r, 700));
  res.status(401).json({ error: 'PIN incorrecto' });
  return true;
}

async function readBuffer(req, max) {
  const chunks = [];
  let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > max) { const e = new Error('Archivo demasiado grande'); e.status = 413; throw e; }
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

async function readCatalog() {
  const { blobs } = await list({ prefix: CATALOG_PATH, limit: 1 });
  if (!blobs.length) return JSON.parse(JSON.stringify(EMPTY));
  const r = await fetch(blobs[0].url + '?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('No se pudo leer el catálogo');
  return await r.json();
}

async function writeCatalog(data) {
  await put(CATALOG_PATH, JSON.stringify(data), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60
  });
}

const isBlobUrl = u => typeof u === 'string' && /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(u);
const s = (v, max) => String(v == null ? '' : v).slice(0, max);

function sanitize(input) {
  const st = (input && input.settings) || {};
  const settings = {
    storeName: s(st.storeName, 80) || EMPTY.settings.storeName,
    tagline: s(st.tagline, 160),
    whatsapp: s(st.whatsapp, 20).replace(/[^\d]/g, ''),
    conditions: s(st.conditions, 3000)
  };
  const products = (Array.isArray(input && input.products) ? input.products : []).slice(0, 1000).map(p => ({
    id: s(p.id, 40).replace(/[^a-zA-Z0-9_-]/g, '') || crypto.randomBytes(5).toString('hex'),
    name: s(p.name, 120),
    price: Math.max(0, Math.round(Number(p.price) || 0)),
    refPrice: Math.max(0, Math.round(Number(p.refPrice) || 0)),
    description: s(p.description, 2000),
    sizes: s(p.sizes, 120),
    category: s(p.category, 40),
    state: s(p.state, 80),
    stock: Math.max(0, Math.min(999, Math.round(Number(p.stock))) || 0),
    hidden: !!p.hidden,
    photos: (Array.isArray(p.photos) ? p.photos : []).filter(isBlobUrl).slice(0, 12),
    createdAt: Number(p.createdAt) || Date.now()
  }));
  return { settings, products, updatedAt: Date.now() };
}

module.exports = { put, del, readCatalog, writeCatalog, sanitize, checkPin, denyIfBadPin, readBuffer, isBlobUrl };
