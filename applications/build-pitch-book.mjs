// Builds a phone page of copyable answers from a markdown book.
// Run from anywhere:
//   node applications/build-pitch-book.mjs                         PITCH-BOOK.md -> pitch-book.html
//   node applications/build-pitch-book.mjs YC-W27.md yc-w27.html   any other book
// A book may open with an HTML comment of `page:` / `hand:` / `hero:` / `lede:` lines for its page.
// Then republish the html to the same artifact URL.
//
// Markdown handled: # part, ## section, ### question, ``` answer cards, | tables |,
// - and 1. lists, **bold**, `code`, bare URLs. Nothing else is needed by the book.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [input = 'PITCH-BOOK.md', output = 'pitch-book.html'] = process.argv.slice(2);
const source = readFileSync(join(here, input), 'utf8').replace(/\r\n/g, '\n');
const head = source.match(/^<!--([\s\S]*?)-->\n?/);
const meta = Object.fromEntries(
  (head ? head[1] : '')
    .split('\n')
    .map((l) => l.match(/^\s*(\w+):\s*(.+)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].trim()]),
);
const md = head ? source.slice(head[0].length) : source;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const inline = (s) =>
  esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(https:\/\/[^\s<)]+[^\s<).,;:])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
    .replace(/\[([^\]\n]{1,60})\]/g, '<mark class="fill">[$1]</mark>');

const KEEP = new Set(['YC', 'W27', 'ID', 'AI', 'FUNDS']);
const tidy = (t) =>
  t
    .split(' ')
    .map((w, i) => {
      if (KEEP.has(w.replace(/[^A-Z0-9]/g, ''))) return w === 'FUNDS' ? 'funds' : w;
      if (w === 'XORICS') return 'Xorics';
      const l = w.toLowerCase();
      return i === 0 ? l.charAt(0).toUpperCase() + l.slice(1) : l;
    })
    .join(' ');

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

// ---- parse into parts > blocks ----
const lines = md.split('\n');
const parts = []; // { id, label, title, blocks: [{ kind:'q'|'s'|'intro', title, html, text }] }
let doc = { title: '', intro: [] };
let part = null;
let block = null;
let buf = [];
let inFence = false;
let fence = [];
let table = [];
let list = null; // { ordered, items }

const flushPara = () => {
  if (!buf.length) return;
  pushHtml(`<p>${inline(buf.join(' '))}</p>`, buf.join(' '));
  buf = [];
};
const flushList = () => {
  if (!list) return;
  const tag = list.ordered ? 'ol' : 'ul';
  pushHtml(`<${tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${tag}>`, list.items.join(' '));
  list = null;
};
const flushTable = () => {
  if (!table.length) return;
  const rows = table.filter((r) => !/^\|\s*-/.test(r)).map((r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  const [head, ...body] = rows;
  const html =
    `<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead>` +
    `<tbody>${body.map((r) => `<tr>${r.map((c, i) => `<${i ? 'td' : 'th'}>${inline(c)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  pushHtml(html, rows.flat().join(' '));
  table = [];
};
const flushAll = () => {
  flushPara();
  flushList();
  flushTable();
};
function pushHtml(html, text) {
  if (!part) {
    doc.intro.push(html);
    return;
  }
  if (!block) {
    block = { kind: 'intro', title: '', html: [], text: '' };
    part.blocks.push(block);
  }
  block.html.push(html);
  block.text += ' ' + text;
}

for (const raw of lines) {
  const line = raw;
  if (inFence) {
    if (line.startsWith('```')) {
      const text = fence.join('\n').trim();
      const body = text
        .split(/\n\n+/)
        .map((p) => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`)
        .join('');
      pushHtml(
        `<figure class="answer"><div class="answer-text">${body}</div><figcaption><span class="count"></span><span class="fills"></span><button type="button" class="copy">Copy</button></figcaption><textarea class="raw" hidden>${esc(text)}</textarea></figure>`,
        text,
      );
      fence = [];
      inFence = false;
    } else fence.push(line);
    continue;
  }
  if (line.startsWith('```')) {
    flushAll();
    inFence = true;
    continue;
  }
  if (/^\|/.test(line)) {
    flushPara();
    flushList();
    table.push(line);
    continue;
  } else if (table.length) flushTable();

  let m;
  if ((m = line.match(/^# (.+)$/))) {
    flushAll();
    const t = m[1].trim();
    const pm = t.match(/^PART (\d+) · (.+)$/);
    if (!pm) {
      doc.title = t;
      continue;
    }
    part = { id: `part${pm[1]}`, label: `Part ${pm[1]}`, title: tidy(pm[2]), blocks: [] };
    parts.push(part);
    block = null;
    continue;
  }
  if ((m = line.match(/^##(#?) (.+)$/))) {
    flushAll();
    if (!part) {
      // a section before Part 1 (how to use, rules): a pseudo-part
      part = { id: 'start', label: 'Start here', title: 'How to use this', blocks: [] };
      parts.push(part);
    }
    block = { kind: m[1] ? 'q' : 's', title: m[2].trim(), html: [], text: '' };
    part.blocks.push(block);
    continue;
  }
  if (/^---\s*$/.test(line)) {
    flushAll();
    continue;
  }
  if ((m = line.match(/^(\d+)\. (.+)$/))) {
    flushPara();
    if (!list || !list.ordered) {
      flushList();
      list = { ordered: true, items: [] };
    }
    list.items.push(m[2]);
    continue;
  }
  if ((m = line.match(/^- (.+)$/))) {
    flushPara();
    if (!list || list.ordered) {
      flushList();
      list = { ordered: false, items: [] };
    }
    list.items.push(m[1]);
    continue;
  }
  if (!line.trim()) {
    flushAll();
    continue;
  }
  flushList();
  buf.push(line.trim());
}
flushAll();

// The "Start here" pseudo-part holds "How to use this" and "The rules" as sections.
const start = parts.find((p) => p.id === 'start');
if (start) start.title = 'Read this first';

const SHORT = {
  start: 'Start', part1: 'Story', part2: 'Describe', part3: 'Problem', part4: 'Insight', part5: 'Product',
  part6: 'Market', part7: 'Competition', part8: 'Money', part9: 'Traction', part10: 'Users',
  part11: 'Founder', part12: 'Funds', part13: 'YC', part14: 'Interview', part15: 'Video',
};

const answers = parts.reduce((n, p) => n + p.blocks.reduce((k, b) => k + b.html.filter((h) => h.startsWith('<figure')).length, 0), 0);
const questions = parts.reduce((n, p) => n + p.blocks.filter((b) => b.kind === 'q').length, 0);

const renderBlock = (b, p) => {
  const id = b.title ? `${p.id}-${slug(b.title)}` : '';
  const head = b.title ? `<h3>${inline(b.title)}</h3>` : '';
  return `<section class="block ${b.kind}"${id ? ` id="${id}"` : ''} data-text="${esc((b.title + ' ' + b.text).toLowerCase())}">${head}${b.html.join('')}</section>`;
};

const html = `<title>${meta.page || 'Xorics Pitch Book'}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800&family=Caveat:wght@700&family=JetBrains+Mono:wght@500;700&display=swap">
<style>
/* Layout: the Notebook, dark. A dotted desk; every answer is a card drawn in one cream line on a hard shadow, ready to copy. */
:root {
  --desk: #13110e;
  --page: #1d1a15;
  --line: #ece2cf;
  --read: #d6cdbd;
  --quiet: #a89f8e;
  --accent: #ff4a1c;
  --font-display: 'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace;
  --font-hand: 'Caveat', 'Segoe Print', cursive;
  color-scheme: dark;
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body {
  margin: 0;
  background: var(--desk);
  background-image: radial-gradient(rgba(236, 226, 207, 0.09) 1px, transparent 1.2px);
  background-size: 24px 24px;
  color: var(--read);
  font: 400 16px/1.6 var(--font-display);
  -webkit-text-size-adjust: 100%;
}
body::before { content: ""; position: fixed; inset: 0 0 auto; height: env(safe-area-inset-top, 0px); z-index: 10; background: var(--desk); }
.wrap { max-width: 760px; margin: 0 auto; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
a { color: var(--line); text-underline-offset: 3px; }
code { font-family: var(--font-mono); font-size: 0.86em; color: var(--line); }
strong { color: var(--line); font-weight: 600; }

/* top bar */
.bar { position: sticky; top: env(safe-area-inset-top, 0px); z-index: 5; background: color-mix(in srgb, var(--desk) 92%, transparent); backdrop-filter: blur(6px); border-bottom: 2px solid rgba(236, 226, 207, 0.14); }
.bar .wrap { display: flex; flex-direction: column; gap: 10px; padding-block: 12px; }
.bar-row { display: flex; align-items: center; gap: 10px; }
.brand { display: flex; align-items: center; gap: 8px; font-weight: 800; color: var(--line); font-size: 18px; letter-spacing: -0.01em; white-space: nowrap; }
.brand svg { width: 28px; height: 28px; flex: none; }
.search { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; border: 2px solid var(--line); border-radius: 10px; padding: 0 10px; height: 42px; background: var(--page); box-shadow: 3px 3px 0 var(--line); }
.search input { flex: 1; min-width: 0; background: transparent; border: 0; outline: 0; color: var(--line); font: 500 15px var(--font-display); }
.search input::placeholder { color: var(--quiet); }
.search:focus-within { box-shadow: 3px 3px 0 var(--accent); }
.hits { font: 500 12px var(--font-mono); color: var(--quiet); white-space: nowrap; }
.chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding-bottom: 2px; }
.chips::-webkit-scrollbar { display: none; }
.chips a { flex: none; font: 700 12px var(--font-mono); letter-spacing: 0.04em; text-transform: uppercase; color: var(--read); text-decoration: none; border: 1.5px solid rgba(236, 226, 207, 0.35); border-radius: 999px; padding: 6px 11px; }
.chips a:hover, .chips a:focus-visible { border-color: var(--line); color: var(--line); outline: none; }

/* hero */
.hero { padding-block: 40px 8px; display: grid; gap: 14px; }
.hand { font-family: var(--font-hand); color: var(--accent); font-size: 26px; line-height: 1; transform: rotate(-2deg); transform-origin: left; }
.hero h1 { margin: 0; color: var(--line); font-weight: 800; font-size: clamp(34px, 7vw, 54px); line-height: 1.02; letter-spacing: -0.03em; text-wrap: balance; }
.hero h1 em { font-style: normal; color: var(--accent); }
.hero p { margin: 0; max-width: 60ch; color: var(--read); font-size: 17px; }
.stats { display: flex; flex-wrap: wrap; gap: 8px 18px; font: 500 12px var(--font-mono); color: var(--quiet); letter-spacing: 0.04em; text-transform: uppercase; }
.stats b { color: var(--line); font-weight: 700; }

/* parts */
.part { padding-block: 34px 8px; display: grid; gap: 18px; scroll-margin-top: 130px; }
.part-head { display: grid; gap: 4px; border-top: 2px solid var(--line); padding-top: 16px; }
.part-label { font: 700 12px var(--font-mono); color: var(--accent); letter-spacing: 0.1em; text-transform: uppercase; }
.part-head h2 { margin: 0; color: var(--line); font-size: clamp(26px, 5vw, 34px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.1; text-wrap: balance; }
.block { display: grid; gap: 12px; scroll-margin-top: 130px; }
.block h3 { margin: 6px 0 0; color: var(--line); font-size: 19px; font-weight: 600; line-height: 1.3; letter-spacing: -0.01em; text-wrap: balance; }
.block.s h3 { font-size: 22px; font-weight: 800; }
.block p { margin: 0; max-width: 66ch; }
.block ul, .block ol { margin: 0; padding-left: 1.3em; display: grid; gap: 6px; max-width: 66ch; }
.block li::marker { color: var(--accent); }

/* answer cards */
.answer { margin: 0; border: 2px solid var(--line); border-radius: 10px; background: var(--page); box-shadow: 4px 4px 0 var(--line); overflow: hidden; }
.answer-text { padding: 16px 16px 12px; color: var(--line); font-size: 16.5px; line-height: 1.62; display: grid; gap: 12px; }
.answer-text p { margin: 0; max-width: none; }
.answer figcaption { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 10px 12px 10px 16px; border-top: 1.5px dashed rgba(236, 226, 207, 0.3); }
.count { font: 500 12px var(--font-mono); color: var(--quiet); font-variant-numeric: tabular-nums; }
.fills { font: 700 11px var(--font-mono); color: var(--accent); letter-spacing: 0.05em; text-transform: uppercase; }
.copy { margin-left: auto; font: 700 13px var(--font-mono); letter-spacing: 0.04em; text-transform: uppercase; color: var(--desk); background: var(--line); border: 2px solid var(--line); border-radius: 8px; padding: 8px 14px; min-height: 40px; cursor: pointer; box-shadow: 3px 3px 0 var(--accent); transition: transform 120ms ease, box-shadow 120ms ease; }
.copy:hover { transform: translate(-1px, -1px); box-shadow: 4px 4px 0 var(--accent); }
.copy:active { transform: translate(3px, 3px); box-shadow: 0 0 0 var(--accent); }
.copy:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.copy.done { background: var(--accent); border-color: var(--accent); color: var(--desk); box-shadow: 3px 3px 0 var(--line); }
mark.fill { background: transparent; color: var(--accent); font-weight: 600; border-bottom: 2px dotted var(--accent); }

/* tables */
.table-wrap { overflow-x: auto; border: 2px solid rgba(236, 226, 207, 0.35); border-radius: 10px; background: var(--page); }
table { border-collapse: collapse; width: 100%; min-width: 560px; font-size: 14px; line-height: 1.45; }
th, td { text-align: left; vertical-align: top; padding: 10px 12px; border-bottom: 1px solid rgba(236, 226, 207, 0.14); }
thead th { font: 700 11px var(--font-mono); letter-spacing: 0.06em; text-transform: uppercase; color: var(--quiet); }
tbody th { color: var(--line); font-weight: 600; }
tbody tr:last-child th, tbody tr:last-child td { border-bottom: 0; }

.empty { padding-block: 40px; color: var(--quiet); font: 500 14px var(--font-mono); }
.foot { padding-block: 48px; color: var(--quiet); font: 500 12px var(--font-mono); letter-spacing: 0.04em; }
@media (prefers-reduced-motion: reduce) { .copy { transition: none; } }
</style>

<header class="bar">
  <div class="wrap">
    <div class="bar-row">
      <span class="brand"><svg viewBox="0 0 28 28" aria-hidden="true"><path d="M8 5 H4 V23 H8" fill="none" stroke="#ece2cf" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 5 H24 V23 H20" fill="none" stroke="#ece2cf" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11" cy="14" r="2.8" fill="#ece2cf"/><circle cx="17" cy="14" r="2.8" fill="#ff4a1c"/></svg>Pitch Book</span>
      <label class="search" for="q"><input id="q" type="search" placeholder="Find a question: moat, ChatGPT, safety..." autocomplete="off"><span class="hits" id="hits"></span></label>
    </div>
    <nav class="chips" aria-label="Parts">${parts.map((p) => `<a href="#${p.id}">${esc((head ? null : SHORT[p.id]) || p.title)}</a>`).join('')}</nav>
  </div>
</header>

<main class="wrap">
  <section class="hero">
    <span class="hand">${meta.hand || "say it, don't read it"}</span>
    <h1>${meta.hero || 'Talk it through till it <em>clicks.</em>'}</h1>
    <p>${meta.lede || 'Every answer for YC, accelerators, incubators, grants and investors, built on one story. Copy an answer, fill every <mark class="fill">[bracket]</mark> with a true number, or delete that sentence.'}</p>
    <div class="stats"><span><b>${questions}</b> questions</span><span><b>${answers}</b> answers</span><span>Updated <b>25 Oct 2026</b></span></div>
  </section>
  ${parts
    .map(
      (p) => `<section class="part" id="${p.id}"><div class="part-head"><span class="part-label">${esc(p.label)}</span><h2>${esc(p.title)}</h2></div>${p.blocks.map((b) => renderBlock(b, p)).join('')}</section>`,
    )
    .join('')}
  <p class="empty" id="empty" hidden>Nothing matches. Try one word: moat, safety, money, users.</p>
  <p class="foot">Xorics · xorics.com · source: applications/PITCH-BOOK.md</p>
</main>

<script>
(() => {
  const words = (t) => (t.trim() ? t.trim().split(/\\s+/).length : 0);
  document.querySelectorAll('figure.answer').forEach((fig) => {
    const raw = fig.querySelector('textarea.raw').value;
    fig.querySelector('.count').textContent = [...raw].length + ' chars · ' + words(raw) + ' words';
    const n = (raw.match(/\\[[^\\]\\n]{1,60}\\]/g) || []).length;
    if (n) fig.querySelector('.fills').textContent = n + ' to fill';
    const btn = fig.querySelector('.copy');
    btn.addEventListener('click', () => {
      const done = () => { btn.textContent = 'Copied'; btn.classList.add('done'); setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('done'); }, 1600); };
      const fallback = () => {
        const range = document.createRange();
        range.selectNodeContents(fig.querySelector('.answer-text'));
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
        btn.textContent = 'Selected';
        setTimeout(() => { btn.textContent = 'Copy'; }, 1600);
      };
      try { navigator.clipboard.writeText(raw).then(done, fallback); } catch { fallback(); }
    });
  });

  const q = document.getElementById('q');
  const hits = document.getElementById('hits');
  const empty = document.getElementById('empty');
  const blocks = [...document.querySelectorAll('.block')];
  const parts = [...document.querySelectorAll('.part')];
  const run = () => {
    const terms = q.value.toLowerCase().split(/\\s+/).filter(Boolean);
    let shown = 0;
    blocks.forEach((b) => {
      const ok = !terms.length || terms.every((t) => b.dataset.text.includes(t));
      b.hidden = !ok;
      if (ok && b.classList.contains('q')) shown++;
    });
    parts.forEach((p) => { p.hidden = terms.length > 0 && !p.querySelector('.block:not([hidden])'); });
    hits.textContent = terms.length ? shown + ' found' : '';
    empty.hidden = !terms.length || parts.some((p) => !p.hidden);
  };
  q.addEventListener('input', run);
})();
</script>
`;

writeFileSync(join(here, output), html);
console.log(`${output}: ${parts.length} parts, ${questions} questions, ${answers} answers, ${Math.round(html.length / 1024)} KB`);
