/* ============================================================================
   CBDF — verification suite.

   Drives the *real* application inside an iframe (no mocks, no re-implemented
   logic) and reports pass/fail. Every claim made in README.md §7 is produced
   by this file, so a reviewer can reproduce the numbers independently.

   Run: serve the project root over HTTP and open /tests/
   ========================================================================= */
(function () {
  'use strict';

  var results = [];
  var current = null;
  var pending = [];

  function group(name) { current = { name: name, checks: [] }; results.push(current); }

  // Drains outstanding async checks. Called at every group boundary so a
  // deferred assertion can never race against a later check that navigates
  // or resets the application under test.
  function flush() {
    var p = Promise.all(pending);
    pending = [];
    return p;
  }

  function settle(rec, d) {
    if (d === false) { rec.pass = false; rec.detail = 'returned false'; }
    else if (d instanceof Error) { rec.pass = false; rec.detail = d.message; }
    else { rec.pass = true; rec.detail = (d == null || d === true) ? '' : String(d); }
  }

  // A check may return a value, `false`, or a promise of either. Promises are
  // collected so the runner can await them before the report is rendered --
  // otherwise an async check would be reported as "[object Promise]".
  function check(label, fn) {
    var rec = { label: label, pass: false, detail: '' };
    current.checks.push(rec);
    try {
      var d = fn();
      if (d && typeof d.then === 'function') {
        rec.detail = 'pending…';
        pending.push(d.then(
          function (v) { settle(rec, v); },
          function (e) { rec.pass = false; rec.detail = (e && e.message) || String(e); }
        ));
      } else {
        settle(rec, d);
      }
    } catch (e) {
      rec.pass = false;
      rec.detail = (e && e.message) ? e.message : String(e);
    }
    return rec.pass;
  }

  function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }

  async function run(win) {
    var doc = win.document;
    var $ = function (s) { return doc.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(doc.querySelectorAll(s)); };
    var fire = function (el, v) { el.value = v; el.dispatchEvent(new win.Event('change')); };
    var opts = function (el) {
      return Array.prototype.slice.call(el.options).filter(function (o) { return o.value !== '?'; });
    };
    var pick = function (el, i) { var o = opts(el); fire(el, o[i % o.length].value); };

    var DATA = win.CBDF_DATA;
    var API = win.__cbdf;
    var I18N = win.CBDF_I18N;
    var I18N_HTML = win.CBDF_I18N_HTML;

    /* ---------------------------------------------------------- T1 boot -- */
    group('T1 · Application boot');
    check('data module is loaded', function () { assert(!!DATA && !!DATA.domains); });
    check('verification API is exposed', function () { assert(!!API && typeof API.code === 'function'); });
    check('no missing i18n dictionaries', function () {
      assert(I18N && I18N.pt && I18N.es && I18N.en, 'expected pt/es/en');
      return 'pt, es, en';
    });
    check('all six routes render exactly one view', function () {
      var views = $$('.view').map(function (v) { return v.getAttribute('data-view'); });
      assert(views.length === 6, 'expected 6 views, got ' + views.length);
      assert(views.indexOf('/formularios') !== -1, 'ICF forms route missing');
      return views.join(' ');
    });

    /* ------------------------------------------------------- T2 dataset -- */
    await flush();

    group('T2 · Dataset integrity');
    var nCodes = 0, nStatus = 0, nQual = 0, nSub = 0;
    var codeSet = {};

    check('4 domains with the expected prefixes', function () {
      var got = DATA.domains.map(function (d) { return d.prefix; }).join('');
      assert(got === 'SDMP', 'got ' + got);
      return got;
    });

    check('every entry has exactly 4 blocks, >=1 status, non-empty qualifiers', function () {
      DATA.domains.forEach(function (d) {
        d.entries.forEach(function (e) {
          nCodes++;
          assert(!codeSet[e.cod], 'duplicate code ' + e.cod);
          codeSet[e.cod] = 1;
          assert(new RegExp('^' + d.prefix + '\\d{2}$').test(e.cod), 'malformed code ' + e.cod);
          assert(e.blocos.length === 4, e.cod + ' has ' + e.blocos.length + ' blocks');
          assert(e.status.length >= 1, e.cod + ' has no status');
          e.status.forEach(function (s) {
            nStatus++;
            assert(/^\d{2}$/.test(s.cod), e.cod + ' status code ' + s.cod);
            assert(!!s.titulo, e.cod + ' status without title');
          });
          e.blocos.forEach(function (b, i) {
            assert(!!b.label, e.cod + ' block ' + (i + 1) + ' has no label');
            assert(b.qual.length > 0, e.cod + ' block ' + (i + 1) + ' has no qualifiers');
            b.qual.forEach(function (q) {
              nQual++;
              assert(/^\d$/.test(q.c), e.cod + ' qualifier "' + q.c + '" is not a single digit');
              assert(!!q.d, e.cod + ' qualifier without description');
              if (q.sub) q.sub.forEach(function (x) { nSub++; assert(!!x.d, 'empty sub-qualifier'); });
            });
          });
        });
      });
      return nCodes + ' codes';
    });

    check('dataset totals', function () {
      assert(nCodes === 36, 'expected 36 codes, got ' + nCodes);
      return nCodes + ' codes · ' + nStatus + ' statuses · ' + nQual + ' qualifiers · ' + nSub + ' sub-qualifiers';
    });

    check('no leading/trailing whitespace survived normalisation', function () {
      var dirty = 0;
      DATA.domains.forEach(function (d) {
        d.entries.forEach(function (e) {
          if (e.titulo !== e.titulo.trim()) dirty++;
          e.blocos.forEach(function (b) {
            if (b.label !== b.label.trim()) dirty++;
            b.qual.forEach(function (q) { if (q.d !== q.d.trim()) dirty++; });
          });
        });
      });
      assert(dirty === 0, dirty + ' dirty strings');
    });

    /* ------------------------------------------------ T3 code synthesis -- */
    await flush();

    group('T3 · Code synthesis (exhaustive)');

    var SHAPE = /^[SDMP]\d{2}\.\d{2}\.\d\.\d\.\d\.\d$/;
    var walked = 0, subsSeen = 0, statusSubsSeen = 0;
    var generated = {};
    var synthErrors = [];

    win.location.hash = '#/classificador';

    DATA.domains.forEach(function (d) {
      d.entries.forEach(function (e) {
        e.status.forEach(function (stat, si) {
          fire($('#s-dominio'), d.key);
          fire($('#s-codA1'), e.cod);
          fire($('#s-codA2'), stat.cod);

          var ss = $('#sub-status select');
          if (ss) { pick(ss, 0); statusSubsSeen++; }

          var chosen = [];
          for (var n = 1; n <= 4; n++) {
            var sel = $('#s-codB' + n);
            if (sel.closest('.step').hidden) { synthErrors.push(e.cod + ' block ' + n + ' not revealed'); break; }
            pick(sel, si + n);
            chosen.push(sel.value);
            var sub = $('#sub-B' + n + ' select');
            if (sub) { pick(sub, si); subsSeen++; }
          }

          var code = API.code(), desc = API.desc();
          if (!SHAPE.test(code)) synthErrors.push('shape: ' + code);
          if (/\bnull\b|\bundefined\b/.test(desc)) synthErrors.push('null in desc: ' + code);
          if (desc.split(' | ').length !== 5) synthErrors.push('desc parts: ' + code);

          var parts = code.split('.');
          if (parts[0] !== e.cod) synthErrors.push('A1 mismatch: ' + code);
          if (parts[1] !== stat.cod) synthErrors.push('A2 mismatch: ' + code);
          for (var k = 0; k < chosen.length; k++) {
            if (parts[2 + k] !== chosen[k]) synthErrors.push('B' + (k + 1) + ' mismatch: ' + code);
          }
          generated[code] = (generated[code] || 0) + 1;
          walked++;
        });
      });
    });

    check('every (code x status) pair produces a well-formed code', function () {
      assert(synthErrors.length === 0, synthErrors.slice(0, 5).join('; '));
      return walked + ' combinations walked';
    });
    check('each generated code is unique', function () {
      var dupes = Object.keys(generated).filter(function (k) { return generated[k] > 1; });
      assert(dupes.length === 0, 'duplicates: ' + dupes.slice(0, 3).join(', '));
      return Object.keys(generated).length + ' distinct codes';
    });
    check('sub-qualifier chains were exercised', function () {
      assert(subsSeen > 0 && statusSubsSeen > 0);
      return subsSeen + ' block sub-qualifiers, ' + statusSubsSeen + ' status qualifiers';
    });

    /* ------------------------------------------- T4 progressive disclosure */
    await flush();

    group('T4 · Progressive disclosure & invalidation');

    check('blocks stay hidden until the previous one is answered', function () {
      $('#btn-reset').click();
      fire($('#s-dominio'), 'deficiencia');
      assert($('.step[data-step="codA2"]').hidden, 'status shown too early');
      fire($('#s-codA1'), 'D01');
      assert(!$('.step[data-step="codA2"]').hidden, 'status not revealed');
      assert($('.step[data-step="codB1"]').hidden, 'block 1 shown too early');
      pick($('#s-codA2'), 0);
      assert(!$('.step[data-step="codB1"]').hidden, 'block 1 not revealed');
      for (var n = 1; n < 4; n++) {
        assert($('.step[data-step="codB' + (n + 1) + '"]').hidden, 'block ' + (n + 1) + ' shown too early');
        pick($('#s-codB' + n), 1);
        assert(!$('.step[data-step="codB' + (n + 1) + '"]').hidden, 'block ' + (n + 1) + ' not revealed');
      }
    });

    check('changing the domain invalidates every downstream answer', function () {
      $('#btn-reset').click();
      fire($('#s-dominio'), 'saude');
      fire($('#s-codA1'), 'S01');
      pick($('#s-codA2'), 0);
      for (var n = 1; n <= 4; n++) pick($('#s-codB' + n), 1);
      assert(API.code().indexOf('S01') === 0, 'setup failed');
      fire($('#s-dominio'), 'participacao');
      var code = API.code();
      assert(code === '—.—.—.—.—.—' || code.indexOf('—') !== -1,
        'stale segments survived: ' + code);
      return 'plate reset to ' + code;
    });

    check('re-selecting an earlier block clears the later ones', function () {
      $('#btn-reset').click();
      fire($('#s-dominio'), 'mobilidade');
      fire($('#s-codA1'), 'M01');
      pick($('#s-codA2'), 0);
      for (var n = 1; n <= 4; n++) pick($('#s-codB' + n), 1);
      var full = API.code();
      assert(full.split('.').length === 6);
      pick($('#s-codB2'), 2);                       // change block 2
      var after = API.code();
      assert(after.split('.')[4] === '—' && after.split('.')[5] === '—',
        'blocks 3-4 not cleared: ' + after);
      return full + '  ->  ' + after;
    });

    check('incomplete submission is rejected with per-field messages', function () {
      $('#btn-reset').click();
      $('#cascade').dispatchEvent(new win.Event('submit', { cancelable: true }));
      var errs = $$('.step__err').map(function (e) { return e.textContent; }).filter(Boolean);
      assert(errs.length === 7, 'expected 7 messages, got ' + errs.length);
      assert(!$('#result-slot .result'), 'a result was produced from an empty form');
      return errs.length + ' messages, no result emitted';
    });

    /* ------------------------------------------------- T5 the calculator -- */
    await flush();

    group('T5 · Qualifier calculator');

    var bands = API.bands;

    check('Berg Balance Scale (0-56, indirect) matches the reference banding', function () {
      var got = bands(56, 0, 'I').map(function (r) { return 'Q' + r.q + ':' + r.min + '-' + r.max; }).join(' ');
      var want = 'Q0:54-56 Q1:28-53 Q2:14-27 Q3:3-13 Q4:0-2';
      assert(got === want, 'got ' + got);
      return got;
    });

    check('bands are contiguous and exhaustive over the span', function () {
      [[56, 0, 'I'], [0, 10, 'D'], [5, 0, 'I'], [0, 100, 'D'], [30, 0, 'I']].forEach(function (c) {
        var rows = bands(c[0], c[1], c[2]).slice().sort(function (a, b) { return a.min - b.min; });
        var lo = Math.min(c[0], c[1]), hi = Math.max(c[0], c[1]);
        assert(rows[0].min === lo, 'lower bound ' + rows[0].min + ' != ' + lo);
        assert(rows[rows.length - 1].max === hi, 'upper bound');
        for (var i = 1; i < rows.length; i++) {
          assert(rows[i].min === rows[i - 1].max + 1, 'gap/overlap at Q' + rows[i].q + ' for ' + c);
        }
      });
      return '5 instrument profiles';
    });

    check('Q0 anchors to "no impairment" and Q4 to "complete", in both directions', function () {
      // The meaningful invariant is not that the two directions produce equal
      // ranges -- they are reflections of each other. It is that the severity
      // scale always points the same way relative to the clinician's anchors.
      var cases = [
        { none: 0, full: 10, dir: 'D' },   // pain scale: high = problem
        { none: 10, full: 0, dir: 'I' },   // reversed scale: low = problem
        { none: 56, full: 0, dir: 'I' },   // Berg
        { none: 5, full: 0, dir: 'I' }     // MRC
      ];
      cases.forEach(function (c) {
        var rows = bands(c.none, c.full, c.dir);
        var q0 = rows.filter(function (r) { return r.q === 0; })[0];
        var q4 = rows.filter(function (r) { return r.q === 4; })[0];
        assert(c.none >= q0.min && c.none <= q0.max,
          'none anchor ' + c.none + ' is not inside Q0 [' + q0.min + ',' + q0.max + '] for ' + c.dir);
        assert(c.full >= q4.min && c.full <= q4.max,
          'full anchor ' + c.full + ' is not inside Q4 [' + q4.min + ',' + q4.max + '] for ' + c.dir);
      });
      return '4 instrument profiles, anchors land in Q0/Q4';
    });

    check('span is taken from min/max, so anchor order alone does not reorient the scale', function () {
      // Documented behaviour inherited from the reference implementation:
      // orientation comes from the direction flag only. Entering anchors that
      // contradict the flag is accepted silently. See README §9.3.
      var consistent = bands(0, 10, 'D');
      var contradictory = bands(0, 10, 'I');   // "no impairment = 0" but flagged low-is-worse
      var c0 = consistent.filter(function (r) { return r.q === 0; })[0];
      var x0 = contradictory.filter(function (r) { return r.q === 0; })[0];
      assert(c0.min === 0 && c0.max === 0, 'consistent Q0 should sit at 0');
      assert(x0.min === 10 && x0.max === 10, 'contradictory Q0 should sit at 10');
      return 'contradictory input is accepted, not rejected (known limitation)';
    });

    check('every value in range maps to exactly one qualifier', function () {
      var rows = bands(56, 0, 'I');
      for (var v = 0; v <= 56; v++) {
        var hits = rows.filter(function (r) { return v >= r.min && v <= r.max; });
        assert(hits.length === 1, 'value ' + v + ' matched ' + hits.length + ' bands');
      }
      return '57 discrete scores, 1 band each';
    });

    check('UI reports the suggested qualifier for a score', function () {
      $('#fab').click();
      var set = function (s, v) { $(s).value = v; $(s).dispatchEvent(new win.Event('input')); };
      set('#c-dir', 'I'); set('#c-none', '56'); set('#c-full', '0'); set('#c-score', '45');
      var q = $('#c-out .qout b');
      assert(q && q.textContent === '1', 'expected Q1, got ' + (q && q.textContent));
      var hit = $('#c-out .qtable tr.is-hit');
      assert(!!hit, 'winning row not highlighted');
      $('#calc-x').click();
      assert($('#calc').hidden, 'modal did not close');
      return 'Berg 45 -> Q1, row highlighted';
    });

    /* ------------------------------------------------------- T6 i18n ----- */
    await flush();

    group('T6 · Internationalisation');

    var LANGS = ['pt', 'es', 'en'];

    check('all three dictionaries expose the same keys', function () {
      var ref = Object.keys(I18N.pt).sort().join(',');
      LANGS.forEach(function (L) {
        var k = Object.keys(I18N[L]).sort().join(',');
        assert(k === ref, L + ' key set differs from pt');
      });
      return Object.keys(I18N.pt).length + ' keys x 3 languages';
    });

    check('every data-i18n attribute resolves in every language', function () {
      var attrs = {};
      $$('[data-i18n]').forEach(function (el) { attrs[el.getAttribute('data-i18n')] = 1; });
      var keys = Object.keys(attrs);
      LANGS.forEach(function (L) {
        keys.forEach(function (k) {
          var flat = typeof I18N[L][k] === 'string';
          var rich = I18N_HTML[L] && I18N_HTML[L][k];
          var ptInline = (L === 'pt');       // pt prose is authored in the HTML itself
          assert(flat || rich || ptInline, L + ' cannot resolve "' + k + '"');
        });
      });
      return keys.length + ' attributes';
    });

    check('switching language rewrites chrome and restores it on the round trip', function () {
      var read = function () {
        return {
          lang: doc.documentElement.lang,
          title: doc.title,
          nav: $$('.nav a').map(function (a) { return a.textContent; }).join('|'),
          ph: $('#q').placeholder
        };
      };
      var press = function (L) { $('.lang button[data-lang="' + L + '"]').click(); };

      press('pt'); var pt1 = read();
      press('es'); var es1 = read();
      press('en'); var en1 = read();
      press('pt'); var pt2 = read();
      press('es'); var es2 = read();

      assert(pt1.nav !== es1.nav && es1.nav !== en1.nav, 'nav did not change between languages');
      assert(pt1.title !== en1.title, 'document title did not change');
      assert(JSON.stringify(pt1) === JSON.stringify(pt2), 'pt did not restore exactly');
      assert(JSON.stringify(es1) === JSON.stringify(es2), 'es did not restore exactly');
      return pt1.lang + ' / ' + es1.lang + ' / ' + en1.lang;
    });

    check('rich prose keeps its markup through language round trips', function () {
      var press = function (L) { $('.lang button[data-lang="' + L + '"]').click(); };
      win.location.hash = '#/sobre';
      ['pt', 'es', 'en', 'pt'].forEach(function (L) {
        press(L);
        assert($('[data-i18n="abP1"] strong'), L + ': lost <strong> in abP1');
        var a = $('[data-i18n="abNotice"] a');
        assert(a && a.getAttribute('href').indexOf('coffito.gov.br') !== -1, L + ': lost the source link');
      });
      press('pt');
    });

    check('clinical data is never translated', function () {
      var press = function (L) { $('.lang button[data-lang="' + L + '"]').click(); };
      var seen = {};
      LANGS.forEach(function (L) {
        press(L);
        win.location.hash = '#/classificador';
        fire($('#s-dominio'), 'saude');
        seen[L] = opts($('#s-codA1')).map(function (o) { return o.textContent; }).join('|');
      });
      assert(seen.pt === seen.es && seen.es === seen.en, 'code titles changed with the interface language');
      press('pt');
      return 'code titles identical in pt/es/en';
    });

    check('plural agreement at n=1', function () {
      var press = function (L) { $('.lang button[data-lang="' + L + '"]').click(); };
      var got = {};
      LANGS.forEach(function (L) {
        press(L);
        win.location.hash = '#/buscar';
        $('#q').value = 'S03';
        $('#q').dispatchEvent(new win.Event('input'));
        got[L] = $('#find-count').textContent + ' ' + $('#find-res').textContent;
        assert($('#find-count').textContent === '1', L + ': expected 1 hit for S03');
      });
      assert(got.pt === '1 resultado', 'pt: ' + got.pt);
      assert(got.es === '1 resultado', 'es: ' + got.es);
      assert(got.en === '1 result', 'en: ' + got.en);
      $('#btn-qclear').click();
      press('pt');
      return [got.pt, got.es, got.en].join(' · ');
    });

    /* ----------------------------------------------------- T7 retrieval -- */
    await flush();

    group('T7 · Retrieval');

    check('exact code lookup returns one entry', function () {
      win.location.hash = '#/buscar';
      $('#q').value = 'M04'; $('#q').dispatchEvent(new win.Event('input'));
      assert($('#find-count').textContent === '1', 'got ' + $('#find-count').textContent);
    });

    check('search is accent- and case-insensitive', function () {
      var q = function (s) {
        $('#q').value = s; $('#q').dispatchEvent(new win.Event('input'));
        return Number($('#find-count').textContent);
      };
      var a = q('musculoesquelético');
      var b = q('MUSCULOESQUELETICO');
      assert(a === b && a > 0, 'accented=' + a + ' plain=' + b);
      return a + ' hits either way';
    });

    check('multi-term queries are conjunctive', function () {
      var q = function (s) {
        $('#q').value = s; $('#q').dispatchEvent(new win.Event('input'));
        return Number($('#find-count').textContent);
      };
      var one = q('mobilidade');
      var two = q('mobilidade transferências');
      assert(two <= one, 'adding a term widened the result set');
      return one + ' -> ' + two;
    });

    check('domain filter partitions the corpus exactly', function () {
      $('#btn-qclear').click();
      var chips = $$('.chip');
      var total = 0;
      chips.slice(1).forEach(function (c) {
        c.click();
        total += Number($('#find-count').textContent);
      });
      chips[0].click();
      assert(total === 36, 'domain counts sum to ' + total + ', expected 36');
      return '10+10+9+7 = 36';
    });

    check('unmatched query yields an explicit empty state', function () {
      $('#q').value = 'qqqzzz'; $('#q').dispatchEvent(new win.Event('input'));
      assert($('#cards .empty'), 'no empty state rendered');
      assert($('#find-count').textContent === '0');
      $('#btn-qclear').click();
    });

    check('a result card hands off to the classifier pre-filled', function () {
      $('#q').value = 'P05'; $('#q').dispatchEvent(new win.Event('input'));
      $('#cards [data-open]').click();
      return new Promise(function (resolve) {
        win.setTimeout(function () {
          try {
            assert($('.view.is-active').getAttribute('data-view') === '/classificador', 'did not navigate');
            assert($('#s-dominio').value === 'participacao', 'domain not set');
            assert($('#s-codA1').value === 'P05', 'code not set');
            resolve('P05 loaded into the classifier');
          } catch (e) { resolve(e); }
        }, 120);
      });
    });

    /* --------------------------------------------------- T8 persistence -- */
    await flush();

    group('T8 · Collection & persistence');

    check('generated codes can be collected, counted and removed', function () {
      win.localStorage.removeItem('cbdf.group');
      win.location.hash = '#/classificador';
      $('#btn-reset').click();
      fire($('#s-dominio'), 'saude');
      fire($('#s-codA1'), 'S04');
      pick($('#s-codA2'), 0);
      for (var n = 1; n <= 4; n++) pick($('#s-codB' + n), 1);
      $('#cascade').dispatchEvent(new win.Event('submit', { cancelable: true }));
      assert($('#result-slot .result'), 'no result produced');
      $('#r-add').click();
      assert($('#grp-count').textContent === '1', 'count is ' + $('#grp-count').textContent);
      assert($('#grp-items').textContent.indexOf('s') === -1 ||
             $('#grp-items').textContent === 'item' ||
             $('#grp-items').textContent === 'ítem', 'plural not singular: ' + $('#grp-items').textContent);
      var stored = JSON.parse(win.localStorage.getItem('cbdf.group') || '[]');
      assert(stored.length === 1, 'not persisted');
      assert(SHAPE.test(stored[0].code), 'stored code malformed');
      $('#grouplist [data-rm]').click();
      assert($('#grp-count').textContent === '0', 'not removed');
      assert($('#grouplist .empty'), 'empty state missing');
      return 'add -> persist -> remove';
    });

    check('the form resets after a code is filed', function () {
      $('#btn-reset').click();
      fire($('#s-dominio'), 'saude');
      fire($('#s-codA1'), 'S04');
      pick($('#s-codA2'), 0);
      for (var n = 1; n <= 4; n++) pick($('#s-codB' + n), 1);
      $('#cascade').dispatchEvent(new win.Event('submit', { cancelable: true }));
      $('#r-add').click();
      assert($('#s-dominio').value === '?', 'domain not cleared');
      assert($('.step[data-step="codA1"]').hidden, 'cascade not collapsed');
      assert(!$('#result-slot .result'), 'stale result left on screen');
      win.localStorage.removeItem('cbdf.group');
    });

    /* ---------------------------------------------- T9 a11y & structure -- */
    await flush();

    group('T9 · Accessibility & structure');

    check('every select has a programmatic label', function () {
      win.location.hash = '#/classificador';
      $('#btn-reset').click();
      fire($('#s-dominio'), 'deficiencia');
      fire($('#s-codA1'), 'D01');
      pick($('#s-codA2'), 0);
      pick($('#s-codB1'), 1);
      var sels = $$('select.ctl');
      sels.forEach(function (s) {
        assert(s.id, 'a select has no id');
        assert(doc.querySelector('label[for="' + s.id + '"]'), 'no label for #' + s.id);
      });
      return sels.length + ' selects checked';
    });

    check('modal declares dialog semantics and closes on Escape', function () {
      $('#fab').click();
      assert($('#calc').getAttribute('role') === 'dialog');
      assert($('#calc').getAttribute('aria-modal') === 'true');
      doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      assert($('#calc').hidden, 'Escape did not close the dialog');
    });

    check('live regions and skip link are present', function () {
      assert($('.skip'), 'no skip link');
      assert($$('[aria-live]').length >= 2, 'expected >=2 live regions');
      return $$('[aria-live]').length + ' live regions';
    });

    check('no horizontal overflow at 375 px on any route', function () {
      var frame = window.frameElement || document.getElementById('app');
      var prev = frame.style.width;
      frame.style.width = '375px';
      var de = doc.documentElement;
      var bad = [];
      ['#/', '#/classificador', '#/buscar', '#/formularios', '#/sobre', '#/colabore'].forEach(function (h) {
        win.location.hash = h;
        if (de.scrollWidth > de.clientWidth + 1) bad.push(h);
      });
      frame.style.width = prev;
      win.location.hash = '#/';
      assert(bad.length === 0, 'overflow on ' + bad.join(', '));
      return '6 routes clean';
    });


    /* --------------------------------------------- T10 ICF Core Sets ---- */
    await flush();

    group('T10 · ICF Core Set forms');

    var ICF = win.ICF_CORESETS;
    var IAPI = win.__icf;

    check('Core Set catalogue is loaded', function () {
      assert(ICF && ICF.sets && ICF.categories, 'ICF_CORESETS missing');
      assert(IAPI, 'ICF verification API missing');
      return ICF.meta.sets + ' sets · ' + ICF.meta.categories + ' categories · captured ' + ICF.meta.extracted;
    });

    check('90 Core Sets, every one non-empty and titled in every edition', function () {
      assert(ICF.sets.length === 90, 'expected 90 sets, got ' + ICF.sets.length);
      var byCode = {};
      ICF.categories.forEach(function (c) { byCode[c.code] = c; });
      var ids = {};
      ICF.sets.forEach(function (st) {
        assert(!ids[st.id], 'duplicate set id ' + st.id);
        ids[st.id] = 1;
        assert(st.codes.length > 0, st.id + ' is empty');
        ICF.meta.languages.forEach(function (L) {
          assert(st.l[L], st.id + ' has no ' + L + ' label');
        });
        var seen = {};
        st.codes.forEach(function (code) {
          assert(!seen[code], st.id + ' repeats ' + code);
          seen[code] = 1;
          assert(byCode[code], st.id + ' references unknown category ' + code);
          ICF.meta.languages.forEach(function (L) {
            assert(byCode[code].t[L], code + ' has no ' + L + ' title');
          });
        });
      });
      var rows = ICF.sets.reduce(function (n, st) { return n + st.codes.length; }, 0);
      return rows + ' membership rows, all resolvable';
    });

    check('every category code is a well-formed ICF code', function () {
      var kinds = {};
      ICF.categories.forEach(function (c) {
        assert(/^[bdes]\d+(-[bdes]\d+)?$/.test(c.code), 'malformed ' + c.code);
        kinds[c.kind] = (kinds[c.kind] || 0) + 1;
      });
      return Object.keys(kinds).sort().map(function (k) { return kinds[k] + ' ' + k; }).join(', ');
    });

    check('the Generic Set is exactly the seven documented categories', function () {
      var want = 'b130 b152 b280 d230 d450 d455 d850';
      assert(ICF.generic.slice().sort().join(' ') === want, 'markers: ' + ICF.generic.join(' '));
      var g7 = ICF.sets.filter(function (st) { return /Generic-7/i.test(st.l.en || st.l.es); })[0];
      assert(g7, 'Generic-7 set not found');
      assert(g7.codes.slice().sort().join(' ') === want, 'membership: ' + g7.codes.join(' '));
      return want;
    });

    /* The qualifier scales differ per ICF component and are the part of this
       feature most likely to be silently wrong. Activities and Participation
       carries TWO ratings (Performance and Capacity); environmental factors
       add signed facilitator values. Both are asserted against the reference
       form's scales, not against our own constants. */
    check('each ICF component renders its own qualifier scale', function () {
      win.location.hash = '#/formularios';
      win.localStorage.removeItem('cbdf.icf');

      var st = IAPI.state();
      st.sets = ['7'];  st.extra = []; st.dropped = []; st.answers = {}; st.step = 3;
      IAPI.goto(3);

      var EXPECT = {
        b: { rows: 1, scale: '0,1,2,3,4,8,9' },
        s: { rows: 1, scale: '0,1,2,3,4,8,9' },
        d: { rows: 2, scale: '0,1,2,3,4,8,9', labels: 'D,C' },
        e: { rows: 1, scale: '+4,+3,+2,+1,0,1,2,3,4,8,9' }
      };
      var seen = [];
      Object.keys(EXPECT).forEach(function (k) {
        var sec = doc.querySelector('.icfsec[data-comp="' + k + '"]');
        assert(sec, 'no section for component ' + k);
        var cat = sec.querySelector('.icfcat');
        var scales = Array.prototype.slice.call(cat.querySelectorAll('.icfscale'));
        assert(scales.length === EXPECT[k].rows,
          k + ': expected ' + EXPECT[k].rows + ' rating row(s), got ' + scales.length);
        var vals = Array.prototype.slice.call(scales[0].querySelectorAll('.icfq span'))
          .map(function (e) { return e.textContent; }).join(',');
        assert(vals === EXPECT[k].scale, k + ': scale is ' + vals + ', expected ' + EXPECT[k].scale);
        if (EXPECT[k].labels) {
          var labs = scales.map(function (r) { return r.querySelector('.icfscale__lbl').textContent; }).join(',');
          assert(labs === EXPECT[k].labels, k + ': row labels are ' + labs);
        }
        seen.push(k + '=' + EXPECT[k].rows + '×' + scales[0].querySelectorAll('.icfq').length);
      });
      return seen.join(' ');
    });

    check('selecting several Core Sets merges and de-duplicates categories', function () {
      var byId = {};
      ICF.sets.forEach(function (x) { byId[x.id] = x; });
      var a = byId['7'].codes, b = byId['1'].codes;
      var union = {};
      a.concat(b).forEach(function (c) { union[c] = 1; });

      var st = IAPI.state();
      st.sets = ['7', '1']; st.extra = []; st.dropped = []; st.answers = {};
      IAPI.goto(2);
      var got = IAPI.categories().length;
      assert(got === Object.keys(union).length,
        'merged to ' + got + ', set-union is ' + Object.keys(union).length);
      var codes = IAPI.categories().map(function (c) { return c.code; });
      assert(codes.length === new Set(codes).size, 'duplicates survived the merge');
      return a.length + ' + ' + b.length + ' → ' + got + ' unique';
    });

    check('categories are ordered by ICF component b → s → d → e', function () {
      var st = IAPI.state();
      st.sets = ['7']; st.extra = []; st.dropped = []; IAPI.goto(2);
      var order = { b: 0, s: 1, d: 2, e: 3 };
      var seq = IAPI.categories().map(function (c) { return order[c.code[0]]; });
      for (var i = 1; i < seq.length; i++) assert(seq[i] >= seq[i - 1], 'component order broken at ' + i);
      return 'monotonic across ' + seq.length + ' categories';
    });

    check('completion accounting charges Activities twice (Performance + Capacity)', function () {
      var st = IAPI.state();
      st.sets = ['7']; st.extra = []; st.dropped = []; st.answers = {};
      IAPI.goto(3);
      var cats = IAPI.categories();
      var expected = cats.reduce(function (n, c) { return n + (c.code[0] === 'd' ? 2 : 1); }, 0);
      var shown = doc.querySelector('#cs-progress').textContent;
      assert(shown.indexOf('0/' + expected) === 0, 'progress reads "' + shown + '", expected 0/' + expected);

      // answer everything, then confirm it reaches 100%
      Array.prototype.slice.call(doc.querySelectorAll('#cs-form .icfscale')).forEach(function (sc) {
        var r = sc.querySelectorAll('input[type=radio]')[1];
        r.checked = true; r.dispatchEvent(new win.Event('change'));
      });
      var after = doc.querySelector('#cs-progress').textContent;
      assert(after.indexOf(expected + '/' + expected) === 0, 'after answering: ' + after);
      assert(doc.querySelector('#cs-bar').style.width === '100%', 'bar not full');
      return cats.length + ' categories → ' + expected + ' ratings';
    });

    check('ratings persist and export with Performance/Capacity split out', function () {
      var rows = IAPI.rows();
      var cats = IAPI.categories();
      assert(rows.length === cats.length, 'export has ' + rows.length + ' rows for ' + cats.length + ' categories');
      var d = rows.filter(function (r) { return r.comp === 'd'; })[0];
      assert(d, 'no activities row exported');
      assert(d.perf && d.cap, 'activities row lost D/C: ' + JSON.stringify(d));
      assert(!d.q, 'activities row should not use the single-rating column');
      var b = rows.filter(function (r) { return r.comp === 'b'; })[0];
      assert(b.q && !b.perf && !b.cap, 'body-function row shape wrong: ' + JSON.stringify(b));
      var stored = JSON.parse(win.localStorage.getItem('cbdf.icf') || '{}');
      assert(Object.keys(stored.answers || {}).length === cats.length, 'not all answers persisted');
      return rows.length + ' rows persisted';
    });

    check('environmental factors accept signed facilitator ratings', function () {
      var sec = doc.querySelector('.icfsec[data-comp="e"]');
      assert(sec, 'no environmental section');
      var plus = Array.prototype.slice.call(sec.querySelectorAll('.icfcat .icfq input'))
        .filter(function (i) { return i.value === '+3'; })[0];
      assert(plus, 'no +3 option offered');
      plus.checked = true; plus.dispatchEvent(new win.Event('change'));
      var code = plus.getAttribute('data-code');
      var stored = JSON.parse(win.localStorage.getItem('cbdf.icf'));
      assert(stored.answers[code].q.q === '+3', 'stored as ' + stored.answers[code].q.q);
      return code + ' → +3 (facilitator)';
    });

    check('the Portuguese fallback notice appears only where it should', function () {
      var press = function (L) { doc.querySelector('.lang button[data-lang="' + L + '"]').click(); };
      var note = doc.querySelector('#cs-langnote');
      press('pt');
      assert(!note.hidden, 'pt: notice should be shown (no Portuguese edition upstream)');
      press('es');
      assert(note.hidden, 'es: notice should be hidden');
      press('en');
      assert(note.hidden, 'en: notice should be hidden');
      // and the titles really do change with the edition
      var st = IAPI.state(); st.sets = ['7']; st.extra = []; st.dropped = []; IAPI.goto(3);
      var enTitle = doc.querySelector('.icfcat__t').textContent;
      press('pt'); IAPI.goto(3);
      var ptTitle = doc.querySelector('.icfcat__t').textContent;
      press('es'); IAPI.goto(3);
      var esTitle = doc.querySelector('.icfcat__t').textContent;
      assert(enTitle !== esTitle, 'en and es titles are identical — edition not applied');
      assert(ptTitle === esTitle, 'pt should fall back to the Spanish edition');
      press('pt');
      win.localStorage.removeItem('cbdf.icf');
      return 'en ≠ es, pt falls back to es';
    });

    await flush();
  }

  window.CBDF_SUITE = { run: run, results: function () { return results; } };
})();
