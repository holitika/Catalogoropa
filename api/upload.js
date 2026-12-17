const crypto = require('crypto');
const { put, denyIfBadPin, readBuffer } = require('./_lib');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (await denyIfBadPin(req, res)) return;
  try {
    const type = String(req.headers['content-type'] || '');
    if (!/^image\/(jpeg|png|webp)$/.test(type)) return res.status(415).json({ error: 'Solo imágenes JPG, PNG o WebP' });
    const buf = await readBuffer(req, 4 * 1024 * 1024);
    const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
    const blob = await put('fotos/' + Date.now() + '-' + crypto.randomBytes(4).toString('hex') + '.' + ext, buf, {
      access: 'public',
      addRandomSuffix: false,
      contentType: type,
      cacheControlMaxAge: 31536000
    });
    res.status(200).json({ url: blob.url });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.status === 413 ? 'La foto es muy pesada' : 'No se pudo subir la foto' });
  }
};
