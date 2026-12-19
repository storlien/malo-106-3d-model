// GET /api/poll: fetch every source and store new positions. Called on a schedule (vercel.json, and the GitHub workflow).
// With CRON_SECRET set in Vercel, only calls carrying "Authorization: Bearer <CRON_SECRET>" are accepted.
const { poll } = require('./_lib.js');
module.exports = async (req, res) => {
  const s = process.env.CRON_SECRET;
  if (s && req.headers.authorization !== `Bearer ${s}`) return res.status(401).json({ error: 'unauthorised' });
  try { const r = await poll(); res.status(200).json({ stored: r.stored, errors: r.errors }); }
  catch (e) { res.status(500).json({ error: String(e.message || e) }); }
};
