/**
 * Interactive UI views for all 7 Geography & Navigation converters.
 */

import * as G from './geoEngine.js';
import { esc, kvRow, mountSplitConverter } from './uiHelpers.js';

const SAMPLE_GEOJSON = JSON.stringify(
  {
    type: 'Feature',
    properties: { name: 'Golden Gate Bridge' },
    geometry: { type: 'Point', coordinates: [-122.4783, 37.8199] },
  },
  null,
  2
);

const VIEWS = {
  'dd-dms'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Coordinates: Decimal Degrees ↔ DMS ↔ DDM</h2>
          <p>Paste Decimal Degrees (37.7749, -122.4194) or DMS (37° 46′ 29.64″ N 122° 25′ 9.84″ W) to convert instantly.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="geo-dd-in">Coordinates (DD or DMS)</label>
        <input id="geo-dd-in" class="input input-lg mono" type="text" value="37.7749, -122.4194" />
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-g="37.7749, -122.4194">San Francisco</button>
        <button type="button" class="preset-btn" data-g="52.5200, 13.4050">Berlin</button>
        <button type="button" class="preset-btn" data-g="35.6762, 139.6503">Tokyo</button>
        <button type="button" class="preset-btn" data-g="-33.8688, 151.2093">Sydney</button>
      </div>
      <div id="geo-dd-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="geo-dd-rows"></div>
    `;
    const inp = container.querySelector('#geo-dd-in'), err = container.querySelector('#geo-dd-err'), rows = container.querySelector('#geo-dd-rows');
    function update() {
      try {
        const { lat, lon } = G.parseCoordPair(inp.value);
        const la = G.ddToDms(lat, true), lo = G.ddToDms(lon, false);
        err.hidden = true;
        rows.innerHTML = [
          kvRow('Decimal Degrees (DD)', `${lat.toFixed(6)}, ${lon.toFixed(6)}`),
          kvRow('Degrees Minutes Seconds (DMS)', `${la.dms}, ${lo.dms}`),
          kvRow('Degrees Decimal Minutes (DDM)', `${la.ddm}, ${lo.ddm}`),
          kvRow('GeoJSON Point', `{"type":"Point","coordinates":[${Number(lon.toFixed(6))},${Number(lat.toFixed(6))}]}`),
          kvRow('Geohash (7 chars)', G.encodeGeohash(lat, lon, 7)),
          kvRow('Plus Code (OLC)', G.encodePlusCode(lat, lon)),
        ].join('');
      } catch (e) { err.textContent = e.message; err.hidden = false; rows.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    container.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => { inp.value = b.dataset.g; update(); }));
    update();
  },

  'latlon-utm'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>WGS84 Lat/Long ↔ UTM</h2>
          <p>Exact WGS84 Transverse Mercator projection between geographic coordinates and Universal Transverse Mercator (Zone, Easting, Northing).</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="utm-lat">Latitude (°)</label><input id="utm-lat" class="input mono" type="number" step="any" value="52.5200" /></div>
        <div class="field"><label class="field-label" for="utm-lon">Longitude (°)</label><input id="utm-lon" class="input mono" type="number" step="any" value="13.4050" /></div>
      </div>
      <div class="form-grid-4 section-gap">
        <div class="field"><label class="field-label" for="utm-z">UTM Zone</label><input id="utm-z" class="input mono" type="number" min="1" max="60" /></div>
        <div class="field"><label class="field-label" for="utm-h">Hemisphere</label><select id="utm-h" class="select"><option value="N">North (N)</option><option value="S">South (S)</option></select></div>
        <div class="field"><label class="field-label" for="utm-e">Easting (m)</label><input id="utm-e" class="input mono" type="number" step="any" /></div>
        <div class="field"><label class="field-label" for="utm-n">Northing (m)</label><input id="utm-n" class="input mono" type="number" step="any" /></div>
      </div>
      <div id="utm-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="utm-rows"></div>
    `;
    const latEl = container.querySelector('#utm-lat'), lonEl = container.querySelector('#utm-lon');
    const zEl = container.querySelector('#utm-z'), hEl = container.querySelector('#utm-h');
    const eEl = container.querySelector('#utm-e'), nEl = container.querySelector('#utm-n');
    const err = container.querySelector('#utm-err'), rows = container.querySelector('#utm-rows');

    function fromLL() {
      try {
        const u = G.latLonToUtm(Number(latEl.value), Number(lonEl.value));
        err.hidden = true;
        zEl.value = u.zone; hEl.value = u.hemisphere; eEl.value = u.easting; nEl.value = u.northing;
        rows.innerHTML = [
          kvRow('UTM Formatted', u.formatted),
          kvRow('Zone & Latitude Band', `${u.zone}${u.band}`),
          kvRow('Easting / Northing', `${u.easting} m E, ${u.northing} m N`),
        ].join('');
      } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    }
    function fromUtm() {
      try {
        const ll = G.utmToLatLon(Number(zEl.value), hEl.value, Number(eEl.value), Number(nEl.value));
        err.hidden = true;
        latEl.value = ll.lat; lonEl.value = ll.lon;
        rows.innerHTML = [kvRow('WGS84 Lat / Lon', `${ll.lat}, ${ll.lon}`)].join('');
      } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    }
    [latEl, lonEl].forEach((el) => el.addEventListener('input', fromLL));
    [zEl, hEl, eEl, nEl].forEach((el) => el.addEventListener('input', fromUtm));
    hEl.addEventListener('change', fromUtm);
    fromLL();
  },

  'latlon-geohash'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Lat/Long ↔ Geohash &amp; Plus Codes</h2>
          <p>Encode latitude/longitude to Base32 Geohash and Google Plus Codes, or decode any Geohash to its center and bounding box.</p>
        </div>
      </div>
      <div class="form-grid-4">
        <div class="field"><label class="field-label" for="gh-lat">Latitude</label><input id="gh-lat" class="input mono" type="number" step="any" value="37.7749" /></div>
        <div class="field"><label class="field-label" for="gh-lon">Longitude</label><input id="gh-lon" class="input mono" type="number" step="any" value="-122.4194" /></div>
        <div class="field"><label class="field-label" for="gh-prec">Precision (1–12)</label><input id="gh-prec" class="input mono" type="number" min="1" max="12" value="7" /></div>
        <div class="field"><label class="field-label" for="gh-hash">Geohash (edit to decode)</label><input id="gh-hash" class="input mono" type="text" /></div>
      </div>
      <div id="gh-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="gh-rows"></div>
    `;
    const latEl = container.querySelector('#gh-lat'), lonEl = container.querySelector('#gh-lon');
    const precEl = container.querySelector('#gh-prec'), hashEl = container.querySelector('#gh-hash');
    const err = container.querySelector('#gh-err'), rows = container.querySelector('#gh-rows');

    function renderInfo(lat, lon, hash) {
      const dec = G.decodeGeohash(hash);
      const plus = G.encodePlusCode(lat, lon);
      rows.innerHTML = [
        kvRow('Geohash', hash),
        kvRow('Open Location Code (Plus Code)', plus),
        kvRow('Decoded Cell Center', `${dec.lat}, ${dec.lon}`),
        kvRow('Bounding Box (SW → NE)', `[${dec.bbox.latMin}, ${dec.bbox.lonMin}] → [${dec.bbox.latMax}, ${dec.bbox.lonMax}]`),
      ].join('');
    }
    function fromLL() {
      const lat = Number(latEl.value), lon = Number(lonEl.value), prec = Math.max(1, Math.min(12, Number(precEl.value) || 7));
      const hash = G.encodeGeohash(lat, lon, prec);
      hashEl.value = hash;
      err.hidden = true;
      renderInfo(lat, lon, hash);
    }
    function fromHash() {
      try {
        const d = G.decodeGeohash(hashEl.value);
        err.hidden = true;
        latEl.value = d.lat; lonEl.value = d.lon;
        renderInfo(d.lat, d.lon, hashEl.value.trim().toLowerCase());
      } catch (e) { err.textContent = e.message; err.hidden = false; }
    }
    [latEl, lonEl, precEl].forEach((e) => e.addEventListener('input', fromLL));
    hashEl.addEventListener('input', fromHash);
    fromLL();
  },

  'geojson-wkt'(container) {
    return mountSplitConverter(container, {
      title: 'GeoJSON ↔ WKT (Well-Known Text)',
      description: 'Convert GeoJSON Point, LineString, and Polygon geometries to/from PostGIS Well-Known Text.',
      leftLabel: 'GeoJSON',
      rightLabel: 'WKT (Well-Known Text)',
      initialLeft: SAMPLE_GEOJSON,
      forward: (v) => (v.trim() ? G.geojsonToWkt(JSON.parse(v)) : ''),
      backward: (v) => (v.trim() ? JSON.stringify(G.wktToGeojson(v), null, 2) : ''),
    });
  },

  'geojson-kml-gpx'(container) {
    return mountSplitConverter(container, {
      title: 'GeoJSON → KML / GPX',
      description: 'Convert GeoJSON points, routes, and polygons into KML (Google Earth) or GPX (GPS track) XML.',
      leftLabel: 'GeoJSON',
      rightLabel: 'KML / GPX XML',
      bidirectional: false,
      initialLeft: JSON.stringify(
        {
          type: 'Feature',
          properties: { name: 'Embarcadero Run' },
          geometry: { type: 'LineString', coordinates: [[-122.3936, 37.7955], [-122.4098, 37.8087], [-122.4483, 37.8054]] },
        },
        null,
        2
      ),
      optionsHtml: `
        <select id="gk-fmt" class="select" style="width:165px;height:32px;font-size:0.82rem">
          <option value="kml" selected>KML (Google Earth)</option>
          <option value="gpx">GPX 1.1 (GPS Track)</option>
        </select>
      `,
      forward: (v, { container }) =>
        v.trim()
          ? container.querySelector('#gk-fmt').value === 'gpx'
            ? G.geojsonToGpx(JSON.parse(v))
            : G.geojsonToKml(JSON.parse(v))
          : '',
    });
  },

  'country-iso'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Country Name ↔ ISO 3166 / Calling Code / Flag</h2>
          <p>Search countries by name, ISO Alpha-2, Alpha-3, numeric code, or international calling prefix.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="co-q">Filter Countries</label>
        <input id="co-q" class="input input-lg" type="search" placeholder="e.g. Germany, DEU, +81, JP, 840…" />
      </div>
      <div class="kv-list section-gap" style="overflow-x:auto">
        <table class="data-table">
          <thead><tr><th>Flag</th><th>Country</th><th>Alpha-2</th><th>Alpha-3</th><th>Numeric</th><th>Dial</th></tr></thead>
          <tbody id="co-body"></tbody>
        </table>
      </div>
    `;
    const qEl = container.querySelector('#co-q'), body = container.querySelector('#co-body');
    function update() {
      const q = qEl.value.trim().toLowerCase();
      body.innerHTML = G.COUNTRIES.filter((c) => !q || c.join(' ').toLowerCase().includes(q))
        .map(
          ([name, a2, a3, num, dial]) =>
            `<tr><td style="font-size:1.25rem">${G.alpha2ToFlag(a2)}</td><td><strong>${esc(name)}</strong></td><td class="mono">${a2}</td><td class="mono">${a3}</td><td class="mono">${num}</td><td class="mono">${dial}</td></tr>`
        )
        .join('');
    }
    qEl.addEventListener('input', update);
    update();
  },

  'language-iso'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Language Name ↔ ISO 639 / BCP 47 Locale</h2>
          <p>Lookup ISO 639-1 (2-letter), ISO 639-2 (3-letter), and BCP 47 regional tags, or inspect any custom BCP 47 tag via Intl.Locale.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="lg-tag">Inspect Any BCP 47 Tag</label><input id="lg-tag" class="input mono" type="text" value="zh-Hans-CN" /></div>
        <div class="field"><label class="field-label" for="lg-q">Filter Directory</label><input id="lg-q" class="input" type="search" placeholder="e.g. German, fra, ja…" /></div>
      </div>
      <div class="kv-list section-gap" id="lg-inspect"></div>
      <div class="kv-list section-gap" style="overflow-x:auto">
        <table class="data-table">
          <thead><tr><th>Language</th><th>ISO 639-1</th><th>ISO 639-2</th><th>Common BCP 47 Locales</th></tr></thead>
          <tbody id="lg-body"></tbody>
        </table>
      </div>
    `;
    const tagEl = container.querySelector('#lg-tag'), qEl = container.querySelector('#lg-q');
    const insEl = container.querySelector('#lg-inspect'), body = container.querySelector('#lg-body');

    function inspectTag() {
      try {
        const loc = new Intl.Locale(tagEl.value.trim());
        const dnLang = new Intl.DisplayNames(['en'], { type: 'language' });
        const dnReg = new Intl.DisplayNames(['en'], { type: 'region' });
        insEl.innerHTML = [
          kvRow('Canonical BCP 47', loc.toString()),
          kvRow('Language', `${loc.language} (${dnLang.of(loc.language) || '—'})`, loc.language),
          kvRow('Script / Region', `${loc.script || '—'} · ${loc.region ? `${loc.region} (${dnReg.of(loc.region) || ''})` : '—'}`, loc.region || ''),
        ].join('');
      } catch {
        insEl.innerHTML = `<div class="kv-row"><div class="kv-key">Invalid BCP 47 tag</div><div class="kv-val">Try en-US, de-CH, or zh-Hans-CN</div><div></div></div>`;
      }
    }
    function filterDir() {
      const q = qEl.value.trim().toLowerCase();
      body.innerHTML = G.LANGUAGES.filter((l) => !q || l.join(' ').toLowerCase().includes(q))
        .map(([n, i1, i2, bcp]) => `<tr><td><strong>${esc(n)}</strong></td><td class="mono">${i1}</td><td class="mono">${i2}</td><td class="mono">${esc(bcp)}</td></tr>`)
        .join('');
    }
    tagEl.addEventListener('input', inspectTag);
    qEl.addEventListener('input', filterDir);
    inspectTag();
    filterDir();
  },
};

export function renderGeoConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS['dd-dms'];
  return fn(container) || null;
}
