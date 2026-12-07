/**
 * Interactive UI views for all 11 Date, Time & Scheduling converters.
 * Each renderer returns an optional cleanup function (e.g., to clear live intervals).
 */

import * as E from './dateTimeEngine.js';

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function kvRow(label, value, copyValue = value) {
  return `
    <div class="kv-row">
      <div class="kv-key">${esc(label)}</div>
      <div class="kv-val">${esc(value)}</div>
      <button type="button" class="copy-btn" data-copy="${esc(copyValue)}">Copy</button>
    </div>
  `;
}

function toDatetimeLocalValue(date, useUTC = false) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = useUTC ? date.getUTCFullYear() : date.getFullYear();
  const m = (useUTC ? date.getUTCMonth() : date.getMonth()) + 1;
  const d = useUTC ? date.getUTCDate() : date.getDate();
  const h = useUTC ? date.getUTCHours() : date.getHours();
  const min = useUTC ? date.getUTCMinutes() : date.getMinutes();
  const s = useUTC ? date.getUTCSeconds() : date.getSeconds();
  return `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}T${pad(h)}:${pad(min)}:${pad(s)}`;
}

function todayDateStrUTC() {
  return new Date().toISOString().slice(0, 10);
}

/* ==========================================================================
   1. UNIX TIMESTAMP ↔ DATE
   ========================================================================== */

function renderUnixTimestamp(container) {
  const nowSec = Math.floor(Date.now() / 1000);
  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>Unix Timestamp ↔ Date</h2>
        <p>Auto-detects seconds, milliseconds, microseconds, and nanoseconds. Edit either side to convert immediately.</p>
      </div>
      <span class="badge badge-live">100% Browser</span>
    </div>

    <div class="ticker-strip">
      <div class="ticker-values">
        <div>
          <div class="field-hint">Current Unix (s)</div>
          <div class="ticker-num" id="unix-live-s">${nowSec}</div>
        </div>
        <div>
          <div class="field-hint">Milliseconds (ms)</div>
          <div class="mono" id="unix-live-ms" style="font-size:0.9rem;color:var(--ink-secondary)">${Date.now()}</div>
        </div>
      </div>
      <div class="input-row">
        <button type="button" class="btn btn-sm" id="unix-copy-live">Copy Now (s)</button>
        <button type="button" class="btn btn-sm btn-primary" id="unix-use-now">Use Current Time</button>
      </div>
    </div>

    <div class="form-grid">
      <div class="field">
        <label class="field-label" for="unix-input">
          Unix Timestamp
          <span class="field-hint" id="unix-detected-unit">Auto-detect</span>
        </label>
        <div class="input-row">
          <input id="unix-input" class="input input-lg mono" type="text" value="${nowSec}" spellcheck="false" autocomplete="off" placeholder="e.g. 1700000000 or 1700000000000" />
          <select id="unix-unit" class="select input-lg" style="width:120px;flex:0 0 120px" aria-label="Timestamp unit">
            <option value="auto" selected>Auto</option>
            <option value="s">Seconds</option>
            <option value="ms">Millis</option>
            <option value="us">Micros</option>
            <option value="ns">Nanos</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="unix-date-input">
          Date &amp; Time
          <span class="segmented" role="group" aria-label="Date input timezone">
            <button type="button" class="is-active" data-tzmode="utc" id="unix-mode-utc">UTC</button>
            <button type="button" data-tzmode="local" id="unix-mode-local">Local</button>
          </span>
        </label>
        <input id="unix-date-input" class="input input-lg mono" type="datetime-local" step="1" />
      </div>
    </div>

    <div class="preset-row">
      <button type="button" class="preset-btn" data-ts="0">Unix Epoch (0)</button>
      <button type="button" class="preset-btn" data-ts="946684800">Y2K (2000-01-01)</button>
      <button type="button" class="preset-btn" data-ts="1700000000">1,700,000,000</button>
      <button type="button" class="preset-btn" data-ts="2147483647">32-bit Overflow (2038)</button>
      <button type="button" class="preset-btn" data-ts="today-utc">Start of Today (UTC)</button>
    </div>

    <div id="unix-error" class="error-banner" hidden></div>

    <div class="section-gap">
      <h3 class="section-label">Converted Representations</h3>
      <div class="kv-list" id="unix-results"></div>
    </div>
  `;

  const liveS = container.querySelector('#unix-live-s');
  const liveMs = container.querySelector('#unix-live-ms');
  const unixInput = container.querySelector('#unix-input');
  const unitSel = container.querySelector('#unix-unit');
  const detectedLabel = container.querySelector('#unix-detected-unit');
  const dateInput = container.querySelector('#unix-date-input');
  const errEl = container.querySelector('#unix-error');
  const resultsEl = container.querySelector('#unix-results');
  const modeUtcBtn = container.querySelector('#unix-mode-utc');
  const modeLocalBtn = container.querySelector('#unix-mode-local');

  let tzMode = 'utc';

  function renderBundle(b, unitHint) {
    if (b.error) {
      errEl.textContent = b.error;
      errEl.hidden = false;
      resultsEl.innerHTML = '';
      return;
    }
    errEl.hidden = true;
    if (unitHint) detectedLabel.textContent = `Interpreted as ${unitHint}`;

    resultsEl.innerHTML = [
      kvRow('ISO 8601 (UTC)', b.iso),
      kvRow('RFC 2822 (GMT)', b.rfc2822),
      kvRow('Local Time', b.local),
      kvRow('Relative', b.relative),
      kvRow('Unix Seconds (s)', String(b.s)),
      kvRow('Milliseconds (ms)', String(b.ms)),
      kvRow('Microseconds (µs)', b.us),
      kvRow('Nanoseconds (ns)', b.ns),
      kvRow('ISO Week / Day of Year', `${b.isoWeek}  ·  Day ${b.dayOfYear}${b.isLeapYear ? ' (Leap year)' : ''}`, b.isoWeek),
    ].join('');
  }

  function syncFromUnix() {
    const res = E.parseUnixTimestamp(unixInput.value, unitSel.value);
    renderBundle(res, res.unit ? `${res.unit} (${unitSel.value === 'auto' ? 'auto' : 'manual'})` : null);
    if (!res.error) {
      dateInput.value = toDatetimeLocalValue(res.date, tzMode === 'utc');
    }
  }

  function syncFromDate() {
    if (!dateInput.value) return;
    const raw = tzMode === 'utc' ? `${dateInput.value}Z` : dateInput.value;
    const d = new Date(raw);
    const res = E.dateToUnixBundle(d);
    renderBundle(res, 'from date picker');
    if (!res.error) {
      unixInput.value = unitSel.value === 'ms' ? String(res.ms) : String(res.s);
    }
  }

  unixInput.addEventListener('input', syncFromUnix);
  unitSel.addEventListener('change', syncFromUnix);
  dateInput.addEventListener('input', syncFromDate);

  const setTzMode = (next) => {
    tzMode = next;
    modeUtcBtn.classList.toggle('is-active', next === 'utc');
    modeLocalBtn.classList.toggle('is-active', next === 'local');
    syncFromUnix();
  };
  modeUtcBtn.addEventListener('click', () => setTzMode('utc'));
  modeLocalBtn.addEventListener('click', () => setTzMode('local'));

  container.querySelector('#unix-use-now').addEventListener('click', () => {
    const now = Date.now();
    unixInput.value = unitSel.value === 'ms' ? String(now) : String(Math.floor(now / 1000));
    syncFromUnix();
  });

  container.querySelector('#unix-copy-live').addEventListener('click', () => {
    container.dispatchEvent(new CustomEvent('converters:copy', { bubbles: true, detail: liveS.textContent }));
  });

  container.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ts = btn.dataset.ts;
      unitSel.value = 'auto';
      if (ts === 'today-utc') {
        const now = new Date();
        unixInput.value = String(Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 1000));
      } else {
        unixInput.value = ts;
      }
      syncFromUnix();
    });
  });

  const intervalId = setInterval(() => {
    const now = Date.now();
    liveS.textContent = String(Math.floor(now / 1000));
    liveMs.textContent = String(now);
  }, 250);

  syncFromUnix();
  return () => clearInterval(intervalId);
}

/* ==========================================================================
   2. TIME ZONE CONVERTER
   ========================================================================== */

function renderTimeZone(container) {
  const allTzs = E.getAllTimeZones();
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let targetZones = ['UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Asia/Tokyo'];
  if (!targetZones.includes(localTz)) targetZones = [localTz, ...targetZones.slice(0, 5)];

  const nowParts = E.getTimeZoneParts(new Date(), localTz);
  const pad = (n) => String(n).padStart(2, '0');
  const initDate = `${nowParts.year}-${pad(nowParts.month)}-${pad(nowParts.day)}`;
  const initTime = `${pad(nowParts.hour)}:${pad(nowParts.minute)}`;

  const tzOptionsHtml = (selected) => {
    const curatedSet = new Set(E.CURATED_TIMEZONES);
    const rest = allTzs.filter((z) => !curatedSet.has(z));
    return `
      <optgroup label="Common Time Zones">
        ${E.CURATED_TIMEZONES.map((z) => `<option value="${esc(z)}" ${z === selected ? 'selected' : ''}>${esc(z)}</option>`).join('')}
      </optgroup>
      <optgroup label="All IANA Time Zones">
        ${rest.map((z) => `<option value="${esc(z)}" ${z === selected ? 'selected' : ''}>${esc(z)}</option>`).join('')}
      </optgroup>
    `;
  };

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>Time Zone Converter</h2>
        <p>Convert any date and wall-clock time across IANA time zones with automatic Daylight Saving Time handling.</p>
      </div>
      <button type="button" class="btn btn-sm" id="tz-now-btn">Set to Now</button>
    </div>

    <div class="form-grid-3">
      <div class="field">
        <label class="field-label" for="tz-source">Source Time Zone</label>
        <select id="tz-source" class="select">${tzOptionsHtml(localTz)}</select>
      </div>
      <div class="field">
        <label class="field-label" for="tz-date">Date</label>
        <input id="tz-date" class="input mono" type="date" value="${initDate}" />
      </div>
      <div class="field">
        <label class="field-label" for="tz-time">Time (24h)</label>
        <input id="tz-time" class="input mono" type="time" value="${initTime}" step="60" />
      </div>
    </div>

    <div class="section-gap">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap">
        <h3 class="section-label" style="margin:0">Converted Time Zones</h3>
        <div class="input-row" style="max-width:320px">
          <select id="tz-add-select" class="select" style="height:32px;font-size:0.82rem">${tzOptionsHtml('Australia/Sydney')}</select>
          <button type="button" class="btn btn-sm btn-primary" id="tz-add-btn">+ Add Zone</button>
        </div>
      </div>
      <div class="kv-list" id="tz-results"></div>
    </div>
  `;

  const srcSel = container.querySelector('#tz-source');
  const dateEl = container.querySelector('#tz-date');
  const timeEl = container.querySelector('#tz-time');
  const addSel = container.querySelector('#tz-add-select');
  const resultsEl = container.querySelector('#tz-results');

  function update() {
    if (!dateEl.value || !timeEl.value) return;
    const [year, month, day] = dateEl.value.split('-').map(Number);
    const [hour, minute] = timeEl.value.split(':').map(Number);
    const instant = E.zonedWallTimeToDate({ year, month, day, hour, minute, second: 0 }, srcSel.value);
    const refParts = E.getTimeZoneParts(instant, srcSel.value);

    resultsEl.innerHTML = targetZones
      .map((tz) => {
        const s = E.convertToTimeZoneSummary(instant, tz, refParts);
        const deltaBadge =
          s.dayDelta === 0
            ? ''
            : `<span class="badge ${s.dayDelta > 0 ? 'badge-accent' : 'badge-warn'}">${s.dayDelta > 0 ? `+${s.dayDelta}` : s.dayDelta}d</span>`;
        const dstBadge = s.dst ? `<span class="badge badge-live">DST</span>` : '';
        const copyText = `${s.dateStr} ${s.time24} ${s.shortName} (${tz}, ${s.offsetStr})`;
        return `
          <div class="tz-row">
            <div>
              <div class="tz-name">${esc(tz.replace(/_/g, ' '))}</div>
              <div class="tz-sub">${esc(s.offsetStr)} · ${esc(s.shortName)} ${dstBadge}</div>
            </div>
            <div>
              <div class="tz-time">${esc(s.time24.slice(0, 5))} <span style="font-size:0.78rem;font-weight:500;color:var(--ink-muted)">(${esc(s.time12.replace(/:\d{2} /, ' '))})</span></div>
              <div class="tz-sub">${esc(s.weekday)}, ${esc(s.dateStr)} ${deltaBadge}</div>
            </div>
            <button type="button" class="copy-btn" data-copy="${esc(copyText)}">Copy</button>
            <button type="button" class="copy-btn" data-remove-tz="${esc(tz)}" aria-label="Remove ${esc(tz)}">×</button>
          </div>
        `;
      })
      .join('');

    resultsEl.querySelectorAll('[data-remove-tz]').forEach((btn) => {
      btn.addEventListener('click', () => {
        targetZones = targetZones.filter((z) => z !== btn.dataset.removeTz);
        update();
      });
    });
  }

  srcSel.addEventListener('change', update);
  dateEl.addEventListener('input', update);
  timeEl.addEventListener('input', update);
  container.querySelector('#tz-add-btn').addEventListener('click', () => {
    const z = addSel.value;
    if (!targetZones.includes(z)) {
      targetZones.push(z);
      update();
    }
  });
  container.querySelector('#tz-now-btn').addEventListener('click', () => {
    const p = E.getTimeZoneParts(new Date(), srcSel.value);
    dateEl.value = `${p.year}-${pad(p.month)}-${pad(p.day)}`;
    timeEl.value = `${pad(p.hour)}:${pad(p.minute)}`;
    update();
  });

  update();
}

/* ==========================================================================
   3. PLATFORM EPOCH CONVERTER
   ========================================================================== */

function renderPlatformEpoch(container) {
  const fields = [
    { key: 'iso', label: 'ISO 8601 (UTC)', hint: 'YYYY-MM-DDTHH:mm:ss.sssZ' },
    { key: 'unixSeconds', label: 'Unix / POSIX (seconds)', hint: 'Epoch 1970-01-01' },
    { key: 'filetime', label: 'Windows FILETIME / LDAP', hint: '100-ns ticks since 1601-01-01' },
    { key: 'webkit', label: 'WebKit / Chrome', hint: 'µs since 1601-01-01' },
    { key: 'cocoa', label: 'Apple Cocoa / Core Data', hint: 'Seconds since 2001-01-01' },
    { key: 'hfs', label: 'Classic Mac HFS+', hint: 'Seconds since 1904-01-01' },
    { key: 'excel1900', label: 'Excel Serial (1900 Windows)', hint: 'Days since 1899-12-30 (incl. leap bug)' },
    { key: 'excel1904', label: 'Excel Serial (1904 Mac)', hint: 'Days since 1904-01-01' },
    { key: 'ntp', label: 'NTP Timestamp (seconds)', hint: 'Seconds since 1900-01-01' },
    { key: 'gps', label: 'GPS Time (seconds, no leap s)', hint: 'Seconds since 1980-01-06' },
  ];

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>Platform Epoch Converter</h2>
        <p>Edit any platform timestamp below — all other operating system, spreadsheet, and protocol epochs sync using exact 64-bit math.</p>
      </div>
      <button type="button" class="btn btn-sm btn-primary" id="pe-now">Set to Now</button>
    </div>

    <div id="pe-error" class="error-banner" hidden></div>

    <div class="kv-list" id="pe-list">
      ${fields
        .map(
          (f) => `
        <div class="epoch-row">
          <div>
            <div class="kv-key">${esc(f.label)}</div>
            <div class="field-hint">${esc(f.hint)}</div>
          </div>
          <input class="input mono" type="text" data-epoch="${f.key}" spellcheck="false" autocomplete="off" />
          <button type="button" class="copy-btn" data-copy-field="${f.key}">Copy</button>
        </div>
      `
        )
        .join('')}
    </div>
  `;

  const errEl = container.querySelector('#pe-error');
  const inputs = new Map();
  container.querySelectorAll('[data-epoch]').forEach((el) => inputs.set(el.dataset.epoch, el));

  function populateAll(ms, skipKey = null) {
    const data = E.unixMsToPlatformEpochs(ms);
    errEl.hidden = true;
    for (const [k, el] of inputs.entries()) {
      if (k !== skipKey) el.value = String(data[k]);
    }
  }

  for (const [k, el] of inputs.entries()) {
    el.addEventListener('input', () => {
      const res = E.platformEpochToUnixMs(k, el.value);
      if (res.error) {
        errEl.textContent = `${k}: ${res.error}`;
        errEl.hidden = false;
        return;
      }
      populateAll(res.ms, k);
    });
  }

  container.querySelectorAll('[data-copy-field]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = inputs.get(btn.dataset.copyField)?.value || '';
      container.dispatchEvent(new CustomEvent('converters:copy', { bubbles: true, detail: val }));
    });
  });

  container.querySelector('#pe-now').addEventListener('click', () => populateAll(Date.now()));
  populateAll(Date.now());
}

/* ==========================================================================
   4. CRON EXPRESSION ↔ HUMAN SCHEDULE
   ========================================================================== */

function renderCron(container) {
  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>Cron Expression ↔ Schedule</h2>
        <p>Parse 5-field Unix cron, 6-field cron with seconds, or macros (@daily, @hourly) and preview the next 10 run times.</p>
      </div>
      <div class="segmented" role="group" aria-label="Cron evaluation timezone">
        <button type="button" class="is-active" id="cron-tz-utc">UTC</button>
        <button type="button" id="cron-tz-local">Local</button>
      </div>
    </div>

    <div class="field">
      <label class="field-label" for="cron-input">
        Cron Expression
        <span class="field-hint">min · hour · day(month) · month · day(week)</span>
      </label>
      <div class="input-row">
        <input id="cron-input" class="input input-lg mono" type="text" value="*/15 9-17 * * 1-5" spellcheck="false" autocomplete="off" />
        <button type="button" class="btn" id="cron-copy">Copy</button>
      </div>
    </div>

    <div class="preset-row">
      <button type="button" class="preset-btn" data-cron="*/5 * * * *">Every 5 min</button>
      <button type="button" class="preset-btn" data-cron="0 9 * * 1-5">Weekdays 09:00</button>
      <button type="button" class="preset-btn" data-cron="0 0 * * 0">Sundays 00:00</button>
      <button type="button" class="preset-btn" data-cron="30 2 1 * *">1st of Month 02:30</button>
      <button type="button" class="preset-btn" data-cron="0 */6 * * *">Every 6 hours</button>
      <button type="button" class="preset-btn" data-cron="*/10 * * * * *">Every 10 sec (6-field)</button>
      <button type="button" class="preset-btn" data-cron="@daily">@daily</button>
    </div>

    <div id="cron-error" class="error-banner" hidden></div>

    <div class="section-gap" id="cron-output-wrap">
      <div class="callout" id="cron-desc"></div>

      <div class="section-gap">
        <h3 class="section-label">Next 10 Scheduled Runs</h3>
        <div class="kv-list" id="cron-runs"></div>
      </div>
    </div>
  `;

  const inputEl = container.querySelector('#cron-input');
  const errEl = container.querySelector('#cron-error');
  const wrapEl = container.querySelector('#cron-output-wrap');
  const descEl = container.querySelector('#cron-desc');
  const runsEl = container.querySelector('#cron-runs');
  const utcBtn = container.querySelector('#cron-tz-utc');
  const localBtn = container.querySelector('#cron-tz-local');

  let useUtc = true;

  function update() {
    const parsed = E.parseCronExpression(inputEl.value);
    if (parsed.error) {
      errEl.textContent = parsed.error;
      errEl.hidden = false;
      wrapEl.hidden = true;
      return;
    }
    errEl.hidden = true;
    wrapEl.hidden = false;
    descEl.textContent = parsed.description;

    const runs = E.getNextCronRuns(parsed, 10, { utc: useUtc, fromDate: new Date() });
    if (!runs.length) {
      runsEl.innerHTML = `<div class="kv-row"><div class="kv-key">No runs found</div><div class="kv-val">No matching dates within the next 8 years.</div><div></div></div>`;
      return;
    }

    runsEl.innerHTML = runs
      .map((d, idx) => {
        const display = useUtc ? d.toISOString().replace('T', ' ').replace('.000Z', ' UTC') : E.formatLocalDetailed(d);
        const rel = E.formatRelativeTime(d.getTime());
        return kvRow(`Run #${idx + 1} · ${rel}`, display, d.toISOString());
      })
      .join('');
  }

  inputEl.addEventListener('input', update);
  container.querySelector('#cron-copy').addEventListener('click', () => {
    container.dispatchEvent(new CustomEvent('converters:copy', { bubbles: true, detail: inputEl.value.trim() }));
  });
  container.querySelectorAll('[data-cron]').forEach((b) => {
    b.addEventListener('click', () => {
      inputEl.value = b.dataset.cron;
      update();
    });
  });
  utcBtn.addEventListener('click', () => {
    useUtc = true;
    utcBtn.classList.add('is-active');
    localBtn.classList.remove('is-active');
    update();
  });
  localBtn.addEventListener('click', () => {
    useUtc = false;
    localBtn.classList.add('is-active');
    utcBtn.classList.remove('is-active');
    update();
  });

  update();
}

/* ==========================================================================
   5. ISO 8601 DURATION ↔ SECONDS & HUMAN
   ========================================================================== */

function renderIsoDuration(container) {
  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>ISO 8601 Duration ↔ Seconds &amp; Human</h2>
        <p>Parse ISO 8601 duration strings (e.g. P1DT4H30M) or build one from individual units or total seconds.</p>
      </div>
    </div>

    <div class="form-grid">
      <div class="field">
        <label class="field-label" for="dur-iso">ISO 8601 Duration</label>
        <div class="input-row">
          <input id="dur-iso" class="input input-lg mono" type="text" value="P2DT4H30M15S" spellcheck="false" />
          <button type="button" class="btn" id="dur-copy">Copy</button>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="dur-seconds">Total Seconds (nominal)</label>
        <input id="dur-seconds" class="input input-lg mono" type="number" step="any" value="189015" />
      </div>
    </div>

    <div class="preset-row">
      <button type="button" class="preset-btn" data-dur="PT15M">PT15M (15 min)</button>
      <button type="button" class="preset-btn" data-dur="PT1H30M">PT1H30M</button>
      <button type="button" class="preset-btn" data-dur="P7D">P7D (1 week)</button>
      <button type="button" class="preset-btn" data-dur="P2W">P2W (2 weeks)</button>
      <button type="button" class="preset-btn" data-dur="P1Y2M3DT4H5M6S">P1Y2M3DT4H5M6S</button>
      <button type="button" class="preset-btn" data-dur="-PT45S">-PT45S (negative)</button>
    </div>

    <div class="section-gap">
      <h3 class="section-label">Build from Components</h3>
      <div class="form-grid-4">
        <div class="field"><label class="field-label" for="dur-y">Years</label><input id="dur-y" class="input mono" type="number" min="0" value="0" /></div>
        <div class="field"><label class="field-label" for="dur-mo">Months</label><input id="dur-mo" class="input mono" type="number" min="0" value="0" /></div>
        <div class="field"><label class="field-label" for="dur-d">Days</label><input id="dur-d" class="input mono" type="number" min="0" value="2" /></div>
        <div class="field"><label class="field-label" for="dur-h">Hours</label><input id="dur-h" class="input mono" type="number" min="0" value="4" /></div>
        <div class="field"><label class="field-label" for="dur-mi">Minutes</label><input id="dur-mi" class="input mono" type="number" min="0" value="30" /></div>
        <div class="field"><label class="field-label" for="dur-s">Seconds</label><input id="dur-s" class="input mono" type="number" min="0" step="any" value="15" /></div>
      </div>
    </div>

    <div id="dur-error" class="error-banner" hidden></div>

    <div class="section-gap" id="dur-out-wrap">
      <div class="callout" id="dur-human"></div>
      <div class="kv-list section-gap" id="dur-results"></div>
    </div>
  `;

  const isoEl = container.querySelector('#dur-iso');
  const secEl = container.querySelector('#dur-seconds');
  const errEl = container.querySelector('#dur-error');
  const wrapEl = container.querySelector('#dur-out-wrap');
  const humanEl = container.querySelector('#dur-human');
  const resEl = container.querySelector('#dur-results');
  const partsEls = {
    years: container.querySelector('#dur-y'),
    months: container.querySelector('#dur-mo'),
    days: container.querySelector('#dur-d'),
    hours: container.querySelector('#dur-h'),
    minutes: container.querySelector('#dur-mi'),
    seconds: container.querySelector('#dur-s'),
  };

  function renderParsed(p, syncComponents = true, syncSeconds = true) {
    if (p.error) {
      errEl.textContent = p.error;
      errEl.hidden = false;
      wrapEl.hidden = true;
      return;
    }
    errEl.hidden = true;
    wrapEl.hidden = false;
    humanEl.textContent = p.human + (p.hasCalendarUnits ? ' (nominal totals use 365d/yr, 30d/mo)' : '');

    if (syncComponents) {
      partsEls.years.value = p.years;
      partsEls.months.value = p.months;
      partsEls.days.value = p.days + p.weeks * 7;
      partsEls.hours.value = p.hours;
      partsEls.minutes.value = p.minutes;
      partsEls.seconds.value = p.seconds;
    }
    if (syncSeconds) {
      secEl.value = String(p.totalSeconds);
    }

    resEl.innerHTML = [
      kvRow('Total Milliseconds', String(p.totalMs)),
      kvRow('Total Seconds', String(p.totalSeconds)),
      kvRow('Total Minutes', Number(p.totalMinutes.toFixed(4)).toString()),
      kvRow('Total Hours', Number(p.totalHours.toFixed(4)).toString()),
      kvRow('Total Days', Number(p.totalDays.toFixed(4)).toString()),
    ].join('');
  }

  isoEl.addEventListener('input', () => renderParsed(E.parseISODuration(isoEl.value), true, true));

  secEl.addEventListener('input', () => {
    const v = Number(secEl.value);
    if (!Number.isFinite(v)) return;
    const built = E.secondsToISODuration(v);
    isoEl.value = built;
    renderParsed(E.parseISODuration(built), true, false);
  });

  Object.values(partsEls).forEach((el) => {
    el.addEventListener('input', () => {
      const built = E.buildISODuration({
        years: Number(partsEls.years.value) || 0,
        months: Number(partsEls.months.value) || 0,
        days: Number(partsEls.days.value) || 0,
        hours: Number(partsEls.hours.value) || 0,
        minutes: Number(partsEls.minutes.value) || 0,
        seconds: Number(partsEls.seconds.value) || 0,
      });
      isoEl.value = built;
      renderParsed(E.parseISODuration(built), false, true);
    });
  });

  container.querySelector('#dur-copy').addEventListener('click', () => {
    container.dispatchEvent(new CustomEvent('converters:copy', { bubbles: true, detail: isoEl.value.trim() }));
  });

  container.querySelectorAll('[data-dur]').forEach((b) => {
    b.addEventListener('click', () => {
      isoEl.value = b.dataset.dur;
      renderParsed(E.parseISODuration(isoEl.value), true, true);
    });
  });

  renderParsed(E.parseISODuration(isoEl.value), true, true);
}

/* ==========================================================================
   6. CALENDAR SYSTEMS CONVERTER
   ========================================================================== */

function renderCalendars(container) {
  const init = todayDateStrUTC();
  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>Calendar Systems Converter</h2>
        <p>Convert between Gregorian, ISO Week Date, Julian Calendar, Astronomical Julian Day Number (JDN/MJD), Islamic, Hebrew, Chinese, Persian, Japanese, and Buddhist calendars.</p>
      </div>
      <button type="button" class="btn btn-sm" id="cal-today">Today</button>
    </div>

    <div class="form-grid-3">
      <div class="field">
        <label class="field-label" for="cal-greg">Gregorian Date</label>
        <input id="cal-greg" class="input mono" type="date" value="${init}" />
      </div>
      <div class="field">
        <label class="field-label" for="cal-jdn">Julian Day Number (JDN)</label>
        <input id="cal-jdn" class="input mono" type="number" step="1" />
      </div>
      <div class="field">
        <label class="field-label" for="cal-iso-week">ISO 8601 Week Date</label>
        <input id="cal-iso-week" class="input mono" type="text" placeholder="YYYY-Www-D" spellcheck="false" />
      </div>
    </div>

    <div id="cal-error" class="error-banner" hidden></div>

    <div class="section-gap">
      <h3 class="section-label">Equivalent Dates Across Systems</h3>
      <div class="kv-list" id="cal-results"></div>
    </div>
  `;

  const gregEl = container.querySelector('#cal-greg');
  const jdnEl = container.querySelector('#cal-jdn');
  const isoWeekEl = container.querySelector('#cal-iso-week');
  const errEl = container.querySelector('#cal-error');
  const resEl = container.querySelector('#cal-results');

  function updateFromYMD(y, m, d, skip = null) {
    const out = E.convertCalendars(y, m, d);
    if (out.error) {
      errEl.textContent = out.error;
      errEl.hidden = false;
      return;
    }
    errEl.hidden = true;
    if (skip !== 'greg') gregEl.value = out.gregorian;
    if (skip !== 'jdn') jdnEl.value = String(out.jdn);
    if (skip !== 'isoWeek') isoWeekEl.value = out.isoWeek;

    resEl.innerHTML = [
      kvRow('Gregorian (Full)', out.gregorianLong),
      kvRow('ISO 8601 Week Date', out.isoWeek),
      kvRow('ISO Ordinal Date', out.ordinal),
      kvRow('Julian Calendar', out.julian),
      kvRow('Julian Day Number (JDN)', String(out.jdn)),
      kvRow('Modified Julian Date (MJD)', String(out.mjd)),
      kvRow('Islamic / Hijri (Umm al-Qura)', out.islamic),
      kvRow('Hebrew', out.hebrew),
      kvRow('Chinese Lunar', out.chinese),
      kvRow('Persian (Solar Hijri)', out.persian),
      kvRow('Japanese Era', out.japanese),
      kvRow('Buddhist', out.buddhist),
    ].join('');
  }

  gregEl.addEventListener('input', () => {
    if (!gregEl.value) return;
    const [y, m, d] = gregEl.value.split('-').map(Number);
    updateFromYMD(y, m, d, 'greg');
  });

  jdnEl.addEventListener('input', () => {
    const jdn = Number(jdnEl.value);
    if (!Number.isInteger(jdn) || jdn < 0 || jdn > 5000000) {
      errEl.textContent = 'Enter a valid integer JDN between 0 and 5,000,000.';
      errEl.hidden = false;
      return;
    }
    const g = E.jdnToGregorian(jdn);
    updateFromYMD(g.year, g.month, g.day, 'jdn');
  });

  isoWeekEl.addEventListener('input', () => {
    const g = E.parseISOWeekDate(isoWeekEl.value);
    if (!g) {
      errEl.textContent = 'ISO Week Date format must be YYYY-Www-D (e.g. 2026-W50-1).';
      errEl.hidden = false;
      return;
    }
    updateFromYMD(g.year, g.month, g.day, 'isoWeek');
  });

  container.querySelector('#cal-today').addEventListener('click', () => {
    const [y, m, d] = todayDateStrUTC().split('-').map(Number);
    updateFromYMD(y, m, d);
  });

  const [y, m, d] = init.split('-').map(Number);
  updateFromYMD(y, m, d);
}

/* ==========================================================================
   7. ULID & UUIDv7 ↔ TIMESTAMP
   ========================================================================== */

function renderUlidUuidv7(container) {
  const sampleUlid = E.encodeULID(Date.now());
  const sampleU7 = E.encodeUUIDv7(Date.now());

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>ULID &amp; UUIDv7 ↔ Timestamp</h2>
        <p>Decode the embedded 48-bit millisecond UTC timestamp from any ULID or RFC 9562 UUIDv7, or mint fresh IDs for any timestamp.</p>
      </div>
      <div class="input-row">
        <button type="button" class="btn btn-sm" id="id-gen-ulid">New ULID</button>
        <button type="button" class="btn btn-sm btn-primary" id="id-gen-u7">New UUIDv7</button>
      </div>
    </div>

    <div class="field">
      <label class="field-label" for="id-decode-input">
        Paste ULID or UUIDv7 to Decode
        <span class="field-hint" id="id-detected-type">Auto-detects format</span>
      </label>
      <div class="input-row">
        <input id="id-decode-input" class="input input-lg mono" type="text" value="${sampleU7}" spellcheck="false" autocomplete="off" />
        <button type="button" class="btn" id="id-copy-input">Copy</button>
      </div>
    </div>

    <div class="preset-row">
      <button type="button" class="preset-btn" id="id-try-ulid">Try Sample ULID</button>
      <button type="button" class="preset-btn" id="id-try-u7">Try Sample UUIDv7</button>
    </div>

    <div id="id-error" class="error-banner" hidden></div>
    <div class="kv-list section-gap" id="id-decode-results"></div>

    <div class="section-gap">
      <h3 class="section-label">Generate ULID &amp; UUIDv7 from a Specific Timestamp</h3>
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for="id-gen-dt">Target UTC Date &amp; Time</label>
          <input id="id-gen-dt" class="input mono" type="datetime-local" step="1" value="${toDatetimeLocalValue(new Date(), true)}" />
        </div>
        <div class="field">
          <label class="field-label">&nbsp;</label>
          <button type="button" class="btn btn-primary" id="id-mint-btn">Generate Pair for Timestamp</button>
        </div>
      </div>
      <div class="kv-list section-gap" id="id-minted-results"></div>
    </div>
  `;

  const inputEl = container.querySelector('#id-decode-input');
  const typeEl = container.querySelector('#id-detected-type');
  const errEl = container.querySelector('#id-error');
  const resEl = container.querySelector('#id-decode-results');
  const genDtEl = container.querySelector('#id-gen-dt');
  const mintedEl = container.querySelector('#id-minted-results');

  function decode() {
    const raw = inputEl.value.trim();
    if (!raw) {
      errEl.hidden = true;
      resEl.innerHTML = '';
      return;
    }
    const cleanHex = raw.replace(/^urn:uuid:/i, '').replace(/-/g, '');
    const isUuidLike = raw.includes('-') || cleanHex.length === 32;
    const out = isUuidLike ? E.decodeUUIDv7(raw) : E.decodeULID(raw);

    if (out.error) {
      errEl.textContent = out.error;
      errEl.hidden = false;
      resEl.innerHTML = '';
      typeEl.textContent = 'Invalid';
      return;
    }

    errEl.hidden = true;
    typeEl.textContent = `Detected ${out.type}`;

    const rows = [
      kvRow('Format', out.type),
      kvRow('ISO 8601 (UTC)', out.iso),
      kvRow('Local Time', out.local),
      kvRow('Unix Milliseconds', String(out.ms)),
      kvRow('Relative', out.relative),
    ];
    if (out.type === 'ULID') {
      rows.push(kvRow('Timestamp Chars (48-bit)', out.timestampPart));
      rows.push(kvRow('Randomness Chars (80-bit)', out.randomPart));
    } else {
      rows.push(kvRow('Timestamp Hex (48-bit)', `0x${out.timestampHex}`));
      rows.push(kvRow('Version / Variant', `v${out.version} · ${out.variant}`));
    }
    resEl.innerHTML = rows.join('');
  }

  function mint() {
    const d = genDtEl.value ? new Date(`${genDtEl.value}Z`) : new Date();
    const ms = Number.isNaN(d.getTime()) ? Date.now() : d.getTime();
    const ulid = E.encodeULID(ms);
    const u7 = E.encodeUUIDv7(ms);
    mintedEl.innerHTML = [
      kvRow('ULID', ulid),
      kvRow('UUIDv7', u7),
      kvRow('Embedded UTC', new Date(ms).toISOString()),
    ].join('');
  }

  inputEl.addEventListener('input', decode);
  container.querySelector('#id-copy-input').addEventListener('click', () => {
    container.dispatchEvent(new CustomEvent('converters:copy', { bubbles: true, detail: inputEl.value.trim() }));
  });
  container.querySelector('#id-gen-ulid').addEventListener('click', () => {
    inputEl.value = E.encodeULID(Date.now());
    decode();
  });
  container.querySelector('#id-gen-u7').addEventListener('click', () => {
    inputEl.value = E.encodeUUIDv7(Date.now());
    decode();
  });
  container.querySelector('#id-try-ulid').addEventListener('click', () => {
    inputEl.value = sampleUlid;
    decode();
  });
  container.querySelector('#id-try-u7').addEventListener('click', () => {
    inputEl.value = sampleU7;
    decode();
  });
  container.querySelector('#id-mint-btn').addEventListener('click', mint);

  decode();
  mint();
}

/* ==========================================================================
   8. SNOWFLAKE ID ↔ TIMESTAMP
   ========================================================================== */

function renderSnowflake(container) {
  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>Snowflake ID ↔ Timestamp</h2>
        <p>Decode 64-bit Snowflake IDs (Discord, Twitter/X, Instagram, Mastodon, or custom epoch) into exact UTC timestamps and bit segments.</p>
      </div>
    </div>

    <div class="form-grid">
      <div class="field">
        <label class="field-label" for="sf-preset">Platform / Epoch</label>
        <select id="sf-preset" class="select">
          ${Object.entries(E.SNOWFLAKE_PRESETS)
            .map(([k, p]) => `<option value="${k}">${esc(p.name)} (Epoch ${p.epoch.toString()})</option>`)
            .join('')}
        </select>
      </div>
      <div class="field" id="sf-custom-epoch-wrap" hidden>
        <label class="field-label" for="sf-custom-epoch">Custom Epoch (Unix ms)</label>
        <input id="sf-custom-epoch" class="input mono" type="number" value="1577836800000" />
      </div>
      <div class="field" id="sf-id-field">
        <label class="field-label" for="sf-input">Snowflake ID (64-bit unsigned)</label>
        <div class="input-row">
          <input id="sf-input" class="input mono" type="text" value="${E.SNOWFLAKE_PRESETS.discord.sample}" spellcheck="false" />
          <button type="button" class="btn" id="sf-now-gen">Now</button>
        </div>
      </div>
    </div>

    <div id="sf-error" class="error-banner" hidden></div>

    <div class="section-gap" id="sf-out-wrap">
      <div class="kv-list" id="sf-results"></div>
      <div class="section-gap">
        <h3 class="section-label">64-Bit Layout</h3>
        <div class="bit-strip" id="sf-bits"></div>
      </div>
    </div>
  `;

  const presetSel = container.querySelector('#sf-preset');
  const customWrap = container.querySelector('#sf-custom-epoch-wrap');
  const customEpochEl = container.querySelector('#sf-custom-epoch');
  const inputEl = container.querySelector('#sf-input');
  const errEl = container.querySelector('#sf-error');
  const wrapEl = container.querySelector('#sf-out-wrap');
  const resEl = container.querySelector('#sf-results');
  const bitsEl = container.querySelector('#sf-bits');

  function update() {
    const key = presetSel.value;
    customWrap.hidden = key !== 'custom';
    const customEpoch = key === 'custom' ? customEpochEl.value : null;
    const out = E.decodeSnowflake(inputEl.value, key, customEpoch);
    if (out.error) {
      errEl.textContent = out.error;
      errEl.hidden = false;
      wrapEl.hidden = true;
      return;
    }
    errEl.hidden = true;
    wrapEl.hidden = false;

    resEl.innerHTML = [
      kvRow('ISO 8601 (UTC)', out.iso),
      kvRow('Local Time', out.local),
      kvRow('Unix Milliseconds', String(out.ms)),
      kvRow('Relative', out.relative),
      kvRow('Worker / Datacenter ID', String(out.workerId)),
      kvRow('Process ID', String(out.processId)),
      kvRow('Sequence Increment', String(out.sequence)),
      kvRow('Platform Epoch (ms)', out.epochMs),
    ].join('');

    const preset = E.SNOWFLAKE_PRESETS[key];
    const tsBitsLen = 64 - Number(preset.timestampShift);
    const wLen = Number(preset.workerBits);
    const pLen = Number(preset.processBits);
    const sLen = Number(preset.seqBits);
    const b = out.binary;

    let pos = 0;
    const segs = [];
    segs.push({ label: `Timestamp (${tsBitsLen}b)`, bits: b.slice(pos, pos + tsBitsLen) });
    pos += tsBitsLen;
    if (wLen > 0) {
      segs.push({ label: `Worker (${wLen}b)`, bits: b.slice(pos, pos + wLen) });
      pos += wLen;
    }
    if (pLen > 0) {
      segs.push({ label: `Process (${pLen}b)`, bits: b.slice(pos, pos + pLen) });
      pos += pLen;
    }
    segs.push({ label: `Sequence (${sLen}b)`, bits: b.slice(pos, pos + sLen) });

    bitsEl.innerHTML = segs
      .map((s) => `<div class="bit-seg"><span class="bit-seg-label">${esc(s.label)}</span><span>${esc(s.bits)}</span></div>`)
      .join('');
  }

  presetSel.addEventListener('change', () => {
    inputEl.value = E.SNOWFLAKE_PRESETS[presetSel.value].sample;
    update();
  });
  customEpochEl.addEventListener('input', update);
  inputEl.addEventListener('input', update);
  container.querySelector('#sf-now-gen').addEventListener('click', () => {
    const key = presetSel.value;
    const enc = E.encodeSnowflake({ ms: Date.now(), workerId: 1, processId: 0, sequence: 0 }, key, customEpochEl.value);
    if (!enc.error) {
      inputEl.value = enc.id;
      update();
    }
  });

  update();
}

/* ==========================================================================
   9. SMPTE TIMECODE ↔ FRAMES / MILLISECONDS
   ========================================================================== */

function renderTimecode(container) {
  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>SMPTE Timecode ↔ Frames &amp; Milliseconds</h2>
        <p>Bidirectional broadcast and cinema timecode math supporting exact 29.97 and 59.94 Drop-Frame rules.</p>
      </div>
    </div>

    <div class="form-grid-4">
      <div class="field">
        <label class="field-label" for="tc-rate">Frame Rate</label>
        <select id="tc-rate" class="select">
          ${E.TIMECODE_RATES.map((r) => `<option value="${r.id}" ${r.id === '29.97-df' ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label class="field-label" for="tc-code">SMPTE Timecode</label>
        <input id="tc-code" class="input mono" type="text" value="00:10:00;00" spellcheck="false" />
      </div>
      <div class="field">
        <label class="field-label" for="tc-frames">Total Frames</label>
        <input id="tc-frames" class="input mono" type="number" min="0" step="1" />
      </div>
      <div class="field">
        <label class="field-label" for="tc-ms">Milliseconds</label>
        <input id="tc-ms" class="input mono" type="number" min="0" step="any" />
      </div>
    </div>

    <div id="tc-error" class="error-banner" hidden></div>

    <div class="section-gap">
      <h3 class="section-label">Same Real-Time Duration Across Frame Rates</h3>
      <div class="kv-list">
        <table class="data-table">
          <thead>
            <tr>
              <th>Frame Rate</th>
              <th>Timecode</th>
              <th>Frames</th>
              <th></th>
            </tr>
          </thead>
          <tbody id="tc-compare"></tbody>
        </table>
      </div>
    </div>
  `;

  const rateSel = container.querySelector('#tc-rate');
  const codeEl = container.querySelector('#tc-code');
  const framesEl = container.querySelector('#tc-frames');
  const msEl = container.querySelector('#tc-ms');
  const errEl = container.querySelector('#tc-error');
  const compareEl = container.querySelector('#tc-compare');

  function renderComparison(ms) {
    compareEl.innerHTML = E.TIMECODE_RATES.map((r) => {
      const s = E.msToTimecodeSummary(ms, r.id);
      return `
        <tr>
          <td>${esc(r.label)}</td>
          <td class="mono" style="font-weight:600">${esc(s.timecode)}</td>
          <td class="mono">${s.frames.toLocaleString()}</td>
          <td style="text-align:right"><button type="button" class="copy-btn" data-copy="${esc(s.timecode)}">Copy</button></td>
        </tr>
      `;
    }).join('');
  }

  function fromTimecode() {
    const out = E.timecodeToFrames(codeEl.value, rateSel.value);
    if (out.error) {
      errEl.textContent = out.error;
      errEl.hidden = false;
      return;
    }
    errEl.hidden = true;
    framesEl.value = String(out.frames);
    msEl.value = String(Number(out.ms.toFixed(2)));
    renderComparison(out.ms);
  }

  function fromFrames() {
    const f = Number(framesEl.value);
    if (!Number.isFinite(f) || f < 0) return;
    errEl.hidden = true;
    const spec = E.getRateSpec(rateSel.value);
    const tc = E.framesToTimecode(f, rateSel.value);
    const ms = (f / spec.fps) * 1000;
    codeEl.value = tc;
    msEl.value = String(Number(ms.toFixed(2)));
    renderComparison(ms);
  }

  function fromMs() {
    const ms = Number(msEl.value);
    if (!Number.isFinite(ms) || ms < 0) return;
    errEl.hidden = true;
    const s = E.msToTimecodeSummary(ms, rateSel.value);
    codeEl.value = s.timecode;
    framesEl.value = String(s.frames);
    renderComparison(ms);
  }

  codeEl.addEventListener('input', fromTimecode);
  framesEl.addEventListener('input', fromFrames);
  msEl.addEventListener('input', fromMs);
  rateSel.addEventListener('change', fromMs);

  fromTimecode();
}

/* ==========================================================================
   10. 24-HOUR (MILITARY) ↔ 12-HOUR CLOCK
   ========================================================================== */

function renderClockFormat(container) {
  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>24-Hour (Military) ↔ 12-Hour Clock</h2>
        <p>Enter any time in 24-hour (14:30), military (1430), or 12-hour (2:30 PM) format for instant conversion.</p>
      </div>
    </div>

    <div class="field">
      <label class="field-label" for="clk-input">Time Input</label>
      <input id="clk-input" class="input input-lg mono" type="text" value="14:30" placeholder="e.g. 14:30, 1430, 2:30 PM, 00:05:12" spellcheck="false" />
    </div>

    <div class="preset-row">
      <button type="button" class="preset-btn" data-clk="00:00">Midnight (00:00)</button>
      <button type="button" class="preset-btn" data-clk="0630">0630 hrs</button>
      <button type="button" class="preset-btn" data-clk="12:00 PM">Noon (12:00 PM)</button>
      <button type="button" class="preset-btn" data-clk="17:45">17:45</button>
      <button type="button" class="preset-btn" data-clk="11:59 PM">11:59 PM</button>
    </div>

    <div id="clk-error" class="error-banner" hidden></div>

    <div class="kv-list section-gap" id="clk-results"></div>

    <div class="section-gap">
      <h3 class="section-label">Quick Reference (Click any row)</h3>
      <div class="kv-list" style="max-height:260px;overflow-y:auto">
        <table class="data-table">
          <thead>
            <tr><th>24-Hour</th><th>Military</th><th>12-Hour</th><th>Decimal</th></tr>
          </thead>
          <tbody id="clk-table"></tbody>
        </table>
      </div>
    </div>
  `;

  const inputEl = container.querySelector('#clk-input');
  const errEl = container.querySelector('#clk-error');
  const resEl = container.querySelector('#clk-results');
  const tblEl = container.querySelector('#clk-table');

  tblEl.innerHTML = Array.from({ length: 24 }, (_, h) => {
    const b = E.buildClockBundle(h, 0, 0);
    return `
      <tr style="cursor:pointer" data-clk="${b.time24Short}">
        <td class="mono" style="font-weight:600">${b.time24Short}</td>
        <td class="mono">${b.military}</td>
        <td class="mono">${b.time12Short}</td>
        <td class="mono">${b.decimalHours.toFixed(1)} h</td>
      </tr>
    `;
  }).join('');

  function update() {
    const out = E.parseClockTime(inputEl.value);
    if (out.error) {
      errEl.textContent = out.error;
      errEl.hidden = false;
      resEl.innerHTML = '';
      return;
    }
    errEl.hidden = true;
    resEl.innerHTML = [
      kvRow('24-Hour Format', out.time24),
      kvRow('12-Hour Format', out.time12),
      kvRow('Military Time', out.military),
      kvRow('Spoken Military', out.spoken),
      kvRow('Decimal Hours', `${out.decimalHours} h`, String(out.decimalHours)),
      kvRow('Seconds Since Midnight', `${out.secondsSinceMidnight.toLocaleString()} s`, String(out.secondsSinceMidnight)),
      kvRow('Day Elapsed', `${out.dayPercent}%`, `${out.dayPercent}%`),
    ].join('');
  }

  inputEl.addEventListener('input', update);
  container.querySelectorAll('[data-clk]').forEach((el) => {
    el.addEventListener('click', () => {
      inputEl.value = el.dataset.clk;
      update();
    });
  });

  update();
}

/* ==========================================================================
   11. WORLD MEETING OVERLAP PLANNER
   ========================================================================== */

function renderMeetingPlanner(container) {
  const allTzs = E.getAllTimeZones();
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let zones = ['America/Los_Angeles', 'America/New_York', 'Europe/London', 'Europe/Berlin', 'Asia/Tokyo'];
  if (!zones.includes(localTz)) zones = [localTz, ...zones.slice(0, 4)];
  let selectedHour = 14;

  const tzOptionsHtml = (selected) => {
    const curatedSet = new Set(E.CURATED_TIMEZONES);
    const rest = allTzs.filter((z) => !curatedSet.has(z));
    return `
      <optgroup label="Common Time Zones">
        ${E.CURATED_TIMEZONES.map((z) => `<option value="${esc(z)}" ${z === selected ? 'selected' : ''}>${esc(z)}</option>`).join('')}
      </optgroup>
      <optgroup label="All IANA Time Zones">
        ${rest.map((z) => `<option value="${esc(z)}" ${z === selected ? 'selected' : ''}>${esc(z)}</option>`).join('')}
      </optgroup>
    `;
  };

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>World Meeting Overlap Planner</h2>
        <p>Click any hour column to inspect exact local times across all participants. Green = working hours, amber = extended hours.</p>
      </div>
      <button type="button" class="btn btn-sm btn-primary" id="mp-copy-invite">Copy Selected Slot</button>
    </div>

    <div class="form-grid-4">
      <div class="field">
        <label class="field-label" for="mp-date">Meeting Date</label>
        <input id="mp-date" class="input mono" type="date" value="${todayDateStrUTC()}" />
      </div>
      <div class="field">
        <label class="field-label" for="mp-start">Work Start (hour)</label>
        <input id="mp-start" class="input mono" type="number" min="0" max="23" value="9" />
      </div>
      <div class="field">
        <label class="field-label" for="mp-end">Work End (hour)</label>
        <input id="mp-end" class="input mono" type="number" min="1" max="24" value="17" />
      </div>
      <div class="field">
        <label class="field-label" for="mp-add-tz">Add Participant Zone</label>
        <div class="input-row">
          <select id="mp-add-tz" class="select">${tzOptionsHtml('Australia/Sydney')}</select>
          <button type="button" class="btn" id="mp-add-btn">+</button>
        </div>
      </div>
    </div>

    <div class="section-gap meeting-scroll" id="mp-grid"></div>

    <div class="section-gap">
      <h3 class="section-label">Selected Meeting Time Summary</h3>
      <div class="kv-list" id="mp-summary"></div>
    </div>
  `;

  const dateEl = container.querySelector('#mp-date');
  const startEl = container.querySelector('#mp-start');
  const endEl = container.querySelector('#mp-end');
  const addSel = container.querySelector('#mp-add-tz');
  const gridEl = container.querySelector('#mp-grid');
  const sumEl = container.querySelector('#mp-summary');

  let lastSummaryText = '';

  function update() {
    const workStart = Math.max(0, Math.min(23, Number(startEl.value) || 9));
    const workEnd = Math.max(workStart + 1, Math.min(24, Number(endEl.value) || 17));
    const grid = E.buildMeetingGrid({
      dateStr: dateEl.value || todayDateStrUTC(),
      baseTimeZone: 'UTC',
      timeZones: zones,
      workStart,
      workEnd,
    });

    const headerCells = grid.columnScores
      .map((c) => {
        const dotColor = c.allWork ? 'var(--ok)' : c.allAcceptable ? 'var(--warn)' : 'transparent';
        return `<th style="padding:6px 2px;font-size:0.7rem" class="mono">
          <div>${String(c.hour).padStart(2, '0')}</div>
          <span class="overlap-dot" style="background:${dotColor}" title="${c.allWork ? 'All in working hours' : c.allAcceptable ? 'All within extended hours' : 'Off hours for some'}"></span>
        </th>`;
      })
      .join('');

    const bodyRows = grid.rows
      .map((row) => {
        const cells = row.slots
          .map((s) => {
            const selClass = s.baseHour === selectedHour ? 'slot-selected' : '';
            return `<td><button type="button" class="slot-cell slot-${s.tier} ${selClass}" data-slot-hour="${s.baseHour}">${String(s.localHour).padStart(2, '0')}</button></td>`;
          })
          .join('');
        return `
          <tr>
            <td>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                <div>
                  <div style="font-size:0.82rem;font-weight:600">${esc(row.timeZone.split('/').pop().replace(/_/g, ' '))}</div>
                  <div style="font-size:0.7rem;color:var(--ink-muted)">${esc(row.offsetStr)}</div>
                </div>
                ${zones.length > 1 ? `<button type="button" class="copy-btn" data-mp-rm="${esc(row.timeZone)}" aria-label="Remove">×</button>` : ''}
              </div>
            </td>
            ${cells}
          </tr>
        `;
      })
      .join('');

    gridEl.innerHTML = `
      <table class="meeting-table">
        <thead>
          <tr><th>City / UTC Hour →</th>${headerCells}</tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
    `;

    gridEl.querySelectorAll('[data-slot-hour]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedHour = Number(btn.dataset.slotHour);
        update();
      });
    });

    gridEl.querySelectorAll('[data-mp-rm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        zones = zones.filter((z) => z !== btn.dataset.mpRm);
        update();
      });
    });

    const lines = [];
    sumEl.innerHTML = grid.rows
      .map((row) => {
        const slot = row.slots[selectedHour];
        const t12 = E.format12Hour(slot.localHour, slot.localMinute);
        const t24 = `${String(slot.localHour).padStart(2, '0')}:${String(slot.localMinute).padStart(2, '0')}`;
        const label = `${row.timeZone} (${row.shortName})`;
        const val = `${slot.weekday}, ${slot.dateStr} · ${t24} (${t12})`;
        lines.push(`${label}: ${val}`);
        return kvRow(label, val, `${label} — ${val}`);
      })
      .join('');

    lastSummaryText = lines.join('\n');
  }

  dateEl.addEventListener('input', update);
  startEl.addEventListener('input', update);
  endEl.addEventListener('input', update);
  container.querySelector('#mp-add-btn').addEventListener('click', () => {
    const z = addSel.value;
    if (!zones.includes(z)) {
      zones.push(z);
      update();
    }
  });
  container.querySelector('#mp-copy-invite').addEventListener('click', () => {
    container.dispatchEvent(new CustomEvent('converters:copy', { bubbles: true, detail: lastSummaryText }));
  });

  update();
}

/* ==========================================================================
   DISPATCHER
   ========================================================================== */

const RENDERERS = {
  'unix-timestamp': renderUnixTimestamp,
  timezone: renderTimeZone,
  'platform-epoch': renderPlatformEpoch,
  cron: renderCron,
  'iso-duration': renderIsoDuration,
  calendars: renderCalendars,
  'ulid-uuidv7': renderUlidUuidv7,
  snowflake: renderSnowflake,
  timecode: renderTimecode,
  'clock-format': renderClockFormat,
  'meeting-planner': renderMeetingPlanner,
};

export function renderDateTimeConverter(converterId, container) {
  const fn = RENDERERS[converterId] || RENDERERS['unix-timestamp'];
  return fn(container) || null;
}
