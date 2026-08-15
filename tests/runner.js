/* Test-page runner: boots the application in the hidden frame, waits for it to
   finish initialising, hands it to the suite, and renders the report.

   Kept in its own file rather than inline in tests/index.html so the deployed
   Content-Security-Policy can be `script-src 'self'` with no 'unsafe-inline'
   allowance anywhere on the site. */
(function () {
  'use strict';

  var frame = document.getElementById('app');

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function cell(value, label, colour) {
    var b = document.createElement('b');
    if (colour) b.style.color = colour;
    b.textContent = value;
    var s = document.createElement('span');
    s.textContent = label;
    var d = document.createElement('div');
    d.appendChild(b);
    d.appendChild(s);
    return d;
  }

  function render(groups, ms) {
    var total = 0, passed = 0;
    groups.forEach(function (g) {
      g.checks.forEach(function (c) { total++; if (c.pass) passed++; });
    });
    var failed = total - passed;
    var verdictColour = failed ? 'var(--bad)' : 'var(--ok)';

    var summary = document.getElementById('summary');
    summary.textContent = '';
    summary.appendChild(cell(total, 'checks'));
    summary.appendChild(cell(passed, 'passed', 'var(--ok)'));
    summary.appendChild(cell(failed, 'failed', verdictColour));
    summary.appendChild(cell(ms, 'ms'));
    var verdict = cell(failed ? 'FAIL' : 'ALL PASS', 'verdict', verdictColour);
    verdict.className = 'verdict';
    summary.appendChild(verdict);

    document.getElementById('report').innerHTML = groups.map(function (g) {
      return '<h2>' + esc(g.name) + '</h2><table><tbody>' + g.checks.map(function (c) {
        return '<tr class="' + (c.pass ? 'pass' : 'fail') + '">' +
          '<td class="s">' + (c.pass ? 'PASS' : 'FAIL') + '</td>' +
          '<td>' + esc(c.label) + '</td>' +
          '<td class="d">' + esc(c.detail) + '</td></tr>';
      }).join('') + '</tbody></table>';
    }).join('');

    document.title = (failed ? failed + ' FAILED · ' : 'all pass · ') + 'CBDF verification';
    window.__SUITE_DONE__ = { total: total, passed: passed, failed: failed, ms: ms, groups: groups };
  }

  frame.addEventListener('load', function () {
    var t0 = performance.now();
    var win = frame.contentWindow;
    var boot = setInterval(function () {
      if (!win.__cbdf) return;                 // wait for the app to finish booting
      clearInterval(boot);
      Promise.resolve()
        .then(function () { return window.CBDF_SUITE.run(win); })
        .catch(function (e) {
          window.CBDF_SUITE.results().push({
            name: 'Suite crashed',
            checks: [{ label: 'unhandled error', pass: false, detail: e && e.message }]
          });
        })
        .then(function () {
          render(window.CBDF_SUITE.results(), Math.round(performance.now() - t0));
        });
    }, 40);
  });
})();
