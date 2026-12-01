/* Panel: big-picture view over one, several or all statements.
   Uses window.FT (exposed by index.html). Reads data only; never writes to Firestore. */
(function () {
  'use strict';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var NONE_COLOR = '#7d8a96';
  var KEY = 'ft.panel.v1';

  /* 24x24 stroke icons, keyed by folded category name */
  var ICONS = {
    'yeme-icme': 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 2-3 5s1 4 3 4v9',
    'market': 'M3 4h2l2.4 11h10.2L20 7H6.3M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM18 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0z',
    'ulasim': 'M5 16v-5l2-5h10l2 5v5M3 16h18v3h-3M6 19H3M5 11h14M7.5 13.5h.01M16.5 13.5h.01',
    'fatura': 'M13 2 4 14h7l-1 8 9-12h-7z',
    'alisveris': 'M6 7h12l1 14H5zM9 7a3 3 0 0 1 6 0',
    'saglik': 'M12 8v8M8 12h8M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
    'sigorta': 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
    'eglence': 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
    'abonelik': 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h16M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4',
    'diger': 'M5 12h.01M12 12h.01M19 12h.01',
    'egitim': 'M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5M22 9v6',
    'araba': 'M5 16v-5l2-5h10l2 5v5M3 16h18v3h-3M6 19H3M5 11h14M7.5 13.5h.01M16.5 13.5h.01',
    'is': 'M3 8h18v12H3zM8 8V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3M3 13h18',
    'vergi': 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6M9 16h3',
    'kira': 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
    'ev': 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
    'seyahat': 'M2 16l20-8-3 9-6-2-3 5v-6l9-6',
    'giyim': 'M8 3l4 3 4-3 5 4-3 3-2-1v11H8V9l-2 1-3-3z',
    'akaryakit': 'M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 10h10M14 8l3 2v7a2 2 0 0 0 4 0V9l-3-3'
  };
  var ICON_NONE = 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01';
  var ICON_TAG = 'M3 12V3h9l9 9-9 9zM7.5 7.5h.01';

  var P = { sel: null, preset: 'last', cat: null };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved && Array.isArray(saved.sel)) { P.sel = saved.sel; P.preset = saved.preset || null; } } catch (e) {}
  function persist() { try { localStorage.setItem(KEY, JSON.stringify({ sel: P.sel, preset: P.preset })); } catch (e) {} }

  function norm(s) { return String(s).toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function iconOf(cat, NONE) { return cat === NONE ? ICON_NONE : (ICONS[norm(cat)] || ICON_TAG); }

  function hex(c) { var m = /^#?([0-9a-f]{6})$/i.exec(c); var n = m ? parseInt(m[1], 16) : 0x7d8a96; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(c, to, t) { var a = hex(c), b = hex(to); return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(',') + ')'; }

  function s(tag, attrs, kids) {
    var n = document.createElementNS(SVGNS, tag), k;
    for (k in attrs || {}) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function icon(d, size, color) {
    return s('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: color || '#fff', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, [s('path', { d: d })]);
  }
  function pct(part, total) { return total > 0 ? part * 100 / total : 0; }
  function pctText(v) { return v >= 10 || v === 0 ? Math.round(v) + '%' : v.toFixed(1).replace('.', ',') + '%'; }
  function shortMoney(k) {
    var v = k / 100;
    if (Math.abs(v) >= 1000) return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(v / 1000) + ' bin ₺';
    return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(v) + ' ₺';
  }

  /* Sum transactions of the given periods by category. */
  function aggregate(FT, ids) {
    var S = FT.S, NONE = FT.NONE, out = { total: 0, count: 0, by: {}, cnt: {}, tx: [] };
    ids.forEach(function (id) {
      var p = S.periods[id]; if (!p) return;
      p.tx.forEach(function (t) {
        var c = FT.catOf(t) || NONE;
        out.total += t.a; out.count++;
        out.by[c] = (out.by[c] || 0) + t.a; out.cnt[c] = (out.cnt[c] || 0) + 1;
        out.tx.push({ t: t, c: c, pid: id });
      });
    });
    out.order = Object.keys(out.by).filter(function (c) { return out.by[c] > 0; }).sort(function (a, b) { return out.by[b] - out.by[a]; });
    return out;
  }

  /* Greedy circle packing: each circle touches an earlier one, as close to the centre as possible. */
  function pack(items, gap, narrow) {
    var wx = narrow ? 1.3 : 0.7, wy = narrow ? 0.75 : 1.25;
    var placed = [];
    items.forEach(function (it, i) {
      if (!i) { it.x = 0; it.y = 0; placed.push(it); return; }
      var best = null, bestScore = Infinity;
      placed.forEach(function (p) {
        for (var k = 0; k < 48; k++) {
          var a = k * Math.PI / 24 + i * 0.37, d = p.r + it.r + gap;
          var x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, ok = true;
          for (var j = 0; j < placed.length; j++) {
            var q = placed[j], dx = q.x - x, dy = q.y - y;
            if (Math.sqrt(dx * dx + dy * dy) < q.r + it.r + gap - 0.01) { ok = false; break; }
          }
          var score = x * x * wx + y * y * wy;
          if (ok && score < bestScore) { bestScore = score; best = { x: x, y: y }; }
        }
      });
      it.x = best.x; it.y = best.y; placed.push(it);
    });
    return placed;
  }

  function colorFor(FT, c) { return c === FT.NONE ? NONE_COLOR : FT.colorOf(c); }
  function nameFor(FT, c) { return c === FT.NONE ? 'Kategorisiz' : c; }

  function bubbles(FT, agg, prevAgg, rerender) {
    var order = agg.order;
    var svg = s('svg', { role: 'img', 'aria-label': 'Kategori baloncukları' });
    if (!order.length) return svg;
    var max = agg.by[order[0]], R = 150, MINR = 30;
    var items = order.map(function (c) { return { c: c, r: Math.max(MINR, R * Math.sqrt(agg.by[c] / max)) }; });
    var narrow = window.matchMedia('(max-width: 700px)').matches;
    pack(items, 12, narrow);

    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    items.forEach(function (b) { minX = Math.min(minX, b.x - b.r); minY = Math.min(minY, b.y - b.r); maxX = Math.max(maxX, b.x + b.r); maxY = Math.max(maxY, b.y + b.r); });
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, pad = narrow ? 24 : 60;
    var w = maxX - minX + pad * 2, h = maxY - minY + pad * 2;
    if (!narrow) w = Math.max(w, h * 1.45);   /* keep a wide stage on desktop */
    svg.setAttribute('viewBox', [cx - w / 2, cy - h / 2, w, h].join(' '));

    var defs = s('defs', {}, [
      s('filter', { id: 'pn-glow', x: '-60%', y: '-60%', width: '220%', height: '220%' }, [s('feGaussianBlur', { stdDeviation: 22 })])
    ]);
    svg.appendChild(defs);

    /* orbit rings, like the reference */
    var spread = Math.max(maxX - minX, maxY - minY) / 2;
    [0.62, 0.86, 1.12].forEach(function (f) {
      svg.appendChild(s('circle', { cx: cx, cy: cy, r: spread * f, fill: 'none', stroke: 'rgba(255,255,255,.07)', 'stroke-width': 1.2 }));
    });

    items.forEach(function (b, i) {
      var c = b.c, col = colorFor(FT, c), amount = agg.by[c], share = pct(amount, agg.total);
      var gid = 'pn-g' + i;
      defs.appendChild(s('radialGradient', { id: gid, cx: '34%', cy: '28%', r: '78%' }, [
        s('stop', { offset: '0%', 'stop-color': mix(col, '#ffffff', 0.45) }),
        s('stop', { offset: '45%', 'stop-color': col }),
        s('stop', { offset: '100%', 'stop-color': mix(col, '#140a3a', 0.62) })
      ]));
      var sel = P.cat === c;
      var g = s('g', { class: 'pn-bub' + (P.cat && !sel ? ' dim' : ''), tabindex: 0, role: 'button', 'aria-pressed': sel ? 'true' : 'false', style: 'animation-delay:' + (i * 45) + 'ms' });
      g.appendChild(s('title', {}, [nameFor(FT, c) + ' · ' + FT.money(amount) + ' · ' + pctText(share) + ' · ' + agg.cnt[c] + ' harcama']));
      g.appendChild(s('circle', { cx: b.x, cy: b.y, r: b.r * 0.95, fill: col, opacity: 0.55, filter: 'url(#pn-glow)' }));
      g.appendChild(s('circle', { class: 'sph', cx: b.x, cy: b.y, r: b.r, fill: 'url(#' + gid + ')' }));
      g.appendChild(s('circle', { class: 'sel', cx: b.x, cy: b.y, r: b.r + 5, fill: 'none', stroke: '#fff', 'stroke-width': 2 }));

      /* inner dark disc with share ring and icon */
      var big = b.r >= 70;
      var ri = big ? b.r * 0.36 : b.r * 0.62;
      var dcy = big ? b.y - b.r * 0.2 : b.y;
      g.appendChild(s('circle', { cx: b.x, cy: dcy, r: ri, fill: '#0a0b12', 'fill-opacity': 0.88 }));
      var rr = ri * 0.8, circ = 2 * Math.PI * rr, light = mix(col, '#ffffff', 0.55);
      g.appendChild(s('circle', { cx: b.x, cy: dcy, r: rr, fill: 'none', stroke: 'rgba(255,255,255,.13)', 'stroke-width': Math.max(2, ri * 0.1) }));
      g.appendChild(s('circle', { cx: b.x, cy: dcy, r: rr, fill: 'none', stroke: light, 'stroke-width': Math.max(2, ri * 0.1), 'stroke-linecap': 'round',
        'stroke-dasharray': (circ * Math.max(share, 0.5) / 100) + ' ' + circ, transform: 'rotate(-90 ' + b.x + ' ' + dcy + ')' }));
      var isz = ri * 0.82, showPct = ri >= 24;
      var ic = icon(iconOf(c, FT.NONE), isz, '#fff');
      ic.setAttribute('x', b.x - isz / 2); ic.setAttribute('y', dcy - isz / 2 - (showPct ? ri * 0.2 : 0));
      if (showPct) { ic.setAttribute('width', isz * 0.62); ic.setAttribute('height', isz * 0.62); ic.setAttribute('x', b.x - isz * 0.31); ic.setAttribute('y', dcy - isz * 0.5); }
      g.appendChild(ic);
      if (showPct) g.appendChild(s('text', { x: b.x, y: dcy + ri * 0.42, 'text-anchor': 'middle', fill: '#fff', 'font-size': ri * 0.3, 'font-weight': 600, 'font-family': 'Sora, sans-serif' }, [pctText(share)]));

      /* name and amount below the disc on big bubbles */
      if (big) {
        g.appendChild(s('text', { x: b.x, y: b.y + b.r * 0.34, 'text-anchor': 'middle', fill: 'rgba(255,255,255,.88)', 'font-size': Math.min(17, b.r * 0.15), 'font-family': 'IBM Plex Sans, sans-serif' }, [nameFor(FT, c)]));
        g.appendChild(s('text', { x: b.x, y: b.y + b.r * 0.56, 'text-anchor': 'middle', fill: '#fff', 'font-size': Math.min(24, b.r * 0.2), 'font-weight': 700, 'font-family': 'Sora, sans-serif' }, [shortMoney(amount)]));
        if (prevAgg) {
          var pv = prevAgg.by[c] || 0;
          if (pv > 0) {
            var d = pct(amount - pv, pv);
            g.appendChild(s('text', { x: b.x, y: b.y + b.r * 0.72, 'text-anchor': 'middle', fill: d > 0 ? '#ffb3bb' : '#a6f0cf', 'font-size': Math.min(13, b.r * 0.11) }, [(d > 0 ? '▲ ' : '▼ ') + pctText(Math.abs(d))]));
          }
        }
      } else if (b.r >= 44) {
        g.appendChild(s('text', { x: b.x, y: b.y + b.r * 0.86, 'text-anchor': 'middle', fill: 'rgba(255,255,255,.9)', 'font-size': 11, 'font-family': 'IBM Plex Sans, sans-serif' }, [nameFor(FT, c).slice(0, 12)]));
      }

      function pick() { P.cat = P.cat === c ? null : c; rerender(); }
      g.addEventListener('click', pick);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      svg.appendChild(g);
    });
    return svg;
  }

  function donut(FT, agg) {
    var svg = s('svg', { viewBox: '0 0 160 160', 'aria-hidden': 'true' });
    var top = agg.order.slice(0, 4);
    top.forEach(function (c, i) {
      var r = 70 - i * 12, circ = 2 * Math.PI * r, share = pct(agg.by[c], agg.total), col = colorFor(FT, c);
      svg.appendChild(s('circle', { cx: 80, cy: 80, r: r, fill: 'none', stroke: 'rgba(255,255,255,.07)', 'stroke-width': 7 }));
      svg.appendChild(s('circle', { cx: 80, cy: 80, r: r, fill: 'none', stroke: mix(col, '#ffffff', 0.2), 'stroke-width': 7, 'stroke-linecap': 'round',
        'stroke-dasharray': (circ * Math.max(share, 1) / 100) + ' ' + circ, transform: 'rotate(-90 80 80)' }));
    });
    svg.appendChild(s('circle', { cx: 80, cy: 80, r: 24, fill: '#0a0b12' }));
    if (top[0]) { var ic = icon(iconOf(top[0], FT.NONE), 22, '#fff'); ic.setAttribute('x', 69); ic.setAttribute('y', 69); svg.appendChild(ic); }
    return svg;
  }

  function chipLabel(FT, p) { return FT.periodTitle(p).replace(' ekstresi', ''); }

  function render(main) {
    var FT = window.FT, S = FT.S, el = FT.el, NONE = FT.NONE;
    var ids = FT.periodIds();
    function rerender() { persist(); FT.render(); }

    /* resolve selection */
    if (P.preset === 'last') P.sel = ids.slice(0, 1);
    else if (P.preset === 'three') P.sel = ids.slice(0, 3);
    else if (P.preset === 'all') P.sel = ids.slice();
    P.sel = (P.sel || []).filter(function (id) { return S.periods[id]; });
    if (!P.sel.length) { P.preset = 'last'; P.sel = ids.slice(0, 1); }
    var sel = ids.filter(function (id) { return P.sel.indexOf(id) >= 0; });

    /* previous window of the same length, for the trend arrows */
    var lastAt = ids.indexOf(sel[sel.length - 1]);
    var prevIds = ids.slice(lastAt + 1, lastAt + 1 + sel.length);
    var agg = aggregate(FT, sel);
    var prev = prevIds.length === sel.length ? aggregate(FT, prevIds) : null;
    if (P.cat && !agg.by[P.cat]) P.cat = null;

    var root = el('div', { class: 'pn' });

    /* presets + statement chips */
    function preset(key, text) {
      return el('button', { type: 'button', 'aria-pressed': P.preset === key ? 'true' : 'false', onclick: function () { P.preset = key; P.cat = null; rerender(); }, text: text });
    }
    root.appendChild(el('div', { class: 'pn-bar' }, [
      el('h2', { text: 'Harcama paneli' }),
      el('div', { class: 'pn-presets', role: 'group', 'aria-label': 'Hazır seçim' }, [
        preset('last', 'Son ekstre'), preset('three', 'Son 3'), preset('all', 'Tümü (' + ids.length + ')')
      ])
    ]));
    var chips = el('div', { class: 'pn-chips', role: 'group', 'aria-label': 'Ekstre seçimi' });
    ids.forEach(function (id) {
      var p = S.periods[id], on = sel.indexOf(id) >= 0;
      var sum = p.tx.reduce(function (a, t) { return a + t.a; }, 0);
      chips.appendChild(el('button', { class: 'pn-chip', type: 'button', 'aria-pressed': on ? 'true' : 'false', title: FT.periodSub(p),
        onclick: function () {
          var next = on ? sel.filter(function (x) { return x !== id; }) : sel.concat([id]);
          if (!next.length) return;
          P.sel = next; P.preset = null; P.cat = null; rerender();
        } }, [el('b', { text: chipLabel(FT, p) }), el('span', { class: 'num', text: FT.money(sum) })]));
    });
    root.appendChild(chips);

    /* left column + bubbles */
    var grid = el('div', { class: 'pn-grid' });
    var left = el('div', { class: 'pn-left' });

    var sumKids = [donut(FT, agg), el('div', { class: 'lbl', text: sel.length === 1 ? chipLabel(FT, S.periods[sel[0]]) + ' toplamı' : sel.length + ' ekstre toplamı' }), el('div', { class: 'big num', text: FT.money(agg.total) })];
    if (prev && prev.total > 0) {
      var d = pct(agg.total - prev.total, prev.total);
      sumKids.push(el('div', { class: 'pn-delta ' + (d > 0 ? 'up' : 'down'), text: (d > 0 ? '▲ ' : '▼ ') + pctText(Math.abs(d)) + ' önceki ' + (sel.length === 1 ? 'ekstreye' : sel.length + ' ekstreye') + ' göre' }));
      sumKids.push(el('div', { class: 'muted', style: 'font-size:12px', text: 'Önceki: ' + FT.money(prev.total) }));
    }
    left.appendChild(el('section', { class: 'pn-card pn-sum' }, sumKids));

    var table = el('div', { class: 'pn-table' });
    agg.order.forEach(function (c) {
      var col = colorFor(FT, c), arrow = null;
      if (prev) {
        var pv = prev.by[c] || 0, cv = agg.by[c];
        arrow = pv === cv ? null : cv > pv ? 'up' : 'down';
      }
      table.appendChild(el('button', { class: 'pn-row', type: 'button', 'aria-pressed': P.cat === c ? 'true' : 'false', onclick: function () { P.cat = P.cat === c ? null : c; rerender(); } }, [
        el('span', { class: 'pn-ico', style: 'background:' + col }, [icon(iconOf(c, NONE), 14, '#fff')]),
        el('span', { class: 'nm', text: nameFor(FT, c) }),
        el('span', { class: 'ct num', text: pctText(pct(agg.by[c], agg.total)) }),
        el('span', { class: 'num', text: FT.money(agg.by[c]) }),
        el('span', { class: 'ar ' + (arrow || ''), 'aria-label': arrow === 'up' ? 'arttı' : arrow === 'down' ? 'azaldı' : null, text: arrow === 'up' ? '▲' : arrow === 'down' ? '▼' : '' })
      ]));
    });
    left.appendChild(el('section', { class: 'pn-card' }, [el('h2', { text: 'Kategoriler' }), table]));
    grid.appendChild(left);

    var stage = el('section', { class: 'pn-card pn-stage' }, [el('div', { class: 'hint', text: 'Kategori dağılımı' })]);
    stage.appendChild(bubbles(FT, agg, prev, rerender));
    grid.appendChild(stage);
    root.appendChild(grid);

    /* KPIs */
    var spends = agg.tx.filter(function (o) { return o.t.a > 0; });
    var biggest = spends.slice().sort(function (a, b) { return b.t.a - a.t.a; })[0];
    var inst = agg.tx.filter(function (o) { return o.t.i; });
    var instSum = inst.reduce(function (a, o) { return a + o.t.a; }, 0);
    var topCat = agg.order[0];
    function kpi(cap, val, sub) { return el('section', { class: 'pn-card pn-kpi' }, [el('div', { class: 'cap', text: cap }), el('div', { class: 'val num', text: val }), el('div', { class: 'sub', text: sub })]); }
    root.appendChild(el('div', { class: 'pn-kpis' }, [
      kpi('Harcama sayısı', String(agg.count), 'Ortalama ' + FT.money(agg.count ? Math.round(agg.total / agg.count) : 0)),
      kpi('Ekstre ortalaması', FT.money(Math.round(agg.total / sel.length)), sel.length + ' ekstre'),
      kpi('En büyük kategori', topCat ? nameFor(FT, topCat) : '—', topCat ? FT.money(agg.by[topCat]) + ' · ' + pctText(pct(agg.by[topCat], agg.total)) : ''),
      kpi('En büyük harcama', biggest ? FT.money(biggest.t.a) : '—', biggest ? FT.labelOf(biggest.t) + ' · ' + FT.shortDate(biggest.t.d) : ''),
    ]));

    /* per-statement stacked bars + top transactions */
    var stack = el('div', { class: 'pn-stack' });
    sel.forEach(function (id) {
      var one = aggregate(FT, [id]), bar = el('div', { class: 'bar' });
      one.order.forEach(function (c) {
        bar.appendChild(el('i', { style: 'width:' + pct(one.by[c], one.total) + '%;background:' + colorFor(FT, c) + (P.cat && P.cat !== c ? ';opacity:.25' : ''), title: nameFor(FT, c) + ' · ' + FT.money(one.by[c]) }));
      });
      stack.appendChild(el('div', {}, [el('div', { class: 'head' }, [el('span', { text: chipLabel(FT, S.periods[id]) }), el('span', { class: 'num', text: FT.money(one.total) })]), bar]));
    });

    var listTx = agg.tx.filter(function (o) { return !P.cat || o.c === P.cat; }).sort(function (a, b) { return b.t.a - a.t.a; }).slice(0, 12);
    var list = el('div', { class: 'pn-tx' });
    if (!listTx.length) list.appendChild(el('div', { class: 'pn-empty', text: 'Harcama yok.' }));
    listTx.forEach(function (o) {
      list.appendChild(el('div', { class: 'it' }, [
        el('span', { class: 'pn-ico', style: 'background:' + colorFor(FT, o.c) }, [icon(iconOf(o.c, NONE), 14, '#fff')]),
        el('span', { class: 'nm' }, [FT.labelOf(o.t), el('small', { text: FT.shortDate(o.t.d) + (o.t.i ? ' · taksit ' + o.t.i[0] + '/' + o.t.i[1] : '') })]),
        el('span', { class: 'num', text: FT.money(o.t.a) })
      ]));
    });
    var listHead = P.cat ? nameFor(FT, P.cat) + ' · en büyük harcamalar' : 'En büyük harcamalar';
    root.appendChild(el('div', { class: 'pn-two' }, [
      el('section', { class: 'pn-card' }, [el('h2', { text: 'Ekstre bazında' }), stack, inst.length ? el('p', { class: 'muted', style: 'font-size:13px;margin:14px 0 0', text: 'Taksitli: ' + inst.length + ' harcama, ' + FT.money(instSum) }) : null]),
      el('section', { class: 'pn-card' }, [el('h2', { text: listHead }), list])
    ]));

    main.appendChild(root);
  }

  window.FTPanel = { render: render };
  /* re-pack bubbles when the screen crosses the phone breakpoint */
  var mq = window.matchMedia('(max-width: 700px)');
  (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(function () {
    if (location.hash === '#panel' && window.FT) window.FT.render();
  });
})();
