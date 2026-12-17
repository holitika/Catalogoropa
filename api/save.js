const { del, readCatalog, writeCatalog, sanitize, denyIfBadPin, isBlobUrl } = require('./_lib');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (await denyIfBadPin(req, res)) return;
  try {
    let body = req.body;
    if (typeof body === 'string') body = JSON.parse(body);
    const clean = sanitize(body);
    let old = null;
    try { old = await readCatalog(); } catch (_) {}
    await writeCatalog(clean);
    // Borra de Blob las fotos que ya no se usan
    if (old && Array.isArray(old.products)) {
      const keep = new Set(clean.products.flatMap(p => p.photos));
      const gone = old.products.flatMap(p => p.photos || []).filter(u => isBlobUrl(u) && !keep.has(u));
      if (gone.length) { try { await del(gone); } catch (_) {} }
    }
    res.status(200).json(clean);
  } catch (e) {
    res.status(500).json({ error: 'No se pudo guardar' });
  }
};
