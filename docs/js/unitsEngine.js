/**
 * High-precision conversion engine for all 21 Units & Physical Measurements converters.
 */

export function formatNumber(n) {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e12 || (abs > 0 && abs < 1e-6)) {
    return n.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return Number(n.toPrecision(10)).toString();
}

export const LINEAR_UNIT_SETS = {
  length: {
    title: 'Length & Distance',
    description: 'Metric, imperial, nautical, and astronomical distances.',
    defaultFrom: 'm',
    defaultTo: 'ft',
    defaultValue: 100,
    units: [
      { id: 'nm', label: 'Nanometers (nm)', factor: 1e-9 },
      { id: 'um', label: 'Micrometers (µm)', factor: 1e-6 },
      { id: 'mm', label: 'Millimeters (mm)', factor: 0.001 },
      { id: 'cm', label: 'Centimeters (cm)', factor: 0.01 },
      { id: 'm', label: 'Meters (m)', factor: 1 },
      { id: 'km', label: 'Kilometers (km)', factor: 1000 },
      { id: 'in', label: 'Inches (in)', factor: 0.0254 },
      { id: 'ft', label: 'Feet (ft)', factor: 0.3048 },
      { id: 'yd', label: 'Yards (yd)', factor: 0.9144 },
      { id: 'mi', label: 'Miles (mi)', factor: 1609.344 },
      { id: 'nmi', label: 'Nautical Miles (nmi)', factor: 1852 },
      { id: 'au', label: 'Astronomical Units (AU)', factor: 149597870700 },
      { id: 'ly', label: 'Light-Years (ly)', factor: 9.4607304725808e15 },
      { id: 'pc', label: 'Parsecs (pc)', factor: 3.0856775814913673e16 },
    ],
  },
  area: {
    title: 'Area',
    description: 'Square metric, imperial, hectares, and acres.',
    defaultFrom: 'm2',
    defaultTo: 'ft2',
    defaultValue: 100,
    units: [
      { id: 'mm2', label: 'Square Millimeters (mm²)', factor: 1e-6 },
      { id: 'cm2', label: 'Square Centimeters (cm²)', factor: 1e-4 },
      { id: 'm2', label: 'Square Meters (m²)', factor: 1 },
      { id: 'ha', label: 'Hectares (ha)', factor: 10000 },
      { id: 'km2', label: 'Square Kilometers (km²)', factor: 1e6 },
      { id: 'in2', label: 'Square Inches (in²)', factor: 0.00064516 },
      { id: 'ft2', label: 'Square Feet (ft²)', factor: 0.09290304 },
      { id: 'yd2', label: 'Square Yards (yd²)', factor: 0.83612736 },
      { id: 'ac', label: 'Acres (ac)', factor: 4046.8564224 },
      { id: 'mi2', label: 'Square Miles (mi²)', factor: 2589988.110336 },
    ],
  },
  volume: {
    title: 'Volume & Cooking Measures',
    description: 'Metric liters/m³, US customary cooking & liquid measures, and UK Imperial.',
    defaultFrom: 'l',
    defaultTo: 'us-cup',
    defaultValue: 1,
    units: [
      { id: 'ml', label: 'Milliliters (mL / cm³)', factor: 0.001 },
      { id: 'l', label: 'Liters (L)', factor: 1 },
      { id: 'm3', label: 'Cubic Meters (m³)', factor: 1000 },
      { id: 'us-tsp', label: 'US Teaspoons (tsp)', factor: 0.00492892159375 },
      { id: 'us-tbsp', label: 'US Tablespoons (tbsp)', factor: 0.01478676478125 },
      { id: 'us-floz', label: 'US Fluid Ounces (fl oz)', factor: 0.0295735295625 },
      { id: 'us-cup', label: 'US Cups', factor: 0.2365882365 },
      { id: 'us-pt', label: 'US Pints (pt)', factor: 0.473176473 },
      { id: 'us-qt', label: 'US Quarts (qt)', factor: 0.946352946 },
      { id: 'us-gal', label: 'US Gallons (gal)', factor: 3.785411784 },
      { id: 'uk-floz', label: 'Imperial fl oz (UK)', factor: 0.0284130625 },
      { id: 'uk-pt', label: 'Imperial Pints (UK)', factor: 0.56826125 },
      { id: 'uk-gal', label: 'Imperial Gallons (UK)', factor: 4.54609 },
    ],
  },
  mass: {
    title: 'Weight & Mass',
    description: 'Metric mass, avoirdupois pounds/ounces/stone, troy ounces, and carats.',
    defaultFrom: 'kg',
    defaultTo: 'lb',
    defaultValue: 70,
    units: [
      { id: 'ug', label: 'Micrograms (µg)', factor: 1e-9 },
      { id: 'mg', label: 'Milligrams (mg)', factor: 1e-6 },
      { id: 'g', label: 'Grams (g)', factor: 0.001 },
      { id: 'kg', label: 'Kilograms (kg)', factor: 1 },
      { id: 't', label: 'Metric Tonnes (t)', factor: 1000 },
      { id: 'oz', label: 'Ounces (oz)', factor: 0.028349523125 },
      { id: 'lb', label: 'Pounds (lb)', factor: 0.45359237 },
      { id: 'st', label: 'Stone (st)', factor: 6.35029318 },
      { id: 'short-ton', label: 'US Short Tons', factor: 907.18474 },
      { id: 'long-ton', label: 'UK Long Tons', factor: 1016.0469088 },
      { id: 'ct', label: 'Carats (ct)', factor: 0.0002 },
      { id: 'ozt', label: 'Troy Ounces (oz t)', factor: 0.0311034768 },
    ],
  },
  'time-units': {
    title: 'Time Units',
    description: 'Convert durations from nanoseconds through Gregorian years.',
    defaultFrom: 'hr',
    defaultTo: 's',
    defaultValue: 24,
    units: [
      { id: 'ns', label: 'Nanoseconds (ns)', factor: 1e-9 },
      { id: 'us', label: 'Microseconds (µs)', factor: 1e-6 },
      { id: 'ms', label: 'Milliseconds (ms)', factor: 0.001 },
      { id: 's', label: 'Seconds (s)', factor: 1 },
      { id: 'min', label: 'Minutes (min)', factor: 60 },
      { id: 'hr', label: 'Hours (hr)', factor: 3600 },
      { id: 'day', label: 'Days (24h)', factor: 86400 },
      { id: 'wk', label: 'Weeks (7d)', factor: 604800 },
      { id: 'mo', label: 'Months (avg 30.436875d)', factor: 2629746 },
      { id: 'yr', label: 'Years (365.2425d)', factor: 31556952 },
    ],
  },
  'digital-storage': {
    title: 'Digital Storage (SI vs. IEC)',
    description: 'Distinguish decimal SI (KB, MB, GB) from binary IEC (KiB, MiB, GiB) and bits.',
    defaultFrom: 'gib',
    defaultTo: 'gb',
    defaultValue: 1,
    units: [
      { id: 'bit', label: 'Bits (b)', factor: 0.125 },
      { id: 'B', label: 'Bytes (B)', factor: 1 },
      { id: 'kb', label: 'Kilobytes — SI (10³ B)', factor: 1e3 },
      { id: 'kib', label: 'Kibibytes — IEC (2¹⁰ B)', factor: 1024 },
      { id: 'mb', label: 'Megabytes — SI (10⁶ B)', factor: 1e6 },
      { id: 'mib', label: 'Mebibytes — IEC (2²⁰ B)', factor: 1024 ** 2 },
      { id: 'gb', label: 'Gigabytes — SI (10⁹ B)', factor: 1e9 },
      { id: 'gib', label: 'Gibibytes — IEC (2³⁰ B)', factor: 1024 ** 3 },
      { id: 'tb', label: 'Terabytes — SI (10¹² B)', factor: 1e12 },
      { id: 'tib', label: 'Tebibytes — IEC (2⁴⁰ B)', factor: 1024 ** 4 },
      { id: 'pb', label: 'Petabytes — SI (10¹⁵ B)', factor: 1e15 },
      { id: 'pib', label: 'Pebibytes — IEC (2⁵⁰ B)', factor: 1024 ** 5 },
    ],
  },
  bandwidth: {
    title: 'Data Transfer Rate / Bandwidth',
    description: 'Convert network bitrates (Mbps, Gbps) ↔ storage throughput (MB/s, MiB/s).',
    defaultFrom: 'mbps',
    defaultTo: 'mbs',
    defaultValue: 100,
    units: [
      { id: 'bps', label: 'Bits/sec (bps)', factor: 1 },
      { id: 'kbps', label: 'Kilobits/sec (Kbps)', factor: 1e3 },
      { id: 'mbps', label: 'Megabits/sec (Mbps)', factor: 1e6 },
      { id: 'gbps', label: 'Gigabits/sec (Gbps)', factor: 1e9 },
      { id: 'bs', label: 'Bytes/sec (B/s)', factor: 8 },
      { id: 'kbs', label: 'Kilobytes/sec (KB/s)', factor: 8e3 },
      { id: 'kibs', label: 'Kibibytes/sec (KiB/s)', factor: 8 * 1024 },
      { id: 'mbs', label: 'Megabytes/sec (MB/s)', factor: 8e6 },
      { id: 'mibs', label: 'Mebibytes/sec (MiB/s)', factor: 8 * 1024 ** 2 },
      { id: 'gbs', label: 'Gigabytes/sec (GB/s)', factor: 8e9 },
    ],
  },
  pressure: {
    title: 'Pressure',
    description: 'Pascals, bar, standard atmospheres, PSI, mmHg, and Torr.',
    defaultFrom: 'bar',
    defaultTo: 'psi',
    defaultValue: 1,
    units: [
      { id: 'pa', label: 'Pascals (Pa)', factor: 1 },
      { id: 'hpa', label: 'Hectopascals (hPa / mbar)', factor: 100 },
      { id: 'kpa', label: 'Kilopascals (kPa)', factor: 1000 },
      { id: 'mpa', label: 'Megapascals (MPa)', factor: 1e6 },
      { id: 'bar', label: 'Bar', factor: 1e5 },
      { id: 'atm', label: 'Atmospheres (atm)', factor: 101325 },
      { id: 'psi', label: 'Pounds per sq. inch (psi)', factor: 6894.757293168 },
      { id: 'mmhg', label: 'mmHg / Torr', factor: 133.322387415 },
    ],
  },
  energy: {
    title: 'Energy & Work',
    description: 'Joules, calories, food Calories (kcal), kilowatt-hours, BTU, eV, and ft-lb.',
    defaultFrom: 'kwh',
    defaultTo: 'mj',
    defaultValue: 1,
    units: [
      { id: 'j', label: 'Joules (J)', factor: 1 },
      { id: 'kj', label: 'Kilojoules (kJ)', factor: 1e3 },
      { id: 'mj', label: 'Megajoules (MJ)', factor: 1e6 },
      { id: 'cal', label: 'Calories (cal)', factor: 4.184 },
      { id: 'kcal', label: 'Kilocalories / Food Cal (kcal)', factor: 4184 },
      { id: 'wh', label: 'Watt-hours (Wh)', factor: 3600 },
      { id: 'kwh', label: 'Kilowatt-hours (kWh)', factor: 3.6e6 },
      { id: 'btu', label: 'British Thermal Units (BTU)', factor: 1055.05585262 },
      { id: 'ftlb', label: 'Foot-pounds (ft·lb)', factor: 1.3558179483314 },
      { id: 'ev', label: 'Electronvolts (eV)', factor: 1.602176634e-19 },
    ],
  },
  force: {
    title: 'Force',
    description: 'Newtons, kilonewtons, dynes, pounds-force, and kilograms-force.',
    defaultFrom: 'n',
    defaultTo: 'lbf',
    defaultValue: 100,
    units: [
      { id: 'dyn', label: 'Dynes (dyn)', factor: 1e-5 },
      { id: 'n', label: 'Newtons (N)', factor: 1 },
      { id: 'kn', label: 'Kilonewtons (kN)', factor: 1000 },
      { id: 'lbf', label: 'Pounds-force (lbf)', factor: 4.4482216152605 },
      { id: 'kgf', label: 'Kilograms-force (kgf)', factor: 9.80665 },
    ],
  },
  torque: {
    title: 'Torque',
    description: 'Newton-meters, foot-pounds, inch-pounds, and kilogram-force meters.',
    defaultFrom: 'nm',
    defaultTo: 'ftlb',
    defaultValue: 100,
    units: [
      { id: 'nm', label: 'Newton-meters (N·m)', factor: 1 },
      { id: 'ftlb', label: 'Foot-pounds (ft·lb)', factor: 1.3558179483314 },
      { id: 'inlb', label: 'Inch-pounds (in·lb)', factor: 0.1129848290276 },
      { id: 'kgfm', label: 'Kilogram-force meters (kgf·m)', factor: 9.80665 },
    ],
  },
  frequency: {
    title: 'Frequency & Angular Velocity',
    description: 'Hertz through Gigahertz, RPM, radians/sec, plus free-space EM wavelength.',
    defaultFrom: 'mhz',
    defaultTo: 'hz',
    defaultValue: 2.4,
    units: [
      { id: 'hz', label: 'Hertz (Hz)', factor: 1 },
      { id: 'khz', label: 'Kilohertz (kHz)', factor: 1e3 },
      { id: 'mhz', label: 'Megahertz (MHz)', factor: 1e6 },
      { id: 'ghz', label: 'Gigahertz (GHz)', factor: 1e9 },
      { id: 'rpm', label: 'Revolutions/min (RPM)', factor: 1 / 60 },
      { id: 'rads', label: 'Radians/sec (rad/s)', factor: 1 / (2 * Math.PI) },
    ],
  },
  illuminance: {
    title: 'Illuminance & Luminance',
    description: 'Lux, foot-candles, phot, and nox.',
    defaultFrom: 'lx',
    defaultTo: 'fc',
    defaultValue: 500,
    units: [
      { id: 'lx', label: 'Lux (lm/m²)', factor: 1 },
      { id: 'fc', label: 'Foot-candles (lm/ft²)', factor: 10.76391041671 },
      { id: 'ph', label: 'Phot (lm/cm²)', factor: 10000 },
      { id: 'nx', label: 'Nox (mlux)', factor: 0.001 },
    ],
  },
  radiation: {
    title: 'Radiation & Radioactivity',
    description: 'Convert absorbed/equivalent dose (Sievert ↔ rem, Gray ↔ rad) and activity (Bq ↔ Ci).',
    defaultFrom: 'msv',
    defaultTo: 'mrem',
    defaultValue: 1,
    units: [
      { id: 'usv', label: 'Microsieverts (µSv)', factor: 1e-6 },
      { id: 'msv', label: 'Millisieverts (mSv)', factor: 0.001 },
      { id: 'sv', label: 'Sieverts (Sv)', factor: 1 },
      { id: 'mrem', label: 'Millirem (mrem)', factor: 1e-5 },
      { id: 'rem', label: 'Rem', factor: 0.01 },
    ],
  },
};

export function convertLinear(setKey, value, fromId, toId) {
  const set = LINEAR_UNIT_SETS[setKey];
  const from = set.units.find((u) => u.id === fromId);
  const to = set.units.find((u) => u.id === toId);
  const base = value * from.factor;
  return base / to.factor;
}

export function calculateBandwidthFromTransfer(sizeVal, sizeUnitId, timeVal, timeUnitId, targetBwUnitId = 'mbps') {
  const bytes = convertLinear('digital-storage', sizeVal, sizeUnitId, 'B');
  const seconds = convertLinear('time-units', timeVal, timeUnitId, 's');
  if (!Number.isFinite(bytes) || !Number.isFinite(seconds) || seconds <= 0 || bytes < 0) return NaN;
  const bps = (bytes * 8) / seconds;
  return convertLinear('bandwidth', bps, 'bps', targetBwUnitId);
}

export function calculateTransferTime(sizeVal, sizeUnitId, bwVal, bwUnitId, targetTimeUnitId = 's') {
  const bytes = convertLinear('digital-storage', sizeVal, sizeUnitId, 'B');
  const bps = convertLinear('bandwidth', bwVal, bwUnitId, 'bps');
  if (!Number.isFinite(bytes) || !Number.isFinite(bps) || bps <= 0 || bytes < 0) return NaN;
  const seconds = (bytes * 8) / bps;
  return convertLinear('time-units', seconds, 's', targetTimeUnitId);
}

export function formatDurationHuman(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '—';
  if (totalSeconds === 0) return '0 s';
  if (totalSeconds < 1) return `${formatNumber(totalSeconds * 1000)} ms`;
  if (totalSeconds < 60) return `${Number(totalSeconds.toFixed(2))} s`;
  const days = Math.floor(totalSeconds / 86400);
  let rem = totalSeconds - days * 86400;
  const hrs = Math.floor(rem / 3600);
  rem -= hrs * 3600;
  const mins = Math.floor(rem / 60);
  const secs = Number((rem - mins * 60).toFixed(1));
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hrs) parts.push(`${hrs}h`);
  if (mins) parts.push(`${mins}m`);
  if (secs || !parts.length) parts.push(`${secs}s`);
  return parts.join(' ');
}

/* ==========================================================================
   NON-LINEAR & SPECIALIZED UNIT CONVERTERS
   ========================================================================== */

export function convertTemperature(value, from) {
  let c;
  if (from === 'C') c = value;
  else if (from === 'F') c = ((value - 32) * 5) / 9;
  else if (from === 'K') c = value - 273.15;
  else c = ((value - 491.67) * 5) / 9; // Rankine
  return {
    C: c,
    F: (c * 9) / 5 + 32,
    K: c + 273.15,
    R: ((c + 273.15) * 9) / 5,
  };
}

export function convertSpeedPace(value, from) {
  let ms;
  switch (from) {
    case 'ms': ms = value; break;
    case 'kmh': ms = value / 3.6; break;
    case 'mph': ms = value * 0.44704; break;
    case 'kn': ms = value * (1852 / 3600); break;
    case 'mach': ms = value * 343; break;
    case 'minkm': ms = value > 0 ? 1000 / (value * 60) : 0; break;
    case 'minmi': ms = value > 0 ? 1609.344 / (value * 60) : 0; break;
    default: ms = value;
  }
  return {
    ms,
    kmh: ms * 3.6,
    mph: ms / 0.44704,
    kn: ms / (1852 / 3600),
    mach: ms / 343,
    minkm: ms > 0 ? 1000 / (ms * 60) : Infinity,
    minmi: ms > 0 ? 1609.344 / (ms * 60) : Infinity,
  };
}

export function formatPaceMin(decimalMin) {
  if (!Number.isFinite(decimalMin) || decimalMin <= 0) return '—';
  const mins = Math.floor(decimalMin);
  const secs = Math.round((decimalMin - mins) * 60);
  if (secs === 60) return `${mins + 1}:00`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function convertPower(value, from) {
  let w;
  switch (from) {
    case 'mw': w = value * 0.001; break;
    case 'w': w = value; break;
    case 'kw': w = value * 1000; break;
    case 'mw_big': w = value * 1e6; break;
    case 'hp': w = value * 745.69987158227; break;
    case 'ps': w = value * 735.49875; break;
    case 'btuh': w = value * 0.29307107; break;
    case 'dbm': w = 0.001 * (10 ** (value / 10)); break;
    default: w = value;
  }
  return {
    mw: w * 1000,
    w,
    kw: w / 1000,
    mw_big: w / 1e6,
    hp: w / 745.69987158227,
    ps: w / 735.49875,
    btuh: w / 0.29307107,
    dbm: w > 0 ? 10 * Math.log10(w * 1000) : -Infinity,
  };
}

export function convertFuelEconomy(value, from) {
  if (value <= 0) return { mpgUs: 0, mpgUk: 0, l100km: 0, kml: 0 };
  let kml;
  switch (from) {
    case 'kml': kml = value; break;
    case 'l100km': kml = 100 / value; break;
    case 'mpgUs': kml = value * (1.609344 / 3.785411784); break;
    case 'mpgUk': kml = value * (1.609344 / 4.54609); break;
    default: kml = value;
  }
  return {
    kml,
    l100km: 100 / kml,
    mpgUs: kml / (1.609344 / 3.785411784),
    mpgUk: kml / (1.609344 / 4.54609),
  };
}

export function convertCssUnits(value, from, { rootPx = 16, vwPx = 1440, vhPx = 900 } = {}) {
  let px;
  switch (from) {
    case 'px': px = value; break;
    case 'rem': px = value * rootPx; break;
    case 'em': px = value * rootPx; break;
    case 'pt': px = value * (96 / 72); break;
    case 'pc': px = value * 16; break;
    case 'in': px = value * 96; break;
    case 'cm': px = value * (96 / 2.54); break;
    case 'mm': px = value * (96 / 25.4); break;
    case 'vw': px = (value / 100) * vwPx; break;
    case 'vh': px = (value / 100) * vhPx; break;
    default: px = value;
  }
  return {
    px,
    rem: px / rootPx,
    em: px / rootPx,
    pt: px * (72 / 96),
    pc: px / 16,
    in: px / 96,
    cm: px * (2.54 / 96),
    mm: px * (25.4 / 96),
    vw: (px / vwPx) * 100,
    vh: (px / vhPx) * 100,
  };
}

export const SHOE_SIZE_CHART = [
  { cm: 22.5, usM: 4.5, usW: 6, uk: 3.5, eu: 36.5, jp: 22.5 },
  { cm: 23.5, usM: 5.5, usW: 7, uk: 4.5, eu: 38, jp: 23.5 },
  { cm: 24.5, usM: 6.5, usW: 8, uk: 5.5, eu: 39, jp: 24.5 },
  { cm: 25.0, usM: 7, usW: 8.5, uk: 6, eu: 40, jp: 25.0 },
  { cm: 25.5, usM: 7.5, usW: 9, uk: 6.5, eu: 40.5, jp: 25.5 },
  { cm: 26.0, usM: 8, usW: 9.5, uk: 7, eu: 41, jp: 26.0 },
  { cm: 26.5, usM: 8.5, usW: 10, uk: 7.5, eu: 42, jp: 26.5 },
  { cm: 27.0, usM: 9, usW: 10.5, uk: 8, eu: 42.5, jp: 27.0 },
  { cm: 27.5, usM: 9.5, usW: 11, uk: 8.5, eu: 43, jp: 27.5 },
  { cm: 28.0, usM: 10, usW: 11.5, uk: 9, eu: 44, jp: 28.0 },
  { cm: 28.5, usM: 10.5, usW: 12, uk: 9.5, eu: 44.5, jp: 28.5 },
  { cm: 29.0, usM: 11, usW: 12.5, uk: 10, eu: 45, jp: 29.0 },
  { cm: 30.0, usM: 12, usW: 13.5, uk: 11, eu: 46, jp: 30.0 },
  { cm: 31.0, usM: 13, usW: 14.5, uk: 12, eu: 47.5, jp: 31.0 },
];

export const RING_SIZE_CHART = [
  { mm: 14.9, us: 4, uk: 'H', eu: 47, jp: 7 },
  { mm: 15.7, us: 5, uk: 'J½', eu: 49, jp: 9 },
  { mm: 16.5, us: 6, uk: 'L½', eu: 52, jp: 11 },
  { mm: 17.3, us: 7, uk: 'N½', eu: 54, jp: 14 },
  { mm: 18.1, us: 8, uk: 'P½', eu: 57, jp: 16 },
  { mm: 19.0, us: 9, uk: 'R½', eu: 60, jp: 18 },
  { mm: 19.8, us: 10, uk: 'T½', eu: 62, jp: 20 },
  { mm: 20.6, us: 11, uk: 'V½', eu: 65, jp: 23 },
  { mm: 21.4, us: 12, uk: 'Y', eu: 67, jp: 25 },
];
