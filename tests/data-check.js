/* ============================================================================
   Headless dataset integrity check — no browser, no dependencies.

   Run:  node tests/data-check.js
   Exit: 0 if the dataset satisfies every structural invariant, 1 otherwise.

   This covers the *data* claims in README.md §5 and §7 (T2). Behavioural
   claims need the browser suite in tests/index.html, which drives the real UI.
   ========================================================================= */
'use strict';

const path = require('path');
const vm = require('vm');
const fs = require('fs');

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'assets', 'data.js'), 'utf8'),
  sandbox,
  { filename: 'data.js' }
);
const DATA = sandbox.window.CBDF_DATA;

const problems = [];
const fail = (m) => problems.push(m);

/* Deviations that exist in the source data published by COFFITO and are
   reproduced faithfully rather than silently repaired. Inventing a value for
   a normative field would make the replica disagree with the register it
   claims to mirror, so these are reported, not fixed. See README §7.4. */
const KNOWN_UPSTREAM = new Map([
  ['D10:tipo', 'tipo_avaliacao is an empty string in the source register'],
]);
const observedUpstream = [];
const upstream = (key, msg) => {
  if (KNOWN_UPSTREAM.has(key)) observedUpstream.push(`${key} — ${KNOWN_UPSTREAM.get(key)}`);
  else fail(msg);
};

const EXPECT = {
  domains: 4,
  codes: 36,
  prefixes: 'SDMP',
  perDomain: { saude: 10, deficiencia: 10, mobilidade: 9, participacao: 7 },
  blocksPerCode: 4,
};

let codes = 0, statuses = 0, qualifiers = 0, subQualifiers = 0;
const seen = new Set();
const qualifierDigits = new Set();

if (!DATA || !Array.isArray(DATA.domains)) {
  fail('CBDF_DATA.domains is missing or not an array');
} else {
  if (DATA.domains.length !== EXPECT.domains) {
    fail(`expected ${EXPECT.domains} domains, found ${DATA.domains.length}`);
  }
  const prefixes = DATA.domains.map((d) => d.prefix).join('');
  if (prefixes !== EXPECT.prefixes) fail(`domain prefixes are "${prefixes}", expected "${EXPECT.prefixes}"`);

  for (const d of DATA.domains) {
    if (!d.key || !d.label) fail(`domain ${d.prefix} is missing key/label`);
    const want = EXPECT.perDomain[d.key];
    if (want != null && d.entries.length !== want) {
      fail(`domain ${d.key}: expected ${want} codes, found ${d.entries.length}`);
    }

    for (const e of d.entries) {
      codes++;
      const where = `${e.cod}`;

      if (seen.has(e.cod)) fail(`${where}: duplicate code`);
      seen.add(e.cod);

      if (!new RegExp(`^${d.prefix}\\d{2}$`).test(e.cod)) {
        fail(`${where}: code does not match ${d.prefix}NN`);
      }
      if (!e.titulo || e.titulo !== e.titulo.trim()) fail(`${where}: title missing or untrimmed`);
      if (!e.tipo) upstream(`${e.cod}:tipo`, `${where}: tipo_avaliacao missing`);

      if (!Array.isArray(e.status) || e.status.length === 0) {
        fail(`${where}: no status entries`);
      } else {
        const statusCodes = new Set();
        for (const s of e.status) {
          statuses++;
          if (!/^\d{2}$/.test(s.cod)) fail(`${where}: status code "${s.cod}" is not two digits`);
          if (statusCodes.has(s.cod)) fail(`${where}: duplicate status ${s.cod}`);
          statusCodes.add(s.cod);
          if (!s.titulo || s.titulo !== s.titulo.trim()) fail(`${where}/${s.cod}: title missing or untrimmed`);
          if (s.qual) {
            if (!Array.isArray(s.qual) || !s.qual.length) fail(`${where}/${s.cod}: empty status qualifier list`);
            for (const q of s.qual) if (!q.d) fail(`${where}/${s.cod}: status qualifier without description`);
          }
        }
      }

      if (!Array.isArray(e.blocos) || e.blocos.length !== EXPECT.blocksPerCode) {
        fail(`${where}: expected ${EXPECT.blocksPerCode} blocks, found ${e.blocos ? e.blocos.length : 0}`);
        continue;
      }

      e.blocos.forEach((b, i) => {
        const bw = `${where}/B${i + 1}`;
        if (!b.label || b.label !== b.label.trim()) fail(`${bw}: label missing or untrimmed`);
        if (!Array.isArray(b.qual) || b.qual.length === 0) {
          fail(`${bw}: no qualifiers`);
          return;
        }
        const digits = new Set();
        for (const q of b.qual) {
          qualifiers++;
          if (!/^\d$/.test(q.c)) fail(`${bw}: qualifier key "${q.c}" is not a single digit`);
          qualifierDigits.add(q.c);
          if (digits.has(q.c)) fail(`${bw}: duplicate qualifier ${q.c}`);
          digits.add(q.c);
          if (!q.d || q.d !== q.d.trim()) fail(`${bw}/${q.c}: description missing or untrimmed`);
          if (q.sub) {
            if (!Array.isArray(q.sub) || !q.sub.length) fail(`${bw}/${q.c}: empty sub-qualifier list`);
            const subKeys = new Set();
            for (const s of q.sub) {
              subQualifiers++;
              if (!s.d || s.d !== s.d.trim()) fail(`${bw}/${q.c}: sub-qualifier missing or untrimmed`);
              if (subKeys.has(s.c)) fail(`${bw}/${q.c}: duplicate sub-qualifier ${s.c}`);
              subKeys.add(s.c);
            }
          }
        }
      });
    }
  }
}

if (codes !== EXPECT.codes) fail(`expected ${EXPECT.codes} codes in total, found ${codes}`);

// The ICF qualifier scale admits 0-4 plus 8 (unspecified) and 9 (not applicable).
const allowed = new Set(['0', '1', '2', '3', '4', '8', '9']);
for (const dgt of qualifierDigits) {
  if (!allowed.has(dgt)) fail(`qualifier digit "${dgt}" is outside the ICF scale 0-4/8/9`);
}

const theoretical = (() => {
  let n = 0;
  for (const d of DATA.domains) {
    for (const e of d.entries) {
      n += e.status.length * e.blocos.reduce((acc, b) => acc * b.qual.length, 1);
    }
  }
  return n;
})();

console.log('CBDF dataset integrity');
console.log('----------------------');
console.log(`domains ............ ${DATA.domains.length}`);
console.log(`codes .............. ${codes}`);
console.log(`statuses ........... ${statuses}`);
console.log(`qualifiers ......... ${qualifiers}`);
console.log(`sub-qualifiers ..... ${subQualifiers}`);
console.log(`qualifier digits ... ${[...qualifierDigits].sort().join(' ')}`);
console.log(`expressible codes .. ${theoretical.toLocaleString('en-US')}`);
console.log('');

if (observedUpstream.length) {
  console.log(`Known upstream deviations reproduced verbatim (${observedUpstream.length}):`);
  observedUpstream.forEach((p) => console.log('  · ' + p));
  console.log('');
}

if (problems.length) {
  console.error(`FAILED — ${problems.length} problem(s):`);
  problems.slice(0, 40).forEach((p) => console.error('  · ' + p));
  if (problems.length > 40) console.error(`  … and ${problems.length - 40} more`);
  process.exit(1);
}

console.log('PASSED — every structural invariant holds.');
process.exit(0);
