/* Sample positions for sources that are not set up yet (inReach until a MapShare name is given, AIS until an MMSI is),
   and for every source when the page runs without its server (a preview, or the file opened from disk).
   Used by the page and by api/track.js. Each point: t (unix seconds), lat, lon, sog (knots), cog (degrees), src. */
(function (root) {
  const route = [[59.402, 10.600], [59.362, 10.560], [59.318, 10.540], [59.280, 10.515], [59.236, 10.528], [59.190, 10.502],
                 [59.151, 10.470], [59.118, 10.432], [59.090, 10.468], [59.060, 10.462], [59.040, 10.448]];
  const brg = (a, b) => (Math.atan2((b[1] - a[1])*Math.cos(a[0]*Math.PI/180), b[0] - a[0])*180/Math.PI + 360)%360;
  function sampleTrack(nowMs, sources) {
    const now = Math.floor(nowMs/1000), span = 6*86400, out = [];
    const every = { aprs: 1, inreach: 1, ais: 2 }, shift = { aprs: 0, inreach: 0.0016, ais: -0.0012 }, lag = { aprs: 0, inreach: 1500, ais: 900 };
    sources.forEach(src => route.forEach((p, i) => {
      if (i%every[src] && i !== route.length - 1) return;
      const t = now - span + Math.round(i*span/(route.length - 1)) - lag[src] - (i === route.length - 1 ? 2*3600 : 0);
      const q = route[Math.min(i + 1, route.length - 1)], moving = i < route.length - 1;
      const fix = { t, lat: +(p[0] + shift[src]).toFixed(5), lon: +(p[1] + shift[src]).toFixed(5), sog: moving ? +(4.6 + (i*7%13)/7).toFixed(1) : 5.8, cog: Math.round(moving ? brg(p, q) : 214), src, sample: true };
      if (src === 'aprs') fix.info = i%3 === 2 ? { from: 'N0CALL', to: 'APRS', path: 'TCPIP*,qAC,T2SAMPLE', comment: 'Sample report sent over the internet', heard: t }
                                               : { from: 'N0CALL', to: 'APRS', path: i%2 ? 'N0CALL-1*,WIDE2-1,qAR,N0CALL-10' : 'WIDE1-1,WIDE2-1,qAR,N0CALL-10', comment: 'Sample report heard on radio', heard: t + 600 };
      out.push(fix);
    }));
    return out.sort((a, b) => a.t - b.t);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = sampleTrack; else root.sampleTrack = sampleTrack;
})(this);
