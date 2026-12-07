/**
 * Pure, zero-dependency engine for all 10 Text, Strings & Linguistics converters.
 */

/* ==========================================================================
   1. CASE CONVERTER
   ========================================================================== */

export function splitWords(input) {
  return String(input)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function convertAllCases(input) {
  const words = splitWords(input).map((w) => w.toLowerCase());
  const cap = (w) => (w ? w[0].toUpperCase() + w.slice(1) : '');
  const joined = words.join(' ');
  return {
    camel: words.map((w, i) => (i === 0 ? w : cap(w))).join(''),
    pascal: words.map(cap).join(''),
    snake: words.join('_'),
    constant: words.join('_').toUpperCase(),
    kebab: words.join('-'),
    cobol: words.join('-').toUpperCase(),
    train: words.map(cap).join('-'),
    dot: words.join('.'),
    path: words.join('/'),
    title: words.map(cap).join(' '),
    sentence: joined ? cap(joined) : '',
    upper: String(input).toUpperCase(),
    lower: String(input).toLowerCase(),
  };
}

/* ==========================================================================
   2. SLUGIFY
   ========================================================================== */

const TRANSLIT_MAP = {
  ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss', æ: 'ae', ø: 'o', å: 'a', ł: 'l', đ: 'd', ñ: 'n', ç: 'c',
  Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', Æ: 'Ae', Ø: 'O', Å: 'A', Ł: 'L', Đ: 'D',
};

export function toSlug(str, { separator = '-', lower = true, maxLength = 0 } = {}) {
  let out = String(str)
    .replace(/[äöüßæøåłđñçÄÖÜÆØÅŁĐ]/g, (c) => TRANSLIT_MAP[c] || c)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
  if (lower) out = out.toLowerCase();
  const escSep = separator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  out = out
    .replace(/[^a-zA-Z0-9]+/g, separator)
    .replace(new RegExp(`^${escSep}+|${escSep}+$`, 'g'), '')
    .replace(new RegExp(`${escSep}{2,}`, 'g'), separator);
  if (maxLength > 0 && out.length > maxLength) {
    out = out.slice(0, maxLength).replace(new RegExp(`${escSep}+$`), '');
  }
  return out;
}

/* ==========================================================================
   3. LINE ENDINGS & 4. TABS ↔ SPACES
   ========================================================================== */

export function inspectLineEndings(str) {
  const crlf = (str.match(/\r\n/g) || []).length;
  const noCrlf = str.replace(/\r\n/g, '');
  const lf = (noCrlf.match(/\n/g) || []).length;
  const cr = (noCrlf.match(/\r/g) || []).length;
  return { crlf, lf, cr, lines: str ? str.split(/\r\n|\r|\n/).length : 0 };
}

export function convertLineEndings(str, target = 'lf') {
  const normalized = String(str).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (target === 'crlf') return normalized.replace(/\n/g, '\r\n');
  if (target === 'cr') return normalized.replace(/\n/g, '\r');
  return normalized;
}

export function tabsToSpaces(str, width = 2, leadingOnly = true) {
  const sp = ' '.repeat(width);
  if (!leadingOnly) return str.replace(/\t/g, sp);
  return str.replace(/^[ \t]+/gm, (m) => m.replace(/\t/g, sp));
}

export function spacesToTabs(str, width = 2, leadingOnly = true) {
  const re = new RegExp(` {${width}}`, 'g');
  if (!leadingOnly) return str.replace(re, '\t');
  return str.replace(/^[ \t]+/gm, (m) => m.replace(re, '\t'));
}

/* ==========================================================================
   5. FULL-WIDTH ↔ HALF-WIDTH
   ========================================================================== */

export function toFullWidth(str) {
  return String(str)
    .replace(/ /g, '\u3000')
    .replace(/[\x21-\x7E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0xfee0));
}

export function toHalfWidth(str) {
  return String(str)
    .replace(/\u3000/g, ' ')
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

/* ==========================================================================
   6. UNICODE NORMALIZATION & DIACRITIC REMOVAL
   ========================================================================== */

export function stripDiacritics(str) {
  return String(str)
    .replace(/[äöüßæøåłđÄÖÜÆØÅŁĐ]/g, (c) => TRANSLIT_MAP[c] || c)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
}

/* ==========================================================================
   7. SMART QUOTES ↔ STRAIGHT QUOTES
   ========================================================================== */

export function toSmartQuotes(str) {
  return String(str)
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/\.\.\./g, '…')
    .replace(/(^|[\s(\[{—–])"/g, '$1“')
    .replace(/"/g, '”')
    .replace(/(^|[\s(\[{—–])'/g, '$1‘')
    .replace(/'/g, '’');
}

export function toStraightQuotes(str) {
  return String(str)
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/—/g, '---')
    .replace(/–/g, '--')
    .replace(/…/g, '...');
}

/* ==========================================================================
   8. UNICODE STYLING
   ========================================================================== */

const SUPERSCRIPT = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ',
  a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ',
  o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ',
};
const SUBSCRIPT = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
};
const SMALL_CAPS = {
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ',
  n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
};
const FLIP_MAP = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ',
  n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
  A: '∀', B: '𐐒', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: 'פ', H: 'H', I: 'I', J: 'ſ', K: 'ʞ', L: '˥', M: 'W',
  N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ᴚ', S: 'S', T: '┴', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z',
  '!': '¡', '?': '¿', '.': '˙', ',': "'", '(': ')', ')': '(', '[': ']', ']': '[',
};

function mapMathRange(str, upperStart, lowerStart, digitStart = null) {
  return [...str]
    .map((ch) => {
      const c = ch.charCodeAt(0);
      if (c >= 65 && c <= 90) return String.fromCodePoint(upperStart + (c - 65));
      if (c >= 97 && c <= 122) return String.fromCodePoint(lowerStart + (c - 97));
      if (digitStart !== null && c >= 48 && c <= 57) return String.fromCodePoint(digitStart + (c - 48));
      return ch;
    })
    .join('');
}

export function unicodeStyles(str) {
  const s = String(str);
  return {
    bold: mapMathRange(s, 0x1d400, 0x1d41a, 0x1d7ce),
    sansBold: mapMathRange(s, 0x1d5d4, 0x1d5ee, 0x1d7ec),
    italic: mapMathRange(s, 0x1d434, 0x1d44e).replace(/\uD835\uDC55/g, 'ℎ'),
    monospace: mapMathRange(s, 0x1d670, 0x1d68a, 0x1d7f6),
    doubleStruck: mapMathRange(s, 0x1d538, 0x1d552, 0x1d7d8),
    smallCaps: [...s].map((c) => SMALL_CAPS[c] || c).join(''),
    superscript: [...s].map((c) => SUPERSCRIPT[c.toLowerCase()] || c).join(''),
    subscript: [...s].map((c) => SUBSCRIPT[c.toLowerCase()] || c).join(''),
    upsideDown: [...s].reverse().map((c) => FLIP_MAP[c] || c).join(''),
  };
}

/* ==========================================================================
   9. ENGLISH SINGULAR ↔ PLURAL
   ========================================================================== */

const IRREGULARS = [
  ['person', 'people'], ['child', 'children'], ['man', 'men'], ['woman', 'women'], ['tooth', 'teeth'],
  ['foot', 'feet'], ['mouse', 'mice'], ['goose', 'geese'], ['ox', 'oxen'], ['datum', 'data'],
  ['index', 'indices'], ['matrix', 'matrices'], ['vertex', 'vertices'], ['criterion', 'criteria'],
  ['phenomenon', 'phenomena'], ['analysis', 'analyses'], ['basis', 'bases'], ['crisis', 'crises'],
  ['axis', 'axes'], ['radius', 'radii'], ['focus', 'foci'], ['cactus', 'cacti'], ['fungus', 'fungi'],
  ['alumnus', 'alumni'], ['syllabus', 'syllabi'], ['leaf', 'leaves'], ['knife', 'knives'], ['wolf', 'wolves'],
  ['life', 'lives'], ['wife', 'wives'], ['shelf', 'shelves'], ['half', 'halves'], ['loaf', 'loaves'],
  ['quiz', 'quizzes'], ['status', 'statuses'], ['bus', 'buses'],
];
const UNCOUNTABLE = new Set(['sheep', 'fish', 'deer', 'series', 'species', 'aircraft', 'equipment', 'information', 'rice', 'money', 'software', 'hardware']);

function matchCase(source, result) {
  if (source === source.toUpperCase()) return result.toUpperCase();
  if (source[0] === source[0].toUpperCase()) return result[0].toUpperCase() + result.slice(1);
  return result;
}

export function pluralize(word) {
  const w = String(word).trim();
  if (!w) return '';
  const low = w.toLowerCase();
  if (UNCOUNTABLE.has(low)) return w;
  for (const [s, p] of IRREGULARS) if (low === s) return matchCase(w, p);
  let res;
  if (/[^aeiou]y$/i.test(low)) res = low.slice(0, -1) + 'ies';
  else if (/(s|x|z|ch|sh)$/i.test(low)) res = low + 'es';
  else res = low + 's';
  return matchCase(w, res);
}

export function singularize(word) {
  const w = String(word).trim();
  if (!w) return '';
  const low = w.toLowerCase();
  if (UNCOUNTABLE.has(low)) return w;
  for (const [s, p] of IRREGULARS) if (low === p) return matchCase(w, s);
  let res = low;
  if (/ies$/i.test(low) && low.length > 3) res = low.slice(0, -3) + 'y';
  else if (/(ss|us|is)$/i.test(low)) res = low;
  else if (/(shes|ches|xes|zes|ses)$/i.test(low)) res = low.slice(0, -2);
  else if (/s$/i.test(low) && low.length > 1) res = low.slice(0, -1);
  return matchCase(w, res);
}

/* ==========================================================================
   10. LIST DELIMITER CONVERTER
   ========================================================================== */

export function transformList(raw, { format = 'json', dedupe = false, sort = false, trim = true } = {}) {
  let items = String(raw)
    .split(/\r?\n|,/)
    .map((x) => (trim ? x.trim() : x))
    .filter((x) => x.length > 0);
  if (dedupe) items = Array.from(new Set(items));
  if (sort) items = items.slice().sort((a, b) => a.localeCompare(b));

  switch (format) {
    case 'json': return JSON.stringify(items, null, 2);
    case 'comma': return items.join(', ');
    case 'quoted-csv': return items.map((x) => `"${x.replace(/"/g, '""')}"`).join(', ');
    case 'sql-in': return `(${items.map((x) => `'${x.replace(/'/g, "''")}'`).join(', ')})`;
    case 'markdown': return items.map((x) => `- ${x}`).join('\n');
    case 'lines': return items.join('\n');
    default: return items.join('\n');
  }
}
