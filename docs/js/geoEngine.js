/**
 * Pure, zero-dependency engine for all 7 Geography & Navigation converters.
 * Includes DD/DMS/DDM, WGS84 UTM (bidirectional), Geohash & Plus Codes,
 * GeoJSON ↔ WKT / KML / GPX, ISO 3166 countries, and ISO 639 / BCP 47 locales.
 */

/* ==========================================================================
   1. DECIMAL DEGREES ↔ DMS ↔ DDM
   ========================================================================== */

export function ddToDms(deg, isLat = true) {
  const hemi = isLat ? (deg >= 0 ? 'N' : 'S') : deg >= 0 ? 'E' : 'W';
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const minFloat = (abs - d) * 60;
  const m = Math.floor(minFloat);
  const s = Number(((minFloat - m) * 60).toFixed(3));
  return {
    d, m, s, hemi,
    dms: `${d}° ${m}′ ${s}″ ${hemi}`,
    ddm: `${d}° ${Number(minFloat.toFixed(5))}′ ${hemi}`,
  };
}

export function parseCoordPair(raw) {
  const s = String(raw).trim();
  // Try plain decimal pair "37.7749, -122.4194"
  let m = s.match(/^([+-]?\d+(?:\.\d+)?)\s*[,\s]\s*([+-]?\d+(?:\.\d+)?)$/);
  if (m) return { lat: Number(m[1]), lon: Number(m[2]) };

  // Try DMS/DDM tokens
  const partRe = /(\d+(?:\.\d+)?)[°d\s]+(?:(\d+(?:\.\d+)?)[′'m\s]+)?(?:(\d+(?:\.\d+)?)[″"s\s]+)?([NSEW])/gi;
  const parts = [...s.matchAll(partRe)];
  if (parts.length === 2) {
    const toVal = (p) => {
      const deg = Number(p[1]) + (Number(p[2]) || 0) / 60 + (Number(p[3]) || 0) / 3600;
      const h = p[4].toUpperCase();
      return h === 'S' || h === 'W' ? -deg : deg;
    };
    return { lat: toVal(parts[0]), lon: toVal(parts[1]) };
  }
  throw new Error('Enter decimal degrees (37.7749, -122.4194) or DMS (37° 46′ 29.64″ N 122° 25′ 9.84″ W).');
}

/* ==========================================================================
   2. WGS84 LAT/LON ↔ UTM (BIDIRECTIONAL)
   ========================================================================== */

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);
const UTM_K0 = 0.9996;
const UTM_BANDS = 'CDEFGHJKLMNPQRSTUVWX';

export function latLonToUtm(lat, lon) {
  if (lat < -80 || lat > 84) throw new Error('UTM is defined between 80°S and 84°N.');
  const zone = Math.floor((lon + 180) / 6) + 1;
  const band = UTM_BANDS[Math.min(UTM_BANDS.length - 1, Math.max(0, Math.floor((lat + 80) / 8)))];
  const latRad = (lat * Math.PI) / 180;
  const lonRad = (lon * Math.PI) / 180;
  const lonOriginRad = (((zone - 1) * 6 - 180 + 3) * Math.PI) / 180;

  const sinLat = Math.sin(latRad), cosLat = Math.cos(latRad), tanLat = Math.tan(latRad);
  const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = WGS84_EP2 * cosLat * cosLat;
  const A = cosLat * (lonRad - lonOriginRad);

  const e4 = WGS84_E2 * WGS84_E2, e6 = e4 * WGS84_E2;
  const M =
    WGS84_A *
    ((1 - WGS84_E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * latRad -
      ((3 * WGS84_E2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * latRad) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * latRad) -
      ((35 * e6) / 3072) * Math.sin(6 * latRad));

  const easting =
    UTM_K0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * WGS84_EP2) * A ** 5) / 120) + 500000;
  let northing =
    UTM_K0 *
    (M +
      N * tanLat * (A * A / 2 + ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * WGS84_EP2) * A ** 6) / 720));
  const hemisphere = lat >= 0 ? 'N' : 'S';
  if (lat < 0) northing += 10000000;

  return {
    zone,
    band,
    hemisphere,
    easting: Number(easting.toFixed(2)),
    northing: Number(northing.toFixed(2)),
    formatted: `${zone}${band} ${Math.round(easting)}E ${Math.round(northing)}N`,
  };
}

export function utmToLatLon(zone, hemisphere, easting, northing) {
  const x = easting - 500000;
  const y = hemisphere === 'S' ? northing - 10000000 : northing;
  const M = y / UTM_K0;
  const e1 = (1 - Math.sqrt(1 - WGS84_E2)) / (1 + Math.sqrt(1 - WGS84_E2));
  const e4 = WGS84_E2 * WGS84_E2, e6 = e4 * WGS84_E2;
  const mu = M / (WGS84_A * (1 - WGS84_E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256));
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu);

  const sinP = Math.sin(phi1), cosP = Math.cos(phi1), tanP = Math.tan(phi1);
  const N1 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinP * sinP);
  const T1 = tanP * tanP;
  const C1 = WGS84_EP2 * cosP * cosP;
  const R1 = (WGS84_A * (1 - WGS84_E2)) / (1 - WGS84_E2 * sinP * sinP) ** 1.5;
  const D = x / (N1 * UTM_K0);

  const latRad =
    phi1 -
    ((N1 * tanP) / R1) *
      ((D * D) / 2 - ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * WGS84_EP2) * D ** 4) / 24 + ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * WGS84_EP2 - 3 * C1 * C1) * D ** 6) / 720);
  const lonRad =
    (((zone - 1) * 6 - 180 + 3) * Math.PI) / 180 +
    (D - ((1 + 2 * T1 + C1) * D ** 3) / 6 + ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * WGS84_EP2 + 24 * T1 * T1) * D ** 5) / 120) / cosP;

  return { lat: Number(((latRad * 180) / Math.PI).toFixed(6)), lon: Number(((lonRad * 180) / Math.PI).toFixed(6)) };
}

/* ==========================================================================
   3. GEOHASH & OPEN LOCATION CODE (PLUS CODES)
   ========================================================================== */

const GH_BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function encodeGeohash(lat, lon, precision = 7) {
  let idx = 0, bit = 0, even = true, hash = '';
  let latMin = -90, latMax = 90, lonMin = -180, lonMax = 180;
  while (hash.length < precision) {
    if (even) {
      const mid = (lonMin + lonMax) / 2;
      if (lon >= mid) { idx = (idx << 1) | 1; lonMin = mid; } else { idx <<= 1; lonMax = mid; }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) { idx = (idx << 1) | 1; latMin = mid; } else { idx <<= 1; latMax = mid; }
    }
    even = !even;
    if (++bit === 5) { hash += GH_BASE32[idx]; bit = 0; idx = 0; }
  }
  return hash;
}

export function decodeGeohash(hash) {
  const s = String(hash).trim().toLowerCase();
  if (!s) throw new Error('Enter a geohash.');
  let even = true, latMin = -90, latMax = 90, lonMin = -180, lonMax = 180;
  for (const ch of s) {
    const cd = GH_BASE32.indexOf(ch);
    if (cd === -1) throw new Error(`Invalid geohash character "${ch}".`);
    for (let mask = 16; mask > 0; mask >>= 1) {
      if (even) {
        const mid = (lonMin + lonMax) / 2;
        if (cd & mask) lonMin = mid; else lonMax = mid;
      } else {
        const mid = (latMin + latMax) / 2;
        if (cd & mask) latMin = mid; else latMax = mid;
      }
      even = !even;
    }
  }
  return {
    lat: Number(((latMin + latMax) / 2).toFixed(6)),
    lon: Number(((lonMin + lonMax) / 2).toFixed(6)),
    bbox: { latMin: Number(latMin.toFixed(6)), latMax: Number(latMax.toFixed(6)), lonMin: Number(lonMin.toFixed(6)), lonMax: Number(lonMax.toFixed(6)) },
  };
}

const OLC_ALPHA = '23456789CFGHJMPQRVWX';
export function encodePlusCode(lat, lon) {
  let latVal = Math.floor((Math.min(89.999999, Math.max(-90, lat)) + 90) * 8000);
  let lonVal = Math.floor(((((lon + 180) % 360) + 360) % 360) * 8000);
  const digits = [];
  for (let i = 0; i < 5; i++) {
    digits.unshift(OLC_ALPHA[lonVal % 20]);
    digits.unshift(OLC_ALPHA[latVal % 20]);
    latVal = Math.floor(latVal / 20);
    lonVal = Math.floor(lonVal / 20);
  }
  return `${digits.slice(0, 8).join('')}+${digits.slice(8).join('')}`;
}

/* ==========================================================================
   4. GEOJSON ↔ WKT & 5. GEOJSON ↔ KML / GPX
   ========================================================================== */

export function geojsonToWkt(geo) {
  const geom = geo.type === 'Feature' ? geo.geometry : geo.type === 'FeatureCollection' ? geo.features?.[0]?.geometry : geo;
  if (!geom || !geom.type) throw new Error('Expected a valid GeoJSON Geometry or Feature.');
  const pt = (c) => `${c[0]} ${c[1]}`;
  const ring = (r) => `(${r.map(pt).join(', ')})`;
  switch (geom.type) {
    case 'Point': return `POINT (${pt(geom.coordinates)})`;
    case 'LineString': return `LINESTRING (${geom.coordinates.map(pt).join(', ')})`;
    case 'Polygon': return `POLYGON (${geom.coordinates.map(ring).join(', ')})`;
    case 'MultiPoint': return `MULTIPOINT (${geom.coordinates.map((c) => `(${pt(c)})`).join(', ')})`;
    case 'MultiLineString': return `MULTILINESTRING (${geom.coordinates.map(ring).join(', ')})`;
    case 'MultiPolygon': return `MULTIPOLYGON (${geom.coordinates.map((p) => `(${p.map(ring).join(', ')})`).join(', ')})`;
    default: throw new Error(`Unsupported GeoJSON type "${geom.type}".`);
  }
}

export function wktToGeojson(wkt) {
  const s = String(wkt).trim();
  const parsePts = (str) => str.split(',').map((p) => p.trim().split(/\s+/).map(Number));
  let m = s.match(/^POINT\s*\(([^)]+)\)$/i);
  if (m) return { type: 'Point', coordinates: m[1].trim().split(/\s+/).map(Number) };
  m = s.match(/^LINESTRING\s*\(([^)]+)\)$/i);
  if (m) return { type: 'LineString', coordinates: parsePts(m[1]) };
  m = s.match(/^POLYGON\s*\(([\s\S]+)\)$/i);
  if (m) {
    const rings = [...m[1].matchAll(/\(([^()]+)\)/g)].map((r) => parsePts(r[1]));
    return { type: 'Polygon', coordinates: rings };
  }
  throw new Error('Supported WKT types: POINT(...), LINESTRING(...), POLYGON((...)).');
}

export function geojsonToKml(geo) {
  const features = geo.type === 'FeatureCollection' ? geo.features : [geo.type === 'Feature' ? geo : { type: 'Feature', properties: {}, geometry: geo }];
  const placemarks = features.map((f, idx) => {
    const name = f.properties?.name || `Feature ${idx + 1}`;
    const g = f.geometry;
    let geomXml = '';
    if (g.type === 'Point') geomXml = `<Point><coordinates>${g.coordinates[0]},${g.coordinates[1]},0</coordinates></Point>`;
    else if (g.type === 'LineString') geomXml = `<LineString><coordinates>${g.coordinates.map((c) => `${c[0]},${c[1]},0`).join(' ')}</coordinates></LineString>`;
    else if (g.type === 'Polygon') geomXml = `<Polygon><outerBoundaryIs><LinearRing><coordinates>${g.coordinates[0].map((c) => `${c[0]},${c[1]},0`).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
    return `    <Placemark>\n      <name>${name}</name>\n      ${geomXml}\n    </Placemark>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n  <Document>\n${placemarks.join('\n')}\n  </Document>\n</kml>`;
}

export function geojsonToGpx(geo) {
  const features = geo.type === 'FeatureCollection' ? geo.features : [geo.type === 'Feature' ? geo : { type: 'Feature', properties: {}, geometry: geo }];
  const chunks = [];
  for (const f of features) {
    const name = f.properties?.name || 'Item';
    const g = f.geometry;
    if (g.type === 'Point') {
      chunks.push(`  <wpt lat="${g.coordinates[1]}" lon="${g.coordinates[0]}"><name>${name}</name></wpt>`);
    } else if (g.type === 'LineString') {
      const pts = g.coordinates.map((c) => `      <trkpt lat="${c[1]}" lon="${c[0]}"/>`).join('\n');
      chunks.push(`  <trk>\n    <name>${name}</name>\n    <trkseg>\n${pts}\n    </trkseg>\n  </trk>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="converters.dev">\n${chunks.join('\n')}\n</gpx>`;
}

/* ==========================================================================
   6. ISO 3166 COUNTRIES & 7. ISO 639 / BCP 47 LANGUAGES
   ========================================================================== */

export function alpha2ToFlag(code) {
  return [...code.toUpperCase()].map((c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65)).join('');
}

export const COUNTRIES = [
  ['United States', 'US', 'USA', '840', '+1'], ['United Kingdom', 'GB', 'GBR', '826', '+44'],
  ['Germany', 'DE', 'DEU', '276', '+49'], ['France', 'FR', 'FRA', '250', '+33'],
  ['Canada', 'CA', 'CAN', '124', '+1'], ['Japan', 'JP', 'JPN', '392', '+81'],
  ['Australia', 'AU', 'AUS', '036', '+61'], ['India', 'IN', 'IND', '356', '+91'],
  ['China', 'CN', 'CHN', '156', '+86'], ['Brazil', 'BR', 'BRA', '076', '+55'],
  ['Mexico', 'MX', 'MEX', '484', '+52'], ['Spain', 'ES', 'ESP', '724', '+34'],
  ['Italy', 'IT', 'ITA', '380', '+39'], ['Netherlands', 'NL', 'NLD', '528', '+31'],
  ['Switzerland', 'CH', 'CHE', '756', '+41'], ['Sweden', 'SE', 'SWE', '752', '+46'],
  ['Norway', 'NO', 'NOR', '578', '+47'], ['Denmark', 'DK', 'DNK', '208', '+45'],
  ['Finland', 'FI', 'FIN', '246', '+358'], ['Poland', 'PL', 'POL', '616', '+48'],
  ['Austria', 'AT', 'AUT', '040', '+43'], ['Belgium', 'BE', 'BEL', '056', '+32'],
  ['Ireland', 'IE', 'IRL', '372', '+353'], ['Portugal', 'PT', 'PRT', '620', '+351'],
  ['South Korea', 'KR', 'KOR', '410', '+82'], ['Singapore', 'SG', 'SGP', '702', '+65'],
  ['New Zealand', 'NZ', 'NZL', '554', '+64'], ['South Africa', 'ZA', 'ZAF', '710', '+27'],
  ['Argentina', 'AR', 'ARG', '032', '+54'], ['Chile', 'CL', 'CHL', '152', '+56'],
  ['Colombia', 'CO', 'COL', '170', '+57'], ['Turkey', 'TR', 'TUR', '792', '+90'],
  ['United Arab Emirates', 'AE', 'ARE', '784', '+971'], ['Israel', 'IL', 'ISR', '376', '+972'],
  ['Ukraine', 'UA', 'UKR', '804', '+380'], ['Czechia', 'CZ', 'CZE', '203', '+420'],
  ['Greece', 'GR', 'GRC', '300', '+30'], ['Thailand', 'TH', 'THA', '764', '+66'],
  ['Vietnam', 'VN', 'VNM', '704', '+84'], ['Indonesia', 'ID', 'IDN', '360', '+62'],
  ['Philippines', 'PH', 'PHL', '608', '+63'], ['Nigeria', 'NG', 'NGA', '566', '+234'],
  ['Kenya', 'KE', 'KEN', '404', '+254'], ['Egypt', 'EG', 'EGY', '818', '+20'],
];

export const LANGUAGES = [
  ['English', 'en', 'eng', 'en-US, en-GB, en-AU'], ['German', 'de', 'deu', 'de-DE, de-AT, de-CH'],
  ['French', 'fr', 'fra', 'fr-FR, fr-CA, fr-CH'], ['Spanish', 'es', 'spa', 'es-ES, es-MX, es-419'],
  ['Portuguese', 'pt', 'por', 'pt-BR, pt-PT'], ['Italian', 'it', 'ita', 'it-IT, it-CH'],
  ['Dutch', 'nl', 'nld', 'nl-NL, nl-BE'], ['Japanese', 'ja', 'jpn', 'ja-JP'],
  ['Korean', 'ko', 'kor', 'ko-KR'], ['Chinese', 'zh', 'zho', 'zh-Hans, zh-Hant, zh-CN, zh-TW'],
  ['Arabic', 'ar', 'ara', 'ar-SA, ar-EG'], ['Hindi', 'hi', 'hin', 'hi-IN'],
  ['Russian', 'ru', 'rus', 'ru-RU'], ['Ukrainian', 'uk', 'ukr', 'uk-UA'],
  ['Polish', 'pl', 'pol', 'pl-PL'], ['Turkish', 'tr', 'tur', 'tr-TR'],
  ['Swedish', 'sv', 'swe', 'sv-SE'], ['Norwegian', 'no', 'nor', 'nb-NO, nn-NO'],
  ['Danish', 'da', 'dan', 'da-DK'], ['Finnish', 'fi', 'fin', 'fi-FI'],
  ['Vietnamese', 'vi', 'vie', 'vi-VN'], ['Thai', 'th', 'tha', 'th-TH'],
  ['Indonesian', 'id', 'ind', 'id-ID'], ['Hebrew', 'he', 'heb', 'he-IL'],
  ['Greek', 'el', 'ell', 'el-GR'], ['Czech', 'cs', 'ces', 'cs-CZ'],
];
