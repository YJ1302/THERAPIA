/* ============================================================================
   CBDF — application logic.
   No framework, no network. Everything (data, state, persistence) is local so
   the page works opened straight from disk.
   ========================================================================= */
(function () {
  'use strict';

  var DATA = window.CBDF_DATA;
  var I18N = window.CBDF_I18N;
  var I18N_HTML = window.CBDF_I18N_HTML;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LS = {
    get: function (k, fb) {
      try { var v = localStorage.getItem('cbdf.' + k); return v == null ? fb : JSON.parse(v); }
      catch (e) { return fb; }
    },
    set: function (k, v) {
      try { localStorage.setItem('cbdf.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ }
    }
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ------------------------------------------------------------- i18n --- */

  var lang = LS.get('lang', 'pt');
  var PT_HTML = {};   // captured on first load, so PT prose can be restored

  function t(k) {
    var d = I18N[lang];
    return (d && d[k] != null) ? d[k] : (I18N.pt[k] != null ? I18N.pt[k] : k);
  }

  function clinical(key) {
    var clin = window.CBDF_CLINICAL_I18N;
    if (!clin) return null;
    var pack = clin[lang] || clin.pt;
    return (pack && pack[key]) || (clin.pt && clin.pt[key]) || null;
  }

  /* Assessment-type label (data.tipo is always PT normative tokens). */
  function tipoLabel(tipo) {
    if (!tipo) return '';
    var map = {
      'risco': 'tipo_risco',
      'funcional': 'tipo_funcional',
      'cinético-funcional': 'tipo_cinetico'
    };
    var k = map[tipo];
    return k ? t(k) : tipo;
  }

  /* Resolve live clinical strings from structural state (codes only).
     Language switches update the plate, legend and result without re-picking. */
  function resolvedDescA1() {
    if (!st.codA1) return null;
    return clinical('cod.' + st.codA1) || (st.entry && st.entry.titulo) || st.codA1;
  }
  function resolvedDescA2() {
    if (!st.codA1 || !st.codA2) return null;
    return clinical('status.' + st.codA1 + '.' + st.codA2) || st.codA2;
  }
  function resolvedStatusQual() {
    if (st.statusQual == null || !st.entry) return null;
    var status = null;
    st.entry.status.forEach(function (s) { if (s.cod === st.codA2) status = s; });
    if (!status || !status.qual) return null;
    for (var i = 0; i < status.qual.length; i++) {
      if (status.qual[i].c === st.statusQual) return status.qual[i].d;
    }
    return st.statusQual;
  }
  function resolvedBlockLabel(i) {
    if (!st.entry) return '—';
    return clinical('bloco.' + st.entry.cod + '.b' + i) || st.entry.blocos[i].label;
  }
  function resolvedDescB(n) {
    var key = 'codB' + n;
    if (st[key] == null || !st.entry) return null;
    var idx = n - 1;
    var qi = -1;
    st.entry.blocos[idx].qual.forEach(function (q, i) { if (q.c === st[key]) qi = i; });
    if (qi < 0) return st[key];
    return clinical('qual.' + st.entry.cod + '.b' + idx + '.q' + qi) || st.entry.blocos[idx].qual[qi].d;
  }
  function resolvedSubB(n) {
    var sub = st['subB' + n];
    if (sub == null || !st.entry) return null;
    var idx = n - 1;
    var q = null, qi = -1;
    st.entry.blocos[idx].qual.forEach(function (x, i) {
      if (x.c === st['codB' + n]) { q = x; qi = i; }
    });
    if (!q || !q.sub) return sub;
    for (var si = 0; si < q.sub.length; si++) {
      if (q.sub[si].c === sub) {
        return clinical('sub.' + st.entry.cod + '.b' + idx + '.q' + qi + '.s' + si) || q.sub[si].d;
      }
    }
    return sub;
  }

  // Picks the singular key when n === 1. PT/ES/EN all agree on this rule,
  // which is why one helper covers every language we ship.
  function plural(n, keyMany, keyOne) {
    return t(n === 1 ? keyOne : keyMany);
  }

  function capturePtHtml() {
    $$('[data-i18n]').forEach(function (el) {
      PT_HTML[el.getAttribute('data-i18n')] = el.innerHTML;
    });
  }

  var HTML_LANG = { pt: 'pt-BR', es: 'es', en: 'en' };

  /* Feature modules loaded after app.js (e.g. the ICF Core Set forms)
     subscribe here so they re-render on a language switch without app.js
     needing to know they exist. */
  var langListeners = [];

  function applyLang() {
    document.documentElement.lang = HTML_LANG[lang] || 'pt-BR';
    document.title = t('docTitle');

    $$('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      var html = (lang !== 'pt' && I18N_HTML[lang] && I18N_HTML[lang][k]);
      if (html) { el.innerHTML = html; return; }
      if (lang === 'pt' && PT_HTML[k] != null) { el.innerHTML = PT_HTML[k]; return; }
      var flat = I18N[lang] && I18N[lang][k];
      if (typeof flat === 'string') { el.textContent = flat; }
      else if (PT_HTML[k] != null) { el.innerHTML = PT_HTML[k]; }
    });

    $$('.lang button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
    });

    $('#q').placeholder = t('qPlaceholder');

    renderBoard();
    renderDeck();
    renderChips();
    renderCards();
    renderCascadePlaceholders();
    renderPlate();
    renderGroup();
    renderCalc();
    renderSuggestCount();
    langListeners.forEach(function (fn) { try { fn(lang); } catch (e) { /* isolated */ } });
  }

  /* ------------------------------------------------------------ toasts -- */

  function toast(title, body, kind) {
    var el = document.createElement('div');
    el.className = 'toast' + (kind === 'error' ? ' toast--error' : '');
    el.innerHTML = '<div><b>' + esc(title) + '</b>' + esc(body) + '</div>';
    $('#toasts').appendChild(el);
    setTimeout(function () {
      el.classList.add('is-out');
      setTimeout(function () { el.remove(); }, 260);
    }, kind === 'error' ? 4200 : 2600);
  }

  /* ------------------------------------------------------------ router -- */

  var VIEWS = ['/', '/classificador', '/buscar', '/formularios', '/sobre', '/colabore'];

  function route() {
    var hash = (location.hash || '#/').replace(/^#/, '');
    if (VIEWS.indexOf(hash) === -1) hash = '/';

    $$('.view').forEach(function (v) {
      v.classList.toggle('is-active', v.getAttribute('data-view') === hash);
    });
    $$('.nav a[data-route]').forEach(function (a) {
      var target = a.getAttribute('href').replace(/^#/, '');
      if (target === hash) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });

    var active = $('.view[data-view="' + hash + '"]');
    if (active) {
      var h = active.querySelector('h1, h2');
      if (h) { h.setAttribute('tabindex', '-1'); }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  window.addEventListener('hashchange', route);

  /* ------------------------------------------------------------- stats -- */

  function stats() {
    var codes = 0, quals = 0, subs = 0, statuses = 0;
    DATA.domains.forEach(function (d) {
      d.entries.forEach(function (e) {
        codes++;
        statuses += e.status.length;
        e.blocos.forEach(function (b) {
          b.qual.forEach(function (q) { quals++; if (q.sub) subs += q.sub.length; });
        });
      });
    });
    return { codes: codes, quals: quals, subs: subs, statuses: statuses, domains: DATA.domains.length };
  }
  var S = stats();

  function renderBoard() {
    $('#board').innerHTML = [
      ['' + S.codes, t('statCodes')],
      ['' + S.domains, t('statDomains')],
      ['6', t('statBlocks')],
      ['' + S.quals, t('statQual')],
      ['' + S.subs, t('statSub')]
    ].map(function (r) {
      return '<div class="board__cell"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div>';
    }).join('');

    $('#ft-stats').textContent = S.codes + ' códigos · ' + S.quals + ' qualificadores';
  }

  function renderDeck() {
    $('#deck').innerHTML = DATA.domains.map(function (d) {
      var range = d.entries[0].cod + '–' + d.entries[d.entries.length - 1].cod;
      return '<div data-domain="' + d.key + '">' +
        '<h3>' + esc((t('domLabel') && t('domLabel')[d.key]) || d.label) + '</h3>' +
        '<p>' + esc(t('domQ')[d.key]) + '</p>' +
        '<span class="mono">' + esc(range) + ' · ' + d.entries.length + ' ' + esc(t('statCodes')) + '</span>' +
        '</div>';
    }).join('');
  }

  /* =================================================== CLASSIFIER ======= */

  var BKEYS = ['codB1', 'codB2', 'codB3', 'codB4'];

  var st = null;
  function blankState() {
    return {
      domain: null, entry: null,
      codA1: null, codA2: null,
      descA1: null, descA2: null, statusQual: null,
      codB1: null, codB2: null, codB3: null, codB4: null,
      descB1: null, descB2: null, descB3: null, descB4: null,
      subB1: null, subB2: null, subB3: null, subB4: null
    };
  }
  st = blankState();

  function opt(value, label, data) {
    var o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    if (data) Object.keys(data).forEach(function (k) { o.dataset[k] = data[k]; });
    return o;
  }

  function fill(sel, placeholder, items) {
    sel.innerHTML = '';
    sel.appendChild(opt('?', placeholder));
    items.forEach(function (i) { sel.appendChild(opt(i.v, i.l, i.d)); });
    sel.value = '?';
  }

  function stepEl(name) { return $('.step[data-step="' + name + '"]'); }

  function showStep(name, show) {
    var el = stepEl(name);
    if (!el) return;
    if (show && el.hidden) {
      el.hidden = false;
      el.classList.add('is-new');
      setTimeout(function () { el.classList.remove('is-new'); }, 360);
    } else if (!show) {
      el.hidden = true;
    }
  }

  function markDone(name, done) {
    var el = stepEl(name);
    if (el) el.classList.toggle('is-done', !!done);
  }

  function clearErrors() {
    $$('.step__err').forEach(function (e) { e.textContent = ''; });
    $$('.ctl.is-error').forEach(function (e) { e.classList.remove('is-error'); });
  }

  function setError(name, msg) {
    var slot = $('[data-err="' + name + '"]');
    if (slot) slot.textContent = msg;
    var ctl = $('#s-' + name);
    if (ctl) {
      ctl.classList.remove('is-error');
      void ctl.offsetWidth;           // restart the shake
      ctl.classList.add('is-error');
    }
  }

  function renderCascadePlaceholders() {
    // domain select (always available)
    var sel = $('#s-dominio');
    var keep = sel.value;
    fill(sel, t('selDomain'), DATA.domains.map(function (d) {
      return { v: d.key, l: (t('domLabel') && t('domLabel')[d.key]) || d.label };
    }));
    if (keep && keep !== '?') sel.value = keep;

    // code list: repopulate from the chosen domain, preserving the selection
    var cs = $('#s-codA1');
    if (st.domain) {
      var keepCode = cs.value;
      fill(cs, t('selCode'), st.domain.entries.map(function (en) {
        return { v: en.cod, l: en.cod + ' — ' + (clinical('cod.' + en.cod) || en.titulo), d: { titulo: en.titulo } };
      }));
      if (keepCode && keepCode !== '?') cs.value = keepCode;
    } else {
      fill(cs, t('selCode'), []);
    }

    if (!st.entry) return;

    // Refresh every bound select's option labels to the active language,
    // preserving the currently selected values after a PT/ES/EN switch.
    var entry = st.entry;
    var keepA2 = $('#s-codA2').value;
    fill($('#s-codA2'), t('selStatus'), entry.status.map(function (s) {
      return { v: s.cod, l: s.cod + ' — ' + (clinical('status.' + entry.cod + '.' + s.cod) || s.titulo) };
    }));
    if (keepA2 && keepA2 !== '?') $('#s-codA2').value = keepA2;

    var ph = [t('selB1'), t('selB2'), t('selB3'), t('selB4')];
    entry.blocos.forEach(function (b, i) {
      var lbl = $('[data-lbl="B' + (i + 1) + '"]');
      if (lbl) lbl.textContent = clinical('bloco.' + entry.cod + '.b' + i) || b.label;
      var selB = $('#s-codB' + (i + 1));
      var keepB = selB.value;
      fill(selB, ph[i], b.qual.map(function (q, qi) {
        return { v: q.c, l: q.c + ' — ' + (clinical('qual.' + entry.cod + '.b' + i + '.q' + qi) || q.d) };
      }));
      if (keepB && keepB !== '?') selB.value = keepB;

      var q = null, qi = -1;
      if (keepB && keepB !== '?') {
        b.qual.forEach(function (x, j) { if (x.c === keepB) { q = x; qi = j; } });
      }
      if (q && q.sub && q.sub.length) {
        var host = $('#sub-B' + (i + 1));
        var subSel = host && host.querySelector('select');
        if (subSel) {
          var keepSub = subSel.value;
          var blocoLabel = clinical('bloco.' + entry.cod + '.b' + i) || b.label;
          var subLbl = host.querySelector('.sub__lbl');
          if (subLbl) subLbl.textContent = t('lblQualOf') + ' · ' + blocoLabel;
          fill(subSel, t('selQual'), q.sub.map(function (x, si) {
            return { v: x.c, l: clinical('sub.' + entry.cod + '.b' + i + '.q' + qi + '.s' + si) || x.d };
          }));
          if (keepSub && keepSub !== '?') subSel.value = keepSub;
        }
      }
    });

    if (st.entry.tipo) {
      $('#tipoAval').textContent = '· ' + tipoLabel(st.entry.tipo);
    }
  }

  function domainOf(key) {
    for (var i = 0; i < DATA.domains.length; i++) if (DATA.domains[i].key === key) return DATA.domains[i];
    return null;
  }

  function setDomainAttr(key) {
    ['#plateboard', '#cascade', '#result-slot', '#grouplist'].forEach(function (s) {
      var el = $(s);
      if (!el) return;
      if (key) el.setAttribute('data-domain', key);
      else el.removeAttribute('data-domain');
    });
    $$('.step').forEach(function (s) {
      if (key) s.setAttribute('data-domain', key); else s.removeAttribute('data-domain');
    });
  }

  function resetFrom(level) {
    // level: 'domain' | 'code' | 'status' | 1..4  (block index)
    var order = ['domain', 'code', 'status', 1, 2, 3, 4];
    var from = order.indexOf(level);

    if (from <= 1) {
      st.codA1 = st.descA1 = null;
      $('#s-codA1').value = '?';
      showStep('codA1', !!st.domain);
      markDone('codA1', false);
    }
    if (from <= 2) {
      st.codA2 = st.descA2 = st.statusQual = null;
      $('#sub-status').innerHTML = '';
      showStep('codA2', false);
      markDone('codA2', false);
    }
    for (var i = 1; i <= 4; i++) {
      if (from <= order.indexOf(i)) {
        st['codB' + i] = null; st['descB' + i] = null; st['subB' + i] = null;
        $('#sub-B' + i).innerHTML = '';
        showStep('codB' + i, false);
        markDone('codB' + i, false);
      }
    }
    hideResult();
  }

  /* --- step handlers ---------------------------------------------------- */

  $('#s-dominio').addEventListener('change', function (e) {
    clearErrors();
    var key = e.target.value;
    st = blankState();
    if (key === '?') { setDomainAttr(null); resetFrom('domain'); markDone('dominio', false); renderPlate(); return; }

    var d = domainOf(key);
    st.domain = d;
    setDomainAttr(key);
    markDone('dominio', true);

    fill($('#s-codA1'), t('selCode'), d.entries.map(function (en) {
      return { v: en.cod, l: en.cod + ' — ' + (clinical('cod.' + en.cod) || en.titulo), d: { titulo: en.titulo } };
    }));
    resetFrom('code');
    showStep('codA1', true);
    renderPlate();
  });

  $('#s-codA1').addEventListener('change', function (e) {
    clearErrors();
    var v = e.target.value;
    if (v === '?') { st.codA1 = st.descA1 = null; st.entry = null; resetFrom('code'); markDone('codA1', false); renderPlate(); return; }

    var entry = null;
    st.domain.entries.forEach(function (en) { if (en.cod === v) entry = en; });
    st.entry = entry;
    st.codA1 = entry.cod;
    st.descA1 = clinical('cod.' + entry.cod) || entry.titulo;
    markDone('codA1', true);

    $('#tipoAval').textContent = entry.tipo ? '· ' + tipoLabel(entry.tipo) : '';

    fill($('#s-codA2'), t('selStatus'), entry.status.map(function (s) {
      return { v: s.cod, l: s.cod + ' — ' + (clinical('status.' + entry.cod + '.' + s.cod) || s.titulo), d: { titulo: s.titulo } };
    }));

    // block selects are prepared now, revealed as the user advances
    var ph = [t('selB1'), t('selB2'), t('selB3'), t('selB4')];
    entry.blocos.forEach(function (b, i) {
      var lbl = $('[data-lbl="B' + (i + 1) + '"]');
      if (lbl) lbl.textContent = clinical('bloco.' + entry.cod + '.b' + i) || b.label;
      fill($('#s-codB' + (i + 1)), ph[i], b.qual.map(function (q, qi) {
        return { v: q.c, l: q.c + ' — ' + (clinical('qual.' + entry.cod + '.b' + i + '.q' + qi) || q.d), d: { descricao: q.d } };
      }));
    });

    resetFrom('status');
    showStep('codA2', true);
    renderPlate();
  });

  $('#s-codA2').addEventListener('change', function (e) {
    clearErrors();
    var v = e.target.value;
    $('#sub-status').innerHTML = '';
    st.statusQual = null;

    if (v === '?') { st.codA2 = st.descA2 = null; resetFrom('status'); markDone('codA2', false); renderPlate(); return; }

    var status = null;
    st.entry.status.forEach(function (s) { if (s.cod === v) status = s; });
    st.codA2 = status.cod;
    st.descA2 = clinical('status.' + st.entry.cod + '.' + status.cod) || status.titulo;
    markDone('codA2', true);

    if (status.qual && status.qual.length) {
      buildSub('#sub-status', t('lblStatusQual'), status.qual.map(function (q) {
        return { c: q.c, d: q.d };
      }), function (code) {
        st.statusQual = code; renderPlate();
      });
    }

    resetFrom(1);
    showStep('codB1', true);
    renderPlate();
  });

  var subSeq = 0;

  function buildSub(mount, label, items, onPick) {
    var host = $(mount);
    var id = 'sub-sel-' + (++subSeq);
    host.innerHTML =
      '<div class="sub">' +
        '<label class="sub__lbl" for="' + id + '">' + esc(label) + '</label>' +
        '<span class="field"><select class="ctl" id="' + id + '"></select></span>' +
      '</div>';
    var sel = host.querySelector('select');
    fill(sel, t('selQual'), items.map(function (q) {
      return { v: q.c, l: q.d, d: { descricao: q.d } };
    }));
    sel.addEventListener('change', function (ev) {
      onPick(ev.target.value === '?' ? null : ev.target.value);
    });
  }

  BKEYS.forEach(function (key, idx) {
    var n = idx + 1;
    $('#s-' + key).addEventListener('change', function (e) {
      clearErrors();
      var v = e.target.value;
      $('#sub-B' + n).innerHTML = '';
      st['subB' + n] = null;

      if (v === '?') {
        st[key] = null; st['descB' + n] = null;
        markDone(key, false);
        resetFrom(n);
        if (n < 4) showStep('codB' + (n + 1), false);
        renderPlate();
        return;
      }

      var q = null;
      st.entry.blocos[idx].qual.forEach(function (x) { if (x.c === v) q = x; });
      st[key] = q.c;
      var qi = st.entry.blocos[idx].qual.indexOf(q);
      st['descB' + n] = q.c; // structural; live text via resolvedDescB()
      markDone(key, true);

      if (q.sub && q.sub.length) {
        var blocoLabel = clinical('bloco.' + st.entry.cod + '.b' + idx) || st.entry.blocos[idx].label;
        buildSub('#sub-B' + n, t('lblQualOf') + ' · ' + blocoLabel, q.sub.map(function (x, si) {
          return { c: x.c, d: clinical('sub.' + st.entry.cod + '.b' + idx + '.q' + qi + '.s' + si) || x.d };
        }), function (code) {
          st['subB' + n] = code; renderPlate();
        });
      }

      if (n < 4) {
        // reveal the next block, clearing anything downstream
        resetFrom(n + 1);
        showStep('codB' + (n + 1), true);
      }
      hideResult();
      renderPlate();
    });
  });

  /* --- the code plate --------------------------------------------------- */

  function segments() {
    return [st.codA1, st.codA2, st.codB1, st.codB2, st.codB3, st.codB4];
  }

  function codeFull() {
    return segments().map(function (s) { return s == null ? '—' : s; }).join('.');
  }

  function isComplete() {
    return segments().every(function (s) { return s != null; });
  }

  function descFull() {
    var sq = resolvedStatusQual();
    var head = resolvedDescA1() + ' — ' + resolvedDescA2() + (sq ? ' (' + sq + ')' : '');
    var parts = [1, 2, 3, 4].map(function (n) {
      var d = resolvedDescB(n);
      var s = resolvedSubB(n);
      return d + (s ? ': ' + s : '');
    });
    return head + ' | ' + parts.join(' | ');
  }

  function renderPlate() {
    var segs = segments();
    var widths = ['S00', '00', '0', '0', '0', '0'];

    $('#code').innerHTML = segs.map(function (s, i) {
      var set = s != null;
      var txt = set ? s : widths[i].replace(/./g, '–');
      return (i ? '<span class="code__dot">.</span>' : '') +
        '<span class="code__seg' + (set ? ' is-set' : '') + '">' + esc(txt) + '</span>';
    }).join('');

    var done = segs.filter(function (s) { return s != null; }).length;
    $('#progress').textContent = String(done);

    var desc = $('#codedesc');
    if (!st.domain) {
      desc.innerHTML = '<span class="muted">' + esc(t('plateEmpty')) + '</span>';
    } else {
      var bits = [];
      var d1 = resolvedDescA1();
      var d2 = resolvedDescA2();
      var sq = resolvedStatusQual();
      if (d1) bits.push('<b>' + esc(d1) + '</b>');
      if (d2) bits.push(esc(d2) + (sq ? ' (' + esc(sq) + ')' : ''));
      [1, 2, 3, 4].forEach(function (n) {
        var db = resolvedDescB(n);
        if (db) {
          var sb = resolvedSubB(n);
          bits.push(esc(db) + (sb ? ': ' + esc(sb) : ''));
        }
      });
      var domainName = (t('domLabel') && t('domLabel')[st.domain.key]) || st.domain.label;
      desc.innerHTML = bits.length ? bits.join(' · ') : '<span class="muted">' + esc(domainName) + '</span>';
    }

    var labels = [
      t('stCode'), t('stStatus'),
      resolvedBlockLabel(0),
      resolvedBlockLabel(1),
      resolvedBlockLabel(2),
      resolvedBlockLabel(3)
    ];
    $('#legend').innerHTML = segs.map(function (s, i) {
      return '<li' + (s == null ? ' class="is-empty"' : '') + '><b>' +
        esc(s == null ? '––' : s) + '</b><span>' + esc(labels[i]) + '</span></li>';
    }).join('');
  }

  /* --- submit / result -------------------------------------------------- */

  function hideResult() { $('#result-slot').innerHTML = ''; }

  $('#cascade').addEventListener('submit', function (e) {
    e.preventDefault();
    clearErrors();

    var checks = [
      ['dominio', st.domain, t('errDomain')],
      ['codA1', st.codA1, t('errCodA1')],
      ['codA2', st.codA2, t('errCodA2')],
      ['codB1', st.codB1, t('errB1')],
      ['codB2', st.codB2, t('errB2')],
      ['codB3', st.codB3, t('errB3')],
      ['codB4', st.codB4, t('errB4')]
    ];

    var bad = checks.filter(function (c) { return !c[1]; });
    if (bad.length) {
      bad.forEach(function (c) { setError(c[0], c[2]); });
      toast(t('badTitle'), bad[0][2], 'error');
      var first = $('#s-' + bad[0][0]);
      if (first && !first.closest('.step').hidden) first.focus();
      return;
    }

    var code = codeFull(), desc = descFull();

    $('#result-slot').innerHTML =
      '<div class="result">' +
        '<div class="result__hd">' + esc(t('resultHd')) + '</div>' +
        '<div class="result__body">' +
          '<span class="result__code mono">' + esc(code) + '</span>' +
          '<p class="result__desc">' + esc(desc) + '</p>' +
        '</div>' +
        '<div class="result__ft">' +
          '<button class="btn btn--sm btn--sig" type="button" id="r-add">＋ ' + esc(t('btnAdd')) + '</button>' +
          '<button class="btn btn--sm" type="button" id="r-copy">' + esc(t('btnCopyOne')) + '</button>' +
        '</div>' +
      '</div>';

    $('#r-add').addEventListener('click', function () {
      addToGroup(code, desc, st.domain.key);
      $('#cascade').reset();
      st = blankState();
      setDomainAttr(null);
      $$('.step').forEach(function (s) {
        if (s.getAttribute('data-step') !== 'dominio') s.hidden = true;
        s.classList.remove('is-done');
      });
      $('#sub-status').innerHTML = '';
      [1, 2, 3, 4].forEach(function (n) { $('#sub-B' + n).innerHTML = ''; });
      $('#tipoAval').textContent = '';
      hideResult();
      renderPlate();
    });

    $('#r-copy').addEventListener('click', function () { copy(code + ' — ' + desc); });

    toast(t('okTitle'), t('okBody'));
    $('#result-slot').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  $('#btn-reset').addEventListener('click', function () {
    $('#cascade').reset();
    st = blankState();
    setDomainAttr(null);
    clearErrors();
    $$('.step').forEach(function (s) {
      if (s.getAttribute('data-step') !== 'dominio') s.hidden = true;
      s.classList.remove('is-done');
    });
    $('#sub-status').innerHTML = '';
    [1, 2, 3, 4].forEach(function (n) { $('#sub-B' + n).innerHTML = ''; });
    $('#tipoAval').textContent = '';
    hideResult();
    renderPlate();
    toast(t('resetTitle'), t('resetBody'));
  });

  /* --- saved group ------------------------------------------------------ */

  var group = LS.get('group', []);

  function addToGroup(code, desc, domain) {
    group.push({ code: code, desc: desc, domain: domain, at: Date.now() });
    LS.set('group', group);
    renderGroup();
    toast(t('addedTitle'), t('addedBody'));
  }

  function renderGroup() {
    $('#grp-count').textContent = String(group.length);
    $('#grp-items').textContent = plural(group.length, 'grpItems', 'grpItemsOne');
    $('#groupactions').hidden = group.length === 0;

    if (!group.length) {
      $('#grouplist').innerHTML = '<li style="grid-template-columns:1fr;border:0;padding:0">' +
        '<div class="empty">' + esc(t('grpEmpty')) + '</div></li>';
      return;
    }

    $('#grouplist').innerHTML = group.map(function (g, i) {
      return '<li data-domain="' + esc(g.domain) + '">' +
        '<span class="grouplist__code mono">' + esc(g.code) + '</span>' +
        '<span class="grouplist__desc">' + esc(g.desc) + '</span>' +
        '<button class="grouplist__rm" type="button" data-rm="' + i + '" aria-label="Remover">×</button>' +
        '</li>';
    }).join('');

    $$('[data-rm]', $('#grouplist')).forEach(function (b) {
      b.addEventListener('click', function () {
        group.splice(Number(b.getAttribute('data-rm')), 1);
        LS.set('group', group);
        renderGroup();
        toast(t('removedTitle'), t('removedBody'));
      });
    });
  }

  function copy(text) {
    var done = function () { toast(t('copiedTitle'), t('copiedBody')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else { fallback(); }

    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) done(); else toast(t('badTitle'), t('copyFail'), 'error');
    }
  }

  $('#btn-copy').addEventListener('click', function () {
    copy(group.map(function (g) { return g.code + '\t' + g.desc; }).join('\n'));
  });

  $('#btn-csv').addEventListener('click', function () {
    var q = function (s) { return '"' + String(s).replace(/"/g, '""') + '"'; };
    var rows = [['codigo', 'dominio', 'descricao'].map(q).join(',')];
    group.forEach(function (g) { rows.push([g.code, g.domain, g.desc].map(q).join(',')); });

    var blob = new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'cbdf-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast(t('csvTitle'), t('csvBody'));
  });

  $('#btn-print').addEventListener('click', function () { window.print(); });

  $('#btn-clear').addEventListener('click', function () {
    group = [];
    LS.set('group', group);
    renderGroup();
    toast(t('clearedTitle'), t('clearedBody'));
  });

  /* ======================================================= SEARCH ======= */

  var INDEX = [];
  DATA.domains.forEach(function (d) {
    d.entries.forEach(function (e) {
      var hay = [e.cod, e.titulo, d.label, e.tipo];
      e.status.forEach(function (s) { hay.push(s.cod, s.titulo); });
      e.blocos.forEach(function (b) {
        hay.push(b.label);
        b.qual.forEach(function (q) {
          hay.push(q.d);
          if (q.sub) q.sub.forEach(function (x) { hay.push(x.d); });
        });
      });
      INDEX.push({
        domain: d, entry: e,
        hay: hay.join(' ').toLowerCase(),
        quals: e.blocos.reduce(function (n, b) { return n + b.qual.length; }, 0)
      });
    });
  });

  var COMBINING = /[\u0300-\u036f]/g;

  // Accent- and case-insensitive fold. Applied per character so the folded
  // string keeps a 1:1 index mapping with the original — that is what lets
  // highlight() map a match back onto the untouched source text.
  function fold(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s[i].toLowerCase().normalize('NFD').replace(COMBINING, '');
      out += (c.length === 1 ? c : (c[0] || s[i]));
    }
    return out;
  }

  function norm(s) { return fold(String(s)); }

  var filterDomain = null;

  function renderChips() {
    var all = '<button class="chip" type="button" data-chip="" aria-pressed="' +
      (filterDomain === null) + '">' + esc(t('chipAll')) + ' · ' + S.codes + '</button>';
    $('#chips').innerHTML = all + DATA.domains.map(function (d) {
      return '<button class="chip" type="button" data-domain="' + d.key + '" data-chip="' + d.key +
        '" aria-pressed="' + (filterDomain === d.key) + '">' +
        esc((t('domLabel') && t('domLabel')[d.key]) || d.label) + ' · ' + d.entries.length + '</button>';
    }).join('');

    $$('[data-chip]', $('#chips')).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-chip');
        filterDomain = k === '' ? null : k;
        renderChips();
        renderCards();
      });
    });
  }

  // Marks every occurrence of every term. Matching happens on the folded
  // string; because fold() is length-preserving the hit offsets apply
  // directly to the original text, so accents survive in the output.
  function highlight(text, terms) {
    text = String(text);
    if (!terms.length) return esc(text);

    var folded = fold(text);
    var ranges = [];

    terms.forEach(function (term) {
      if (!term) return;
      var from = 0, i;
      while ((i = folded.indexOf(term, from)) !== -1) {
        ranges.push([i, i + term.length]);
        from = i + term.length;
      }
    });
    if (!ranges.length) return esc(text);

    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [ranges[0]];
    for (var k = 1; k < ranges.length; k++) {
      var last = merged[merged.length - 1];
      if (ranges[k][0] <= last[1]) last[1] = Math.max(last[1], ranges[k][1]);
      else merged.push(ranges[k]);
    }

    var out = '', cur = 0;
    merged.forEach(function (r) {
      out += esc(text.slice(cur, r[0])) + '<mark>' + esc(text.slice(r[0], r[1])) + '</mark>';
      cur = r[1];
    });
    return out + esc(text.slice(cur));
  }

  function renderCards() {
    var raw = $('#q').value.trim();
    var terms = norm(raw).split(/\s+/).filter(Boolean);

    var hits = INDEX.filter(function (r) {
      if (filterDomain && r.domain.key !== filterDomain) return false;
      if (!terms.length) return true;
      var h = norm(r.hay);
      return terms.every(function (term) { return h.indexOf(term) !== -1; });
    });

    $('#find-count').textContent = String(hits.length);
    $('#find-res').textContent = plural(hits.length, 'findRes', 'findResOne');

    if (!hits.length) {
      $('#cards').innerHTML = '<div class="empty" style="grid-column:1/-1">' + esc(t('findNone')) + '</div>';
      return;
    }

    $('#cards').innerHTML = hits.map(function (r) {
      var e = r.entry;
      return '<article class="card" data-domain="' + r.domain.key + '">' +
        '<div class="card__top">' +
          '<span class="card__cod mono">' + highlight(e.cod, terms) + '</span>' +
          '<span class="card__dom">' + esc((t('domLabel') && t('domLabel')[r.domain.key]) || r.domain.label) + '</span>' +
        '</div>' +
        '<h3 class="card__title">' + highlight(clinical('cod.' + e.cod) || e.titulo, terms) + '</h3>' +
        '<ul class="card__blocks">' +
          e.blocos.map(function (b, i) {
            return '<li><b>B' + (i + 1) + '</b><span>' + highlight(clinical('bloco.' + e.cod + '.b' + i) || b.label, terms) + '</span></li>';
          }).join('') +
        '</ul>' +
        '<div class="card__meta">' +
          '<span>' + e.status.length + ' ' + esc(t('cardStatuses')) + '</span>' +
          '<span>' + r.quals + ' ' + esc(t('cardQuals')) + '</span>' +
          (e.tipo ? '<span class="mono">' + esc(tipoLabel(e.tipo)) + '</span>' : '') +
        '</div>' +
        '<button class="card__go" type="button" data-open="' + r.domain.key + '|' + e.cod + '">' +
          esc(t('cardOpen')) + '</button>' +
        '</article>';
    }).join('');

    $$('[data-open]', $('#cards')).forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-open').split('|');
        openInClassifier(p[0], p[1]);
      });
    });
  }

  function openInClassifier(domainKey, cod) {
    location.hash = '#/classificador';
    setTimeout(function () {
      var ds = $('#s-dominio');
      ds.value = domainKey;
      ds.dispatchEvent(new Event('change'));
      var cs = $('#s-codA1');
      cs.value = cod;
      cs.dispatchEvent(new Event('change'));
      $('#s-codA2').focus();
    }, 40);
  }

  $('#q').addEventListener('input', renderCards);
  $('#btn-qclear').addEventListener('click', function () {
    $('#q').value = '';
    filterDomain = null;
    renderChips();
    renderCards();
    $('#q').focus();
  });

  /* =================================================== CALCULATOR ======= */

  /* Banding algorithm reproduced from the reference implementation:
     thresholds at 4%, 24%, 49% and 95% of the span between the "no change"
     and "complete change" anchors. "Indirect" means the LOW end of the
     instrument is the problem (e.g. MRC 0 = no contraction), so the bands
     run the other way. */
  function bands(none, full, dir) {
    var lo = Math.min(none, full), hi = Math.max(none, full);
    var b0 = Math.round(lo + 0.04 * (hi - lo));
    var b1 = Math.round(lo + 0.24 * (hi - lo));
    var b2 = Math.round(lo + 0.49 * (hi - lo));
    var b3 = Math.floor(lo + 0.95 * (hi - lo));

    if (dir === 'I') {
      return [
        { q: 0, min: b3 + 1, max: hi },
        { q: 1, min: b2 + 1, max: b3 },
        { q: 2, min: b1 + 1, max: b2 },
        { q: 3, min: b0 + 1, max: b1 },
        { q: 4, min: lo,     max: b0 }
      ];
    }
    return [
      { q: 0, min: lo,     max: b0 },
      { q: 1, min: b0 + 1, max: b1 },
      { q: 2, min: b1 + 1, max: b2 },
      { q: 3, min: b2 + 1, max: b3 },
      { q: 4, min: b3 + 1, max: hi }
    ];
  }

  function renderCalc() {
    var dir = $('#c-dir').value;
    $('#c-dirhint').textContent = dir === 'I' ? t('cHintI') : t('cHintD');

    var noneV = $('#c-none').value, fullV = $('#c-full').value, scoreV = $('#c-score').value;
    var none = Number(noneV), full = Number(fullV), score = Number(scoreV);

    if (noneV === '' || fullV === '' || isNaN(none) || isNaN(full)) {
      $('#c-out').innerHTML = '<div class="notice">' + esc(t('cEmpty')) + '</div>';
      return;
    }

    var rows = bands(none, full, dir);
    var hit = null;
    if (scoreV !== '' && !isNaN(score)) {
      rows.forEach(function (r) { if (score >= r.min && score <= r.max) hit = r.q; });
    }

    var names = [t('cq0'), t('cq1'), t('cq2'), t('cq3'), t('cq4')];

    var html = '<table class="qtable"><thead><tr>' +
      '<th>' + esc(t('cQ')) + '</th><th>' + esc(t('cRange')) + '</th><th>' + esc(t('cClass')) + '</th>' +
      '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr' + (hit === r.q ? ' class="is-hit"' : '') + '><td>' + r.q + '</td>' +
          '<td>' + r.min + ' – ' + r.max + '</td><td>' + esc(names[r.q]) + '</td></tr>';
      }).join('') +
      '</tbody></table>';

    if (hit !== null) {
      html += '<div class="qout"><span>' + esc(t('cSuggest')) + '</span><b>' + hit + '</b></div>';
    } else if (scoreV !== '') {
      html += '<div class="notice" style="margin-top:1rem">' + esc(t('cOut')) + '</div>';
    }

    $('#c-out').innerHTML = html;
  }

  ['#c-dir', '#c-none', '#c-full', '#c-score'].forEach(function (s) {
    $(s).addEventListener('input', renderCalc);
    $(s).addEventListener('change', renderCalc);
  });

  var lastFocus = null;
  function openCalc() {
    lastFocus = document.activeElement;
    $('#calc').hidden = false;
    renderCalc();
    $('#c-inst').focus();
  }
  function closeCalc() {
    $('#calc').hidden = true;
    if (lastFocus) lastFocus.focus();
  }

  $('#fab').addEventListener('click', openCalc);
  $('#calc-x').addEventListener('click', closeCalc);
  $('#calc').addEventListener('mousedown', function (e) {
    if (e.target === $('#calc')) closeCalc();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('#calc').hidden) closeCalc();
  });

  /* ================================================== SUGGESTIONS ======= */

  var suggestions = LS.get('suggestions', []);

  function renderSuggestCount() {
    $('#sg-out').innerHTML = suggestions.length
      ? '<p class="eyebrow" style="margin-top:1rem">' + suggestions.length + ' ' +
        esc(plural(suggestions.length, 'hpSaved', 'hpSavedOne')) + '</p>'
      : '';
  }

  $('#suggest').addEventListener('submit', function (e) {
    e.preventDefault();
    var nome = $('#sg-nome').value.trim();
    var msg = $('#sg-msg').value.trim();
    if (!nome || !msg) {
      toast(t('hpBadTitle'), t('hpBadBody'), 'error');
      (!nome ? $('#sg-nome') : $('#sg-msg')).focus();
      return;
    }
    suggestions.push({
      nome: nome, tipo: $('#sg-tipo').value, cod: $('#sg-cod').value.trim(),
      msg: msg, at: new Date().toISOString()
    });
    LS.set('suggestions', suggestions);
    e.target.reset();
    renderSuggestCount();
    toast(t('hpOkTitle'), t('hpOkBody'));
  });

  /* ======================================================== BOOT ======== */

  $$('.lang button').forEach(function (b) {
    b.addEventListener('click', function () {
      lang = b.getAttribute('data-lang');
      LS.set('lang', lang);
      applyLang();
    });
  });

  capturePtHtml();
  route();
  applyLang();
  renderPlate();
  renderGroup();

  // expose a tiny surface for verification
  window.__cbdf = { bands: bands, stats: S, state: function () { return st; }, code: codeFull, desc: descFull };

  /* Shared surface for feature modules. Deliberately small: translation,
     escaping, toasts, storage, the folding used by search, and the current
     language plus a change hook. */
  window.CBDF_APP = {
    t: t,
    esc: esc,
    toast: toast,
    LS: LS,
    fold: fold,
    lang: function () { return lang; },
    onLang: function (fn) { langListeners.push(fn); }
  };
})();
