const { readCatalog } = require('./_lib');
module.exports = async (req, res) => {
  try {
    const data = await readCatalog();
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(data);
  } catch (e) {
    res.status(500).json({ error: 'No se pudo cargar el catálogo' });
  }
};
