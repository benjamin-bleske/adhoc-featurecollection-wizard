// Letzter Schritt: fertige FeatureCollection anzeigen, kopieren, herunterladen
const ResultStep = (() => {
  function mount(root, state, api) {
    const fc = api.buildFeatureCollection();
    const json = JSON.stringify(fc, null, 2);
    root.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'result-step';
    wrap.innerHTML = '<h2>Ergebnis: FeatureCollection</h2><div class="result-actions"><button id="copy" type="button">Kopieren</button><button id="dl" type="button">Als .geojson herunterladen</button></div><div class="publish"><input id="token" type="password" autocomplete="off" placeholder="GitHub-Token (Contents: Read &amp; write)"><button id="pub" type="button" class="primary">Ins Repo publishen</button></div><p class="hint" id="pubmsg">Veröffentlicht sechs Styles (Planungsphase 0: Planungsrecht, Fachkonzepte und Erschließung, Planungsphase 1: Ready2Use mit Entwurf und Ready2hack, Planungsphase 2: Zukunftsvision) in einem Commit und überschreibt die vorherigen (<code></code>). Die Links danach ins Geoportal ziehen. Das Token bleibt nur im Browser-Tab (sessionStorage).</p><textarea readonly></textarea>';
    wrap.querySelector('textarea').value = json;
    wrap.querySelector('#copy').onclick = () => navigator.clipboard.writeText(json).then(() => api.status('In die Zwischenablage kopiert.'));
    wrap.querySelector('#dl').onclick = () => {
      const a = Object.assign(document.createElement('a'), {
        href: URL.createObjectURL(new Blob([json], { type: 'application/geo+json' })),
        download: `adhoc-featurecollection-${new Date().toISOString().slice(0, 10)}.geojson`,
      });
      a.click(); URL.revokeObjectURL(a.href);
    };
    const tok = wrap.querySelector('#token');
    try { tok.value = sessionStorage.getItem('gh-token') ?? ''; } catch {}
    wrap.querySelector('#pubmsg code').textContent = Object.values(Publish.FILES).join(', ');
    wrap.querySelector('#pub').onclick = async () => {
      if (!tok.value) { api.status('Bitte GitHub-Token eingeben.'); return; }
      try { sessionStorage.setItem('gh-token', tok.value); } catch {}
      api.status('Publishe …');
      try {
        const errs = await Fachdaten.load(fc.fachdaten);
        await Fachdaten.analyse(fc);
        if (errs.length) api.status('Hinweis, nicht ladbar: ' + errs.join('; '));
        // Vorschaubilder sind Beiwerk: schlägt das fehl, wird trotzdem publisht
        api.status('Erzeuge Schrägluftbild-Vorschau …');
        const schraeg = await Schraegbild.build(fc).catch(err => ({ bilder: [], fehler: [err.message] }));
        api.status('Publishe …');
        const r = await Publish.publish(fc, tok.value, schraeg.bilder);
        const names = { planungsrecht: 'Planungsphase 0: Planungsrecht', fachkonzepte: 'Planungsphase 0: Fachkonzepte', erschliessung: 'Planungsphase 0: Erschließung', ready2use: 'Planungsphase 1: Ready2Use', ready2hack: 'Planungsphase 1: Ready2hack', vision: 'Planungsphase 2: Zukunftsvision', projektbereich: 'Projektbereich (GeoJSON)' };
        wrap.querySelector('#pubmsg').innerHTML = `Veröffentlicht in <b>einem</b> Commit (${r.sha.slice(0, 7)}), Projektbereich ${r.id}. Diese Links ins Geoportal ziehen:<ul>` +
          Object.entries(r.urls).filter(([k]) => !['projektbereich', 'entwurfgeo', 'visiongeo', 'datenblatt', 'ressorts'].includes(k)).map(([k, u]) => `<li>${names[k]}: <a target="_blank" rel="noopener" href="${u}">${u}</a></li>`).join('') + '</ul>';
        api.status(schraeg.fehler.length ? 'Veröffentlicht, aber ohne vollständige Schrägluftbild-Vorschau: ' + schraeg.fehler.join('; ') : 'Veröffentlicht.');
      } catch (err) { api.status('Fehler: ' + err.message); }
    };
    root.append(wrap);
  }
  return { id: 'result', title: 'Ergebnis', mount, isValid: () => true, toFeatures: () => [] };
})();
