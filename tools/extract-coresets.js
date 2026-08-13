/* ============================================================================
   Extracts the ICF Core Set catalogue from the ICF Research Branch's public
   form generator and writes assets/coresets.js.

   Run: node tools/extract-coresets.js

   Captures the Spanish and English editions (the source offers es/en/de/fr;
   there is no Portuguese edition). Core Set *composition* must be identical
   across editions -- only the wording differs -- so the two captures
   cross-validate each other; a mismatch aborts the run.

   ~182 sequential requests with a delay. Intended to be run rarely, only to
   refresh the capture, never as part of a build.
   ========================================================================= */
'use strict';

const fs = require('fs');
const path = require('path');

const ORIGIN = 'https://icf-core-sets.org';
const LANGS = ['es', 'en'];
const PRIMARY = 'es';
const DELAY_MS = 150;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const decode = (s) =>
  s.replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

/** All <select …>…</select> blocks, with their raw opening tag. */
function selects(html) {
  const out = [];
  const re = /<select\b([^>]*)>([\s\S]*?)<\/select>/gi;
  let m;
  while ((m = re.exec(html))) out.push({ attrs: m[1], body: m[2] });
  return out;
}

function options(body) {
  const out = [];
  const re = /<option\b[^>]*value=['"]([^'"]*)['"][^>]*>([\s\S]*?)<\/option>/gi;
  let m;
  while ((m = re.exec(body))) out.push({ value: m[1], text: decode(m[2].replace(/<[^>]*>/g, '')) });
  return out;
}

const nameOf = (attrs) => {
  const m = attrs.match(/name=['"]([^'"]*)['"]/i);
  return m ? m[1] : null;
};

/* A row is a leaf code (b110, b1100, s7300), an ICF chapter (d7), or a block
   range (d810-d839). The range form is why a naive /^[a-z]\d+/ parser
   silently loses six Core Sets -- see README §4.5. */
const ROW = /^([a-z]\d+(?:-[a-z]\d+)?)\s+(.*)$/i;

function parseRow(text) {
  const m = text.match(ROW);
  if (!m) throw new Error(`unparsable category row: "${text}"`);
  const code = m[1];
  let title = m[2].trim();
  const generic = /\s*\(G\)$/.test(title);
  if (generic) title = title.replace(/\s*\(G\)$/, '').trim();
  // block rows repeat their range in parentheses; drop only that exact echo
  if (title.endsWith(`(${code})`)) title = title.slice(0, -(code.length + 3)).trim();
  if (!title) throw new Error(`empty title for ${code}`);
  return { code, title, generic };
}

const kindOf = (code) => {
  if (code.includes('-')) return 'block';
  const d = code.slice(1).length;
  return d === 1 ? 'chapter' : d === 3 ? 'category' : 'subcategory';
};

/* The origin intermittently drops connections and returns 500s under
   sequential load. Every request -- GET and POST alike -- goes through this
   so a ~180-request capture is not abandoned near the end. */
async function request(url, init, label) {
  let lastErr;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch(url, init);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      lastErr = e;
      if (attempt < 5) {
        const wait = attempt * 2500;
        console.log(`    retry ${attempt}/4 — ${label} (${e.message}), waiting ${wait}ms`);
        await sleep(wait);
      }
    }
  }
  throw new Error(`${label} → ${lastErr.message} after 5 attempts`);
}

const get = (url, label) => request(url, {}, label);

function post(url, params, label = '') {
  const body = new URLSearchParams();
  for (const [k, v] of params) body.append(k, v);
  return request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  }, label);
}

/** Captures one language edition in full. */
async function capture(lang) {
  const page1 = `${ORIGIN}/${lang}/page1.php`;
  const page2 = `${ORIGIN}/${lang}/page2.php`;

  const p1 = await get(page1, `${lang} page1`);
  const csSel = selects(p1).find((s) => nameOf(s.attrs) === 'cs_selection[]');
  if (!csSel) throw new Error(`${lang}: cs_selection[] not found`);
  const rows = options(csSel.body);

  /* Classifying headings by wording is a trap. In Spanish three real Core
     Sets begin with "Conjunto" while one real heading begins with "Otros",
     so any text rule tuned to one is wrong for the other -- and the wording
     differs per language anyway.

     The reliable signal is structural and language-independent: every
     heading is immediately preceded by an empty spacer <option>. Core Sets
     never are. */
  const index = [];
  const headers = [];
  let group = 'General';
  let afterSpacer = false;

  for (const r of rows) {
    if (!r.text) { afterSpacer = true; continue; }
    if (afterSpacer) { group = r.text; headers.push(r.text); afterSpacer = false; continue; }
    index.push({ id: r.value, label: r.text, group });
  }

  const groupCount = new Set(index.map((i) => i.group)).size;
  console.log(`  [${lang}] ${rows.length} rows → ${index.length} Core Sets, ${headers.length} headings, ${groupCount} groups`);
  if (index.length !== 90) throw new Error(`${lang}: expected 90 Core Sets, classified ${index.length}`);
  if (headers.length !== 5) throw new Error(`${lang}: expected 5 headings, classified ${headers.length}`);
  if (groupCount !== 6) throw new Error(`${lang}: expected 6 groups, got ${groupCount}`);

  // master ICF catalogue, from any page 2 response
  const firstHtml = await post(page2, [['cs_selection[]', index[0].id]], `${lang} master`);
  const masterSel = selects(firstHtml).find((s) => nameOf(s.attrs) === 'cat_selection[]');
  if (!masterSel) throw new Error(`${lang}: cat_selection[] not found`);
  const titles = new Map();
  for (const o of options(masterSel.body)) {
    const { code, title } = parseRow(o.text);
    titles.set(code, title);
  }
  console.log(`  [${lang}] ${titles.size} ICF categories in the master catalogue`);

  const sets = [];
  const generic = new Set();
  const conflicts = [];

  for (let i = 0; i < index.length; i++) {
    const meta = index[i];
    const html = await post(page2, [['cs_selection[]', meta.id]], `${lang} set ${meta.id}`);
    const listSel = selects(html).find((s) => nameOf(s.attrs) === null);
    if (!listSel) throw new Error(`${lang}/${meta.id}: category list not found`);

    const codes = [];
    const seen = new Set();
    for (const o of options(listSel.body)) {
      const { code, title, generic: g } = parseRow(o.text);
      if (seen.has(code)) throw new Error(`${lang}/${meta.id}: duplicate ${code}`);
      seen.add(code);
      if (g) generic.add(code);
      const prev = titles.get(code);
      if (prev === undefined) titles.set(code, title);
      else if (prev !== title) conflicts.push(`${lang} ${code}: "${prev}" ≠ "${title}"`);
      codes.push(code);
    }
    if (!codes.length) throw new Error(`${lang}/${meta.id}: empty Core Set`);
    sets.push({ id: meta.id, label: meta.label, group: meta.group, codes });

    if ((i + 1) % 30 === 0 || i === index.length - 1) console.log(`  [${lang}] ${i + 1}/${index.length}`);
    await sleep(DELAY_MS);
  }

  if (conflicts.length) {
    throw new Error(`${lang}: ${conflicts.length} title conflict(s), first: ${conflicts[0]}`);
  }
  return { lang, sets, titles, generic: [...generic].sort() };
}

(async () => {
  const caps = {};
  for (const lang of LANGS) {
    console.log(`Capturing "${lang}" edition…`);
    caps[lang] = await capture(lang);
  }

  /* Cross-edition validation. The Core Sets are the same research artefacts
     regardless of the language they are rendered in, so identical ids must
     carry identical code lists. Divergence would mean the capture is wrong
     (or the editions are out of sync) and must not be published silently. */
  const base = caps[PRIMARY];
  for (const lang of LANGS) {
    if (lang === PRIMARY) continue;
    const other = caps[lang];
    if (other.sets.length !== base.sets.length) {
      throw new Error(`${lang} has ${other.sets.length} sets, ${PRIMARY} has ${base.sets.length}`);
    }
    for (let i = 0; i < base.sets.length; i++) {
      const a = base.sets[i], b = other.sets[i];
      if (a.id !== b.id) throw new Error(`set order differs at ${i}: ${PRIMARY}=${a.id} ${lang}=${b.id}`);
      if (a.codes.join(' ') !== b.codes.join(' ')) {
        throw new Error(`composition differs for set ${a.id} ("${a.label}" / "${b.label}")`);
      }
    }
    if (other.generic.join(' ') !== base.generic.join(' ')) {
      throw new Error(`"(G)" markers differ between ${PRIMARY} and ${lang}`);
    }
    console.log(`Cross-check ${PRIMARY} ↔ ${lang}: all 90 compositions identical ✓`);
  }

  const GENERIC_7 = ['b130', 'b152', 'b280', 'd230', 'd450', 'd455', 'd850'];
  const g7 = base.sets.find((s) => /Generic-7/i.test(s.label));
  if (!g7) throw new Error('Generic-7 Core Set not found');
  if (g7.codes.slice().sort().join(' ') !== GENERIC_7.join(' ')) {
    throw new Error(`Generic-7 membership changed: ${g7.codes.join(' ')}`);
  }
  if (base.generic.join(' ') !== GENERIC_7.join(' ')) {
    throw new Error(`"(G)" markers disagree with Generic-7: ${base.generic.join(' ')}`);
  }
  console.log('Cross-check "(G)" markers ↔ Generic-7 membership: identical ✓');

  /* The editions do not carry identical master catalogues: the English one
     lists block-range rows (e.g. b110-b139) that the Spanish one omits. That
     is an upstream difference, not a capture error, so codes present in only
     one edition are kept with the titles that exist rather than dropped.

     What must hold is narrower and is asserted below: every code actually
     referenced by a Core Set has to be titled in every edition, because
     those are the ones the form renders. */
  const allCodes = new Set();
  LANGS.forEach((l) => caps[l].titles.forEach((_, code) => allCodes.add(code)));

  const usedByASet = new Set();
  base.sets.forEach((s) => s.codes.forEach((c) => usedByASet.add(c)));

  const untitled = [];
  const categories = [...allCodes].sort().map((code) => {
    const t = {};
    LANGS.forEach((l) => { const v = caps[l].titles.get(code); if (v) t[l] = v; });
    if (!Object.keys(t).length) throw new Error(`${code} has no title in any edition`);
    if (usedByASet.has(code)) {
      const missing = LANGS.filter((l) => !t[l]);
      if (missing.length) untitled.push(`${code} (missing: ${missing.join(', ')})`);
    }
    return { code, kind: kindOf(code), t };
  });

  if (untitled.length) {
    throw new Error(`${untitled.length} Core Set categories lack a title in some edition: ${untitled.slice(0, 5).join('; ')}`);
  }

  const perLang = LANGS.map((l) => `${l}=${caps[l].titles.size}`).join(' ');
  const onlyIn = {};
  LANGS.forEach((l) => {
    onlyIn[l] = [...allCodes].filter((c) => caps[l].titles.has(c) && LANGS.some((o) => o !== l && !caps[o].titles.has(c)));
  });
  console.log(`Catalogue sizes per edition: ${perLang} → merged ${categories.length}`);
  LANGS.forEach((l) => {
    if (onlyIn[l].length) console.log(`  present only in ${l} (${onlyIn[l].length}): ${onlyIn[l].slice(0, 6).join(' ')}${onlyIn[l].length > 6 ? ' …' : ''}`);
  });
  console.log(`All ${usedByASet.size} Core Set categories are titled in every edition ✓`);

  const sets = base.sets.map((s, i) => {
    const l = {}, g = {};
    LANGS.forEach((lang) => { l[lang] = caps[lang].sets[i].label; g[lang] = caps[lang].sets[i].group; });
    return { id: s.id, l, g, codes: s.codes };
  });

  const payload = {
    meta: {
      source: `${ORIGIN}/${PRIMARY}/page1.php`,
      publisher: 'ICF Research Branch',
      languages: LANGS,
      fallback: PRIMARY,
      extracted: new Date().toISOString().slice(0, 10),
      sets: sets.length,
      categories: categories.length,
    },
    generic: base.generic,
    categories,
    sets,
  };

  const kinds = categories.reduce((a, c) => { a[c.kind] = (a[c.kind] || 0) + 1; return a; }, {});
  const rowsTotal = sets.reduce((n, s) => n + s.codes.length, 0);

  const banner = `/* ICF Core Sets — documentation form catalogue.
   Source: ${ORIGIN}/{${LANGS.join(',')}}/page1.php (ICF Research Branch), captured ${payload.meta.extracted}.
   ICF category codes, titles and Core Set compositions are the intellectual
   property of the WHO and the ICF Research Branch; see README §13.
   ${sets.length} Core Sets · ${categories.length} categories · ${rowsTotal} membership rows.
   Generated by tools/extract-coresets.js — do not edit by hand. */
`;

  fs.mkdirSync(path.join(__dirname, '..', 'assets'), { recursive: true });
  fs.writeFileSync(
    path.join(__dirname, '..', 'assets', 'coresets.js'),
    banner + 'window.ICF_CORESETS = ' + JSON.stringify(payload) + ';\n',
    'utf8'
  );

  const bytes = fs.statSync(path.join(__dirname, '..', 'assets', 'coresets.js')).size;
  console.log('\nassets/coresets.js written');
  console.log(`  languages ......... ${LANGS.join(', ')}`);
  console.log(`  Core Sets ......... ${sets.length}`);
  console.log(`  categories ........ ${categories.length}  (${Object.entries(kinds).map(([k, v]) => `${v} ${k}`).join(', ')})`);
  console.log(`  membership rows ... ${rowsTotal}`);
  console.log(`  Generic Set ....... ${payload.generic.join(' ')}`);
  console.log(`  size range ........ ${Math.min(...sets.map((s) => s.codes.length))}–${Math.max(...sets.map((s) => s.codes.length))} categories`);
  console.log(`  file size ......... ${(bytes / 1024).toFixed(1)} kB`);
})().catch((e) => {
  console.error('\nEXTRACTION FAILED:', e.message);
  process.exit(1);
});
