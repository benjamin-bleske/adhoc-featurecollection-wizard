// Schrägluftbild-Vorschauen (je eine pro Blickrichtung Nord, Ost, Süd, West) je Fläche des Projektbereichs, für die Infobox im Geoportal.
// Quelle wie der Schrägluftbild-Modus des Geoportals Wuppertal (wupp-oblique.cismet.de, Befliegung 03/2024, CC BY 4.0):
//   1. aus den amtlichen Orientierungen je Richtung das Bild wählen, das den größten Teil der Fläche zeigt,
//   2. den Umriss mit Höhen aus dem DGM1 NRW (WCS) in das Bild projizieren,
//   3. den Ausschnitt im Browser zuschneiden, Umriss und Quellenhinweis einzeichnen.
const Schraegbild = (() => {
  const BASE = 'https://wupp-oblique.cismet.de/2024';
  const ORIENTIERUNGEN = `${BASE}/metadata/exterior_orientations_utm32.noNadir.json`;
  const DGM = 'https://www.wcs.nrw.de/geobasis/wcs_nw_dgm?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=nw_dgm&FORMAT=image/tiff';
  const QUELLE = 'Schrägluftbild 03/2024: CC BY 4.0, DigiTal Zwilling / Geoportal Wuppertal';
  // Blickrichtungen in Reihenfolge des Uhrzeigersinns; die Flugachsen sind gedreht: "Nord" blickt auf ca. -34°
  const RICHTUNGEN = [['nord', 'Norden'], ['ost', 'Osten'], ['sued', 'Süden'], ['west', 'Westen']];
  const NORD_AZIMUT = -34;
  const richtung = ori => RICHTUNGEN[((Math.round((Math.atan2(-ori[5][0], -ori[5][1]) * 180 / Math.PI - NORD_AZIMUT) / 90) % 4) + 4) % 4][0];
  // innere Orientierung der vier Kameras (volle Sensorauflösung; f in mm, ccd: mm -> Pixel). Die Kamera allein sagt nichts über die Blickrichtung.
  const KAMERAS = {
    170: { cols: 14204, rows: 10652, f: 108.644, ccd: [[0, -265.9574468085, 7102.5638], [-265.9574468085, 0, 5313]] },
    174: { cols: 14204, rows: 10652, f: 108.632, ccd: [[0, 265.9574468085, 7120.6489], [265.9574468085, 0, 5336.9362]] },
    171: { cols: 10652, rows: 14204, f: 108.723, ccd: [[-265.9574468085, 0, 5347.5745], [0, 265.9574468085, 7078.0957]] },
    176: { cols: 10652, rows: 14204, f: 108.74, ccd: [[265.9574468085, 0, 5351.5638], [0, -265.9574468085, 7099.9043]] },
  };

  // WGS84 [lon, lat] -> ETRS89 / UTM 32N (EPSG:25832)
  function utm32([lon, lat]) {
    const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
    const p = lat * Math.PI / 180, l = (lon - 9) * Math.PI / 180;
    const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = ep2 * Math.cos(p) ** 2, A = l * Math.cos(p);
    const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p)
      + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - (35 * e2 ** 3 / 3072) * Math.sin(6 * p));
    return [
      500000 + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T ** 2 + 72 * C - 58 * ep2) * A ** 5 / 120),
      k0 * (M + N * Math.tan(p) * (A ** 2 / 2 + (5 - T + 9 * C + 4 * C ** 2) * A ** 4 / 24 + (61 - 58 * T + T ** 2 + 600 * C - 330 * ep2) * A ** 6 / 720)),
    ];
  }

  // Punkt [x, y, z] (UTM32, Höhe DHHN) -> Pixel in voller Auflösung; null, wenn hinter der Kamera.
  // ori = [X, Y, Z, r1, r2, r3] (r1..r3 = Zeilen der Drehmatrix)
  function projiziere(ori, kamera, pt) {
    const d = [pt[0] - ori[0], pt[1] - ori[1], pt[2] - ori[2]];
    const q = [3, 4, 5].map(i => ori[i][0] * d[0] + ori[i][1] * d[1] + ori[i][2] * d[2]);
    if (q[2] >= 0) return null;
    const mx = -kamera.f * q[0] / q[2], my = -kamera.f * q[1] / q[2];
    return kamera.ccd.map(z => z[0] * mx + z[1] * my + z[2]);
  }

  // äußere Ringe aller Polygone eines Features in UTM32, Kanten alle ~10 m unterteilt (Umriss folgt dem Gelände)
  function ringe(geometry) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    return polys.map(poly => {
      const r = poly[0].map(utm32);
      return r.slice(0, -1).flatMap(([x, y], i) => {
        const [x2, y2] = r[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x2 - x, y2 - y) / 10));
        return Array.from({ length: n }, (_, k) => [x + (x2 - x) * k / n, y + (y2 - y) * k / n]);
      });
    });
  }

  // Geländehöhe an jedem Punkt aus dem DGM1 NRW
  async function hoehen(punkte) {
    const xs = punkte.map(p => p[0]), ys = punkte.map(p => p[1]);
    const x0 = Math.floor(Math.min(...xs)) - 5, x1 = Math.ceil(Math.max(...xs)) + 5, y0 = Math.floor(Math.min(...ys)) - 5, y1 = Math.ceil(Math.max(...ys)) + 5;
    const faktor = Math.min(1, 800 / Math.max(x1 - x0, y1 - y0));
    const res = await fetch(`${DGM}&SUBSET=x(${x0},${x1})&SUBSET=y(${y0},${y1})${faktor < 1 ? `&SCALEFACTOR=${faktor.toFixed(4)}` : ''}`);
    if (!res.ok) throw new Error(`Geländemodell HTTP ${res.status}`);
    const bild = await (await GeoTIFF.fromArrayBuffer(await res.arrayBuffer())).getImage();
    const [raster] = await bild.readRasters(), w = bild.getWidth(), h = bild.getHeight(), [west, sued, ost, nord] = bild.getBoundingBox();
    return punkte.map(([x, y]) => {
      const i = Math.max(0, Math.min(w - 1, Math.floor((x - west) / (ost - west) * w)));
      const j = Math.max(0, Math.min(h - 1, Math.floor((nord - y) / (nord - sued) * h)));
      const z = raster[j * w + i];
      if (!(z > -100)) throw new Error('keine Geländehöhe im Bereich');
      return z;
    });
  }

  // Bild, das die meisten Umrisspunkte zeigt (große Flächen passen in kein einzelnes Bild); bei Gleichstand das, in dem der
  // am weitesten außen liegende Punkt der Bildmitte am nächsten ist
  function waehle(orientierungen, punkte, blick) {
    const n = punkte.length, mitte = [0, 1, 2].map(k => punkte.reduce((s, p) => s + p[k], 0) / n);
    let best = null;
    for (const [name, ori] of Object.entries(orientierungen)) {
      const cam = name.split('_')[2].slice(0, 3), kamera = KAMERAS[cam];
      if (!kamera || Math.hypot(ori[0] - mitte[0], ori[1] - mitte[1]) > 2500 || richtung(ori) !== blick) continue;
      let wert = 0, drin = 0;
      for (const p of punkte) {
        const px = projiziere(ori, kamera, p);
        const ab = px ? Math.max(Math.abs(2 * px[0] / kamera.cols - 1), Math.abs(2 * px[1] / kamera.rows - 1)) : Infinity;
        if (ab <= 1) drin++;
        wert = Math.max(wert, ab);
      }
      if (drin && (!best || drin > best.drin || (drin === best.drin && wert < best.wert))) best = { name, ori, kamera, wert, drin };
    }
    if (!best) throw new Error('kein Schrägluftbild für diesen Bereich');
    return best;
  }

  // Ausschnitt (volle Auflösung) um die projizierten Ringe: Rand rundum, Seitenverhältnis 4:3; und passende Bildstufe
  function ausschnitt(pixel, kamera) {
    const xs = pixel.map(p => p[0]), ys = pixel.map(p => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    let w = Math.max(1600, (Math.max(...xs) - Math.min(...xs)) * 1.5, (Math.max(...ys) - Math.min(...ys)) * 1.5 * 4 / 3);
    w = Math.min(w, kamera.cols, kamera.rows * 4 / 3);
    const h = w * 3 / 4, klemme = (v, max) => Math.max(0, Math.min(max, v));
    // Stufe L hat die Auflösung 1/2^L; Stufe 1 (~19 MB) nur für kleine Flächen
    const stufe = [4, 3, 2].find(l => w / 2 ** l >= 800) ?? 1;
    return { x: klemme(cx - w / 2, kamera.cols - w), y: klemme(cy - h / 2, kamera.rows - h), w, h, stufe };
  }

  // Umriss-Ringe mit Geländehöhe
  async function gelaende(geometry) {
    const r = ringe(geometry), z = await hoehen(r.flat());
    let k = 0;
    return r.map(ring => ring.map(([x, y]) => [x, y, z[k++]]));
  }

  // Berechnung ohne Zeichnen: Bildname, Ausschnitt und Umriss-Ringe in Pixeln (volle Auflösung)
  function plane(r3d, orientierungen, blick) {
    const bild = waehle(orientierungen, r3d.flat(), blick);
    const pixel = r3d.map(ring => ring.map(p => projiziere(bild.ori, bild.kamera, p)));
    return { name: bild.name, vollstaendig: bild.wert <= 1, anteil: bild.drin / r3d.flat().length, pixel, crop: ausschnitt(pixel.flat(), bild.kamera) };
  }

  // JPEG (base64, ohne data:-Vorspann) zum Plan
  async function zeichne({ name, pixel, crop }, blick) {
    const res = await fetch(`${BASE}/${crop.stufe}/${name}.jpg`);
    if (!res.ok) throw new Error(`Schrägluftbild HTTP ${res.status}`);
    const quelle = await createImageBitmap(await res.blob()), s = 1 / 2 ** crop.stufe;
    const breite = Math.min(1200, Math.round(crop.w * s)), m = breite / crop.w;
    const canvas = Object.assign(document.createElement('canvas'), { width: breite, height: Math.round(crop.h * m) });
    const g = canvas.getContext('2d');
    g.drawImage(quelle, crop.x * s, crop.y * s, crop.w * s, crop.h * s, 0, 0, canvas.width, canvas.height);
    g.strokeStyle = '#e00000'; g.lineWidth = Math.max(2, breite / 300); g.setLineDash([breite / 60, breite / 120]); g.lineJoin = 'round';
    for (const ring of pixel) {
      g.beginPath();
      ring.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - crop.x) * m, (y - crop.y) * m));
      g.closePath(); g.stroke();
    }
    const schrift = Math.max(11, Math.round(breite / 65));
    g.font = `${schrift}px sans-serif`; g.textBaseline = 'middle';
    // Blickrichtung oben links, Quelle unten links
    for (const [text, oben] of [[`Blick nach ${blick}`, 0], [QUELLE, canvas.height - schrift * 1.8]]) {
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(0, oben, g.measureText(text).width + schrift, schrift * 1.8);
      g.fillStyle = '#000000'; g.fillText(text, schrift / 2, oben + schrift * 0.9);
    }
    return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
  }

  // Je Feature des Projektbereichs ein Bild pro Himmelsrichtung. Ergebnis: { bilder: [{ nord?, ost?, sued?, west? (base64) }, …], fehler: [Text, …] }
  async function build(fc) {
    const res = await fetch(ORIENTIERUNGEN);
    if (!res.ok) throw new Error(`Orientierungen HTTP ${res.status}`);
    const orientierungen = await res.json(), bilder = [], fehler = [];
    for (const [i, f] of fc.features.entries()) {
      bilder[i] = {};
      try {
        const r3d = await gelaende(f.geometry);
        // nacheinander: die Quellbilder sind groß
        for (const [id, name] of RICHTUNGEN) {
          try { bilder[i][id] = await zeichne(plane(r3d, orientierungen, id), name); }
          catch (err) { fehler.push(`Fläche ${i + 1}, Blick nach ${name}: ${err.message}`); }
        }
      } catch (err) { fehler.push(`Fläche ${i + 1}: ${err.message}`); }
    }
    return { bilder, fehler };
  }

  return { build, gelaende, plane, richtung, utm32, projiziere, RICHTUNGEN, QUELLE, ORIENTIERUNGEN };
})();
