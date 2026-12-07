/**
 * Pure, zero-dependency color science & conversion engine for all 11 Color & Design converters.
 * Supports sRGB, HEX, HSL, HSV/HSB, CMYK, HWB, CIE XYZ, CIELAB (D65), OKLab, OKLCH,
 * CSS Named Colors, Tailwind CSS Palette matching, ANSI 16/256/TrueColor, and Kelvin temperature.
 */

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const round = (v, d = 2) => Number(v.toFixed(d));

/* ==========================================================================
   CORE PARSING & HEX ↔ RGB
   ========================================================================== */

export function parseColorString(raw) {
  const s = String(raw).trim().toLowerCase();
  if (!s) return null;

  // CSS named color
  if (CSS_NAMED_COLORS[s]) {
    return hexToRgba(CSS_NAMED_COLORS[s]);
  }

  // HEX (#RGB, #RGBA, #RRGGBB, #RRGGBBAA)
  if (s.startsWith('#') || /^[0-9a-f]{3}([0-9a-f]{1}|[0-9a-f]{3}([0-9a-f]{2})?)?$/.test(s)) {
    return hexToRgba(s);
  }

  // rgb(...) / rgba(...)
  let m = s.match(/^rgba?\(\s*([\d.]+%?)[,\s]+([\d.]+%?)[,\s]+([\d.]+%?)(?:[,/\s]+([\d.]+%?))?\s*\)$/);
  if (m) {
    const parseCh = (v) => (v.endsWith('%') ? (parseFloat(v) / 100) * 255 : parseFloat(v));
    const parseA = (v) => (v === undefined ? 1 : v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v));
    return {
      r: clamp(Math.round(parseCh(m[1])), 0, 255),
      g: clamp(Math.round(parseCh(m[2])), 0, 255),
      b: clamp(Math.round(parseCh(m[3])), 0, 255),
      a: clamp(parseA(m[4]), 0, 1),
    };
  }

  // hsl(...) / hsla(...)
  m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%(?:[,/\s]+([\d.]+%?))?\s*\)$/);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { ...hslToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])), a: clamp(a, 0, 1) };
  }

  // hwb(...)
  m = s.match(/^hwb\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%\s*\)$/);
  if (m) return { ...hwbToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])), a: 1 };

  // oklch(...)
  m = s.match(/^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*\)$/);
  if (m) {
    const L = m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
    return { ...oklchToRgb(L, parseFloat(m[2]), parseFloat(m[3])).rgb, a: 1 };
  }

  return null;
}

export function hexToRgba(hex) {
  let h = String(hex).trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]+$/.test(h)) return null;
  if (h.length === 3 || h.length === 4) {
    h = h.split('').map((c) => c + c).join('');
  }
  if (h.length !== 6 && h.length !== 8) return null;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = h.length === 8 ? round(parseInt(h.slice(6, 8), 16) / 255, 3) : 1;
  return { r, g, b, a };
}

export function rgbaToHex({ r, g, b, a = 1 }, includeAlpha = false) {
  const h = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  const base = `#${h(r)}${h(g)}${h(b)}`;
  return includeAlpha || a < 1 ? `${base}${h(a * 255)}` : base;
}

/* ==========================================================================
   HSL, HSV/HSB, CMYK, HWB
   ========================================================================== */

export function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h: round(h, 1), s: round(s * 100, 1), l: round(l * 100, 1) };
}

export function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 100) / 100;
  l = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
}

export function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h: round(h, 1), s: round(s * 100, 1), v: round(max * 100, 1) };
}

export function hsvToRgb(h, s, v) {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 100) / 100;
  v = clamp(v, 0, 100) / 100;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
}

export function rgbToCmyk(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const k = 1 - Math.max(r, g, b);
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: round(((1 - r - k) / (1 - k)) * 100, 1),
    m: round(((1 - g - k) / (1 - k)) * 100, 1),
    y: round(((1 - b - k) / (1 - k)) * 100, 1),
    k: round(k * 100, 1),
  };
}

export function cmykToRgb(c, m, y, k) {
  c = clamp(c, 0, 100) / 100;
  m = clamp(m, 0, 100) / 100;
  y = clamp(y, 0, 100) / 100;
  k = clamp(k, 0, 100) / 100;
  return {
    r: Math.round(255 * (1 - c) * (1 - k)),
    g: Math.round(255 * (1 - m) * (1 - k)),
    b: Math.round(255 * (1 - y) * (1 - k)),
  };
}

export function rgbToHwb(r, g, b) {
  const { h } = rgbToHsl(r, g, b);
  const w = Math.min(r, g, b) / 255;
  const bl = 1 - Math.max(r, g, b) / 255;
  return { h: round(h, 1), w: round(w * 100, 1), b: round(bl * 100, 1) };
}

export function hwbToRgb(h, w, b) {
  w = clamp(w, 0, 100) / 100;
  b = clamp(b, 0, 100) / 100;
  if (w + b >= 1) {
    const gray = Math.round((w / (w + b)) * 255);
    return { r: gray, g: gray, b: gray };
  }
  const pure = hslToRgb(h, 100, 50);
  const scale = 1 - w - b;
  return {
    r: Math.round(pure.r * scale + w * 255),
    g: Math.round(pure.g * scale + w * 255),
    b: Math.round(pure.b * scale + w * 255),
  };
}

/* ==========================================================================
   LINEAR sRGB, CIE XYZ, CIELAB (D65), OKLab & OKLCH
   ========================================================================== */

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const linearToSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * (c ** (1 / 2.4)) - 0.055);

export function rgbToXyz(r, g, b) {
  const R = srgbToLinear(r / 255);
  const G = srgbToLinear(g / 255);
  const B = srgbToLinear(b / 255);
  return {
    x: round((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) * 100, 3),
    y: round((0.2126729 * R + 0.7151522 * G + 0.0721750 * B) * 100, 3),
    z: round((0.0193339 * R + 0.1191920 * G + 0.9503041 * B) * 100, 3),
  };
}

export function rgbToLab(r, g, b) {
  const { x, y, z } = rgbToXyz(r, g, b);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x / 95.047);
  const fy = f(y / 100.0);
  const fz = f(z / 108.883);
  return {
    L: round(116 * fy - 16, 2),
    a: round(500 * (fx - fy), 2),
    b: round(200 * (fy - fz), 2),
  };
}

export function labToRgb(L, a, b) {
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;
  const inv = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const x = inv(fx) * 0.95047;
  const y = inv(fy) * 1.0;
  const z = inv(fz) * 1.08883;
  const R = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
  const G = -0.9692660 * x + 1.8760108 * y + 0.0415560 * z;
  const B = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;
  const inGamut = R >= -0.001 && R <= 1.001 && G >= -0.001 && G <= 1.001 && B >= -0.001 && B <= 1.001;
  return {
    inGamut,
    rgb: {
      r: clamp(Math.round(linearToSrgb(clamp(R, 0, 1)) * 255), 0, 255),
      g: clamp(Math.round(linearToSrgb(clamp(G, 0, 1)) * 255), 0, 255),
      b: clamp(Math.round(linearToSrgb(clamp(B, 0, 1)) * 255), 0, 255),
    },
  };
}

export function rgbToOklab(r, g, b) {
  const R = srgbToLinear(r / 255);
  const G = srgbToLinear(g / 255);
  const B = srgbToLinear(b / 255);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return {
    L: round(0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 4),
    a: round(1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 4),
    b: round(0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s, 4),
  };
}

export function rgbToOklch(r, g, b) {
  const { L, a, b: ob } = rgbToOklab(r, g, b);
  const C = Math.hypot(a, ob);
  const H = C < 1e-5 ? 0 : ((Math.atan2(ob, a) * 180) / Math.PI + 360) % 360;
  return { L: round(L, 4), C: round(C, 4), H: round(H, 2) };
}

export function oklchToRgb(L, C, H) {
  const rad = (H * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const R = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const G = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const B = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  const inGamut = R >= -0.001 && R <= 1.001 && G >= -0.001 && G <= 1.001 && B >= -0.001 && B <= 1.001;
  return {
    inGamut,
    rgb: {
      r: clamp(Math.round(linearToSrgb(clamp(R, 0, 1)) * 255), 0, 255),
      g: clamp(Math.round(linearToSrgb(clamp(G, 0, 1)) * 255), 0, 255),
      b: clamp(Math.round(linearToSrgb(clamp(B, 0, 1)) * 255), 0, 255),
    },
  };
}

/* ==========================================================================
   WCAG CONTRAST
   ========================================================================== */

export function relativeLuminance(r, g, b) {
  return 0.2126 * srgbToLinear(r / 255) + 0.7152 * srgbToLinear(g / 255) + 0.0722 * srgbToLinear(b / 255);
}

export function contrastRatio(rgb1, rgb2) {
  const l1 = relativeLuminance(rgb1.r, rgb1.g, rgb1.b);
  const l2 = relativeLuminance(rgb2.r, rgb2.g, rgb2.b);
  return round((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05), 2);
}

function oklabDist(rgb1, rgb2) {
  const a = rgbToOklab(rgb1.r, rgb1.g, rgb1.b);
  const b = rgbToOklab(rgb2.r, rgb2.g, rgb2.b);
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
}

/* ==========================================================================
   CSS NAMED COLORS (FULL 148 W3C LIST)
   ========================================================================== */

export const CSS_NAMED_COLORS = {
  aliceblue: '#f0f8ff', antiquewhite: '#faebd7', aqua: '#00ffff', aquamarine: '#7fffd4', azure: '#f0ffff',
  beige: '#f5f5dc', bisque: '#ffe4c4', black: '#000000', blanchedalmond: '#ffebcd', blue: '#0000ff',
  blueviolet: '#8a2be2', brown: '#a52a2a', burlywood: '#deb887', cadetblue: '#5f9ea0', chartreuse: '#7fff00',
  chocolate: '#d2691e', coral: '#ff7f50', cornflowerblue: '#6495ed', cornsilk: '#fff8dc', crimson: '#dc143c',
  cyan: '#00ffff', darkblue: '#00008b', darkcyan: '#008b8b', darkgoldenrod: '#b8860b', darkgray: '#a9a9a9',
  darkgreen: '#006400', darkkhaki: '#bdb76b', darkmagenta: '#8b008b', darkolivegreen: '#556b2f', darkorange: '#ff8c00',
  darkorchid: '#9932cc', darkred: '#8b0000', darksalmon: '#e9967a', darkseagreen: '#8fbc8f', darkslateblue: '#483d8b',
  darkslategray: '#2f4f4f', darkturquoise: '#00ced1', darkviolet: '#9400d3', deeppink: '#ff1493', deepskyblue: '#00bfff',
  dimgray: '#696969', dodgerblue: '#1e90ff', firebrick: '#b22222', floralwhite: '#fffaf0', forestgreen: '#228b22',
  fuchsia: '#ff00ff', gainsboro: '#dcdcdc', ghostwhite: '#f8f8ff', gold: '#ffd700', goldenrod: '#daa520',
  gray: '#808080', green: '#008000', greenyellow: '#adff2f', honeydew: '#f0fff0', hotpink: '#ff69b4',
  indianred: '#cd5c5c', indigo: '#4b0082', ivory: '#fffff0', khaki: '#f0e68c', lavender: '#e6e6fa',
  lavenderblush: '#fff0f5', lawngreen: '#7cfc00', lemonchiffon: '#fffacd', lightblue: '#add8e6', lightcoral: '#f08080',
  lightcyan: '#e0ffff', lightgoldenrodyellow: '#fafad2', lightgray: '#d3d3d3', lightgreen: '#90ee90', lightpink: '#ffb6c1',
  lightsalmon: '#ffa07a', lightseagreen: '#20b2aa', lightskyblue: '#87cefa', lightslategray: '#778899', lightsteelblue: '#b0c4de',
  lightyellow: '#ffffe0', lime: '#00ff00', limegreen: '#32cd32', linen: '#faf0e6', magenta: '#ff00ff',
  maroon: '#800000', mediumaquamarine: '#66cdaa', mediumblue: '#0000cd', mediumorchid: '#ba55d3', mediumpurple: '#9370db',
  mediumseagreen: '#3cb371', mediumslateblue: '#7b68ee', mediumspringgreen: '#00fa9a', mediumturquoise: '#48d1cc',
  mediumvioletred: '#c71585', midnightblue: '#191970', mintcream: '#f5fffa', mistyrose: '#ffe4e1', moccasin: '#ffe4b5',
  navajowhite: '#ffdead', navy: '#000080', oldlace: '#fdf5e6', olive: '#808000', olivedrab: '#6b8e23',
  orange: '#ffa500', orangered: '#ff4500', orchid: '#da70d6', palegoldenrod: '#eee8aa', palegreen: '#98fb98',
  paleturquoise: '#afeeee', palevioletred: '#db7093', papayawhip: '#ffefd5', peachpuff: '#ffdab9', peru: '#cd853f',
  pink: '#ffc0cb', plum: '#dda0dd', powderblue: '#b0e0e6', purple: '#800080', rebeccapurple: '#663399',
  red: '#ff0000', rosybrown: '#bc8f8f', royalblue: '#4169e1', saddlebrown: '#8b4513', salmon: '#fa8072',
  sandybrown: '#f4a460', seagreen: '#2e8b57', seashell: '#fff5ee', sienna: '#a0522d', silver: '#c0c0c0',
  skyblue: '#87ceeb', slateblue: '#6a5acd', slategray: '#708090', snow: '#fffafa', springgreen: '#00ff7f',
  steelblue: '#4682b4', tan: '#d2b48c', teal: '#008080', thistle: '#d8bfd8', tomato: '#ff6347',
  turquoise: '#40e0d0', violet: '#ee82ee', wheat: '#f5deb3', white: '#ffffff', whitesmoke: '#f5f5f5',
  yellow: '#ffff00', yellowgreen: '#9acd32',
};

export function findNearestCssColors(rgb, count = 6) {
  return Object.entries(CSS_NAMED_COLORS)
    .map(([name, hex]) => ({ name, hex, dist: oklabDist(rgb, hexToRgba(hex)) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, count);
}

/* ==========================================================================
   TAILWIND PALETTE MATCHER
   ========================================================================== */

export const TAILWIND_PALETTE = [
  ['slate', ['#f8fafc','#f1f5f9','#e2e8f0','#cbd5e1','#94a3b8','#64748b','#475569','#334155','#1e293b','#0f172a','#020617']],
  ['gray', ['#f9fafb','#f3f4f6','#e5e7eb','#d1d5db','#9ca3af','#6b7280','#4b5563','#374151','#1f2937','#111827','#030712']],
  ['zinc', ['#fafafa','#f4f4f5','#e4e4e7','#d4d4d8','#a1a1aa','#71717a','#52525b','#3f3f46','#27272a','#18181b','#09090b']],
  ['stone', ['#fafaf9','#f5f5f4','#e7e5e4','#d6d3d1','#a8a29e','#78716c','#57534e','#44403c','#292524','#1c1917','#0c0a09']],
  ['red', ['#fef2f2','#fee2e2','#fecaca','#fca5a5','#f87171','#ef4444','#dc2626','#b91c1c','#991b1b','#7f1d1d','#450a0a']],
  ['orange', ['#fff7ed','#ffedd5','#fed7aa','#fdba74','#fb923c','#f97316','#ea580c','#c2410c','#9a3412','#7c2d12','#431407']],
  ['amber', ['#fffbeb','#fef3c7','#fde68a','#fcd34d','#fbbf24','#f59e0b','#d97706','#b45309','#92400e','#78350f','#451a03']],
  ['yellow', ['#fefce8','#fef9c3','#fef08a','#fde047','#facc15','#eab308','#ca8a04','#a16207','#854d0e','#713f12','#422006']],
  ['lime', ['#f7fee7','#ecfccb','#d9f99d','#bef264','#a3e635','#84cc16','#65a30d','#4d7c0f','#3f6212','#365314','#1a2e05']],
  ['green', ['#f0fdf4','#dcfce7','#bbf7d0','#86efac','#4ade80','#22c55e','#16a34a','#15803d','#166534','#14532d','#052e16']],
  ['emerald', ['#ecfdf5','#d1fae5','#a7f3d0','#6ee7b7','#34d399','#10b981','#059669','#047857','#065f46','#064e3b','#022c22']],
  ['teal', ['#f0fdfa','#ccfbf1','#99f6e4','#5eead4','#2dd4bf','#14b8a6','#0d9488','#0f766e','#115e59','#134e4a','#042f2e']],
  ['cyan', ['#ecfeff','#cffafe','#a5f3fc','#67e8f9','#22d3ee','#06b6d4','#0891b2','#0e7490','#155e75','#164e63','#083344']],
  ['sky', ['#f0f9ff','#e0f2fe','#bae6fd','#7dd3fc','#38bdf8','#0ea5e9','#0284c7','#0369a1','#075985','#0c4a6e','#082f49']],
  ['blue', ['#eff6ff','#dbeafe','#bfdbfe','#93c5fd','#60a5fa','#3b82f6','#2563eb','#1d4ed8','#1e40af','#1e3a8a','#172554']],
  ['indigo', ['#eef2ff','#e0e7ff','#c7d2fe','#a5b4fc','#818cf8','#6366f1','#4f46e5','#4338ca','#3730a3','#312e81','#1e1b4b']],
  ['violet', ['#f5f3ff','#ede9fe','#ddd6fe','#c4b5fd','#a78bfa','#8b5cf6','#7c3aed','#6d28d9','#5b21b6','#4c1d95','#2e1065']],
  ['purple', ['#faf5ff','#f3e8ff','#e9d5ff','#d8b4fe','#c084fc','#a855f7','#9333ea','#7e22ce','#6b21a8','#581c87','#3b0764']],
  ['fuchsia', ['#fdf4ff','#fae8ff','#f5d0fe','#f0abfc','#e879f9','#d946ef','#c026d3','#a21caf','#86198f','#701a75','#4a044e']],
  ['pink', ['#fdf2f8','#fce7f3','#fbcfe8','#f9a8d4','#f472b6','#ec4899','#db2777','#be185d','#9d174d','#831843','#500724']],
  ['rose', ['#fff1f2','#ffe4e6','#fecdd3','#fda4af','#fb7185','#f43f5e','#e11d48','#be123c','#9f1239','#881337','#4c0519']],
];
const TW_SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

export function findNearestTailwind(rgb, count = 8) {
  const results = [];
  for (const [family, hexes] of TAILWIND_PALETTE) {
    hexes.forEach((hex, idx) => {
      results.push({
        token: `${family}-${TW_SHADES[idx]}`,
        hex,
        dist: oklabDist(rgb, hexToRgba(hex)),
      });
    });
  }
  return results.sort((a, b) => a.dist - b.dist).slice(0, count);
}

/* ==========================================================================
   ANSI TERMINAL COLOR CODES
   ========================================================================== */

const ANSI_16 = [
  [30, 40, 'Black', [0, 0, 0]], [31, 41, 'Red', [205, 49, 49]], [32, 42, 'Green', [13, 188, 121]],
  [33, 43, 'Yellow', [229, 229, 16]], [34, 44, 'Blue', [36, 114, 200]], [35, 45, 'Magenta', [188, 63, 188]],
  [36, 46, 'Cyan', [17, 168, 205]], [37, 47, 'White', [229, 229, 229]],
  [90, 100, 'Bright Black', [102, 102, 102]], [91, 101, 'Bright Red', [241, 76, 76]], [92, 102, 'Bright Green', [35, 209, 139]],
  [93, 103, 'Bright Yellow', [245, 245, 67]], [94, 104, 'Bright Blue', [59, 142, 234]], [95, 105, 'Bright Magenta', [214, 112, 214]],
  [96, 106, 'Bright Cyan', [41, 184, 219]], [97, 107, 'Bright White', [255, 255, 255]],
];

export function rgbToAnsi(r, g, b) {
  // Nearest 16-color
  let best16 = ANSI_16[0], best16Dist = Infinity;
  for (const entry of ANSI_16) {
    const d = (r - entry[3][0]) ** 2 + (g - entry[3][1]) ** 2 + (b - entry[3][2]) ** 2;
    if (d < best16Dist) { best16Dist = d; best16 = entry; }
  }

  // Nearest xterm-256
  const levels = [0, 95, 135, 175, 215, 255];
  const nearestCubeIdx = (v) => {
    let bi = 0, bd = Infinity;
    levels.forEach((lv, i) => { const d = Math.abs(v - lv); if (d < bd) { bd = d; bi = i; } });
    return bi;
  };
  const ri = nearestCubeIdx(r), gi = nearestCubeIdx(g), bi = nearestCubeIdx(b);
  const cubeCode = 16 + 36 * ri + 6 * gi + bi;
  const cubeDist = (r - levels[ri]) ** 2 + (g - levels[gi]) ** 2 + (b - levels[bi]) ** 2;

  const avg = (r + g + b) / 3;
  const grayIdx = clamp(Math.round((avg - 8) / 10), 0, 23);
  const grayVal = 8 + grayIdx * 10;
  const grayDist = (r - grayVal) ** 2 + (g - grayVal) ** 2 + (b - grayVal) ** 2;
  const code256 = grayDist < cubeDist ? 232 + grayIdx : cubeCode;

  return {
    name16: best16[2],
    fg16: `\\x1b[${best16[0]}m`,
    bg16: `\\x1b[${best16[1]}m`,
    code256,
    fg256: `\\x1b[38;5;${code256}m`,
    bg256: `\\x1b[48;5;${code256}m`,
    fgTrue: `\\x1b[38;2;${r};${g};${b}m`,
    bgTrue: `\\x1b[48;2;${r};${g};${b}m`,
  };
}

/* ==========================================================================
   KELVIN COLOR TEMPERATURE ↔ RGB
   ========================================================================== */

export function kelvinToRgb(kelvin) {
  const temp = clamp(kelvin, 1000, 40000) / 100;
  let r, g, b;
  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * ((temp - 60) ** -0.1332047592);
    g = 288.1221695283 * ((temp - 60) ** -0.0755148492);
    b = 255;
  }
  return {
    r: clamp(Math.round(r), 0, 255),
    g: clamp(Math.round(g), 0, 255),
    b: clamp(Math.round(b), 0, 255),
  };
}

export function rgbToApproxKelvin(r, g, b) {
  // McCamy's CCT approximation from CIE XYZ chromaticity
  const { x, y, z } = rgbToXyz(r, g, b);
  const sum = x + y + z;
  if (sum === 0) return 6500;
  const xc = x / sum;
  const yc = y / sum;
  const n = (xc - 0.3320) / (0.1858 - yc);
  const cct = 449 * n ** 3 + 3525 * n ** 2 + 6823.3 * n + 5520.33;
  return Math.round(clamp(cct, 1000, 40000));
}
