// ERFUNDENE Beispielbilder für Ready2Use (IST und SOLL) und Zukunftsvision (SOLL): Windfeld und Temperatur. KEINE Ergebnisse aus PALM-4U oder einer anderen Simulation.
// Rein rechnerisch (kein Zufall), als Vektor-Raster auf dem Geltungsbereich; im SOLL dienen die Häuser des Entwurfs (js/entwurf.js, js/vision.js) als Hindernisse.
// Benötigt: Fachdaten.merc/unmerc und Entwurf.
const Simulation = (() => {
  const ZELLEN = 48;                       // Zellen entlang der längeren Seite
  const WIND = [[0, '#313695'], [0.5, '#4575b4'], [0.8, '#74add1'], [1, '#abd9e9'], [1.2, '#fee090'], [1.5, '#f46d43']];
  const HITZE = [[0, '#2c7bb6'], [0.25, '#abd9e9'], [0.45, '#ffffbf'], [0.65, '#fdae61'], [0.85, '#d7191c'], [1, '#800026']];
  const KINDS = ['wind_ist', 'temp_ist', 'wind_soll', 'temp_soll'];
  const farbe = (skala, w) => skala.reduce((f, [ab, c]) => (w >= ab ? c : f), skala[0][1]);

  function build(fc, design, arten = ['ist', 'soll']) {
    const P = fc.features.flatMap(f => Entwurf.polysOf(f.geometry)).map(poly => poly.map(ring => ring.map(Fachdaten.merc)));
    const features = [];
    if (!P.length) return { type: 'FeatureCollection', features };
    const alle = P.flatMap(p => p[0]), xs = alle.map(p => p[0]), ys = alle.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), d = Math.max(x1 - x0, y1 - y0) / ZELLEN;
    // Hindernisse: Mitte und Radius jedes Hauses, ersatzweise die Mitte der Ausdehnung; (hx, hy) ist deren Schwerpunkt
    const mitte = pts => [0, 1].map(k => pts.reduce((s, p) => s + p[k], 0) / pts.length);
    const hindernisse = design.features.filter(f => f.properties.kind === 'haus').map(f => {
      const ecken = f.geometry.coordinates[0].slice(0, -1).map(Fachdaten.merc), [x, y] = mitte(ecken);
      return { x, y, a: Math.max(...ecken.map(p => Math.hypot(p[0] - x, p[1] - y))) };
    });
    if (!hindernisse.length) hindernisse.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, a: 2 * d });
    const [hx, hy] = mitte(hindernisse.map(h => [h.x, h.y]));
    const ll = p => Fachdaten.unmerc(p).map(v => +v.toFixed(7));
    const add = (kind, type, coords, props) => features.push({ type: 'Feature', properties: { kind, ...props },
      geometry: { type, coordinates: type === 'Polygon' ? [coords.map(ll)] : coords.map(ll) } });

    // Anströmung aus West-Südwest; Umströmung eines Kreiszylinders plus abgeschwächter Nachlauf
    const th = 20 * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
    const dreh = (x, y, ox, oy) => [(x - ox) * c + (y - oy) * s, -(x - ox) * s + (y - oy) * c];
    const wind = (x, y, soll) => {
      let fu = 1, fv = 0, schatten = 1;
      for (const h of soll ? hindernisse : []) {
        const [u, v] = dreh(x, y, h.x, h.y), r2 = Math.max(u * u + v * v, h.a * h.a), q = h.a * h.a / (r2 * r2);
        fu -= q * (u * u - v * v); fv -= q * 2 * u * v;
        if (u > 0) schatten *= 1 - 0.65 * Math.exp(-((v / (h.a * 1.3 + u * 0.15)) ** 2)) * Math.exp(-u / (9 * h.a));
      }
      const [u, v] = dreh(x, y, hx, hy), boee = 1 + 0.12 * Math.sin(u / (7 * d)) * Math.cos(v / (5 * d));
      fu = fu * schatten * boee; fv = fv * boee + 0.08 * Math.sin(u / (6 * d));
      return [fu * c - fv * s, fu * s + fv * c];
    };
    // Wärme: Maximum an den Häusern, zwei schwächere Nebenflecken
    const fleck = (x, y, mx, my, radius) => Math.exp(-(((x - mx) ** 2 + (y - my) ** 2) / radius ** 2));
    const spann = Math.max(x1 - x0, y1 - y0);
    const hitze = (x, y, soll) => Math.min(1, 0.12 + (soll ? 0.8 * Math.max(...hindernisse.map(h => fleck(x, y, h.x, h.y, Math.max(2.5 * h.a, (hindernisse.length > 1 ? 0.12 : 0.18) * spann)))) : 0)
      + 0.45 * fleck(x, y, hx + 0.28 * spann, hy - 0.17 * spann, 0.12 * spann)
      + 0.35 * fleck(x, y, hx - 0.25 * spann, hy + 0.22 * spann, 0.1 * spann) + 0.05 * Math.sin(x / (3 * d)) * Math.sin(y / (4 * d)));

    for (let i = 0; x0 + i * d < x1; i++) for (let j = 0; y0 + j * d < y1; j++) {
      const x = x0 + i * d, y = y0 + j * d, mx = x + d / 2, my = y + d / 2;
      let teil; try { teil = polygonClipping.intersection([[[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]], P); } catch { continue; }
      if (!teil.length) continue;
      for (const art of arten) {
        const soll = art === 'soll', [wu, wv] = wind(mx, my, soll), speed = Math.hypot(wu, wv), t = hitze(mx, my, soll);
        for (const poly of teil) {
          add(`wind_${art}`, 'Polygon', poly[0], { farbe: farbe(WIND, speed), text: `ca. ${(3.5 * speed).toFixed(1).replace('.', ',')} m/s, erfundener Beispielwert` });
          add(`temp_${art}`, 'Polygon', poly[0], { farbe: farbe(HITZE, t), text: `ca. ${(24 + 11 * t).toFixed(1).replace('.', ',')} °C, erfundener Beispielwert` });
        }
        if (i % 2 === 0 && j % 2 === 0 && Entwurf.contains(P, [mx, my]) && !(soll && hindernisse.some(h => Math.hypot(mx - h.x, my - h.y) <= h.a))) {
          const len = 1.5 * d * Math.min(1.3, speed), ex = wu / (speed || 1), ey = wv / (speed || 1);
          const spitze = [mx + ex * len / 2, my + ey * len / 2];
          const fluegel = k => [spitze[0] - len * 0.35 * (ex * 0.87 - k * ey * 0.5), spitze[1] - len * 0.35 * (ey * 0.87 + k * ex * 0.5)];
          add(`wind_${art}`, 'LineString', [[mx - ex * len / 2, my - ey * len / 2], spitze, fluegel(1), spitze, fluegel(-1)], { pfeil: true, text: 'Windrichtung, erfunden' });
        }
      }
    }
    return { type: 'FeatureCollection', features };
  }

  const raster = (source, kind) => ({ id: `sim-${kind}`, type: 'fill', source, filter: ['all', ['==', ['get', 'kind'], kind], ['has', 'farbe']],
    paint: { 'fill-color': ['get', 'farbe'], 'fill-opacity': 0.72, 'fill-antialias': false } });
  // Layer einer Ebene (kind aus KINDS): Raster, bei Windfeldern zusätzlich Pfeile
  const layers = (source, kind) => [raster(source, kind), ...(!kind.startsWith('wind') ? [] : [
    { id: `sim-${kind}-pfeile`, type: 'line', source, filter: ['all', ['==', ['get', 'kind'], kind], ['has', 'pfeil']],
      paint: { 'line-color': '#111111', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.6, 18, 2] } }])];

  return { build, layers, KINDS };
})();
