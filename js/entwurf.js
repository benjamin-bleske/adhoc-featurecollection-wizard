// Entwurfsschema aus dem Projektbereich / Geltungsbereich: ein Haus in der Mitte, die übrige Fläche ist grün.
// Rein rechnerisch (kein Zufall): gleiche Geometrie -> gleicher Entwurf, daher immer synchron mit Ready2Use.
// Die Geometrie-Helfer (frame, toGeoJSON, …) nutzt auch js/vision.js.
// Benötigt: Fachdaten.merc/unmerc (js/fachdaten.js) und polygonClipping (CDN, index.html).
const Entwurf = (() => {
  const RAD = Math.PI / 180;

  const polysOf = g => g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  const ringArea = r => Math.abs(r.reduce((s, p, i) => s + (p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1]), 0) / 2);
  const multiArea = mp => mp.reduce((t, poly) => t + ringArea(poly[0]) - poly.slice(1).reduce((h, r) => h + ringArea(r), 0), 0);

  const pip = (pt, ring) => { let ins = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) ins = !ins; } return ins; };
  const contains = (mp, pt) => mp.some(poly => pip(pt, poly[0]) && !poly.slice(1).some(h => pip(pt, h)));

  // Orientiertes Rechteck um ein Mercator-MultiPolygon: Länge L / Breite Wd in Bodenmetern, toM/rect: lokal -> Mercator
  function frame(P) {
    const pts = P.flatMap(poly => poly[0].slice(0, -1));
    const lat0 = Fachdaten.unmerc([pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length])[1];
    const s = 1 / Math.cos(lat0 * RAD); // Mercator-Einheiten je Bodenmeter

    // Hauptachse (PCA der Eckpunkte); Winkel gegen die x-Achse
    const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const [x, y] of pts) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
    let th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    if (Math.abs(sxx - syy) + Math.abs(sxy) < 1e-9 || Math.hypot(sxx - syy, 2 * sxy) < 0.1 * (sxx + syy)) th = 0; // fast isotrop: achsparallel
    const c = Math.cos(th), sn = Math.sin(th);
    const toU = ([x, y]) => (x - mx) * c + (y - my) * sn, toV = ([x, y]) => -(x - mx) * sn + (y - my) * c;
    const us = pts.map(toU), vs = pts.map(toV);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    // Mitte des orientierten Rechtecks
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const L = (u1 - u0) / s, Wd = (v1 - v0) / s; // Bodenmeter

    // lokal (u,v in Bodenmetern, Ursprung = Mitte) -> Mercator
    const toM = (u, v) => { const uu = (cu + u * s), vv = (cv + v * s); return [mx + uu * c - vv * sn, my + uu * sn + vv * c]; };
    const rect = (ua, ub, va, vb) => [[toM(ua, va), toM(ub, va), toM(ub, vb), toM(ua, vb), toM(ua, va)]];
    return { s, th, L, Wd, toM, rect };
  }

  // Zwischenergebnisse in Mercator -> GeoJSON-Features in Lon/Lat
  function toGeoJSON(feats) {
    const ll = p => Fachdaten.unmerc(p).map(v => +v.toFixed(7));
    const toLL = g => Array.isArray(g) ? (typeof g[0] === 'number' ? ll(g) : g.map(toLL)) : g;
    return feats.map(({ kind, geometry, props }) => ({
      type: 'Feature', properties: { kind, ...props },
      geometry: Array.isArray(geometry)
        ? (geometry[0]?.[0]?.[0]?.[0] !== undefined ? { type: 'MultiPolygon', coordinates: toLL(geometry) } : { type: 'Polygon', coordinates: toLL(geometry) })
        : { type: geometry.type, coordinates: toLL(geometry.coordinates) },
    }));
  }

  // Punkt für das Haus: Mitte der Ausdehnung, sonst der innenliegende Gitterpunkt, der ihr am nächsten ist und genug Platz bietet
  function build(fc) {
    const geoPolys = fc.features.flatMap(f => polysOf(f.geometry));
    if (!geoPolys.length) return empty();
    const P = geoPolys.map(poly => poly.map(ring => ring.map(Fachdaten.merc))); // Mercator
    const { L, Wd, rect } = frame(P);
    if (L < 6 || Wd < 6) return empty();
    const passt = poly => { try { return multiArea(polygonClipping.intersection(poly, P)) >= 0.999 * multiArea([poly]); } catch { return false; } };
    const gitter = [];
    for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) gitter.push([i * L / 42, j * Wd / 42]);
    gitter.sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
    // Hausgröße folgt der Fläche, höchstens 30 x 45 m (Schema); passt es nirgends, wird es kleiner
    let haus = null, mitte = null;
    for (let breite = Math.min(30, 0.2 * Math.min(L, Wd)); !haus && breite >= 2; breite *= 0.8) {
      const l = breite * 1.5;
      mitte = gitter.find(([u, v]) => passt(rect(u - l / 2, u + l / 2, v - breite / 2, v + breite / 2)));
      if (mitte) haus = { u: mitte[0], v: mitte[1], l, breite };
    }
    const feats = [{ kind: 'gruen', geometry: P, props: {} }];
    if (haus) {
      const { u, v, l, breite } = haus;
      feats.push({ kind: 'haus', geometry: rect(u - l / 2, u + l / 2, v - breite / 2, v + breite / 2), props: { titel: 'Haus (Schema)' } });
      const first = rect(u - l / 2, u + l / 2, v, v)[0];
      feats.push({ kind: 'haus_teilung', geometry: { type: 'LineString', coordinates: [first[0], first[1]] }, props: {} }); // Firstlinie
    }
    return { type: 'FeatureCollection', features: toGeoJSON(feats), stats: { haeuser: haus ? 1 : 0 } };
  }
  const empty = () => ({ type: 'FeatureCollection', features: [], stats: { haeuser: 0 } });

  // Layer des Schemas: grüne Fläche mit dunklem Rand, weißes Haus mit Firstlinie
  const layers = source => [
    { id: 'entwurf-gruen', type: 'fill', source, filter: ['==', ['get', 'kind'], 'gruen'], paint: { 'fill-color': '#a9bd88' } },
    { id: 'entwurf-hecke', type: 'line', source, filter: ['==', ['get', 'kind'], 'gruen'], layout: { 'line-join': 'round' }, paint: { 'line-color': '#5d7430', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 1.5, 20, 5] } },
    { id: 'entwurf-haus', type: 'fill', source, filter: ['==', ['get', 'kind'], 'haus'], paint: { 'fill-color': '#ffffff' } },
    { id: 'entwurf-haus-rand', type: 'line', source, filter: ['==', ['get', 'kind'], 'haus'], paint: { 'line-color': '#1c1c1c', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.6, 20, 2] } },
    { id: 'entwurf-haus-teilung', type: 'line', source, filter: ['==', ['get', 'kind'], 'haus_teilung'], paint: { 'line-color': '#1c1c1c', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.4, 20, 1.4] } },
  ];

  return { build, layers, polysOf, multiArea, contains, frame, toGeoJSON };
})();
