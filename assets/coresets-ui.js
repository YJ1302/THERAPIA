/* ============================================================================
   ICF Core Set documentation forms.

   A three-step builder that mirrors the ICF Research Branch generator:
     1. choose one or more Core Sets
     2. review the merged category list, add or drop categories
     3. fill in the documentation form and export it

   The per-component qualifier scales are not cosmetic. They were read off the
   reference form and differ by ICF component:
     b, s  → 0 1 2 3 4 8 9
     d     → the SAME scale twice, as Performance (D) and Capacity (C)
     e     → +4 +3 +2 +1 0 1 2 3 4 8 9  (facilitators signed, barriers not)
   Getting `d` or `e` wrong would silently produce clinically invalid records.
   ========================================================================= */
(function () {
  'use strict';

  var DATA = window.ICF_CORESETS;
  if (!DATA) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var API = window.CBDF_APP;               // shared helpers from app.js
  var t = API.t, esc = API.esc, toast = API.toast, LS = API.LS, fold = API.fold;

  /* ------------------------------------------------------- components --- */

  var BASE = ['0', '1', '2', '3', '4', '8', '9'];
  var ENV = ['+4', '+3', '+2', '+1', '0', '1', '2', '3', '4', '8', '9'];

  var COMPONENTS = [
    { key: 'b', scale: BASE, rows: null, note: 'problem' },
    { key: 's', scale: BASE, rows: null, note: 'problem' },
    { key: 'd', scale: BASE, rows: ['D', 'C'], note: 'problem' },
    { key: 'e', scale: ENV,  rows: null, note: 'env' }
  ];

  var componentOf = function (code) { return code[0]; };

  /* ------------------------------------------------------------ state --- */

  var LANG_FALLBACK = 'es';                // source has no Portuguese edition
  function dataLang() {
    var l = API.lang();
    return DATA.meta.languages.indexOf(l) !== -1 ? l : LANG_FALLBACK;
  }
  function title(cat) { var d = dataLang(); return cat.t[d] || cat.t[LANG_FALLBACK] || cat.code; }
  function setLabel(s) { var d = dataLang(); return s.l[d] || s.l[LANG_FALLBACK]; }
  function setGroup(s) { var d = dataLang(); return s.g[d] || s.g[LANG_FALLBACK]; }

  var CAT = {};
  DATA.categories.forEach(function (c) { CAT[c.code] = c; });
  var GENERIC = {};
  DATA.generic.forEach(function (c) { GENERIC[c] = true; });

  var st = LS.get('icf', null) || { step: 1, sets: [], extra: [], dropped: [], answers: {}, patient: '' };
  if (!st.answers) st.answers = {};
  if (!st.dropped) st.dropped = [];

  function save() { LS.set('icf', st); }

  /* ---------------------------------------------------- category list --- */

  // Merged, de-duplicated, ordered b → s → d → e then by code.
  function selectedCategories() {
    var order = { b: 0, s: 1, d: 2, e: 3 };
    var seen = {};
    var out = [];
    var push = function (code, origin) {
      if (seen[code]) { if (seen[code].origins.indexOf(origin) === -1) seen[code].origins.push(origin); return; }
      if (st.dropped.indexOf(code) !== -1) return;
      var rec = { code: code, origins: [origin] };
      seen[code] = rec;
      out.push(rec);
    };
    st.sets.forEach(function (id) {
      var s = setById(id);
      if (s) s.codes.forEach(function (c) { push(c, setLabel(s)); });
    });
    st.extra.forEach(function (c) { push(c, '+'); });

    out.sort(function (a, b) {
      var ca = order[componentOf(a.code)], cb = order[componentOf(b.code)];
      if (ca !== cb) return ca - cb;
      return a.code.localeCompare(b.code);
    });
    return out;
  }

  function setById(id) {
    for (var i = 0; i < DATA.sets.length; i++) if (DATA.sets[i].id === id) return DATA.sets[i];
    return null;
  }

  /* ------------------------------------------------------ step 1: pick -- */

  function renderPicker() {
    var q = fold($('#cs-q').value.trim());
    var groups = [];
    var byGroup = {};

    DATA.sets.forEach(function (s) {
      var g = setGroup(s);
      var label = setLabel(s);
      if (q && fold(label).indexOf(q) === -1 && fold(g).indexOf(q) === -1) return;
      if (!byGroup[g]) { byGroup[g] = []; groups.push(g); }
      byGroup[g].push(s);
    });

    var shown = 0;
    var html = groups.map(function (g) {
      return '<section class="csgroup"><h3 class="csgroup__h">' + esc(g) + '</h3><ul class="cslist">' +
        byGroup[g].map(function (s) {
          shown++;
          var on = st.sets.indexOf(s.id) !== -1;
          return '<li><label class="csitem' + (on ? ' is-on' : '') + '">' +
            '<input type="checkbox" data-set="' + esc(s.id) + '"' + (on ? ' checked' : '') + '>' +
            '<span class="csitem__t">' + esc(setLabel(s)) + '</span>' +
            '<span class="csitem__n mono">' + s.codes.length + '</span>' +
            '</label></li>';
        }).join('') + '</ul></section>';
    }).join('');

    $('#cs-results').innerHTML = shown ? html :
      '<div class="empty">' + esc(t('icfNoSets')) + '</div>';
    $('#cs-shown').textContent = String(shown);

    $$('[data-set]', $('#cs-results')).forEach(function (b) {
      b.addEventListener('change', function () {
        var id = b.getAttribute('data-set');
        var i = st.sets.indexOf(id);
        if (b.checked && i === -1) st.sets.push(id);
        else if (!b.checked && i !== -1) st.sets.splice(i, 1);
        st.dropped = [];
        save();
        renderPicker();
        renderSelectionBar();
      });
    });
  }

  function renderSelectionBar() {
    var n = st.sets.length;
    var cats = n ? selectedCategories().length : 0;
    $('#cs-count').textContent = String(n);
    $('#cs-catcount').textContent = String(cats);
    $('#cs-next').disabled = n === 0;

    var hasGeneric = st.sets.indexOf('1') !== -1;
    $('#cs-generic').hidden = hasGeneric || n === 0;

    $('#cs-chips').innerHTML = st.sets.map(function (id) {
      var s = setById(id);
      return '<button type="button" class="cschip" data-drop="' + esc(id) + '">' +
        esc(setLabel(s)) + ' <span aria-hidden="true">×</span></button>';
    }).join('');

    $$('[data-drop]', $('#cs-chips')).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = st.sets.indexOf(b.getAttribute('data-drop'));
        if (i !== -1) st.sets.splice(i, 1);
        save(); renderPicker(); renderSelectionBar();
      });
    });
  }

  /* --------------------------------------------------- step 2: review --- */

  function renderReview() {
    var cats = selectedCategories();
    $('#cs-reviewcount').textContent = String(cats.length);

    var byComp = { b: [], s: [], d: [], e: [] };
    cats.forEach(function (c) { byComp[componentOf(c.code)].push(c); });

    $('#cs-review').innerHTML = COMPONENTS.map(function (comp) {
      var list = byComp[comp.key];
      if (!list.length) return '';
      return '<section class="csgroup"><h3 class="csgroup__h">' +
        esc(t('icfComp_' + comp.key)) + ' <span class="mono">(' + list.length + ')</span></h3>' +
        '<ul class="cslist">' + list.map(function (c) {
          var cat = CAT[c.code];
          return '<li><div class="csrow">' +
            '<span class="csrow__code mono">' + esc(c.code) + '</span>' +
            '<span class="csrow__t">' + esc(cat ? title(cat) : c.code) +
              (GENERIC[c.code] ? ' <b class="gtag">(G)</b>' : '') + '</span>' +
            '<button type="button" class="csrow__x" data-rm="' + esc(c.code) + '" ' +
              'aria-label="' + esc(t('icfRemove')) + '">×</button>' +
            '</div></li>';
        }).join('') + '</ul></section>';
    }).join('');

    $$('[data-rm]', $('#cs-review')).forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-rm');
        var i = st.extra.indexOf(code);
        if (i !== -1) st.extra.splice(i, 1);
        else if (st.dropped.indexOf(code) === -1) st.dropped.push(code);
        save(); renderReview();
      });
    });

    $('#cs-restore').hidden = st.dropped.length === 0;
    $('#cs-droppedn').textContent = String(st.dropped.length);
  }

  function renderAdder() {
    var q = fold($('#cs-addq').value.trim());
    if (q.length < 2) {
      $('#cs-addresults').innerHTML = '<div class="empty">' + esc(t('icfAddHint')) + '</div>';
      return;
    }
    var chosen = {};
    selectedCategories().forEach(function (c) { chosen[c.code] = true; });

    var hits = DATA.categories.filter(function (c) {
      if (chosen[c.code]) return false;
      return fold(c.code).indexOf(q) !== -1 || fold(title(c)).indexOf(q) !== -1;
    }).slice(0, 60);

    $('#cs-addresults').innerHTML = hits.length
      ? '<ul class="cslist">' + hits.map(function (c) {
          return '<li><button type="button" class="csadd" data-add="' + esc(c.code) + '">' +
            '<span class="mono">' + esc(c.code) + '</span> ' + esc(title(c)) +
            ' <span class="csadd__k">' + esc(c.kind) + '</span></button></li>';
        }).join('') + '</ul>'
      : '<div class="empty">' + esc(t('icfNoCats')) + '</div>';

    $$('[data-add]', $('#cs-addresults')).forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-add');
        var d = st.dropped.indexOf(code);
        if (d !== -1) st.dropped.splice(d, 1);            // re-adding a dropped one
        else if (st.extra.indexOf(code) === -1) st.extra.push(code);
        save(); renderReview(); renderAdder();
        toast(t('icfAddedT'), code + ' · ' + title(CAT[code]));
      });
    });
  }

  /* ----------------------------------------------------- step 3: form --- */

  function answerFor(code) {
    if (!st.answers[code]) st.answers[code] = { q: {}, src: [], note: '' };
    return st.answers[code];
  }

  function renderForm() {
    var cats = selectedCategories();
    var byComp = { b: [], s: [], d: [], e: [] };
    cats.forEach(function (c) { byComp[componentOf(c.code)].push(c); });

    var srcKeys = ['src1', 'src2', 'src3', 'src4'];

    var html = COMPONENTS.map(function (comp) {
      var list = byComp[comp.key];
      if (!list.length) return '';

      var rows = comp.rows || [null];

      return '<section class="icfsec" data-comp="' + comp.key + '">' +
        '<header class="icfsec__hd">' +
          '<h3>' + esc(t('icfComp_' + comp.key)) + '</h3>' +
          '<p class="icfsec__sub">' + esc(t('icfSub_' + comp.key)) + '</p>' +
          '<p class="icfsec__ask">' + esc(t('icfAsk_' + comp.key)) + '</p>' +
          (comp.key === 'e' ? '<p class="icfsec__hint">' + esc(t('icfEnvHint')) + '</p>' : '') +
        '</header>' +
        list.map(function (c) {
          var cat = CAT[c.code];
          var a = answerFor(c.code);
          return '<article class="icfcat">' +
            '<div class="icfcat__id">' +
              '<span class="icfcat__code mono">' + esc(c.code) + '</span>' +
              '<span class="icfcat__t">' + esc(cat ? title(cat) : c.code) +
                (GENERIC[c.code] ? ' <b class="gtag">(G)</b>' : '') + '</span>' +
            '</div>' +

            rows.map(function (rowKey) {
              var val = rowKey ? a.q[rowKey] : a.q.q;
              return '<div class="icfscale">' +
                (rowKey ? '<span class="icfscale__lbl" title="' + esc(t('icfRow_' + rowKey)) + '">' + rowKey + '</span>' : '') +
                comp.scale.map(function (v) {
                  var id = 'q_' + c.code + '_' + (rowKey || 'q') + '_' + v.replace('+', 'p');
                  return '<label class="icfq' + (val === v ? ' is-on' : '') + '">' +
                    '<input type="radio" name="' + esc('q_' + c.code + '_' + (rowKey || 'q')) + '"' +
                      ' id="' + esc(id) + '" value="' + esc(v) + '"' + (val === v ? ' checked' : '') +
                      ' data-code="' + esc(c.code) + '" data-row="' + esc(rowKey || 'q') + '">' +
                    '<span>' + esc(v) + '</span></label>';
                }).join('') +
                '<button type="button" class="icfclear" data-clear="' + esc(c.code) + '" ' +
                  'data-crow="' + esc(rowKey || 'q') + '" aria-label="' + esc(t('icfClearOne')) + '">⨯</button>' +
                '</div>';
            }).join('') +

            '<div class="icfsrc">' +
              '<span class="icfsrc__lbl">' + esc(t('icfSources')) + '</span>' +
              srcKeys.map(function (k) {
                var on = a.src.indexOf(k) !== -1;
                return '<label class="icfsrc__o' + (on ? ' is-on' : '') + '">' +
                  '<input type="checkbox" data-src="' + esc(c.code) + '" value="' + k + '"' +
                  (on ? ' checked' : '') + '> ' + esc(t('icf_' + k)) + '</label>';
              }).join('') +
            '</div>' +

            '<label class="icfnote">' +
              '<span>' + esc(t(comp.note === 'env' ? 'icfNoteEnv' : 'icfNoteProblem')) + '</span>' +
              '<textarea rows="2" data-note="' + esc(c.code) + '">' + esc(a.note) + '</textarea>' +
            '</label>' +
            '</article>';
        }).join('') +
        '</section>';
    }).join('');

    $('#cs-form').innerHTML = html;
    $('#cs-formcount').textContent = String(cats.length);
    $('#cs-patient').value = st.patient || '';
    wireForm();
    renderProgress();
  }

  function wireForm() {
    $$('#cs-form input[type=radio]').forEach(function (r) {
      r.addEventListener('change', function () {
        var a = answerFor(r.getAttribute('data-code'));
        a.q[r.getAttribute('data-row')] = r.value;
        save();
        syncScale(r.closest('.icfscale'));
        renderProgress();
      });
    });

    $$('#cs-form [data-clear]').forEach(function (b) {
      b.addEventListener('click', function () {
        var a = answerFor(b.getAttribute('data-clear'));
        delete a.q[b.getAttribute('data-crow')];
        save();
        var wrap = b.closest('.icfscale');
        $$('input[type=radio]', wrap).forEach(function (r) { r.checked = false; });
        syncScale(wrap);
        renderProgress();
      });
    });

    $$('#cs-form [data-src]').forEach(function (c) {
      c.addEventListener('change', function () {
        var a = answerFor(c.getAttribute('data-src'));
        var i = a.src.indexOf(c.value);
        if (c.checked && i === -1) a.src.push(c.value);
        else if (!c.checked && i !== -1) a.src.splice(i, 1);
        c.closest('.icfsrc__o').classList.toggle('is-on', c.checked);
        save();
      });
    });

    $$('#cs-form [data-note]').forEach(function (ta) {
      ta.addEventListener('input', function () {
        answerFor(ta.getAttribute('data-note')).note = ta.value;
        save();
      });
    });
  }

  function syncScale(wrap) {
    if (!wrap) return;
    $$('.icfq', wrap).forEach(function (l) {
      l.classList.toggle('is-on', $('input', l).checked);
    });
  }

  function renderProgress() {
    var cats = selectedCategories();
    var required = 0, done = 0;
    cats.forEach(function (c) {
      var comp = componentOf(c.code);
      var rows = comp === 'd' ? ['D', 'C'] : ['q'];
      var a = st.answers[c.code];
      rows.forEach(function (r) {
        required++;
        if (a && a.q && a.q[r] != null && a.q[r] !== '') done++;
      });
    });
    var pct = required ? Math.round((done / required) * 100) : 0;
    $('#cs-progress').textContent = done + '/' + required + ' · ' + pct + '%';
    $('#cs-bar').style.width = pct + '%';
  }

  /* ---------------------------------------------------------- export --- */

  function rowsForExport() {
    var out = [];
    selectedCategories().forEach(function (c) {
      var comp = componentOf(c.code);
      var cat = CAT[c.code];
      var a = st.answers[c.code] || { q: {}, src: [], note: '' };
      var srcTxt = (a.src || []).map(function (k) { return t('icf_' + k); }).join('; ');
      if (comp === 'd') {
        out.push({ code: c.code, comp: comp, title: cat ? title(cat) : c.code,
                   perf: a.q.D || '', cap: a.q.C || '', q: '', src: srcTxt, note: a.note || '' });
      } else {
        out.push({ code: c.code, comp: comp, title: cat ? title(cat) : c.code,
                   perf: '', cap: '', q: a.q.q || '', src: srcTxt, note: a.note || '' });
      }
    });
    return out;
  }

  function exportCsv() {
    var q = function (s) { return '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; };
    var head = ['codigo', 'componente', 'titulo', 'qualificador', 'desempeno_D', 'capacidad_C', 'fuentes', 'nota'];
    var lines = [head.map(q).join(',')];
    rowsForExport().forEach(function (r) {
      lines.push([r.code, r.comp, r.title, r.q, r.perf, r.cap, r.src, r.note].map(q).join(','));
    });
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'cif-formulario-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast(t('csvTitle'), t('csvBody'));
  }

  /* ------------------------------------------------------------ steps --- */

  function goto(n) {
    if (n === 2 && !st.sets.length) { toast(t('badTitle'), t('icfPickFirst'), 'error'); return; }
    st.step = n;
    save();
    showStep();
  }

  function showStep() {
    [1, 2, 3].forEach(function (n) {
      var el = $('[data-cstep="' + n + '"]');
      if (el) el.hidden = st.step !== n;
    });
    $$('#cs-steps li').forEach(function (li, i) {
      li.classList.toggle('is-on', i + 1 === st.step);
      li.classList.toggle('is-done', i + 1 < st.step);
    });
    $('#cs-step').textContent = String(st.step);
    if (st.step === 1) { renderPicker(); renderSelectionBar(); }
    if (st.step === 2) { renderReview(); renderAdder(); }
    if (st.step === 3) renderForm();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ------------------------------------------------------------- wire --- */

  function init() {
    $('#cs-q').addEventListener('input', renderPicker);
    $('#cs-addq').addEventListener('input', renderAdder);

    $('#cs-next').addEventListener('click', function () { goto(2); });
    $('#cs-back1').addEventListener('click', function () { goto(1); });
    $('#cs-next2').addEventListener('click', function () { goto(3); });
    $('#cs-back2').addEventListener('click', function () { goto(2); });

    $('#cs-generic').addEventListener('click', function () {
      if (st.sets.indexOf('1') === -1) st.sets.unshift('1');
      save(); renderPicker(); renderSelectionBar();
      toast(t('icfAddedT'), t('icfGenericAdded'));
    });

    $('#cs-restore').addEventListener('click', function () {
      st.dropped = []; save(); renderReview();
    });

    $('#cs-patient').addEventListener('input', function () {
      st.patient = $('#cs-patient').value; save();
    });

    $('#cs-print').addEventListener('click', function () { window.print(); });
    $('#cs-csv').addEventListener('click', exportCsv);

    $('#cs-reset').addEventListener('click', function () {
      st = { step: 1, sets: [], extra: [], dropped: [], answers: {}, patient: '' };
      save();
      $('#cs-q').value = ''; $('#cs-addq').value = '';
      showStep();
      toast(t('resetTitle'), t('resetBody'));
    });

    // data-language notice: the source offers no Portuguese edition
    API.onLang(function () {
      $('#cs-langnote').hidden = DATA.meta.languages.indexOf(API.lang()) !== -1;
      showStep();
    });
    $('#cs-langnote').hidden = DATA.meta.languages.indexOf(API.lang()) !== -1;

    $('#cs-meta').textContent = DATA.meta.sets + ' · ' + DATA.meta.categories + ' · ' + DATA.meta.extracted;

    showStep();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.__icf = {
    state: function () { return st; },
    categories: selectedCategories,
    components: COMPONENTS,
    rows: rowsForExport,
    goto: goto,
    data: DATA
  };
})();
