/* Generates docs/code-inventory.md — the paper appendix listing all 36 codes.
   Run: node tools/build-inventory.js                                        */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets', 'data.js'), 'utf8'), sandbox);
const DATA = sandbox.window.CBDF_DATA;

const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|');

let out = [];
out.push('# Appendix A · CBDF code inventory');
out.push('');
out.push('Auto-generated from `assets/data.js` by `tools/build-inventory.js`. Do not edit by hand.');
out.push('');
out.push('Clinical strings are reproduced verbatim in Portuguese, as published by COFFITO.');
out.push('`Ext.` is the number of distinct codes each entry can express: statuses × the product');
out.push('of the four block cardinalities.');
out.push('');

let grand = 0;
const totals = [];

for (const d of DATA.domains) {
  const domainExt = d.entries.reduce(
    (n, e) => n + e.status.length * e.blocos.reduce((a, b) => a * b.qual.length, 1), 0);
  grand += domainExt;
  totals.push({ label: d.label, prefix: d.prefix, codes: d.entries.length, ext: domainExt });

  out.push(`## ${d.label} (\`${d.prefix}\`)`);
  out.push('');
  out.push(`${d.entries.length} codes · ${domainExt.toLocaleString('en-US')} expressible combinations`);
  out.push('');
  out.push('| Code | Title | Assessment | Statuses | Ext. |');
  out.push('|---|---|---|---:|---:|');
  for (const e of d.entries) {
    const ext = e.status.length * e.blocos.reduce((a, b) => a * b.qual.length, 1);
    const tipo = e.tipo ? `\`${esc(e.tipo)}\`` : '_(empty upstream)_';
    out.push(`| \`${e.cod}\` | ${esc(e.titulo)} | ${tipo} | ${e.status.length} | ${ext.toLocaleString('en-US')} |`);
  }
  out.push('');

  out.push('<details><summary>Block axes and qualifier counts</summary>');
  out.push('');
  out.push('| Code | Block 1 | Block 2 | Block 3 | Block 4 |');
  out.push('|---|---|---|---|---|');
  for (const e of d.entries) {
    const cells = e.blocos.map((b) => {
      const subs = b.qual.reduce((n, q) => n + (q.sub ? q.sub.length : 0), 0);
      return `${esc(b.label)} <sub>(${b.qual.length}q${subs ? ` · ${subs}s` : ''})</sub>`;
    });
    out.push(`| \`${e.cod}\` | ${cells.join(' | ')} |`);
  }
  out.push('');
  out.push('</details>');
  out.push('');
}

out.splice(8, 0,
  '## Summary',
  '',
  '| Domain | Prefix | Codes | Expressible |',
  '|---|---|---:|---:|',
  ...totals.map((t) => `| ${t.label} | \`${t.prefix}\` | ${t.codes} | ${t.ext.toLocaleString('en-US')} |`),
  `| **Total** | | **${totals.reduce((n, t) => n + t.codes, 0)}** | **${grand.toLocaleString('en-US')}** |`,
  '');

fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs', 'code-inventory.md'), out.join('\n'), 'utf8');
console.log(`docs/code-inventory.md written — 36 codes, ${grand.toLocaleString('en-US')} expressible combinations`);
