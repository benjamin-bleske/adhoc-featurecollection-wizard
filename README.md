# Adhoc-FeatureCollection-Wizard

Wizard, der Schritt für Schritt eine ad-hoc GeoJSON-`FeatureCollection` (Projektbereich) für Wuppertal erzeugt und daraus **sechs Styles** für das Geoportal des Digital Twin Wuppertal veröffentlicht.

> **Planungsphase 0** (ein einziger Style `published/style.json`) ist als Git-Tag **`planungsphase-0`** gesichert und in [docs/planungsphase-0.md](docs/planungsphase-0.md) dokumentiert:
> `git checkout planungsphase-0`. Ihr Style bleibt unter
> [style.json @ planungsphase-0](https://raw.githubusercontent.com/benjamin-bleske/adhoc-featurecollection-wizard/planungsphase-0/published/style.json) abrufbar.
> **Planungsphase 1** (vier Styles: Planungsphase 0: Planungsrecht und Fachkonzepte, Planungsphase 1: Ready2Use und Ready2hack) ist als Git-Tag **`planungsphase-1`** gesichert und in [docs/planungsphase-1.md](docs/planungsphase-1.md) dokumentiert.
> Dieses README beschreibt den Stand **nach** Planungsphase 0 (inklusive Planungsphase 1). Die beiden Planungsphase-0-Styles heißen jetzt „Planungsphase 0: Planungsrecht/Fachkonzepte“.

## Die sechs Styles
Aus **einer** FeatureCollection entstehen bei jedem Publishen alle sechs, in **einem Git-Commit**. Ein neuer Bereich ersetzt alle sechs gemeinsam, sie können nicht auseinanderlaufen.
Sie tragen dieselbe Projektbereich-ID (`pb-…`) und verweisen in `layerInfo.links` aufeinander.

| Style (Titel im Geoportal) | Datei | Inhalt |
|---|---|---|
| **Planungsphase 0: Planungsrecht** | `published/planungsphase-0-planungsrecht.json` | roter gestrichelter Umriss + Dropdown: FNP Hauptnutzungen, WMS Regionalplan NRW, WMS Landesentwicklungsplan NRW, B-Plan-Verfahren (rechtsverbindlich), Landschafts- und Naturschutz |
| **Planungsphase 0: Erschließung** | `published/planungsphase-0-erschliessung.json` | roter gestrichelter Umriss + Dropdown: Straßenhierarchie; ein fester Text zu DGM/DOM-Manipulationen und Simulationen im Abstract; in der Infobox die Straßen-Legende und Schrägluftbilder aus vier Richtungen. Erschließung bezeichnet im deutschen Bau- und Planungsrecht die Gesamtheit aller Maßnahmen, die ein unbebautes Grundstück überhaupt erst bebaubar und nutzbar machen |
| **Planungsphase 0: Fachkonzepte** | `published/planungsphase-0-fachkonzepte.json` | roter gestrichelter Umriss + Dropdown: Gesamtbewertung der Bodenfunktionen, Eignung dezentrale Wärmeversorgung, Stadtbaumkonzept |
| **Planungsphase 1: Ready2Use** | `published/planungsphase-1-ready2use.json` | Geltungsbereich (gleiche Geometrie wie der Projektbereich, **schwarz** gestrichelt) und das daraus berechnete **Entwurfsschema**; Dropdown am Layer-Button: **„Geltungsbereich“**, **„PALM-4U IST-Windfeld“**, **„PALM-4U IST-Temperatur“**, **„Geltungsbereich und Entwurf“**, **„PALM-4U SOLL-Windfeld“**, **„PALM-4U SOLL-Temperatur“** (Windfeld und Temperatur sind erfunden) |
| **Planungsphase 1: Ready2hack** | `published/planungsphase-1-ready2hack.json` | sechs Punkte **TwinFlow 101 bis 106** (je Ressort einer), per **Filter-Button** im Layer-Chip einzeln schaltbar, mit **Datenblatt** |
| **Planungsphase 2: Zukunftsvision** | `published/planungsphase-2-zukunftsvision.json` | Flächengedächnis: Geltungsbereich mit **doppelter Fläche** (rot gestrichelt), heutiger Projektbereich (schwarz gestrichelt), darin der Ready2Use-Entwurf, außen zwei weitere Häuser; Dropdown: Projektbereich Zukunftsvision, Projektbereich Zukunftsvision und Entwurf, PALM-4U SOLL-Windfeld, PALM-4U SOLL-Temperatur (erfunden) |
| (Datenblatt) | `published/twinflow-datenblatt.html`, `published/twinflow-ressorts.json` | Datenblatt zu den TwinFlows (HTML, per GitHub Pages) und seine Daten |
| (Quelle) | `published/projektbereich.geojson`, `published/entwurf.geojson` | die gemeinsame Geometrie und die Geometrie des Entwurfs |

Alle haben eine Lupe (`zoomToExtent`) im Layer-Chip. Ready2Use liegt auf demselben Umriss wie der Projektbereich: zum Vergleich einen der Chips ausblenden.

### Planungsphase 1: Ready2Use – Infobox
Die Infobox zeigt immer den festen Satz „Der TwinFlow Umlauf wurde am 24. November 2026 von Benjamin Bleske gestartet.“ (Konstante `READY2USE_TEXT` in `js/publish.js`), darunter Gemarkung, Flur, Flurstück(e), Größe.

### Planungsphase 1: Ready2Use – Entwurf
Die zweite Ebene im Dropdown („Geltungsbereich und Entwurf“) ist ein **Schema**: ein Haus in der Mitte, die übrige Fläche grün. Es wird in `js/entwurf.js` rein rechnerisch (im Browser beim Publishen, ohne Zufall) aus der Geometrie erzeugt. Liegt die Mitte außerhalb der Fläche, rückt das Haus auf die nächste passende Stelle.

### Planungsphase 1: Ready2Use – Windfeld und Temperatur (gefälscht)
`js/simulation.js` erzeugt vier **erfundene Beispielbilder** als Vektor-Raster: Windfeld (Farbe = Geschwindigkeit, Pfeile = Richtung) und Temperatur, jeweils **IST** (unbebaut) und **SOLL** (mit Umströmung, Nachlauf und Wärme am Haus). Die Ebenen heißen im Dropdown „PALM-4U …“, sind aber **keine Ergebnisse aus PALM-4U** oder einer anderen Simulation; Abstract und Infobox weisen darauf hin.

### Planungsphase 1: Ready2hack – TwinFlows
Sechs TwinFlows, je Ressort einer (**Annahme: TwinFlow NNN gehört zum Ressort NNN**), nach festen Abstandsregeln relativ zur Ausdehnung des Geltungsbereichs (umschließendes Rechteck, Web-Mercator-Meter; Schritt = 20 %). Die Geometrie folgt Ready2Use (gleiche FeatureCollection, gleicher Commit):

| TwinFlow | Ressort | Lage |
|---|---|---|
| 101 | Stadtentwicklung und Städtebau | Mitte |
| 102 | Vermessung, Katasteramt und Geodaten | 20 % der Ost-West-Breite westlich |
| 103 | Grünflächen und Forsten | 20 % der Ost-West-Breite östlich |
| 104 | Straßen und Verkehr | 20 % der Nord-Süd-Höhe nördlich |
| 105 | Bauen und Wohnen | 20 % der Nord-Süd-Höhe südlich |
| 106 | Umweltschutz | 40 % der Ost-West-Breite östlich |

Die Regeln stehen als `dx`/`dy` in `js/ressorts.js`. Der **Filter-Button** (`carmaConf.filterConfig`, Typ `button`, Modus `or`) schaltet jeden TwinFlow einzeln.

### Datenblatt zu den TwinFlows
Die Infobox jedes TwinFlows zeigt nur den Namen des Ressorts, seine Stellungnahme als Fließtext (`FLIESSTEXT` in `js/ressorts.js`) und ein **Info-Symbol (i)**, das das Datenblatt in einem neuen Tab öffnet (`genericLinks`):
`https://benjamin-bleske.github.io/adhoc-featurecollection-wizard/published/twinflow-datenblatt.html#twinflow-104`.
Es entsteht bei jedem Publishen neu (`js/datenblatt.js`) und enthält je Ressort zuständige Stellen, Beitrag zum Planungsprozess und das Datenangebot (Links ins Open-Data-Portal NRW).
- **Wie Datenblätter in carma grundsätzlich angelegt werden** und warum ein neues Datenblatt im Geoportal-Fenster Code in carma braucht: [docs/datenblaetter.md](docs/datenblaetter.md).
- **Entwurf der carma-Komponente** `twinFlowSIM`: [docs/carma-datenblatt/](docs/carma-datenblatt/) (nicht gebaut; `USE_SIM` in `js/publish.js`).
- **Datenangebot und Beitrag der Ressorts 102, 104, 105, 106** (und 101, 103): [docs/ressorts-datenangebot.md](docs/ressorts-datenangebot.md).

### Planungsphase 2: Zukunftsvision (Flächengedächnis)
Bei großen Flächen mit heterogenen Eigentümerstrukturen ist der Interessenausgleich langwierig. Die Fläche wird deshalb über Jahre in Bauabschnitten entwickelt; ergeben sich Gelegenheitsfenster (z. B. Eigentümerwechsel), wird die Vision fortgesetzt. Der Style hält diese Vision an der Fläche fest (`js/vision.js`):
- **Projektbereich Zukunftsvision:** der Projektbereich, nach außen gepuffert, bis die Fläche doppelt so groß ist (Löcher werden geschlossen). Er enthält den Projektbereich immer.
- **Entwurf (Schema):** im heutigen Projektbereich deckungsgleich der Entwurf aus Ready2Use (`Entwurf.build`), in der hinzugekommenen grünen Fläche zwei weitere Häuser, möglichst weit auseinander. Der Erläuterungstext steht im Abstract, nicht in der Infobox.
- **SOLL-Windfeld und SOLL-Temperatur:** erfundene Beispielbilder (`js/simulation.js`) mit beiden Häusern als Hindernissen, keine Simulationsergebnisse.

## Schrägluftbilder (Erschließung)
Beim Publishen entsteht je Fläche des Projektbereichs je Himmelsrichtung (Blick nach Norden, Osten, Süden, Westen) **ein Schrägluftbild-Ausschnitt** (`js/schraegbild.js`, Quelle wie der Schrägluftbild-Modus des Geoportals: `wupp-oblique.cismet.de`, Befliegung 03/2024, CC BY 4.0). Die Infobox in „Planungsphase 0: Erschließung“ zeigt das Nordbild als Vorschau; ein Klick öffnet alle vier als Bildserie (`foto`, `fotos`).
Gewählt wird je Richtung das Bild, das den größten Teil des Umrisses zeigt (bei Gleichstand das mit der Fläche am weitesten in der Bildmitte). Große Flächen passen in kein einzelnes Bild: Von Blombach-Süd (rund 600 × 700 m) ist je Bild nur ein Teil zu sehen. Der rote Umriss wird mit Höhen aus dem DGM1 NRW (WCS) ins Bild gerechnet. Die Bilder liegen unter `published/img/schraegbild-<richtung>-<pb-ID>-<n>.jpg` (Link auf `main`) und kommen im selben Commit mit. Schlägt die Erzeugung fehl, wird ohne Bild publisht.
Weitere Styles: `schraegbild: true` in `GROUPS` (`js/fachdaten.js`).

## Frage 1 – Projektbereich
- **Zeichnen**: Polygon/Rechteck in die Karte zeichnen. Die Infobox zeigt Fläche sowie die berührten Flurstücke.
- **Flurstücke wählen**: ab Zoom 16 Klick auf ein Flurstück wählt/entfernt es (orange Hervorhebung).
- **Gewerbepotenzialflächen**: Klick auf eine Fläche des Gewerbepotenzialflächen-Katasters (`https://tiles.cismet.de/pf_gewerbepotenzialflaechen/style.json`) wählt/entfernt sie; mehrere sind möglich. Bei kleinem Zoom (unter 14) springt die Karte auf die Fläche, damit die Geometrie genau übernommen wird. Übernommen werden nur Nummer, Bezeichnung, Größe, Flurstücke und der Link zum Steckbrief (`js/potenzial.js`).
- **Infobox**: Gemarkung, Flur, Flurstück(e), Größe („ca.“) und die Fachdaten im Projektbereich.

Datenquelle: ALKIS Flurstücke/Gebäude der Stadt Wuppertal als Vector-Tiles-Service (`https://tiles.cismet.de/alkis/flurstuecke.black.style.json`, Open Data dl-zero-de/2.0), gerendert mit MapLibre GL.
Attribute kommen aus den Tiles, der Gemarkungsname aus der Schlüsseltabelle (aus carma/lagis). Flurstücke an Kachelrändern werden wieder zusammengesetzt und gegen die `bounds`-Angabe geprüft (`geometrie_vollstaendig`).

## Frage 2 – Fachdaten (nach Gruppen)
**Planungsphase 0: Planungsrecht**
- FNP Hauptnutzungen (`https://tiles.cismet.de/hauptnutzungen/style.json`)
- WMS Regionalplan NRW (`https://www.wms.nrw.de/wms/wms_nw_regionalplan?REQUEST=GetCapabilities&SERVICE=WMS`)
- WMS Landesentwicklungsplan NRW (`https://www.wms.nrw.de/wms/wms_nw_landesentwicklungsplan?REQUEST=GetCapabilities&SERVICE=WMS`)
- B-Plan-Verfahren (rechtsverbindlich) (`https://tiles.cismet.de/bplanverfahren/rechtsverbindlich.style.json`)
- Landschafts- und Naturschutz (`https://tiles.cismet.de/landschaftsundnaturschutz/style.json`)

**Planungsphase 0: Erschließung**
- Straßenhierarchie (WMS `https://maps.wuppertal.de/verkehr`, Layer `strassenhierarchie`, gekachelt; in Frage 2 vorausgewählt)

**Planungsphase 0: Fachkonzepte**
- Gesamtbewertung der Bodenfunktionen (`https://tiles.cismet.de/bodenfunktion/style.json`)
- Eignung dezentrale Wärmeversorgung (`https://tiles.cismet.de/kwp_dezentral/style.json`)
- Stadtbaumkonzept (`https://tiles.cismet.de/stadtbaumkonzept/style.json`)

Die Zuordnung steht in `js/fachdaten.js` (`group` je Eintrag, `GROUPS`) und ist dort leicht änderbar. Keine Luftbilder als Kartenebene (Schrägluftbilder erscheinen nur in der Infobox der Erschließung).

Die Vektor-Styles werden beim Publishen live von `tiles.cismet.de` geladen und eingebaut. Ein Style kann nur ein Sprite haben: der erste Quell-Style mit Sprite behält seine Symbol-/Beschriftungs-Layer (Planungsrecht: B-Plan-Verfahrensnummern, Fachkonzepte: Baumsymbole), bei weiteren entfallen sie.

### Abrufbereich
Die Fachdaten werden in einem **Quadrat mit gleich langen Seiten** geladen, **mittig um den Projektbereich**, Kantenlänge **3 × längste Seite des Projektbereichs** (`ABRUF_FAKTOR` in `js/fachdaten.js`).
Es wird nicht eingezeichnet. Die WMS (Regionalplan, Landesentwicklungsplan) liegen exakt in diesem Quadrat, die Vektor-Ebenen kommen kachelweise und können nicht beschnitten werden.

### Dropdown im Geoportal
Je Style ein Dropdown am Layer-Symbol im Chip: „Nur Projektbereich“ (Standard) oder jedes Kartenwerk einzeln. Ein echter Filter-Button (wie beim Ölberg) ist nicht möglich, weil er nur Vektor-Features filtert, nicht Raster-WMS.

### WMS als ein einziges Bild
Regionalplan und Landesentwicklungsplan zeichnen nur bis ca. 1:8000. Als Kachelquelle würden sie bei Nahzoom leer. Deshalb: **ein einziges GetMap-Bild** für den Abrufbereich (mindestens 4 m pro Pixel).

## Infobox im Geoportal
Klick in den Projektbereich zeigt Gemarkung, Flur, Flurstück(e), Größe und je Style die Fachdaten mit Flächenanteil (bzw. Anzahl):
- **Planungsrecht:** FNP-Hauptnutzungen, rechtsverbindliche B-Pläne, Landschafts-/Naturschutz (aus den Vector-Tiles), Landesentwicklungsplan (aus dem Kartenbild), Regionalplan (ohne Auswertung), dazu Links zu Legende und Capabilities.
- **Fachkonzepte** (ohne Nummer, Gemarkung, Flur, Flurstücke und Größe): Bodenfunktion (Flächenanteil), Eignung dezentrale Wärmeversorgung (Flächenanteil), Stadtbaumkonzept (Anzahl Bäume im Bereich).
- **Erschließung:** Gemarkung, Flur, Flurstück(e), Größe, Legende der Straßenhierarchie und Schrägluftbilder.
- **Ready2Use (Geltungsbereich):** Gemarkung, Flur, Flurstück(e), Größe.
- **Ready2hack:** Ressort, Stellungnahme als Fließtext und Info-Symbol zum Datenblatt.
- **Zukunftsvision:** Größe und heutiger Projektbereich.

Klick auf einen Fachdaten-Layer zeigt dessen eigene Infobox.

### Auswertung der WMS-Rasterdaten
Der WMS Landesentwicklungsplan ist nicht abfragbar (`queryable=0`). Der Wizard holt deshalb das Kartenbild für den Projektbereich und zählt die Pixel je Legendenklasse (Siedlungsraum, Freiraum, Grünzüge, Gebiete für den Schutz der Natur, Oberflächengewässer; die Kartenfarben stimmen exakt mit der Legende überein). Das ist eine **Näherung** (≥ 5 m pro Pixel).
Beim **Regionalplan NRW** gibt es bewusst keine Auswertung: die gerenderten Farben weichen von der Legende ab, darunter liegt eine Topographie-Karte, und der Dienst zeichnet nur ab 1:8000.

## Starten
Statische Seite, kein Build:

    python3 -m http.server 8080   # dann http://localhost:8080

## Publishen und Links ins Geoportal
Im Ergebnisschritt veröffentlicht „Ins Repo publishen“ per GitHub-Token (fine-grained, nur dieses Repo, *Contents: Read and write*, nur im Browser-Tab) **alle Styles in einem Commit** (Git Data API, `js/publish.js`). Die alten Dateien (`published/style.json` aus Planungsphase 0 sowie die früheren Namen `planungsrecht.json`, `fachkonzepte.json`, `geltungsbereich.json`) werden dabei entfernt.
Danach zeigt der Wizard die **Links mit Commit-SHA** (`raw.githubusercontent.com/…/<sha>/published/<datei>.json`). Diese ins Geoportal ziehen: sie sind unveränderlich und sofort aktuell; danach über das „+“ in „Externe Dienste“ zur Karte hinzufügen.

Links auf den jeweils neuesten Stand (GitHub cached diese `main`-Links bis zu 5 Minuten, ein `?v=…` hilft **nicht**):
- [Planungsphase 0: Planungsrecht](https://raw.githubusercontent.com/benjamin-bleske/adhoc-featurecollection-wizard/main/published/planungsphase-0-planungsrecht.json)
- [Planungsphase 0: Erschließung](https://raw.githubusercontent.com/benjamin-bleske/adhoc-featurecollection-wizard/main/published/planungsphase-0-erschliessung.json)
- [Planungsphase 0: Fachkonzepte](https://raw.githubusercontent.com/benjamin-bleske/adhoc-featurecollection-wizard/main/published/planungsphase-0-fachkonzepte.json)
- [Planungsphase 1: Ready2Use](https://raw.githubusercontent.com/benjamin-bleske/adhoc-featurecollection-wizard/main/published/planungsphase-1-ready2use.json)
- [Planungsphase 1: Ready2hack](https://raw.githubusercontent.com/benjamin-bleske/adhoc-featurecollection-wizard/main/published/planungsphase-1-ready2hack.json)
- [Planungsphase 2: Zukunftsvision](https://raw.githubusercontent.com/benjamin-bleske/adhoc-featurecollection-wizard/main/published/planungsphase-2-zukunftsvision.json)

Das Geoportal merkt sich Layer aus früheren Sitzungen; beim Testen alte Chips entfernen.

## Erweitern
Neue Fragen = neues Step-Objekt `{id, title, mount, isValid, toFeatures}` in `js/wizard.js` (`STEPS`, vor `ResultStep`). Neue Fachdaten = Eintrag in `CATALOG` in `js/fachdaten.js` (mit `group`) und ggf. in `VEC` in `js/alkis.js` (Auswertung für die Infobox).

## Datenblatt, Stellungnahmen und Zusammenfassung der Styles

- Das Datenblatt (`published/twinflow-datenblatt.html`) ist im Stil der carma-Datenblätter gestaltet und enthält je Ressort eine **simulierte Beispiel-Stellungnahme** und eine **simulierte Diskussion** (1–2 Antworten eines anderen Bereichs). Texte stehen in `js/ressorts.js` (`stellungnahme`, `auftakt`, `diskussion`). Ist die Gewerbepotenzialfläche **Blombach-Süd** gewählt, ersetzt `js/diskussionen-blombach.js` die Diskussionen durch längere, auf den Sachstand vom 25.03.2024 bezogene (weiterhin simulierte) Beiträge.
- **TwinFlow 104** zeigt im Datenblatt eine Schlagloch-Illustration (`published/img/schlagloch-104.jpg`, simuliert).
- **TwinFlow 106** zeigt im Datenblatt die Ganglinie des Pegels Kluserbrücke (Wupperverband, FROST-API, Datastream 3000408, echte Stundenmittel 20.–27.08.2026, Schnappschuss in `js/sensordaten.js`).
- Alle TwinFlows liegen innerhalb des Geltungsbereichs: Liegt der Sollpunkt der Abstandsregel außerhalb der Fläche, wird er auf die nächstgelegene geeignete Stelle innerhalb verschoben (Infobox/Datenblatt nennen die Verschiebung).
- Vorschlag zur Aggregation der vier Styles: [docs/aggregation.md](docs/aggregation.md).
