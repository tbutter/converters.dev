/**
 * Interactive UI views for all 7 Markup & Publishing converters.
 */

import * as Mk from './markupEngine.js';
import { esc, kvRow, mountSplitConverter } from './uiHelpers.js';

const SAMPLE_MD = `# converters.dev

Fast, **browser-native** utilities with *zero* file uploads.

- Convert \`Unix timestamps\` to ISO 8601
- Format [Markdown links](https://converters.dev)

\`\`\`js
console.log('100% client-side');
\`\`\`

> Everything stays in your browser.`;

const SAMPLE_SRT = `1
00:00:01,200 --> 00:00:04,500
Welcome to converters.dev!

2
00:00:05,000 --> 00:00:08,750
All conversions run locally in your browser.`;

const SAMPLE_BIB = `@article{shannon1948,
  author = {Shannon, Claude E.},
  title = {A Mathematical Theory of Communication},
  journal = {Bell System Technical Journal},
  year = {1948},
  doi = {10.1002/j.1538-7305.1948.tb01338.x}
}`;

const SAMPLE_RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>converters.dev Updates</title>
    <link>https://converters.dev</link>
    <description>Release notes for browser-native developer converters.</description>
    <item>
      <title>All 14 Categories Live</title>
      <link>https://converters.dev/#date-time/unix-timestamp</link>
      <guid>post-1</guid>
      <description>Every converter now runs 100% client-side.</description>
      <pubDate>Mon, 07 Dec 2026 12:00:00 GMT</pubDate>
    </item>
  </channel>
</rss>`;

const VIEWS = {
  'markdown-html'(container) {
    return mountSplitConverter(container, {
      title: 'Markdown ↔ HTML',
      description: 'Convert CommonMark / GFM Markdown to clean HTML markup and back.',
      leftLabel: 'Markdown',
      rightLabel: 'HTML',
      initialLeft: SAMPLE_MD,
      forward: (v) => Mk.markdownToHtml(v),
      backward: (v) => Mk.htmlToMarkdown(v),
    });
  },

  'markdown-plaintext'(container) {
    return mountSplitConverter(container, {
      title: 'Markdown → Plain Text',
      description: 'Strip Markdown syntax cleanly while preserving readable paragraphs, links, and bullets.',
      leftLabel: 'Markdown',
      rightLabel: 'Plain Text',
      bidirectional: false,
      initialLeft: SAMPLE_MD,
      forward: (v) => Mk.markdownToPlainText(v),
    });
  },

  'markdown-jira'(container) {
    return mountSplitConverter(container, {
      title: 'Markdown ↔ Jira / Confluence Wiki Markup',
      description: 'Convert headings, code blocks, links, quotes, and inline formatting between Markdown and Jira Wiki.',
      leftLabel: 'Markdown',
      rightLabel: 'Jira Wiki Markup',
      initialLeft: SAMPLE_MD,
      forward: (v) => Mk.markdownToJira(v),
      backward: (v) => Mk.jiraToMarkdown(v),
    });
  },

  'markdown-bbcode'(container) {
    return mountSplitConverter(container, {
      title: 'Markdown → BBCode / MediaWiki / AsciiDoc',
      description: 'Translate Markdown syntax into BBCode forum tags, MediaWiki markup, or AsciiDoc.',
      leftLabel: 'Markdown',
      rightLabel: 'Converted Markup',
      bidirectional: false,
      initialLeft: SAMPLE_MD,
      optionsHtml: `
        <select id="mk-dial" class="select" style="width:170px;height:32px;font-size:0.82rem">
          <option value="bbcode" selected>BBCode</option>
          <option value="mediawiki">MediaWiki</option>
          <option value="asciidoc">AsciiDoc</option>
        </select>
      `,
      forward: (v, { container }) => Mk.markdownToDialect(v, container.querySelector('#mk-dial').value),
    });
  },

  'subtitle-text'(container) {
    return mountSplitConverter(container, {
      title: 'Subtitles: SRT ↔ WebVTT ↔ SBV',
      description: 'Convert text subtitle cues between SubRip (SRT), WebVTT, and YouTube SBV with optional millisecond time shifting.',
      leftLabel: 'Input Subtitles (SRT / VTT / SBV)',
      rightLabel: 'Converted Subtitles',
      bidirectional: false,
      initialLeft: SAMPLE_SRT,
      optionsHtml: `
        <div class="toolbar-group">
          <select id="sub-to" class="select" style="width:155px;height:32px;font-size:0.82rem">
            <option value="vtt" selected>WebVTT (.vtt)</option>
            <option value="srt">SubRip (.srt)</option>
            <option value="sbv">YouTube (.sbv)</option>
          </select>
          <label class="check-label">Shift (ms): <input id="sub-shift" class="input mono" type="number" step="100" value="0" style="width:96px;height:30px" /></label>
        </div>
      `,
      forward(val, { container }) {
        const cues = Mk.parseSubtitles(val);
        const target = container.querySelector('#sub-to').value;
        const shift = Number(container.querySelector('#sub-shift').value) || 0;
        return {
          output: Mk.formatSubtitles(cues, target, shift),
          extraHtml: `<div class="stat-row"><span class="stat-pill">Cues parsed: <strong>${cues.length}</strong></span></div>`,
        };
      },
    });
  },

  'bibtex-citations'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>BibTeX → CSL-JSON / APA / MLA / Chicago</h2>
          <p>Parse BibTeX bibliography entries into CSL-JSON and formatted APA, MLA, and Chicago citations.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="bib-in">BibTeX Entry</label>
        <textarea id="bib-in" class="textarea mono" spellcheck="false">${esc(SAMPLE_BIB)}</textarea>
      </div>
      <div id="bib-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="bib-rows"></div>
    `;
    const inp = container.querySelector('#bib-in'), errEl = container.querySelector('#bib-err'), rowsEl = container.querySelector('#bib-rows');
    function update() {
      try {
        const res = Mk.formatBibtexOutputs(Mk.parseBibtex(inp.value));
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('APA 7th Style', res.apa),
          kvRow('MLA 9th Style', res.mla),
          kvRow('Chicago Style', res.chicago),
          kvRow('CSL-JSON', res.cslJson),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    update();
  },

  'rss-json-feed'(container) {
    return mountSplitConverter(container, {
      title: 'RSS / Atom XML ↔ JSON Feed 1.1',
      description: 'Convert syndication feeds between RSS 2.0 / Atom XML and JSON Feed 1.1.',
      leftLabel: 'RSS / Atom XML',
      rightLabel: 'JSON Feed 1.1',
      initialLeft: SAMPLE_RSS,
      forward: (v) => (v.trim() ? Mk.rssToJsonFeed(v) : ''),
      backward: (v) => (v.trim() ? Mk.jsonFeedToRss(v) : ''),
    });
  },
};

export function renderMarkupConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS['markdown-html'];
  return fn(container) || null;
}
