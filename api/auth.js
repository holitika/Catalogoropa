const { denyIfBadPin } = require('./_lib');
module.exports = async (req, res) => {
  if (await denyIfBadPin(req, res)) return;
  res.status(200).json({ ok: true });
};
