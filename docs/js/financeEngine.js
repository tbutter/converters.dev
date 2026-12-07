/**
 * Pure, deterministic financial math & exact BigInt crypto unit engine
 * for all 6 Finance & Commerce Math converters.
 */

/* ==========================================================================
   1. SALARY & WAGE CONVERTER
   ========================================================================== */

export function convertSalary(amount, period, { hoursPerWeek = 40, weeksPerYear = 52 } = {}) {
  const annualHours = hoursPerWeek * weeksPerYear;
  let annual;
  switch (period) {
    case 'annual': annual = amount; break;
    case 'monthly': annual = amount * 12; break;
    case 'semimonthly': annual = amount * 24; break;
    case 'biweekly': annual = amount * 26; break;
    case 'weekly': annual = amount * weeksPerYear; break;
    case 'daily': annual = amount * (weeksPerYear * 5); break;
    case 'hourly': annual = amount * annualHours; break;
    default: annual = amount;
  }
  return {
    annual,
    monthly: annual / 12,
    semimonthly: annual / 24,
    biweekly: annual / 26,
    weekly: annual / weeksPerYear,
    daily: annual / (weeksPerYear * 5),
    hourly: annual / annualHours,
  };
}

/* ==========================================================================
   2. APR ↔ APY
   ========================================================================== */

export function aprToApy(aprPercent, compoundsPerYear = 12) {
  const r = aprPercent / 100;
  if (compoundsPerYear === Infinity) return (Math.exp(r) - 1) * 100;
  return ((1 + r / compoundsPerYear) ** compoundsPerYear - 1) * 100;
}

export function apyToApr(apyPercent, compoundsPerYear = 12) {
  const y = apyPercent / 100;
  if (y <= -1) throw new Error('APY must be greater than -100%.');
  if (compoundsPerYear === Infinity) return Math.log(1 + y) * 100;
  return compoundsPerYear * ((1 + y) ** (1 / compoundsPerYear) - 1) * 100;
}

/* ==========================================================================
   3. BASIS POINTS (bps) ↔ PERCENTAGE ↔ DECIMAL
   ========================================================================== */

export function convertBasisPoints(value, from = 'bps', principal = 100000) {
  let bps;
  if (from === 'bps') bps = value;
  else if (from === 'percent') bps = value * 100;
  else bps = value * 10000;
  const percent = bps / 100;
  const decimal = bps / 10000;
  return {
    bps,
    percent,
    decimal,
    impact: principal * decimal,
  };
}

/* ==========================================================================
   4. TAX / VAT EXCLUSIVE ↔ INCLUSIVE
   ========================================================================== */

export function convertVat(amount, taxRatePercent, mode = 'exclusive') {
  const r = taxRatePercent / 100;
  let net, gross;
  if (mode === 'exclusive') {
    net = amount;
    gross = net * (1 + r);
  } else {
    gross = amount;
    net = gross / (1 + r);
  }
  return { net, tax: gross - net, gross };
}

/* ==========================================================================
   5. MARKUP ↔ PROFIT MARGIN
   ========================================================================== */

export function markupToMargin(markupPercent) {
  return (markupPercent / (100 + markupPercent)) * 100;
}

export function marginToMarkup(marginPercent) {
  if (marginPercent >= 100) throw new Error('Profit margin must be less than 100%.');
  return (marginPercent / (100 - marginPercent)) * 100;
}

/* ==========================================================================
   6. EXACT BIGINT CRYPTO UNITS (BTC ↔ SATS, ETH ↔ GWEI ↔ WEI)
   ========================================================================== */

function parseDecimalToBigInt(raw, decimals) {
  const s = String(raw).trim().replace(/[_,]/g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error('Enter a non-negative decimal number.');
  const [intPart, fracPart = ''] = s.split('.');
  if (fracPart.length > decimals) {
    throw new Error(`Too many decimal places (max ${decimals} for this unit).`);
  }
  return BigInt(intPart + fracPart.padEnd(decimals, '0'));
}

function formatBigIntDecimal(val, decimals) {
  const s = val.toString().padStart(decimals + 1, '0');
  if (decimals === 0) return s;
  const intPart = s.slice(0, s.length - decimals);
  const fracPart = s.slice(s.length - decimals).replace(/0+$/, '');
  return fracPart ? `${intPart}.${fracPart}` : intPart;
}

export function convertBtcUnits(raw, fromUnit = 'btc') {
  const decMap = { btc: 8, mbtc: 5, bits: 2, sat: 0 };
  const sats = parseDecimalToBigInt(raw, decMap[fromUnit]);
  return {
    btc: formatBigIntDecimal(sats, 8),
    mbtc: formatBigIntDecimal(sats, 5),
    bits: formatBigIntDecimal(sats, 2),
    sat: sats.toString(),
  };
}

export function convertEthUnits(raw, fromUnit = 'eth') {
  const decMap = { eth: 18, finney: 15, szabo: 12, gwei: 9, mwei: 6, kwei: 3, wei: 0 };
  const wei = parseDecimalToBigInt(raw, decMap[fromUnit]);
  return {
    eth: formatBigIntDecimal(wei, 18),
    finney: formatBigIntDecimal(wei, 15),
    gwei: formatBigIntDecimal(wei, 9),
    mwei: formatBigIntDecimal(wei, 6),
    wei: wei.toString(),
  };
}
