// GET /api/track: the merged track of every source, for the front page. Cached briefly at the edge.
const { track } = require('./_lib.js');
module.exports = async (req, res) => {
  try {
    const q = (req.query && req.query.days) || '', days = q === 'all' ? 'all' : Math.max(1, Math.min(3650, parseInt(q, 10) || undefined || 30));
    const data = await track(days);
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
    res.status(200).json(data);
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
};
