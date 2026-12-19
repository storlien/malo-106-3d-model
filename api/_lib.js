/* Shared by api/track.js and api/poll.js: fetch positions from each source, keep them in Redis, read them back.
   Sources are set in tracking.json (call sign, MMSI, MapShare name). Secrets come from Vercel environment variables:
   APRS_API_KEY, and the Redis REST address and token that the Upstash integration adds (KV_REST_API_URL / KV_REST_API_TOKEN,
   or UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN). */
const cfg = require('../tracking.json');
const sampleTrack = require('../site/js/sample-track.js');

const UA = 'SY-Alizee-site/1.0 (vessel tracking page)';
const R_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const hasRedis = !!(R_URL && R_TOKEN);

async function redis(cmds) {                       // several commands in one round trip; returns their results
  const r = await fetch(`${R_URL}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${R_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error(`Redis ${r.status}`);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}

// aprs.fi: the latest position of the call sign, and of the MMSI from its AIS receivers. Speed comes in km/h.
async function fromAprs() {
  const key = process.env.APRS_API_KEY, names = [cfg.callsign, cfg.mmsi].filter(Boolean).join(',');
  if (!key || !names) return [];
  const r = await fetch(`https://api.aprs.fi/api/get?name=${encodeURIComponent(names)}&what=loc&format=json&apikey=${encodeURIComponent(key)}`, { headers: { 'User-Agent': UA } });
  const j = await r.json();
  if (j.result !== 'ok') throw new Error(`aprs.fi: ${j.description || j.result}`);
  return (j.entries || []).map(e => ({
    t: +e.time, heard: +(e.lasttime || e.time), lat: +e.lat, lon: +e.lng,
    sog: e.speed !== undefined ? +(e.speed/1.852).toFixed(1) : null, cog: e.course !== undefined ? +e.course : null,
    src: e.type === 'a' || e.mmsi ? 'ais' : 'aprs',
    // how the report travelled: the packet's sender and destination (software) fields, its path (digipeaters, then the
    // q-construct and the iGate or server that put it on the internet), comment and status text
    info: clean({ from: e.srccall, to: e.dstcall, path: e.path, comment: e.comment, status: e.status, symbol: e.symbol,
                  alt: e.altitude !== undefined ? +e.altitude : undefined, phg: e.phg, heard: +(e.lasttime || e.time) }),
  }));
}

const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));

// Garmin inReach: the MapShare KML feed of the last week
async function fromInreach() {
  if (!cfg.mapshare) return [];
  const d1 = new Date(Date.now() - 7*86400e3).toISOString().slice(0, 19) + 'Z';
  const r = await fetch(`https://share.garmin.com/Feed/Share/${encodeURIComponent(cfg.mapshare)}?d1=${d1}`, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`inReach ${r.status}`);
  const kml = await r.text(), out = [];
  for (const pm of kml.split('<Placemark>').slice(1)) {
    const when = /<when>([^<]+)<\/when>/.exec(pm), co = /<coordinates>\s*([-\d.]+),([-\d.]+)/.exec(pm);
    if (!when || !co) continue;
    const data = n => { const m = new RegExp(`<Data name="${n}">\\s*<value>([^<]*)</value>`).exec(pm); return m ? parseFloat(m[1]) : null; };
    const kmh = data('Velocity');
    out.push({ t: Math.floor(Date.parse(when[1])/1000), lat: +co[2], lon: +co[1], sog: kmh === null ? null : +(kmh/1.852).toFixed(1), cog: data('Course'), src: 'inreach' });
  }
  return out;
}

// fetch every source and keep what is new. Every position is kept for good: the whole voyage stays in the store.
async function poll() {
  const got = [], errors = [];
  for (const f of [fromAprs, fromInreach]) { try { got.push(...await f()); } catch (e) { errors.push(String(e.message || e)); } }
  if (!hasRedis) return { stored: 0, got, errors };
  const now = Math.floor(Date.now()/1000), cmds = [['SET', 'track:lastpoll', String(now)]];
  for (const p of got) {
    const { heard, info, ...fix } = p;                               // the same fix heard again is the same member, so it is stored once
    cmds.push(['ZADD', 'track', String(fix.t), JSON.stringify(fix)]);
    const k = `${p.src}:${p.t}`;
    if (info) cmds.push(['HSET', 'track:info', k, JSON.stringify(info)]);       // the latest packet that carried this position
    cmds.push(['HSETNX', 'track:first', k, String(now)]);                       // when the site first stored it
    if (heard) cmds.push(['HSET', 'track:heard', p.src, String(heard)]);
  }
  await redis(cmds);
  return { stored: got.length, got, errors };
}

// the track for the page: the stored positions of the last `days` days (or all of them), polled again when the last poll is old,
// plus samples for sources not set up
async function track(days = cfg.showDays) {
  const now = Math.floor(Date.now()/1000), live = { aprs: !!process.env.APRS_API_KEY, inreach: !!cfg.mapshare, ais: !!(cfg.mmsi && process.env.APRS_API_KEY) };
  let points = [], heard = {}, errors = [], stored = 0;
  if (hasRedis) {
    const [last] = await redis([['GET', 'track:lastpoll']]);
    if (!last || now - +last > cfg.pollMinutes*60) errors = (await poll()).errors;
    const from = days === 'all' ? '-inf' : String(now - days*86400);
    const [list, h, total] = await redis([['ZRANGEBYSCORE', 'track', from, '+inf'], ['HGETALL', 'track:heard'], ['ZCARD', 'track']]);
    stored = total;
    points = list.map(s => JSON.parse(s));
    if (points.length) {
      const keys = points.map(p => `${p.src}:${p.t}`);
      const [infos, firsts] = await redis([['HMGET', 'track:info', ...keys], ['HMGET', 'track:first', ...keys]]);
      points.forEach((p, i) => { const info = infos[i] ? JSON.parse(infos[i]) : {}; if (firsts[i]) info.stored = +firsts[i]; if (Object.keys(info).length) p.info = info; });
    }
    for (let i = 0; i < (h || []).length; i += 2) heard[h[i]] = +h[i + 1];
  } else {
    const r = await poll(); errors = r.errors; points = r.got.map(({ heard: _, ...p }) => p);      // no store yet: only the latest fixes
    r.got.forEach(p => { if (p.heard) heard[p.src] = p.heard; });
  }
  const missing = Object.keys(live).filter(s => !live[s] || (s === 'aprs' && !points.some(p => p.src === 'aprs')));
  if (missing.length) points = points.concat(sampleTrack(now*1000, missing));
  return { updated: now, config: { callsign: cfg.callsign, mmsi: cfg.mmsi, mapshare: cfg.mapshare }, live, store: hasRedis, stored, days, heard, errors, points: points.sort((a, b) => a.t - b.t) };
}

module.exports = { poll, track, hasRedis };
