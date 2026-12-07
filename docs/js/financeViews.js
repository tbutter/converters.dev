/**
 * Interactive UI views for all 6 Finance & Commerce Math converters.
 */

import * as F from './financeEngine.js';
import { kvRow } from './uiHelpers.js';

const fmtMoney = (n) => Number(n.toFixed(2)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const VIEWS = {
  'salary-wage'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Annual ↔ Monthly / Biweekly / Weekly / Hourly</h2>
          <p>Convert compensation across pay periods with customizable hours per week and working weeks per year.</p>
        </div>
      </div>
      <div class="form-grid-4">
        <div class="field"><label class="field-label" for="sal-amt">Amount</label><input id="sal-amt" class="input mono" type="number" step="any" value="120000" /></div>
        <div class="field">
          <label class="field-label" for="sal-per">Pay Period</label>
          <select id="sal-per" class="select">
            <option value="annual" selected>Annual</option>
            <option value="monthly">Monthly (12/yr)</option>
            <option value="semimonthly">Semi-Monthly (24/yr)</option>
            <option value="biweekly">Biweekly (26/yr)</option>
            <option value="weekly">Weekly</option>
            <option value="daily">Daily</option>
            <option value="hourly">Hourly</option>
          </select>
        </div>
        <div class="field"><label class="field-label" for="sal-hrs">Hours / Week</label><input id="sal-hrs" class="input mono" type="number" min="1" max="168" value="40" /></div>
        <div class="field"><label class="field-label" for="sal-wks">Weeks / Year</label><input id="sal-wks" class="input mono" type="number" min="1" max="52" value="52" /></div>
      </div>
      <div class="kv-list section-gap" id="sal-rows"></div>
    `;
    const amt = container.querySelector('#sal-amt'), per = container.querySelector('#sal-per');
    const hrs = container.querySelector('#sal-hrs'), wks = container.querySelector('#sal-wks');
    const rows = container.querySelector('#sal-rows');
    function update() {
      const r = F.convertSalary(Number(amt.value) || 0, per.value, {
        hoursPerWeek: Number(hrs.value) || 40,
        weeksPerYear: Number(wks.value) || 52,
      });
      rows.innerHTML = [
        kvRow('Annual', fmtMoney(r.annual)),
        kvRow('Monthly (12/yr)', fmtMoney(r.monthly)),
        kvRow('Semi-Monthly (24/yr)', fmtMoney(r.semimonthly)),
        kvRow('Biweekly (26/yr)', fmtMoney(r.biweekly)),
        kvRow('Weekly', fmtMoney(r.weekly)),
        kvRow('Daily (5d/wk)', fmtMoney(r.daily)),
        kvRow('Hourly', fmtMoney(r.hourly)),
      ].join('');
    }
    [amt, hrs, wks].forEach((e) => e.addEventListener('input', update));
    per.addEventListener('change', update);
    update();
  },

  'apr-apy'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>APR ↔ APY (Effective Annual Rate)</h2>
          <p>Convert nominal Annual Percentage Rate (APR) and effective Annual Percentage Yield (APY) for any compounding frequency.</p>
        </div>
      </div>
      <div class="form-grid-3">
        <div class="field"><label class="field-label" for="aa-apr">APR (%)</label><input id="aa-apr" class="input input-lg mono" type="number" step="0.01" value="5.00" /></div>
        <div class="field"><label class="field-label" for="aa-apy">APY (%)</label><input id="aa-apy" class="input input-lg mono" type="number" step="0.01" /></div>
        <div class="field">
          <label class="field-label" for="aa-freq">Compounding Frequency</label>
          <select id="aa-freq" class="select input-lg">
            <option value="365">Daily (365/yr)</option>
            <option value="12" selected>Monthly (12/yr)</option>
            <option value="4">Quarterly (4/yr)</option>
            <option value="2">Semi-Annually (2/yr)</option>
            <option value="1">Annually (1/yr)</option>
            <option value="inf">Continuous (e^r − 1)</option>
          </select>
        </div>
      </div>
      <div class="kv-list section-gap" id="aa-rows"></div>
    `;
    const aprEl = container.querySelector('#aa-apr'), apyEl = container.querySelector('#aa-apy');
    const freqEl = container.querySelector('#aa-freq'), rows = container.querySelector('#aa-rows');
    const getN = () => (freqEl.value === 'inf' ? Infinity : Number(freqEl.value));

    function renderComparison(apr) {
      rows.innerHTML = [
        ['Daily (365)', F.aprToApy(apr, 365)],
        ['Monthly (12)', F.aprToApy(apr, 12)],
        ['Quarterly (4)', F.aprToApy(apr, 4)],
        ['Semi-Annually (2)', F.aprToApy(apr, 2)],
        ['Continuous', F.aprToApy(apr, Infinity)],
      ]
        .map(([lbl, v]) => kvRow(`APY if compounded ${lbl}`, `${v.toFixed(4)}%`, v.toFixed(4)))
        .join('');
    }
    function fromApr() {
      const apr = Number(aprEl.value) || 0;
      apyEl.value = F.aprToApy(apr, getN()).toFixed(4);
      renderComparison(apr);
    }
    function fromApy() {
      const apy = Number(apyEl.value) || 0;
      const apr = F.apyToApr(apy, getN());
      aprEl.value = apr.toFixed(4);
      renderComparison(apr);
    }
    aprEl.addEventListener('input', fromApr);
    apyEl.addEventListener('input', fromApy);
    freqEl.addEventListener('change', fromApr);
    fromApr();
  },

  'basis-points'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Basis Points (bps) ↔ Percentage / Decimal</h2>
          <p>Convert basis points (1 bps = 0.01% = 0.0001) and see the exact dollar impact on any principal.</p>
        </div>
      </div>
      <div class="form-grid-4">
        <div class="field"><label class="field-label" for="bp-bps">Basis Points (bps)</label><input id="bp-bps" class="input mono" type="number" step="any" value="25" /></div>
        <div class="field"><label class="field-label" for="bp-pct">Percentage (%)</label><input id="bp-pct" class="input mono" type="number" step="any" /></div>
        <div class="field"><label class="field-label" for="bp-dec">Decimal</label><input id="bp-dec" class="input mono" type="number" step="any" /></div>
        <div class="field"><label class="field-label" for="bp-prin">Principal Amount</label><input id="bp-prin" class="input mono" type="number" step="any" value="100000" /></div>
      </div>
      <div class="kv-list section-gap" id="bp-rows"></div>
    `;
    const bpsEl = container.querySelector('#bp-bps'), pctEl = container.querySelector('#bp-pct');
    const decEl = container.querySelector('#bp-dec'), prinEl = container.querySelector('#bp-prin');
    const rows = container.querySelector('#bp-rows');

    function sync(from) {
      const val = Number(from === 'bps' ? bpsEl.value : from === 'percent' ? pctEl.value : decEl.value) || 0;
      const prin = Number(prinEl.value) || 0;
      const r = F.convertBasisPoints(val, from, prin);
      if (from !== 'bps') bpsEl.value = Number(r.bps.toPrecision(10));
      if (from !== 'percent') pctEl.value = Number(r.percent.toPrecision(10));
      if (from !== 'decimal') decEl.value = Number(r.decimal.toPrecision(10));
      rows.innerHTML = [
        kvRow('Basis Points', `${Number(r.bps.toPrecision(8))} bps`, String(r.bps)),
        kvRow('Percentage', `${Number(r.percent.toPrecision(8))}%`, `${r.percent}%`),
        kvRow('Decimal Factor', Number(r.decimal.toPrecision(8)).toString()),
        kvRow(`Impact on ${fmtMoney(prin)}`, fmtMoney(r.impact)),
      ].join('');
    }
    bpsEl.addEventListener('input', () => sync('bps'));
    pctEl.addEventListener('input', () => sync('percent'));
    decEl.addEventListener('input', () => sync('decimal'));
    prinEl.addEventListener('input', () => sync('bps'));
    sync('bps');
  },

  'vat-tax'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Tax / VAT Exclusive ↔ Inclusive Price</h2>
          <p>Add VAT/sales tax to a net price or extract the pre-tax price from a tax-inclusive gross total.</p>
        </div>
      </div>
      <div class="form-grid-3">
        <div class="field"><label class="field-label" for="vt-net">Net Price (Tax Exclusive)</label><input id="vt-net" class="input input-lg mono" type="number" step="0.01" value="100" /></div>
        <div class="field"><label class="field-label" for="vt-gross">Gross Price (Tax Inclusive)</label><input id="vt-gross" class="input input-lg mono" type="number" step="0.01" /></div>
        <div class="field"><label class="field-label" for="vt-rate">Tax / VAT Rate (%)</label><input id="vt-rate" class="input input-lg mono" type="number" step="0.1" value="19" /></div>
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-vr="7">7% (DE Reduced)</button>
        <button type="button" class="preset-btn" data-vr="8.25">8.25% (US Sales)</button>
        <button type="button" class="preset-btn" data-vr="10">10% (JP / AU)</button>
        <button type="button" class="preset-btn" data-vr="19">19% (DE VAT)</button>
        <button type="button" class="preset-btn" data-vr="20">20% (UK / FR VAT)</button>
      </div>
      <div class="kv-list section-gap" id="vt-rows"></div>
    `;
    const netEl = container.querySelector('#vt-net'), grossEl = container.querySelector('#vt-gross');
    const rateEl = container.querySelector('#vt-rate'), rows = container.querySelector('#vt-rows');
    let lastDir = 'exclusive';

    function update(dir = lastDir) {
      lastDir = dir;
      const rate = Number(rateEl.value) || 0;
      const res = F.convertVat(Number(dir === 'exclusive' ? netEl.value : grossEl.value) || 0, rate, dir);
      if (dir === 'exclusive') grossEl.value = res.gross.toFixed(2);
      else netEl.value = res.net.toFixed(2);
      rows.innerHTML = [
        kvRow('Net Price (Excl. Tax)', fmtMoney(res.net)),
        kvRow(`Tax / VAT Amount (${rate}%)`, fmtMoney(res.tax)),
        kvRow('Gross Total (Incl. Tax)', fmtMoney(res.gross)),
      ].join('');
    }
    netEl.addEventListener('input', () => update('exclusive'));
    grossEl.addEventListener('input', () => update('inclusive'));
    rateEl.addEventListener('input', () => update(lastDir));
    container.querySelectorAll('[data-vr]').forEach((b) => b.addEventListener('click', () => { rateEl.value = b.dataset.vr; update(lastDir); }));
    update('exclusive');
  },

  'markup-margin'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Markup ↔ Profit Margin</h2>
          <p>Convert cost-based Markup % ↔ revenue-based Gross Profit Margin %, with an instant unit-pricing preview.</p>
        </div>
      </div>
      <div class="form-grid-3">
        <div class="field"><label class="field-label" for="mm-markup">Markup (%)</label><input id="mm-markup" class="input input-lg mono" type="number" step="0.1" value="50" /></div>
        <div class="field"><label class="field-label" for="mm-margin">Gross Margin (%)</label><input id="mm-margin" class="input input-lg mono" type="number" step="0.1" /></div>
        <div class="field"><label class="field-label" for="mm-cost">Unit Cost (Example)</label><input id="mm-cost" class="input input-lg mono" type="number" step="0.01" value="100" /></div>
      </div>
      <div id="mm-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="mm-rows"></div>
    `;
    const muEl = container.querySelector('#mm-markup'), mgEl = container.querySelector('#mm-margin');
    const costEl = container.querySelector('#mm-cost'), errEl = container.querySelector('#mm-err'), rows = container.querySelector('#mm-rows');

    function renderSummary(markup, margin) {
      const cost = Number(costEl.value) || 0;
      const price = cost * (1 + markup / 100);
      const profit = price - cost;
      rows.innerHTML = [
        kvRow('Markup (Profit / Cost)', `${markup.toFixed(2)}%`),
        kvRow('Gross Margin (Profit / Price)', `${margin.toFixed(2)}%`),
        kvRow('Multiplier', `${(1 + markup / 100).toFixed(4)}×`),
        kvRow('Selling Price', fmtMoney(price)),
        kvRow('Gross Profit per Unit', fmtMoney(profit)),
      ].join('');
    }
    function fromMarkup() {
      errEl.hidden = true;
      const mu = Number(muEl.value) || 0;
      const mg = F.markupToMargin(mu);
      mgEl.value = mg.toFixed(2);
      renderSummary(mu, mg);
    }
    function fromMargin() {
      try {
        const mg = Number(mgEl.value) || 0;
        const mu = F.marginToMarkup(mg);
        errEl.hidden = true;
        muEl.value = mu.toFixed(2);
        renderSummary(mu, mg);
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    }
    muEl.addEventListener('input', fromMarkup);
    mgEl.addEventListener('input', fromMargin);
    costEl.addEventListener('input', fromMarkup);
    fromMarkup();
  },

  'crypto-units'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Crypto Units (BTC ↔ Satoshis · ETH ↔ Gwei ↔ Wei)</h2>
          <p>Exact BigInt denomination conversions with zero IEEE-754 floating-point precision loss.</p>
        </div>
        <span class="badge badge-live">Exact BigInt</span>
      </div>

      <h3 class="section-label">Bitcoin (1 BTC = 100,000,000 satoshis)</h3>
      <div class="form-grid-4">
        <div class="field"><label class="field-label" for="cu-btc">BTC</label><input id="cu-btc" class="input mono" type="text" value="1" /></div>
        <div class="field"><label class="field-label" for="cu-mbtc">mBTC (10⁻³)</label><input id="cu-mbtc" class="input mono" type="text" /></div>
        <div class="field"><label class="field-label" for="cu-bits">bits / µBTC (10⁻⁶)</label><input id="cu-bits" class="input mono" type="text" /></div>
        <div class="field"><label class="field-label" for="cu-sat">Satoshis (sat)</label><input id="cu-sat" class="input mono" type="text" /></div>
      </div>

      <h3 class="section-label section-gap">Ethereum (1 ETH = 10⁹ Gwei = 10¹⁸ Wei)</h3>
      <div class="form-grid-3">
        <div class="field"><label class="field-label" for="cu-eth">ETH</label><input id="cu-eth" class="input mono" type="text" value="1" /></div>
        <div class="field"><label class="field-label" for="cu-gwei">Gwei (10⁻⁹ ETH)</label><input id="cu-gwei" class="input mono" type="text" /></div>
        <div class="field"><label class="field-label" for="cu-wei">Wei (10⁻¹⁸ ETH)</label><input id="cu-wei" class="input mono" type="text" /></div>
      </div>
      <div id="cu-err" class="error-banner" hidden></div>
    `;
    const errEl = container.querySelector('#cu-err');
    const btcEls = {
      btc: container.querySelector('#cu-btc'),
      mbtc: container.querySelector('#cu-mbtc'),
      bits: container.querySelector('#cu-bits'),
      sat: container.querySelector('#cu-sat'),
    };
    const ethEls = {
      eth: container.querySelector('#cu-eth'),
      gwei: container.querySelector('#cu-gwei'),
      wei: container.querySelector('#cu-wei'),
    };

    function syncBtc(src) {
      try {
        const res = F.convertBtcUnits(btcEls[src].value, src);
        errEl.hidden = true;
        for (const [k, el] of Object.entries(btcEls)) if (k !== src) el.value = res[k];
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    }
    function syncEth(src) {
      try {
        const res = F.convertEthUnits(ethEls[src].value, src);
        errEl.hidden = true;
        for (const [k, el] of Object.entries(ethEls)) if (k !== src) el.value = res[k];
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    }

    for (const k of Object.keys(btcEls)) btcEls[k].addEventListener('input', () => syncBtc(k));
    for (const k of Object.keys(ethEls)) ethEls[k].addEventListener('input', () => syncEth(k));
    syncBtc('btc');
    syncEth('eth');
  },
};

export function renderFinanceConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS['salary-wage'];
  return fn(container) || null;
}
