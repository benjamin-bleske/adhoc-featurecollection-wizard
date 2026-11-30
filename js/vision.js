// Planungsphase 2: Zukunftsvision einer Fläche als Flächengedächnis.
// Geltungsbereich = Projektbereich, nach außen gepuffert auf die doppelte Fläche. Entwurfsschema: im heutigen Projektbereich
// deckungsgleich der Entwurf aus Ready2Use (Entwurf.build), außen grün mit zwei weiteren Häusern. Rein rechnerisch (kein Zufall), wie js/entwurf.js.
// Benötigt: Fachdaten.merc/unmerc, Entwurf (Geometrie-Helfer) und polygonClipping.
const Vision = (() => {
  const FLAECHEN_FAKTOR = 2;
  const TEXT = 'Zukunftsvision der Fläche: Bei großen Flächen mit heterogenen Eigentümerstrukturen ist der Ausgleich der Interessen oft langwierig. Deshalb wird die Fläche über Jahre in Bauabschnitten entwickelt. Ergeben sich Gelegenheitsfenster, etwa durch Eigentümerwechsel, wird die Vision fortgesetzt. Diese Ebene dient als Flächengedächnis.';
  // ---- Geltungsbereich: Puffer um den Projektbereich, bis die Fläche FLAECHEN_FAKTOR-mal so groß ist
  // Douglas-Peucker: weniger Stützpunkte für den Puffer (das Original wird immer mit vereinigt)
  function simplify(pts, tol) {
    if (pts.length < 3) return pts;
    const [a, b] = [pts[0], pts.at(-1)], vx = b[0] - a[0], vy = b[1] - a[1], len = vx * vx + vy * vy || 1;
    let max = 0, at = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const t = Math.max(0, Math.min(1, ((pts[i][0] - a[0]) * vx + (pts[i][1] - a[1]) * vy) / len));
      const d = Math.hypot(pts[i][0] - a[0] - t * vx, pts[i][1] - a[1] - t * vy);
      if (d > max) { max = d; at = i; }
    }
    return max <= tol ? [a, b] : [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)];
  }
  const cm = p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
  const circle = ([x, y], r, n = 16) => { const ring = Array.from({ length: n }, (_, k) => cm([x + r * Math.cos(k / n * 2 * Math.PI), y + r * Math.sin(k / n * 2 * Math.PI)])); return [[...ring, ring[0]]]; };

  function buffer(P, rings, r) {
    const pieces = [];
    for (const ring of rings) for (let i = 0; i < ring.length - 1; i++) {
      const [a, b] = [ring[i], ring[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      pieces.push(circle(a, r));
      if (d < 0.01) continue;
      const nx = -(b[1] - a[1]) / d * r, ny = (b[0] - a[0]) / d * r;
      const q = [cm([a[0] + nx, a[1] + ny]), cm([b[0] + nx, b[1] + ny]), cm([b[0] - nx, b[1] - ny]), cm([a[0] - nx, a[1] - ny])];
      pieces.push([[...q, q[0]]]);
    }
    const grown = polygonClipping.union(P, ...pieces);
    return polygonClipping.union(...grown.map(poly => [poly[0]])); // Löcher schließen
  }

  function enlarge(P, s) {
    const target = FLAECHEN_FAKTOR * Entwurf.multiArea(P);
    const rings = P.map(poly => simplify(poly[0], 2 * s));
    let lo = 0, hi = Math.sqrt(target), best = buffer(P, rings, hi);
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2, res = buffer(P, rings, mid), a = Entwurf.multiArea(res);
      if (a < target) lo = mid; else { hi = mid; best = res; }
      if (Math.abs(a - target) < 0.005 * target) return res;
    }
    return best;
  }

  // ---- Entwurf
  function build(fc) {
    const src = fc.features.flatMap(f => Entwurf.polysOf(f.geometry)).map(poly => poly.map(ring => ring.map(Fachdaten.merc)));
    if (!src.length) return { area: { type: 'FeatureCollection', features: [] }, design: { type: 'FeatureCollection', features: [], stats: { haeuser: 0 } } };
    const origin = polygonClipping.union(...src);
    const s = Entwurf.frame(origin).s;
    const P = enlarge(origin, s);
    const { L, Wd, rect } = Entwurf.frame(P);

    // Bodengröße der Flächen
    const area = multi => Math.round(Entwurf.multiArea(multi) / (s * s));
    const m2 = area(P), vorher = area(origin);
    const neu = polygonClipping.difference(P, origin); // hinzugekommene Fläche

    // zwei Häuser, möglichst weit auseinander, vollständig in der hinzugekommenen Fläche (sonst irgendwo im Geltungsbereich)
    const passt = (poly, ziel) => { try { return Entwurf.multiArea(polygonClipping.intersection(poly, ziel)) >= 0.999 * Entwurf.multiArea([poly]); } catch { return false; } };
    const gitter = [];
    for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) gitter.push([i * L / 42, j * Wd / 42]);
    let haeuser = [];
    for (const ziel of [neu, P]) {
      for (let breite = Math.min(30, 0.2 * Math.min(L, Wd)); haeuser.length < 2 && breite >= 4; breite *= 0.8) {
        const l = breite * 1.5, haus = ([u, v]) => rect(u - l / 2, u + l / 2, v - breite / 2, v + breite / 2);
        const frei = gitter.filter(p => passt(haus(p), ziel));
        if (!frei.length) continue;
        const weit = von => frei.reduce((a, p) => (Math.hypot(p[0] - von[0], p[1] - von[1]) > Math.hypot(a[0] - von[0], a[1] - von[1]) ? p : a));
        const a = weit([0, 0]), b = weit(a);
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.2 * l) haeuser = [a, b].map(([u, v]) => ({ u, v, l, breite }));
      }
      if (haeuser.length) break;
    }

    const feats = [{ kind: 'gruen', geometry: P, props: { titel: 'Grünfläche' } }];
    haeuser.forEach(({ u, v, l, breite }, k) => {
      feats.push({ kind: 'haus', geometry: rect(u - l / 2, u + l / 2, v - breite / 2, v + breite / 2), props: { titel: `Haus ${k + 1} (Schema)` } });
      const first = rect(u - l / 2, u + l / 2, v, v)[0];
      feats.push({ kind: 'haus_teilung', geometry: { type: 'LineString', coordinates: [first[0], first[1]] }, props: { titel: `Haus ${k + 1} (Schema)` } }); // Firstlinie
    });
    // im heutigen Projektbereich exakt der Entwurf aus Ready2Use (gleiche Funktion, gleiche Geometrie)
    const innen = Entwurf.build(fc).features.map(f => ({ ...f, properties: { titel: 'Grünfläche', ...f.properties,
      kind: f.properties.kind === 'gruen' ? 'gruen_innen' : f.properties.kind } }));
    // heutiger Projektbereich als Bezug
    const ausgang = [{ kind: 'ausgang', geometry: origin, props: { titel: 'Heutiger Projektbereich' } }];

    const ring = Entwurf.toGeoJSON([{ kind: 'x', geometry: P, props: {} }])[0].geometry;
    return {
      area: { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: ring, properties: {
        role: 'zukunftsvision', flaeche_m2: m2, info_title: 'Flächengedächnis',
        info_text: `Größe: ${Format.ca(m2)}\nHeutiger Projektbereich: ${Format.ca(vorher)}` } }] },
      design: { type: 'FeatureCollection', features: [...Entwurf.toGeoJSON(feats), ...innen, ...Entwurf.toGeoJSON(ausgang)],
        stats: { haeuser: haeuser.length, flaeche_m2: m2, ausgangsflaeche_m2: vorher } },
    };
  }

  // Infobox für Objekte des Entwurfs und der Simulationsbilder (eine Zeile im Style)
  const INFOBOX = "function createInfoBoxInfo(p){ var n = { wind_soll: 'SOLL-Windfeld (erfunden)', temp_soll: 'SOLL-Temperatur (erfunden)' }; return { header: 'Planungsphase 2: Zukunftsvision', headerColor: '#4f6d8f', title: n[p.kind] || p.titel, subtitle: 'Projektbereich Zukunftsvision', additionalInfo: p.text || '' }; }";

  const layers = source => {
    const is = kind => ['==', ['get', 'kind'], kind];
    const fill = (id, kind, paint) => ({ id: `vision-${id}`, type: 'fill', source, filter: is(kind), paint });
    const line = (id, kind, paint) => ({ id: `vision-${id}`, type: 'line', source, filter: is(kind), layout: { 'line-join': 'round' }, paint });
    const gleich = id => ({ ...Entwurf.layers(source).find(l => l.id === `entwurf-${id}`), id: `vision-${id}` });
    return [
      fill('gruen', 'gruen', { 'fill-color': '#a9bd88' }),
      { ...gleich('hecke'), filter: is('gruen_innen') },
      gleich('haus'), gleich('haus-rand'), gleich('haus-teilung'),
      // Umriss des heutigen Projektbereichs wie der Geltungsbereich in Ready2Use: schwarz gestrichelt
      { ...line('ausgang', 'ausgang', { 'line-color': '#000000', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 16, 4, 20, 6], 'line-dasharray': [3, 1.5] }) },
    ];
  };

  return { build, layers, TEXT, INFOBOX };
})();
