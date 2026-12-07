/**
 * Pure, zero-dependency engine for all 7 Markup & Publishing converters.
 */

import { xmlToJson } from './dataFormatsEngine.js';

const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ==========================================================================
   1. MARKDOWN ↔ HTML & 2. MARKDOWN → PLAIN TEXT
   ========================================================================== */

export function markdownToHtml(md) {
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inCode = false, codeLang = '', codeBuf = [];
  let inUl = false, inOl = false;

  const closeLists = () => {
    if (inUl) { out.push('</ul>'); inUl = false; }
    if (inOl) { out.push('</ol>'); inOl = false; }
  };

  const inline = (s) =>
    escHtml(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      closeLists();
      if (!inCode) {
        inCode = true;
        codeLang = line.trim().slice(3).trim();
        codeBuf = [];
      } else {
        const cls = codeLang ? ` class="language-${escHtml(codeLang)}"` : '';
        out.push(`<pre><code${cls}>${escHtml(codeBuf.join('\n'))}</code></pre>`);
        inCode = false;
      }
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }

    if (!line.trim()) { closeLists(); continue; }
    if (/^---+$|^\*\*\*+$/.test(line.trim())) { closeLists(); out.push('<hr />'); continue; }

    const h = line.match(/^(#{1,6})\s+(.+)$/);
    if (h) { closeLists(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }

    const bq = line.match(/^>\s?(.*)$/);
    if (bq) { closeLists(); out.push(`<blockquote><p>${inline(bq[1])}</p></blockquote>`); continue; }

    const ul = line.match(/^[-*+]\s+(.+)$/);
    if (ul) {
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (!inUl) { out.push('<ul>'); inUl = true; }
      out.push(`  <li>${inline(ul[1])}</li>`);
      continue;
    }

    const ol = line.match(/^\d+\.\s+(.+)$/);
    if (ol) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (!inOl) { out.push('<ol>'); inOl = true; }
      out.push(`  <li>${inline(ol[1])}</li>`);
      continue;
    }

    closeLists();
    out.push(`<p>${inline(line)}</p>`);
  }
  closeLists();
  return out.join('\n');
}

export function htmlToMarkdown(html) {
  return String(html)
    .replace(/<pre><code(?:\s+class="language-([^"]+)")?>([\s\S]*?)<\/code><\/pre>/gi, (_, lang, code) =>
      `\n\`\`\`${lang || ''}\n${code.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')}\n\`\`\`\n`
    )
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, lvl, txt) => `${'#'.repeat(Number(lvl))} ${txt.trim()}\n`)
    .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, '**$1**')
    .replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, '*$1*')
    .replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, '*$1*')
    .replace(/<del[^>]*>([\s\S]*?)<\/del>/gi, '~~$1~~')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<img[^>]*src="([^"]+)"[^>]*alt="([^"]*)"[^>]*\/?>/gi, '![$2]($1)')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n')
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, b) => `> ${b.replace(/<[^>]+>/g, '').trim()}\n`)
    .replace(/<hr\s*\/?>/gi, '---\n')
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, '$1\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:ul|ol|div|span|section|article)[^>]*>/gi, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function markdownToPlainText(md) {
  return String(md)
    .replace(/```[^\n]*\n([\s\S]*?)```/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/(\*\*|__|~~|\*|_)/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*+]\s+/gm, '• ')
    .replace(/^---+$|^\*\*\*+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/* ==========================================================================
   3. MARKDOWN ↔ JIRA WIKI & 4. MARKDOWN ↔ BBCODE / MEDIAWIKI / ASCIIDOC
   ========================================================================== */

export function markdownToJira(md) {
  return String(md)
    .replace(/```(\w+)?\n([\s\S]*?)```/g, (_, lang, code) => `{code${lang ? ':' + lang : ''}}\n${code}{code}`)
    .replace(/^(#{1,6})\s+(.+)$/gm, (_, h, t) => `h${h.length}. ${t}`)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '[$1|$2]')
    .replace(/\*\*([^*]+)\*\*/g, '*$1*')
    .replace(/`([^`]+)`/g, '{{$1}}')
    .replace(/^>\s?(.*)$/gm, 'bq. $1');
}

export function jiraToMarkdown(jira) {
  return String(jira)
    .replace(/\{code(?::(\w+))?\}\n?([\s\S]*?)\{code\}/g, (_, lang, code) => `\`\`\`${lang || ''}\n${code}\`\`\``)
    .replace(/^h([1-6])\.\s+(.+)$/gm, (_, lvl, t) => `${'#'.repeat(Number(lvl))} ${t}`)
    .replace(/\[([^|\]]+)\|([^\]]+)\]/g, '[$1]($2)')
    .replace(/\{\{([^}]+)\}\}/g, '`$1`')
    .replace(/(^|\s)\*([^*]+)\*(?=\s|$)/g, '$1**$2**')
    .replace(/^bq\.\s?(.*)$/gm, '> $1');
}

export function markdownToDialect(md, dialect = 'bbcode') {
  const s = String(md);
  if (dialect === 'bbcode') {
    return s
      .replace(/```[^\n]*\n([\s\S]*?)```/g, '[code]\n$1[/code]')
      .replace(/^#{1,6}\s+(.+)$/gm, '[size=150][b]$1[/b][/size]')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '[url=$2]$1[/url]')
      .replace(/\*\*([^*]+)\*\*/g, '[b]$1[/b]')
      .replace(/\*([^*]+)\*/g, '[i]$1[/i]')
      .replace(/`([^`]+)`/g, '[code]$1[/code]');
  }
  if (dialect === 'mediawiki') {
    return s
      .replace(/```(\w+)?\n([\s\S]*?)```/g, (_, l, c) => `<syntaxhighlight lang="${l || 'text'}">\n${c}</syntaxhighlight>`)
      .replace(/^(#{1,6})\s+(.+)$/gm, (_, h, t) => `${'='.repeat(h.length)} ${t} ${'='.repeat(h.length)}`)
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '[$2 $1]')
      .replace(/\*\*([^*]+)\*\*/g, "'''$1'''")
      .replace(/\*([^*]+)\*/g, "''$1''")
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  // AsciiDoc
  return s
    .replace(/```(\w+)?\n([\s\S]*?)```/g, (_, l, c) => `[source${l ? ',' + l : ''}]\n----\n${c}----`)
    .replace(/^(#{1,6})\s+(.+)$/gm, (_, h, t) => `${'='.repeat(h.length)} ${t}`)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$2[$1]')
    .replace(/\*\*([^*]+)\*\*/g, '*$1*')
    .replace(/\*([^*]+)\*/g, '_$1_');
}

/* ==========================================================================
   5. SUBTITLES: SRT ↔ WEBVTT ↔ SBV (WITH TIME-SHIFT)
   ========================================================================== */

function parseSubTs(ts) {
  const clean = ts.trim().replace(',', '.');
  const parts = clean.split(':');
  let h = 0, m = 0, s = 0;
  if (parts.length === 3) [h, m, s] = [Number(parts[0]), Number(parts[1]), Number(parts[2])];
  else if (parts.length === 2) [m, s] = [Number(parts[0]), Number(parts[1])];
  return Math.round((h * 3600 + m * 60 + s) * 1000);
}

function fmtSubTs(ms, sep = '.', shortHour = false) {
  const clamped = Math.max(0, Math.round(ms));
  const h = Math.floor(clamped / 3600000);
  const m = Math.floor((clamped % 3600000) / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const rem = clamped % 1000;
  const hStr = shortHour ? String(h) : String(h).padStart(2, '0');
  return `${hStr}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(rem).padStart(3, '0')}`;
}

export function parseSubtitles(raw) {
  const blocks = String(raw).replace(/\r\n/g, '\n').replace(/^WEBVTT[^\n]*\n+/, '').trim().split(/\n\n+/);
  const cues = [];
  for (const blk of blocks) {
    const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    let timeIdx = lines.findIndex((l) => l.includes('-->') || /^\d+:\d{2}:\d{2}\.\d{3},\d+:\d{2}:\d{2}\.\d{3}$/.test(l));
    if (timeIdx === -1) continue;
    const tLine = lines[timeIdx];
    let startMs, endMs;
    if (tLine.includes('-->')) {
      const [a, b] = tLine.split('-->');
      startMs = parseSubTs(a);
      endMs = parseSubTs(b.trim().split(/\s+/)[0]);
    } else {
      const [a, b] = tLine.split(',');
      startMs = parseSubTs(a);
      endMs = parseSubTs(b);
    }
    cues.push({ startMs, endMs, text: lines.slice(timeIdx + 1).join('\n') });
  }
  return cues;
}

export function formatSubtitles(cues, target = 'vtt', shiftMs = 0) {
  const shifted = cues.map((c) => ({ ...c, startMs: Math.max(0, c.startMs + shiftMs), endMs: Math.max(0, c.endMs + shiftMs) }));
  if (target === 'srt') {
    return shifted.map((c, i) => `${i + 1}\n${fmtSubTs(c.startMs, ',')} --> ${fmtSubTs(c.endMs, ',')}\n${c.text}`).join('\n\n');
  }
  if (target === 'sbv') {
    return shifted.map((c) => `${fmtSubTs(c.startMs, '.', true)},${fmtSubTs(c.endMs, '.', true)}\n${c.text}`).join('\n\n');
  }
  return `WEBVTT\n\n${shifted.map((c) => `${fmtSubTs(c.startMs, '.')} --> ${fmtSubTs(c.endMs, '.')}\n${c.text}`).join('\n\n')}`;
}

/* ==========================================================================
   6. BIBTEX → CSL-JSON / APA / MLA / CHICAGO
   ========================================================================== */

export function parseBibtex(raw) {
  const s = String(raw);
  const entries = [];
  const headRe = /@(\w+)\s*\{\s*([^,\s]+)\s*,/g;
  let m;
  while ((m = headRe.exec(s))) {
    const [, type, id] = m;
    let depth = 1, i = headRe.lastIndex;
    while (i < s.length && depth > 0) {
      if (s[i] === '{') depth++;
      else if (s[i] === '}') depth--;
      i++;
    }
    const body = s.slice(headRe.lastIndex, i - 1);
    headRe.lastIndex = i;
    const fields = {};
    const fRe = /(\w+)\s*=\s*(?:\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}|"([^"]*)"|(\d+))/g;
    let fm;
    while ((fm = fRe.exec(body))) {
      fields[fm[1].toLowerCase()] = (fm[2] ?? fm[3] ?? fm[4] ?? '').replace(/\s+/g, ' ').trim();
    }
    entries.push({ type: type.toLowerCase(), id, fields });
  }
  if (!entries.length) throw new Error('No valid BibTeX @entry{key, ...} found.');
  return entries;
}

export function formatBibtexOutputs(entries) {
  const csl = entries.map(({ type, id, fields }) => ({
    id,
    type: type === 'article' ? 'article-journal' : type === 'book' ? 'book' : 'paper-conference',
    title: fields.title || '',
    author: (fields.author || '').split(/\s+and\s+/i).filter(Boolean).map((a) => {
      const [last, first] = a.includes(',') ? a.split(',').map((x) => x.trim()) : [a.split(' ').slice(-1)[0], a.split(' ').slice(0, -1).join(' ')];
      return { family: last, given: first };
    }),
    issued: fields.year ? { 'date-parts': [[Number(fields.year)]] } : undefined,
    'container-title': fields.journal || fields.booktitle || undefined,
    publisher: fields.publisher || undefined,
    DOI: fields.doi || undefined,
  }));

  const apa = entries
    .map(({ fields: f }) => {
      const yr = f.year ? ` (${f.year}).` : '.';
      const venue = f.journal || f.booktitle || f.publisher || '';
      return `${f.author || 'Anonymous'}${yr} ${f.title || ''}.${venue ? ` *${venue}*.` : ''}${f.doi ? ` https://doi.org/${f.doi}` : ''}`.trim();
    })
    .join('\n\n');

  const mla = entries
    .map(({ fields: f }) => {
      const venue = f.journal || f.booktitle || f.publisher || '';
      return `${f.author || 'Anonymous'}. "${f.title || ''}."${venue ? ` *${venue}*,` : ''} ${f.year || 'n.d.'}.`.trim();
    })
    .join('\n\n');

  const chicago = entries
    .map(({ fields: f }) => {
      const venue = f.journal || f.booktitle || f.publisher || '';
      return `${f.author || 'Anonymous'}. "${f.title || ''}."${venue ? ` *${venue}*` : ''} (${f.year || 'n.d.'}).`.trim();
    })
    .join('\n\n');

  return { cslJson: JSON.stringify(csl, null, 2), apa, mla, chicago };
}

/* ==========================================================================
   7. RSS / ATOM XML ↔ JSON FEED 1.1
   ========================================================================== */

export function rssToJsonFeed(xml) {
  const parsed = xmlToJson(xml);
  if (parsed.rss?.channel) {
    const ch = parsed.rss.channel;
    const rawItems = ch.item ? (Array.isArray(ch.item) ? ch.item : [ch.item]) : [];
    return JSON.stringify(
      {
        version: 'https://jsonfeed.org/version/1.1',
        title: ch.title || '',
        home_page_url: ch.link || '',
        description: ch.description || '',
        items: rawItems.map((it, idx) => ({
          id: it.guid?.['#text'] || it.guid || it.link || String(idx + 1),
          url: it.link || '',
          title: it.title || '',
          content_text: it.description || '',
          date_published: it.pubDate ? new Date(it.pubDate).toISOString() : undefined,
        })),
      },
      null,
      2
    );
  }
  if (parsed.feed) {
    const f = parsed.feed;
    const entries = f.entry ? (Array.isArray(f.entry) ? f.entry : [f.entry]) : [];
    return JSON.stringify(
      {
        version: 'https://jsonfeed.org/version/1.1',
        title: f.title || '',
        items: entries.map((e, idx) => ({
          id: e.id || String(idx + 1),
          url: e.link?.['@href'] || '',
          title: e.title || '',
          content_text: e.summary || e.content || '',
          date_published: e.updated || e.published || undefined,
        })),
      },
      null,
      2
    );
  }
  throw new Error('Expected an RSS 2.0 (<rss><channel>...) or Atom (<feed>...) XML document.');
}

export function jsonFeedToRss(jsonStr) {
  const feed = JSON.parse(jsonStr);
  const items = (feed.items || [])
    .map(
      (it) => `    <item>
      <title>${escHtml(it.title || '')}</title>
      <link>${escHtml(it.url || '')}</link>
      <guid>${escHtml(it.id || it.url || '')}</guid>
      <description>${escHtml(it.content_text || it.summary || '')}</description>${it.date_published ? `\n      <pubDate>${new Date(it.date_published).toUTCString()}</pubDate>` : ''}
    </item>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escHtml(feed.title || '')}</title>
    <link>${escHtml(feed.home_page_url || '')}</link>
    <description>${escHtml(feed.description || '')}</description>
${items}
  </channel>
</rss>`;
}
