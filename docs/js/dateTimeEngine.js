/**
 * Pure, zero-dependency conversion engine for all 11 Date, Time & Scheduling converters.
 * Designed for 100% browser execution and direct Node.js unit testing.
 */

const pad2 = (n) => String(Math.trunc(Math.abs(n))).padStart(2, '0');
const pad3 = (n) => String(Math.trunc(Math.abs(n))).padStart(3, '0');
const pad4 = (n) => {
  const neg = n < 0;
  const s = String(Math.trunc(Math.abs(n))).padStart(4, '0');
  return neg ? `-${s}` : s;
};

/* ==========================================================================
   1. UNIX TIMESTAMP
   ========================================================================== */

export function detectUnixPrecision(raw) {
  const cleaned = String(raw).trim().replace(/[_\s,]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  if (cleaned.includes('.')) return 's';
  const digits = cleaned.replace(/^-/, '').length;
  if (digits <= 10) return 's';
  if (digits <= 13) return 'ms';
  if (digits <= 16) return 'us';
  return 'ns';
}

export function parseUnixTimestamp(raw, mode = 'auto') {
  const cleaned = String(raw).trim().replace(/[_\s,]/g, '');
  if (!cleaned) return { error: 'Enter a Unix timestamp.' };
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return { error: 'Timestamp must be a valid integer or decimal number.' };
  }

  const unit = mode === 'auto' ? detectUnixPrecision(cleaned) : mode;
  let ms;
  let bigNs;

  if (cleaned.includes('.')) {
    const val = Number(cleaned);
    if (!Number.isFinite(val)) return { error: 'Number out of range.' };
    const mult = unit === 's' ? 1000 : unit === 'ms' ? 1 : unit === 'us' ? 1e-3 : 1e-6;
    ms = val * mult;
    bigNs = BigInt(Math.round(ms)) * 1_000_000n;
  } else {
    const bi = BigInt(cleaned);
    if (unit === 's') {
      bigNs = bi * 1_000_000_000n;
      ms = Number(bi) * 1000;
    } else if (unit === 'ms') {
      bigNs = bi * 1_000_000n;
      ms = Number(bi);
    } else if (unit === 'us') {
      bigNs = bi * 1_000n;
      ms = Number(bi / 1000n) + Number(bi % 1000n) / 1000;
    } else {
      bigNs = bi;
      ms = Number(bi / 1_000_000n) + Number(bi % 1_000_000n) / 1_000_000;
    }
  }

  const date = new Date(Math.trunc(ms));
  if (Number.isNaN(date.getTime())) {
    return { error: 'Timestamp is outside JavaScript Date range (±8.64 × 10¹⁵ ms).' };
  }

  return {
    unit,
    ms: date.getTime(),
    date,
    s: Math.trunc(date.getTime() / 1000),
    us: (bigNs / 1_000n).toString(),
    ns: bigNs.toString(),
    iso: date.toISOString(),
    rfc2822: date.toUTCString(),
    local: formatLocalDetailed(date),
    relative: formatRelativeTime(date.getTime(), Date.now()),
    dayOfYear: getDayOfYearUTC(date),
    isoWeek: getISOWeekDate(date),
    isLeapYear: isGregorianLeapYear(date.getUTCFullYear()),
  };
}

export function dateToUnixBundle(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return { error: 'Invalid date.' };
  }
  const ms = date.getTime();
  const bigMs = BigInt(ms);
  return {
    date,
    ms,
    s: Math.trunc(ms / 1000),
    us: (bigMs * 1_000n).toString(),
    ns: (bigMs * 1_000_000n).toString(),
    iso: date.toISOString(),
    rfc2822: date.toUTCString(),
    local: formatLocalDetailed(date),
    relative: formatRelativeTime(ms, Date.now()),
    dayOfYear: getDayOfYearUTC(date),
    isoWeek: getISOWeekDate(date),
    isLeapYear: isGregorianLeapYear(date.getUTCFullYear()),
  };
}

export function formatLocalDetailed(date) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZoneName: 'short',
    }).format(date);
  } catch {
    return date.toString();
  }
}

export function formatRelativeTime(targetMs, nowMs = Date.now()) {
  const diffSec = Math.round((targetMs - nowMs) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 2) return 'just now';
  const suffix = diffSec >= 0 ? 'from now' : 'ago';
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1],
  ];
  for (const [label, secs] of units) {
    if (abs >= secs) {
      const count = Math.floor(abs / secs);
      return `${count} ${label}${count === 1 ? '' : 's'} ${suffix}`;
    }
  }
  return 'just now';
}

export function isGregorianLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDayOfYearUTC(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  return Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start) / 86400000) + 1;
}

/* ==========================================================================
   2. TIME ZONE CONVERTER
   ========================================================================== */

export const CURATED_TIMEZONES = [
  'UTC',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Europe/Zurich',
  'Europe/Stockholm',
  'Europe/Istanbul',
  'Africa/Cairo',
  'Africa/Johannesburg',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Pacific/Auckland',
  'Pacific/Honolulu',
];

export function getAllTimeZones() {
  if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') {
    try {
      const all = Intl.supportedValuesOf('timeZone');
      if (!all.includes('UTC')) return ['UTC', ...all];
      return all;
    } catch {
      return CURATED_TIMEZONES;
    }
  }
  return CURATED_TIMEZONES;
}

export function getTimeZoneParts(date, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });
  const parts = {};
  for (const p of fmt.formatToParts(date)) {
    if (p.type !== 'literal') parts[p.type] = p.value;
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: parts.weekday,
  };
}

/**
 * Compute UTC offset in minutes for `date` in `timeZone` (e.g. +120 for UTC+02:00, -420 for UTC-07:00).
 */
export function getTimeZoneOffsetMinutes(date, timeZone) {
  const p = getTimeZoneParts(date, timeZone);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncatedMs = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUTC - truncatedMs) / 60000);
}

export function formatOffsetMinutes(offsetMin) {
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${pad2(h)}:${pad2(m)}`;
}

export function getTimeZoneShortName(date, timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    }).formatToParts(date);
    return parts.find((p) => p.type === 'timeZoneName')?.value || timeZone;
  } catch {
    return timeZone;
  }
}

export function isTimeZoneDST(date, timeZone) {
  const y = date.getUTCFullYear();
  const jan = getTimeZoneOffsetMinutes(new Date(Date.UTC(y, 0, 15, 12)), timeZone);
  const jul = getTimeZoneOffsetMinutes(new Date(Date.UTC(y, 6, 15, 12)), timeZone);
  if (jan === jul) return false;
  const cur = getTimeZoneOffsetMinutes(date, timeZone);
  return cur === Math.max(jan, jul);
}

/**
 * Convert a wall-clock date/time in an IANA time zone into an exact UTC Date.
 */
export function zonedWallTimeToDate({ year, month, day, hour = 0, minute = 0, second = 0 }, timeZone) {
  const guessMs = Date.UTC(year, month - 1, day, hour, minute, second);
  let offset = getTimeZoneOffsetMinutes(new Date(guessMs), timeZone);
  let candidate = new Date(guessMs - offset * 60000);
  // Second pass handles DST boundaries accurately
  const offset2 = getTimeZoneOffsetMinutes(candidate, timeZone);
  if (offset2 !== offset) {
    candidate = new Date(guessMs - offset2 * 60000);
  }
  return candidate;
}

export function convertToTimeZoneSummary(date, targetTz, referenceDateParts = null) {
  const p = getTimeZoneParts(date, targetTz);
  const offsetMin = getTimeZoneOffsetMinutes(date, targetTz);
  const shortName = getTimeZoneShortName(date, targetTz);
  const dst = isTimeZoneDST(date, targetTz);

  let dayDelta = 0;
  if (referenceDateParts) {
    const refDay = Date.UTC(referenceDateParts.year, referenceDateParts.month - 1, referenceDateParts.day);
    const tgtDay = Date.UTC(p.year, p.month - 1, p.day);
    dayDelta = Math.round((tgtDay - refDay) / 86400000);
  }

  return {
    timeZone: targetTz,
    dateStr: `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}`,
    time24: `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`,
    time12: format12Hour(p.hour, p.minute, p.second),
    weekday: p.weekday,
    offsetMinutes: offsetMin,
    offsetStr: formatOffsetMinutes(offsetMin),
    shortName,
    dst,
    dayDelta,
    parts: p,
  };
}

/* ==========================================================================
   3. PLATFORM EPOCH CONVERTER
   ========================================================================== */

// Epoch offsets relative to Unix Epoch (1970-01-01T00:00:00Z)
const FILETIME_UNIX_DIFF_100NS = 116444736000000000n; // 1601-01-01 to 1970-01-01 in 100ns ticks
const WEBKIT_UNIX_DIFF_US = 11644473600000000n; // 1601-01-01 to 1970-01-01 in µs
const COCOA_UNIX_OFFSET_S = 978307200; // 2001-01-01T00:00:00Z
const HFS_UNIX_OFFSET_S = -2082844800; // 1904-01-01T00:00:00Z
const NTP_UNIX_OFFSET_S = -2208988800; // 1900-01-01T00:00:00Z
const GPS_UNIX_OFFSET_S = 315964800; // 1980-01-06T00:00:00Z
const EXCEL_1900_EPOCH_MS = Date.UTC(1899, 11, 30, 0, 0, 0); // accounts for Excel's 1900-02-29 bug for dates >= 1900-03-01
const EXCEL_1904_EPOCH_MS = Date.UTC(1904, 0, 1, 0, 0, 0);

export function unixMsToPlatformEpochs(ms) {
  const bigMs = BigInt(Math.trunc(ms));
  const unixSec = ms / 1000;
  const filetime = bigMs * 10000n + FILETIME_UNIX_DIFF_100NS;
  const webkit = bigMs * 1000n + WEBKIT_UNIX_DIFF_US;
  const cocoa = unixSec - COCOA_UNIX_OFFSET_S;
  const hfs = unixSec - HFS_UNIX_OFFSET_S;
  const ntp = unixSec - NTP_UNIX_OFFSET_S;
  const gps = unixSec - GPS_UNIX_OFFSET_S;

  // Excel 1900 serial date (Lotus 1-2-3 bug: serial 60 is fictitious 1900-02-29)
  let excel1900 = (ms - EXCEL_1900_EPOCH_MS) / 86400000;
  if (ms < Date.UTC(1900, 2, 1)) {
    excel1900 -= 1;
  }
  const excel1904 = (ms - EXCEL_1904_EPOCH_MS) / 86400000;

  return {
    iso: new Date(Math.trunc(ms)).toISOString(),
    unixSeconds: Math.trunc(unixSec),
    unixMs: Math.trunc(ms),
    filetime: filetime.toString(),
    webkit: webkit.toString(),
    cocoa: Number(cocoa.toFixed(3)),
    hfs: Math.trunc(hfs),
    ntp: Math.trunc(ntp),
    gps: Math.trunc(gps),
    excel1900: Number(excel1900.toFixed(6)),
    excel1904: Number(excel1904.toFixed(6)),
  };
}

export function platformEpochToUnixMs(kind, rawValue) {
  const str = String(rawValue).trim();
  if (!str) return { error: 'Enter a value.' };

  try {
    switch (kind) {
      case 'iso': {
        const d = new Date(str);
        if (Number.isNaN(d.getTime())) return { error: 'Invalid ISO 8601 date string.' };
        return { ms: d.getTime() };
      }
      case 'unixSeconds': {
        const n = Number(str);
        if (!Number.isFinite(n)) return { error: 'Invalid number.' };
        return { ms: Math.round(n * 1000) };
      }
      case 'filetime': {
        if (!/^-?\d+$/.test(str)) return { error: 'FILETIME/LDAP must be an integer.' };
        const bi = BigInt(str);
        const msBig = (bi - FILETIME_UNIX_DIFF_100NS) / 10000n;
        return { ms: Number(msBig) };
      }
      case 'webkit': {
        if (!/^-?\d+$/.test(str)) return { error: 'WebKit timestamp must be an integer.' };
        const bi = BigInt(str);
        const msBig = (bi - WEBKIT_UNIX_DIFF_US) / 1000n;
        return { ms: Number(msBig) };
      }
      case 'cocoa': {
        const n = Number(str);
        if (!Number.isFinite(n)) return { error: 'Invalid Cocoa timestamp.' };
        return { ms: Math.round((n + COCOA_UNIX_OFFSET_S) * 1000) };
      }
      case 'hfs': {
        const n = Number(str);
        if (!Number.isFinite(n)) return { error: 'Invalid HFS+ timestamp.' };
        return { ms: Math.round((n + HFS_UNIX_OFFSET_S) * 1000) };
      }
      case 'ntp': {
        const n = Number(str);
        if (!Number.isFinite(n)) return { error: 'Invalid NTP timestamp.' };
        return { ms: Math.round((n + NTP_UNIX_OFFSET_S) * 1000) };
      }
      case 'gps': {
        const n = Number(str);
        if (!Number.isFinite(n)) return { error: 'Invalid GPS timestamp.' };
        return { ms: Math.round((n + GPS_UNIX_OFFSET_S) * 1000) };
      }
      case 'excel1900': {
        const n = Number(str);
        if (!Number.isFinite(n)) return { error: 'Invalid Excel serial date.' };
        const adjusted = n < 60 ? n + 1 : n;
        return { ms: Math.round(EXCEL_1900_EPOCH_MS + adjusted * 86400000) };
      }
      case 'excel1904': {
        const n = Number(str);
        if (!Number.isFinite(n)) return { error: 'Invalid Excel 1904 serial date.' };
        return { ms: Math.round(EXCEL_1904_EPOCH_MS + n * 86400000) };
      }
      default:
        return { error: 'Unknown epoch type.' };
    }
  } catch {
    return { error: 'Could not parse value.' };
  }
}

/* ==========================================================================
   4. CRON EXPRESSION PARSER, HUMANIZER & NEXT RUNS
   ========================================================================== */

const CRON_MACROS = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DOW_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTH_LABELS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function parseCronField(expr, min, max, nameMap = null, isDow = false) {
  let normalized = expr.trim().toUpperCase();
  if (nameMap) {
    nameMap.forEach((name, idx) => {
      const val = isDow ? idx : idx + 1;
      normalized = normalized.replace(new RegExp(`\\b${name}\\b`, 'g'), String(val));
    });
  }

  const values = new Set();
  const isWildcard = normalized === '*';
  const parts = normalized.split(',');

  for (const part of parts) {
    if (!part) return { error: `Empty segment in "${expr}"` };
    const [rangePart, stepStr, extra] = part.split('/');
    if (extra !== undefined) return { error: `Invalid step syntax in "${part}"` };

    let step = 1;
    if (stepStr !== undefined) {
      if (!/^\d+$/.test(stepStr) || Number(stepStr) <= 0) {
        return { error: `Invalid step "${stepStr}" in "${part}"` };
      }
      step = Number(stepStr);
    }

    let start;
    let end;
    if (rangePart === '*') {
      start = min;
      end = max;
    } else if (rangePart.includes('-')) {
      const [sStr, eStr, extraDash] = rangePart.split('-');
      if (extraDash !== undefined || !/^\d+$/.test(sStr) || !/^\d+$/.test(eStr)) {
        return { error: `Invalid range "${rangePart}"` };
      }
      start = Number(sStr);
      end = Number(eStr);
      if (isDow && end === 7) end = 7;
      if (start < min || start > (isDow ? 7 : max) || end < min || end > (isDow ? 7 : max)) {
        return { error: `Value out of range [${min}–${max}] in "${part}"` };
      }
      if (start > end) {
        return { error: `Range start ${start} > end ${end} in "${part}"` };
      }
    } else {
      if (!/^\d+$/.test(rangePart)) return { error: `Invalid token "${rangePart}"` };
      start = Number(rangePart);
      if (start < min || start > (isDow ? 7 : max)) {
        return { error: `Value ${start} out of range [${min}–${max}]` };
      }
      end = stepStr !== undefined ? max : start;
    }

    for (let v = start; v <= end; v += step) {
      values.add(isDow && v === 7 ? 0 : v);
    }
  }

  const sorted = Array.from(values).sort((a, b) => a - b);
  return { raw: expr, isWildcard, values: new Set(sorted), list: sorted };
}

export function parseCronExpression(input) {
  const trimmed = String(input).trim();
  if (!trimmed) return { error: 'Enter a cron expression.' };

  const expanded = CRON_MACROS[trimmed.toLowerCase()] || trimmed;
  const tokens = expanded.split(/\s+/);
  if (tokens.length !== 5 && tokens.length !== 6) {
    return { error: 'Expected 5 fields (min hour dom month dow) or 6 fields (sec min hour dom month dow), or a macro like @daily.' };
  }

  const hasSeconds = tokens.length === 6;
  const [secRaw, minRaw, hourRaw, domRaw, monRaw, dowRaw] = hasSeconds
    ? tokens
    : ['0', ...tokens];

  const sec = parseCronField(secRaw, 0, 59);
  if (sec.error) return { error: `Seconds field: ${sec.error}` };
  const min = parseCronField(minRaw, 0, 59);
  if (min.error) return { error: `Minute field: ${min.error}` };
  const hour = parseCronField(hourRaw, 0, 23);
  if (hour.error) return { error: `Hour field: ${hour.error}` };
  const dom = parseCronField(domRaw, 1, 31);
  if (dom.error) return { error: `Day-of-month field: ${dom.error}` };
  const month = parseCronField(monRaw, 1, 12, MONTH_NAMES, false);
  if (month.error) return { error: `Month field: ${month.error}` };
  const dow = parseCronField(dowRaw, 0, 6, DOW_NAMES, true);
  if (dow.error) return { error: `Day-of-week field: ${dow.error}` };

  const parsed = { hasSeconds, sec, min, hour, dom, month, dow, expression: expanded };
  parsed.description = describeCron(parsed);
  return parsed;
}

function formatList(items) {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const mod10 = n % 10;
  if (mod10 === 1) return `${n}st`;
  if (mod10 === 2) return `${n}nd`;
  if (mod10 === 3) return `${n}rd`;
  return `${n}th`;
}

function describeCron({ hasSeconds, sec, min, hour, dom, month, dow }) {
  const parts = [];

  // Time part
  if (hasSeconds && sec.raw.startsWith('*/')) {
    parts.push(`Every ${sec.raw.slice(2)} seconds`);
  } else if (hasSeconds && !sec.isWildcard && sec.raw !== '0') {
    parts.push(`At second ${formatList(sec.list.map(String))}`);
  }

  if (min.isWildcard && hour.isWildcard) {
    if (!parts.length) parts.push('Every minute');
  } else if (min.raw.startsWith('*/') && hour.isWildcard) {
    parts.push(`Every ${min.raw.slice(2)} minutes`);
  } else if (min.list.length === 1 && hour.isWildcard) {
    parts.push(min.list[0] === 0 ? 'Every hour, on the hour' : `Every hour at :${pad2(min.list[0])}`);
  } else if (min.list.length === 1 && hour.list.length === 1) {
    const h = hour.list[0];
    const m = min.list[0];
    parts.push(`At ${pad2(h)}:${pad2(m)} (${format12Hour(h, m)})`);
  } else if (min.list.length === 1 && hour.raw.startsWith('*/')) {
    parts.push(`Every ${hour.raw.slice(2)} hours at :${pad2(min.list[0])}`);
  } else {
    const minText = min.isWildcard
      ? 'every minute'
      : min.raw.startsWith('*/')
        ? `every ${min.raw.slice(2)} minutes`
        : `minute ${formatList(min.list.map(String))}`;
    const hourText = hour.isWildcard
      ? 'every hour'
      : hour.raw.startsWith('*/')
        ? `every ${hour.raw.slice(2)} hours`
        : `hour ${formatList(hour.list.map((h) => `${pad2(h)}:00`))}`;
    parts.push(`At ${minText} past ${hourText}`);
  }

  // Day of month / Day of week
  if (!dom.isWildcard && !dow.isWildcard) {
    const domStr = formatList(dom.list.map(ordinal));
    const dowStr = formatList(dow.list.map((d) => DOW_LABELS[d]));
    parts.push(`on the ${domStr} of the month and on ${dowStr}`);
  } else if (!dom.isWildcard) {
    if (dom.raw.startsWith('*/')) {
      parts.push(`every ${dom.raw.slice(2)} days`);
    } else {
      parts.push(`on the ${formatList(dom.list.map(ordinal))} of the month`);
    }
  } else if (!dow.isWildcard) {
    if (dow.list.join(',') === '1,2,3,4,5') {
      parts.push('Monday through Friday');
    } else if (dow.list.join(',') === '0,6') {
      parts.push('on weekends (Saturday and Sunday)');
    } else {
      parts.push(`on ${formatList(dow.list.map((d) => DOW_LABELS[d]))}`);
    }
  }

  // Month
  if (!month.isWildcard) {
    parts.push(`in ${formatList(month.list.map((m) => MONTH_LABELS[m - 1]))}`);
  }

  const sentence = parts.join(', ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + '.';
}

export function getNextCronRuns(parsed, count = 10, { utc = true, fromDate = new Date() } = {}) {
  if (parsed.error) return [];
  const results = [];
  const cur = new Date(fromDate.getTime());
  cur.setMilliseconds(0);
  if (parsed.hasSeconds) {
    cur.setSeconds(cur.getSeconds() + 1);
  } else {
    cur.setSeconds(0);
    cur.setMinutes(cur.getMinutes() + 1);
  }

  const getY = (d) => (utc ? d.getUTCFullYear() : d.getFullYear());
  const getM = (d) => (utc ? d.getUTCMonth() + 1 : d.getMonth() + 1);
  const getD = (d) => (utc ? d.getUTCDate() : d.getDate());
  const getDow = (d) => (utc ? d.getUTCDay() : d.getDay());
  const getH = (d) => (utc ? d.getUTCHours() : d.getHours());
  const getMin = (d) => (utc ? d.getUTCMinutes() : d.getMinutes());
  const getS = (d) => (utc ? d.getUTCSeconds() : d.getSeconds());

  const setDate = (d, y, m, day, h, min, s) => {
    if (utc) {
      d.setTime(Date.UTC(y, m - 1, day, h, min, s));
    } else {
      d.setFullYear(y, m - 1, day);
      d.setHours(h, min, s, 0);
    }
  };

  const maxYear = getY(cur) + 8;
  let guard = 0;

  while (results.length < count && getY(cur) <= maxYear && guard < 100000) {
    guard++;
    const y = getY(cur);
    const m = getM(cur);
    if (!parsed.month.values.has(m)) {
      const nextM = parsed.month.list.find((v) => v > m);
      if (nextM !== undefined) {
        setDate(cur, y, nextM, 1, 0, 0, 0);
      } else {
        setDate(cur, y + 1, parsed.month.list[0], 1, 0, 0, 0);
      }
      continue;
    }

    const day = getD(cur);
    const dow = getDow(cur);
    const domMatch = parsed.dom.values.has(day);
    const dowMatch = parsed.dow.values.has(dow);
    const dayMatches =
      parsed.dom.isWildcard && parsed.dow.isWildcard
        ? true
        : parsed.dom.isWildcard
          ? dowMatch
          : parsed.dow.isWildcard
            ? domMatch
            : domMatch || dowMatch; // standard Vixie cron OR semantics when both specified

    if (!dayMatches) {
      setDate(cur, y, m, day + 1, 0, 0, 0);
      continue;
    }

    const h = getH(cur);
    if (!parsed.hour.values.has(h)) {
      const nextH = parsed.hour.list.find((v) => v > h);
      if (nextH !== undefined) {
        setDate(cur, y, m, day, nextH, 0, 0);
      } else {
        setDate(cur, y, m, day + 1, 0, 0, 0);
      }
      continue;
    }

    const min = getMin(cur);
    if (!parsed.min.values.has(min)) {
      const nextMin = parsed.min.list.find((v) => v > min);
      if (nextMin !== undefined) {
        setDate(cur, y, m, day, h, nextMin, 0);
      } else {
        setDate(cur, y, m, day, h + 1, 0, 0);
      }
      continue;
    }

    const s = getS(cur);
    if (!parsed.sec.values.has(s)) {
      const nextS = parsed.sec.list.find((v) => v > s);
      if (nextS !== undefined) {
        setDate(cur, y, m, day, h, min, nextS);
      } else {
        setDate(cur, y, m, day, h, min + 1, 0);
      }
      continue;
    }

    results.push(new Date(cur.getTime()));
    if (parsed.hasSeconds) {
      cur.setTime(cur.getTime() + 1000);
    } else {
      cur.setTime(cur.getTime() + 60000);
    }
  }

  return results;
}

/* ==========================================================================
   5. ISO 8601 DURATION
   ========================================================================== */

export function parseISODuration(raw) {
  const s = String(raw).trim().toUpperCase();
  if (!s) return { error: 'Enter an ISO 8601 duration (e.g. P1Y2M3DT4H5M6S).' };

  const re = /^([+-])?P(?:(\d+(?:\.\d+)?)W|(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?)$/;
  const m = s.match(re);
  if (!m || s === 'P' || s === '+P' || s === '-P' || s.endsWith('T')) {
    return { error: 'Invalid ISO 8601 duration. Examples: P3DT4H30M, PT45S, P2W, P1Y6M.' };
  }

  const sign = m[1] === '-' ? -1 : 1;
  const weeks = m[2] ? Number(m[2]) : 0;
  const years = m[3] ? Number(m[3]) : 0;
  const months = m[4] ? Number(m[4]) : 0;
  const days = m[5] ? Number(m[5]) : 0;
  const hours = m[6] ? Number(m[6]) : 0;
  const minutes = m[7] ? Number(m[7]) : 0;
  const seconds = m[8] ? Number(m[8]) : 0;

  const totalSecondsNominal =
    sign *
    (years * 365 * 86400 +
      months * 30 * 86400 +
      weeks * 7 * 86400 +
      days * 86400 +
      hours * 3600 +
      minutes * 60 +
      seconds);

  const parts = [];
  if (years) parts.push(`${years} year${years === 1 ? '' : 's'}`);
  if (months) parts.push(`${months} month${months === 1 ? '' : 's'}`);
  if (weeks) parts.push(`${weeks} week${weeks === 1 ? '' : 's'}`);
  if (days) parts.push(`${days} day${days === 1 ? '' : 's'}`);
  if (hours) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
  if (minutes) parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
  if (seconds) parts.push(`${seconds} second${seconds === 1 ? '' : 's'}`);

  const human = (sign < 0 ? 'Negative ' : '') + (parts.length ? parts.join(', ') : '0 seconds');

  return {
    sign,
    years,
    months,
    weeks,
    days,
    hours,
    minutes,
    seconds,
    human,
    totalSeconds: totalSecondsNominal,
    totalMs: Math.round(totalSecondsNominal * 1000),
    totalMinutes: totalSecondsNominal / 60,
    totalHours: totalSecondsNominal / 3600,
    totalDays: totalSecondsNominal / 86400,
    hasCalendarUnits: years !== 0 || months !== 0,
  };
}

export function buildISODuration({ sign = 1, years = 0, months = 0, weeks = 0, days = 0, hours = 0, minutes = 0, seconds = 0 }) {
  const prefix = sign < 0 ? '-' : '';
  if (weeks && !years && !months && !days && !hours && !minutes && !seconds) {
    return `${prefix}P${weeks}W`;
  }
  const totalDays = days + weeks * 7;
  let dPart = '';
  if (years) dPart += `${years}Y`;
  if (months) dPart += `${months}M`;
  if (totalDays) dPart += `${totalDays}D`;

  let tPart = '';
  if (hours) tPart += `${hours}H`;
  if (minutes) tPart += `${minutes}M`;
  if (seconds) tPart += `${seconds}S`;

  if (!dPart && !tPart) return 'PT0S';
  return `${prefix}P${dPart}${tPart ? `T${tPart}` : ''}`;
}

export function secondsToISODuration(totalSec) {
  const sign = totalSec < 0 ? -1 : 1;
  let rem = Math.abs(totalSec);
  const days = Math.floor(rem / 86400);
  rem -= days * 86400;
  const hours = Math.floor(rem / 3600);
  rem -= hours * 3600;
  const minutes = Math.floor(rem / 60);
  rem -= minutes * 60;
  const seconds = Number(rem.toFixed(3));
  return buildISODuration({ sign, days, hours, minutes, seconds });
}

/* ==========================================================================
   6. CALENDAR SYSTEMS CONVERTER
   ========================================================================== */

export function gregorianToJDN(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn) {
  const J = Math.trunc(jdn);
  const f = J + 1401 + Math.floor((Math.floor((4 * J + 274277) / 146097) * 3) / 4) - 38;
  const e = 4 * f + 3;
  const g = Math.floor((e % 1461) / 4);
  const h = 5 * g + 2;
  const day = Math.floor((h % 153) / 5) + 1;
  const month = ((Math.floor(h / 153) + 2) % 12) + 1;
  const year = Math.floor(e / 1461) - 4716 + Math.floor((12 + 2 - month) / 12);
  return { year, month, day };
}

export function jdnToJulianCalendar(jdn) {
  const J = Math.trunc(jdn);
  const c = J + 32082;
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

export function getISOWeekDate(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const isoYear = d.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${pad4(isoYear)}-W${pad2(weekNo)}-${dayNum}`;
}

export function parseISOWeekDate(str) {
  const m = String(str).trim().toUpperCase().match(/^(\d{4})-W(\d{2})-([1-7])$/);
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  const dow = Number(m[3]);
  if (week < 1 || week > 53) return null;
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Dow = jan4.getUTCDay() || 7;
  const week1Mon = new Date(jan4.getTime() - (jan4Dow - 1) * 86400000);
  const target = new Date(week1Mon.getTime() + ((week - 1) * 7 + (dow - 1)) * 86400000);
  if (getISOWeekDate(target) !== `${pad4(year)}-W${pad2(week)}-${dow}`) return null;
  return {
    year: target.getUTCFullYear(),
    month: target.getUTCMonth() + 1,
    day: target.getUTCDate(),
  };
}

function formatIntlCalendar(date, calendar) {
  try {
    return new Intl.DateTimeFormat(`en-US-u-ca-${calendar}`, {
      timeZone: 'UTC',
      era: calendar === 'japanese' ? 'long' : undefined,
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    }).format(date);
  } catch {
    return 'Not supported in this browser';
  }
}

export function convertCalendars(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (Number.isNaN(date.getTime())) return { error: 'Invalid date.' };
  const jdn = gregorianToJDN(year, month, day);
  const mjd = jdn - 2400000.5;
  const jul = jdnToJulianCalendar(jdn);
  const doy = getDayOfYearUTC(date);

  return {
    gregorian: `${pad4(year)}-${pad2(month)}-${pad2(day)}`,
    gregorianLong: formatIntlCalendar(date, 'gregory'),
    isoWeek: getISOWeekDate(date),
    ordinal: `${pad4(year)}-${pad3(doy)}`,
    jdn,
    mjd,
    julian: `${pad4(jul.year)}-${pad2(jul.month)}-${pad2(jul.day)}`,
    islamic: formatIntlCalendar(date, 'islamic-umalqura'),
    hebrew: formatIntlCalendar(date, 'hebrew'),
    chinese: formatIntlCalendar(date, 'chinese'),
    persian: formatIntlCalendar(date, 'persian'),
    japanese: formatIntlCalendar(date, 'japanese'),
    buddhist: formatIntlCalendar(date, 'buddhist'),
  };
}

/* ==========================================================================
   7. ULID & UUIDv7 ↔ TIMESTAMP
   ========================================================================== */

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CROCKFORD_MAP = (() => {
  const map = new Map();
  for (let i = 0; i < CROCKFORD.length; i++) map.set(CROCKFORD[i], i);
  map.set('O', 0);
  map.set('I', 1);
  map.set('L', 1);
  return map;
})();

function randomBytes(length) {
  const buf = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < length; i++) buf[i] = Math.floor(Math.random() * 256);
  }
  return buf;
}

export function decodeULID(raw) {
  const s = String(raw).trim().toUpperCase();
  if (s.length !== 26) return { error: 'ULID must be exactly 26 Crockford Base32 characters.' };
  if (s[0] > '7') return { error: 'ULID timestamp overflow (first char must be 0–7).' };

  let ts = 0n;
  for (let i = 0; i < 10; i++) {
    const val = CROCKFORD_MAP.get(s[i]);
    if (val === undefined) return { error: `Invalid Crockford Base32 character "${s[i]}" at position ${i + 1}.` };
    ts = (ts << 5n) | BigInt(val);
  }
  for (let i = 10; i < 26; i++) {
    if (!CROCKFORD_MAP.has(s[i])) return { error: `Invalid Crockford Base32 character "${s[i]}" at position ${i + 1}.` };
  }

  const ms = Number(ts);
  const date = new Date(ms);
  return {
    type: 'ULID',
    id: s,
    timestampPart: s.slice(0, 10),
    randomPart: s.slice(10),
    ms,
    iso: date.toISOString(),
    local: formatLocalDetailed(date),
    relative: formatRelativeTime(ms),
  };
}

export function encodeULID(ms = Date.now()) {
  let t = BigInt(Math.max(0, Math.trunc(ms)));
  let timeChars = '';
  for (let i = 0; i < 10; i++) {
    timeChars = CROCKFORD[Number(t & 31n)] + timeChars;
    t >>= 5n;
  }
  const rand = randomBytes(16);
  let randChars = '';
  for (let i = 0; i < 16; i++) {
    randChars += CROCKFORD[rand[i] & 31];
  }
  return timeChars + randChars;
}

export function decodeUUIDv7(raw) {
  const hex = String(raw).trim().replace(/^urn:uuid:/i, '').replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) {
    return { error: 'UUID must contain 32 hexadecimal characters.' };
  }
  const version = parseInt(hex[12], 16);
  if (version !== 7) {
    return { error: `Detected UUID version ${version} — only UUIDv7 embeds a 48-bit Unix millisecond timestamp.` };
  }
  const tsHex = hex.slice(0, 12);
  const ms = Number(BigInt(`0x${tsHex}`));
  const date = new Date(ms);
  const formatted = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  const variantBits = parseInt(hex[16], 16);
  const variant = (variantBits & 0xc) === 0x8 ? 'RFC 4122 / RFC 9562' : 'Non-standard';

  return {
    type: 'UUIDv7',
    id: formatted,
    timestampHex: tsHex,
    version,
    variant,
    ms,
    iso: date.toISOString(),
    local: formatLocalDetailed(date),
    relative: formatRelativeTime(ms),
  };
}

export function encodeUUIDv7(ms = Date.now()) {
  const bytes = randomBytes(16);
  const t = BigInt(Math.max(0, Math.trunc(ms)));
  bytes[0] = Number((t >> 40n) & 0xffn);
  bytes[1] = Number((t >> 32n) & 0xffn);
  bytes[2] = Number((t >> 24n) & 0xffn);
  bytes[3] = Number((t >> 16n) & 0xffn);
  bytes[4] = Number((t >> 8n) & 0xffn);
  bytes[5] = Number(t & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 9562 variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/* ==========================================================================
   8. SNOWFLAKE ID ↔ TIMESTAMP
   ========================================================================== */

export const SNOWFLAKE_PRESETS = {
  discord: {
    name: 'Discord',
    epoch: 1420070400000n, // 2015-01-01T00:00:00.000Z
    timestampShift: 22n,
    workerBits: 5n,
    processBits: 5n,
    seqBits: 12n,
    sample: '1180197291663499304',
  },
  twitter: {
    name: 'Twitter / X',
    epoch: 1288834974657n, // 2010-11-04T01:42:54.657Z
    timestampShift: 22n,
    workerBits: 5n,
    processBits: 5n,
    seqBits: 12n,
    sample: '1730645920892629120',
  },
  instagram: {
    name: 'Instagram',
    epoch: 1314220021721n,
    timestampShift: 23n,
    workerBits: 13n,
    processBits: 0n,
    seqBits: 10n,
    sample: '3248291042184921088',
  },
  mastodon: {
    name: 'Mastodon',
    epoch: 0n,
    timestampShift: 16n,
    workerBits: 0n,
    processBits: 0n,
    seqBits: 16n,
    sample: '111509123456789012',
  },
  custom: {
    name: 'Custom (Standard 41-5-5-12)',
    epoch: 1577836800000n, // 2020-01-01T00:00:00.000Z
    timestampShift: 22n,
    workerBits: 5n,
    processBits: 5n,
    seqBits: 12n,
    sample: '912839102938192000',
  },
};

export function decodeSnowflake(rawId, presetKey = 'discord', customEpochMs = null) {
  const cleaned = String(rawId).trim();
  if (!/^\d+$/.test(cleaned)) return { error: 'Snowflake ID must be an unsigned 64-bit integer.' };
  const id = BigInt(cleaned);
  if (id > 18446744073709551615n) return { error: 'Exceeds 64-bit unsigned integer maximum.' };

  const preset = SNOWFLAKE_PRESETS[presetKey] || SNOWFLAKE_PRESETS.discord;
  const epoch = presetKey === 'custom' && customEpochMs !== null ? BigInt(Math.trunc(Number(customEpochMs))) : preset.epoch;

  const tsOffset = id >> preset.timestampShift;
  const ms = Number(tsOffset + epoch);
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return { error: 'Resulting timestamp is outside valid Date range.' };

  const seqMask = (1n << preset.seqBits) - 1n;
  const sequence = Number(id & seqMask);
  const procMask = preset.processBits > 0n ? (1n << preset.processBits) - 1n : 0n;
  const processId = preset.processBits > 0n ? Number((id >> preset.seqBits) & procMask) : 0;
  const workerMask = preset.workerBits > 0n ? (1n << preset.workerBits) - 1n : 0n;
  const workerId = preset.workerBits > 0n ? Number((id >> (preset.seqBits + preset.processBits)) & workerMask) : 0;

  return {
    id: id.toString(),
    preset: preset.name,
    epochMs: epoch.toString(),
    ms,
    iso: date.toISOString(),
    local: formatLocalDetailed(date),
    relative: formatRelativeTime(ms),
    workerId,
    processId,
    sequence,
    binary: id.toString(2).padStart(64, '0'),
  };
}

export function encodeSnowflake({ ms, workerId = 0, processId = 0, sequence = 0 }, presetKey = 'discord', customEpochMs = null) {
  const preset = SNOWFLAKE_PRESETS[presetKey] || SNOWFLAKE_PRESETS.discord;
  const epoch = presetKey === 'custom' && customEpochMs !== null ? BigInt(Math.trunc(Number(customEpochMs))) : preset.epoch;
  const delta = BigInt(Math.trunc(ms)) - epoch;
  if (delta < 0n) return { error: 'Timestamp cannot precede the selected Snowflake epoch.' };

  const seqMask = (1n << preset.seqBits) - 1n;
  const procMask = preset.processBits > 0n ? (1n << preset.processBits) - 1n : 0n;
  const workerMask = preset.workerBits > 0n ? (1n << preset.workerBits) - 1n : 0n;

  const id =
    (delta << preset.timestampShift) |
    ((BigInt(workerId) & workerMask) << (preset.seqBits + preset.processBits)) |
    ((BigInt(processId) & procMask) << preset.seqBits) |
    (BigInt(sequence) & seqMask);

  return { id: id.toString() };
}

/* ==========================================================================
   9. SMPTE TIMECODE ↔ FRAMES / MILLISECONDS
   ========================================================================== */

export const TIMECODE_RATES = [
  { id: '23.976', label: '23.976 fps (NTSC Film)', fps: 24000 / 1001, nominal: 24, dropFrame: false },
  { id: '24', label: '24 fps (Cinema)', fps: 24, nominal: 24, dropFrame: false },
  { id: '25', label: '25 fps (PAL)', fps: 25, nominal: 25, dropFrame: false },
  { id: '29.97-ndf', label: '29.97 fps NDF (NTSC)', fps: 30000 / 1001, nominal: 30, dropFrame: false },
  { id: '29.97-df', label: '29.97 fps Drop-Frame', fps: 30000 / 1001, nominal: 30, dropFrame: true },
  { id: '30', label: '30 fps', fps: 30, nominal: 30, dropFrame: false },
  { id: '50', label: '50 fps (PAL 50p)', fps: 50, nominal: 50, dropFrame: false },
  { id: '59.94-ndf', label: '59.94 fps NDF', fps: 60000 / 1001, nominal: 60, dropFrame: false },
  { id: '59.94-df', label: '59.94 fps Drop-Frame', fps: 60000 / 1001, nominal: 60, dropFrame: true },
  { id: '60', label: '60 fps', fps: 60, nominal: 60, dropFrame: false },
];

export function getRateSpec(rateId) {
  return TIMECODE_RATES.find((r) => r.id === rateId) || TIMECODE_RATES[1];
}

export function timecodeToFrames(tcString, rateId) {
  const spec = getRateSpec(rateId);
  const m = String(tcString).trim().match(/^(\d{1,3}):([0-5]\d):([0-5]\d)[:;](\d{1,2})$/);
  if (!m) return { error: 'Expected HH:MM:SS:FF (or HH:MM:SS;FF for drop-frame).' };
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  const ss = Number(m[3]);
  const ff = Number(m[4]);
  if (ff >= spec.nominal) {
    return { error: `Frame value ${ff} must be less than ${spec.nominal} for ${spec.label}.` };
  }

  const dropFramesPerMin = spec.dropFrame ? (spec.nominal === 60 ? 4 : 2) : 0;
  if (spec.dropFrame && ss === 0 && mm % 10 !== 0 && ff < dropFramesPerMin) {
    return { error: `Frame ${ff} is dropped at minute ${mm}:00 in ${spec.label}.` };
  }

  const totalMinutes = hh * 60 + mm;
  const nominalFrames = ((hh * 3600 + mm * 60 + ss) * spec.nominal) + ff;
  const dropped = spec.dropFrame ? dropFramesPerMin * (totalMinutes - Math.floor(totalMinutes / 10)) : 0;
  const frames = nominalFrames - dropped;
  const ms = (frames / spec.fps) * 1000;

  return {
    frames,
    ms,
    seconds: ms / 1000,
    timecode: framesToTimecode(frames, rateId),
  };
}

export function framesToTimecode(totalFrames, rateId) {
  const spec = getRateSpec(rateId);
  const f = Math.max(0, Math.round(totalFrames));

  if (!spec.dropFrame) {
    const ff = f % spec.nominal;
    const totalSec = Math.floor(f / spec.nominal);
    const ss = totalSec % 60;
    const totalMin = Math.floor(totalSec / 60);
    const mm = totalMin % 60;
    const hh = Math.floor(totalMin / 60);
    return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}:${pad2(ff)}`;
  }

  // Exact SMPTE drop-frame algorithm (works for both 29.97 and 59.94)
  const drop = spec.nominal === 60 ? 4 : 2;
  const framesPerHour = spec.nominal * 3600 - drop * 54;
  const framesPer10Min = spec.nominal * 600 - drop * 9;
  const framesPerMin = spec.nominal * 60 - drop;

  let rem = f;
  const hh = Math.floor(rem / framesPerHour);
  rem %= framesPerHour;
  const tenMinBlocks = Math.floor(rem / framesPer10Min);
  rem %= framesPer10Min;

  let mm = tenMinBlocks * 10;
  let adjusted = rem;
  if (rem >= spec.nominal * 60) {
    const afterFirstMin = rem - spec.nominal * 60;
    const extraMins = Math.floor(afterFirstMin / framesPerMin) + 1;
    mm += extraMins;
    adjusted = (afterFirstMin % framesPerMin) + drop;
  }

  const ss = Math.floor(adjusted / spec.nominal);
  const ff = adjusted % spec.nominal;
  return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)};${pad2(ff)}`;
}

export function msToTimecodeSummary(ms, rateId) {
  const spec = getRateSpec(rateId);
  const frames = Math.max(0, Math.round((ms / 1000) * spec.fps));
  return {
    frames,
    ms: (frames / spec.fps) * 1000,
    seconds: frames / spec.fps,
    timecode: framesToTimecode(frames, rateId),
  };
}

/* ==========================================================================
   10. 24-HOUR (MILITARY) ↔ 12-HOUR CLOCK
   ========================================================================== */

export function format12Hour(hour, minute, second = null) {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const base = `${h12}:${pad2(minute)}`;
  return second !== null ? `${base}:${pad2(second)} ${period}` : `${base} ${period}`;
}

const SPOKEN_NUMS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
  'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five', 'twenty-six', 'twenty-seven', 'twenty-eight', 'twenty-nine',
  'thirty', 'thirty-one', 'thirty-two', 'thirty-three', 'thirty-four', 'thirty-five', 'thirty-six', 'thirty-seven', 'thirty-eight', 'thirty-nine',
  'forty', 'forty-one', 'forty-two', 'forty-three', 'forty-four', 'forty-five', 'forty-six', 'forty-seven', 'forty-eight', 'forty-nine',
  'fifty', 'fifty-one', 'fifty-two', 'fifty-three', 'fifty-four', 'fifty-five', 'fifty-six', 'fifty-seven', 'fifty-eight', 'fifty-nine',
];

function spokenMilitary(hour, minute) {
  const hStr = hour === 0 ? 'zero zero' : hour < 10 ? `zero ${SPOKEN_NUMS[hour]}` : SPOKEN_NUMS[hour];
  if (minute === 0) {
    return hour === 0 ? 'zero hundred hours' : `${hStr} hundred hours`;
  }
  const mStr = minute < 10 ? `zero ${SPOKEN_NUMS[minute]}` : SPOKEN_NUMS[minute];
  return `${hStr} ${mStr} hours`;
}

export function parseClockTime(raw) {
  const s = String(raw).trim().toUpperCase().replace(/\s*HRS?\.?$/, '');
  if (!s) return { error: 'Enter a time like 14:30, 1430, or 2:30 PM.' };

  // 12-hour format with AM/PM
  let m = s.match(/^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?\s*(AM|PM|A\.M\.|P\.M\.)$/);
  if (m) {
    let h = Number(m[1]);
    const min = m[2] ? Number(m[2]) : 0;
    const sec = m[3] ? Number(m[3]) : 0;
    const isPM = m[4].startsWith('P');
    if (h < 1 || h > 12 || min > 59 || sec > 59) return { error: 'Invalid 12-hour time.' };
    if (h === 12) h = isPM ? 12 : 0;
    else if (isPM) h += 12;
    return buildClockBundle(h, min, sec);
  }

  // 24-hour HH:MM(:SS)
  m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (m) {
    const h = Number(m[1]);
    const min = Number(m[2]);
    const sec = m[3] ? Number(m[3]) : 0;
    if (h > 23 || min > 59 || sec > 59) return { error: 'Hours must be 00–23 and minutes/seconds 00–59.' };
    return buildClockBundle(h, min, sec);
  }

  // 4-digit military HHMM
  m = s.match(/^(\d{2})(\d{2})$/);
  if (m) {
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h > 23 || min > 59) return { error: 'Military time must be between 0000 and 2359.' };
    return buildClockBundle(h, min, 0);
  }

  return { error: 'Unrecognized time format. Try 14:30, 1430, or 2:30 PM.' };
}

export function buildClockBundle(hour, minute, second = 0) {
  const secondsSinceMidnight = hour * 3600 + minute * 60 + second;
  const decimalHours = secondsSinceMidnight / 3600;
  const dayPercent = (secondsSinceMidnight / 86400) * 100;
  return {
    hour,
    minute,
    second,
    time24: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
    time24Short: `${pad2(hour)}:${pad2(minute)}`,
    military: `${pad2(hour)}${pad2(minute)} hrs`,
    spoken: spokenMilitary(hour, minute),
    time12: format12Hour(hour, minute, second),
    time12Short: format12Hour(hour, minute),
    decimalHours: Number(decimalHours.toFixed(4)),
    secondsSinceMidnight,
    dayPercent: Number(dayPercent.toFixed(2)),
  };
}

/* ==========================================================================
   11. WORLD MEETING OVERLAP PLANNER
   ========================================================================== */

export function buildMeetingGrid({ dateStr, baseTimeZone, timeZones, workStart = 9, workEnd = 17 }) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const rows = timeZones.map((tz) => {
    const slots = [];
    for (let h = 0; h < 24; h++) {
      const instant = zonedWallTimeToDate({ year: y, month: m, day: d, hour: h, minute: 0, second: 0 }, baseTimeZone);
      const p = getTimeZoneParts(instant, tz);
      let tier = 'off';
      if (p.hour >= workStart && p.hour < workEnd) tier = 'work';
      else if ((p.hour >= workStart - 2 && p.hour < workStart) || (p.hour >= workEnd && p.hour < workEnd + 2)) tier = 'stretch';
      slots.push({
        baseHour: h,
        instant,
        localHour: p.hour,
        localMinute: p.minute,
        dateStr: `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}`,
        weekday: p.weekday,
        tier,
      });
    }
    const midday = zonedWallTimeToDate({ year: y, month: m, day: d, hour: 12, minute: 0, second: 0 }, baseTimeZone);
    return {
      timeZone: tz,
      offsetStr: formatOffsetMinutes(getTimeZoneOffsetMinutes(midday, tz)),
      shortName: getTimeZoneShortName(midday, tz),
      slots,
    };
  });

  // Score each column (0..23) for overlap quality
  const columnScores = [];
  for (let h = 0; h < 24; h++) {
    let allWork = true;
    let allAcceptable = true;
    let score = 0;
    for (const row of rows) {
      const tier = row.slots[h].tier;
      if (tier === 'work') score += 2;
      else if (tier === 'stretch') {
        score += 1;
        allWork = false;
      } else {
        allWork = false;
        allAcceptable = false;
      }
    }
    columnScores.push({ hour: h, allWork, allAcceptable, score });
  }

  return { rows, columnScores };
}
