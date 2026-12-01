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

  function colorFor(FT, c) { return c === FT.NONE ? NONE_COLOR : FT.colorOf(c); }
  function nameFor(FT, c) { return c === FT.NONE ? 'Kategorisiz' : c; }

  /* HSL helpers for merchant shades inside a category */
  function toHsl(c) {
    var a = hex(c).map(function (v) { return v / 255; }), r = a[0], g = a[1], b = a[2];
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s * 100, l * 100];
  }
  function hsl(h, s, l, a) {
    h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)); l = Math.max(0, Math.min(100, l));
    return 'hsla(' + h.toFixed(1) + ',' + s.toFixed(1) + '%,' + l.toFixed(1) + '%,' + (a == null ? 1 : a) + ')';
  }
  /* j-th of n merchants: spread hue ±48° around the category hue, step lightness in three bands */
  function shade(base, j, n) {
    var t = n > 1 ? j / (n - 1) - 0.5 : 0;
    return { h: base[0] + t * 96, s: Math.max(base[1], 62) + (j % 2 ? -10 : 8), l: Math.min(66, Math.max(44, base[2])) + [8, -8, 0][j % 3] };
  }

  /* ---------- zoom navigation: #panel/<category> ---------- */
  var ZNONE = '_';
  function zoomFromHash(NONE) { var m = /^#panel\/(.+)$/.exec(location.hash); if (!m) return null; var v = decodeURIComponent(m[1]); return v === ZNONE ? NONE : v; }
  function goIn(c, NONE) { P.pushed = true; P.merchant = null; location.hash = 'panel/' + encodeURIComponent(c === NONE ? ZNONE : c); window.scrollTo(0, 0); }
  function goBack() {
    var FT = window.FT; P.backFrom = FT ? zoomFromHash(FT.NONE) : null; P.merchant = null;
    if (P.pushed) { P.pushed = false; history.back(); } else location.hash = 'panel';
  }
  function reduced() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function animateViewBox(svg, from, to, ms, done) {
    if (reduced()) { svg.setAttribute('viewBox', to.join(' ')); if (done) done(); return; }
    var t0 = null;
    function step(t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      svg.setAttribute('viewBox', from.map(function (v, i) { return v + (to[i] - v) * e; }).join(' '));
      if (k < 1) requestAnimationFrame(step); else if (done) done();
    }
    requestAnimationFrame(step);
  }
  document.addEventListener('keydown', function (e) {
    if (!/^#panel\//.test(location.hash) || e.defaultPrevented) return;
    if (e.key !== 'Backspace' && e.key !== 'Escape') return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var veil = document.getElementById('veil'); if (veil && !veil.hidden) return;
    e.preventDefault(); goBack();
  });

  /* merchants of one category, biggest first (same order the bubbles use for shades) */
  function merchantsOf(FT, agg, c) {
    var byM = {};
    agg.tx.forEach(function (o) { if (o.c !== c || o.t.a <= 0) return; var n = FT.labelOf(o.t); (byM[n] = byM[n] || []).push(o); });
    return Object.keys(byM).map(function (n) { var l = byM[n]; return { name: n, list: l, count: l.length, sum: l.reduce(function (a, o) { return a + o.t.a; }, 0) }; })
      .sort(function (a, b) { return b.sum - a.sum; });
  }

  /* Zoomed view of one category: merchants (with names) > transactions */
  function zoomBubbles(FT, agg, c, rerender) {
    var svg = s('svg', { role: 'img', class: 'pn-zoomin', 'aria-label': nameFor(FT, c) + ' işyerleri' });
    var ms = merchantsOf(FT, agg, c);
    if (!ms.length || !window.d3) return svg;
    var SIZE = 1000, base = toHsl(colorFor(FT, c));
    var root = window.d3.hierarchy({ children: ms.map(function (m, j) {
      return { m: m, j: j, children: m.count > 1 ? m.list.map(function (o) { return { o: o, value: o.t.a }; }) : null, value: m.count > 1 ? null : m.sum };
    }) }).sum(function (d) { return d.value || 0; }).sort(function (a, b) { return b.value - a.value; });
    window.d3.pack().size([SIZE, SIZE]).padding(function (d) { return d.depth === 0 ? 10 : 3; })(root);
    svg.setAttribute('viewBox', '-12 -12 1024 1024');
    svg.appendChild(s('defs', {}, [s('filter', { id: 'pn-glow2', x: '-40%', y: '-40%', width: '180%', height: '180%' }, [s('feGaussianBlur', { stdDeviation: 26 })])]));
    svg.appendChild(s('circle', { cx: root.x, cy: root.y, r: root.r * 0.95, fill: colorFor(FT, c), opacity: 0.22, filter: 'url(#pn-glow2)' }));
    svg.appendChild(s('circle', { cx: root.x, cy: root.y, r: root.r, fill: hsl(base[0], base[1], 18, 0.6), stroke: hsl(base[0], Math.max(base[1], 60), 62, 0.7), 'stroke-width': 2.5 }));
    var labels = [];
    (root.children || []).forEach(function (mn, i) {
      var m = mn.data.m, sh = shade(base, mn.data.j, ms.length), on = P.merchant === m.name;
      var g = s('g', { class: 'pn-bub' + (P.merchant && !on ? ' dim' : ''), tabindex: 0, role: 'button', 'aria-pressed': on ? 'true' : 'false', style: 'animation-delay:' + (120 + i * 25) + 'ms' });
      g.appendChild(s('title', {}, [m.name + ' · ' + FT.money(m.sum) + ' · ' + m.count + ' harcama']));
      if (mn.children) {
        g.appendChild(s('circle', { class: 'sph', cx: mn.x, cy: mn.y, r: mn.r, fill: hsl(sh.h, sh.s, sh.l - 14, 0.55), stroke: hsl(sh.h, sh.s, sh.l + 8, 0.6), 'stroke-width': 1.5 }));
        mn.children.forEach(function (tn, k) {
          var tg = s('circle', { cx: tn.x, cy: tn.y, r: tn.r, fill: hsl(sh.h + (k % 2 ? 6 : -6), sh.s, sh.l + 4 + (k % 3) * 3, 0.95) });
          tg.appendChild(s('title', {}, [m.name + ' · ' + FT.shortDate(tn.data.o.t.d) + ' · ' + FT.money(tn.data.o.t.a)]));
          g.appendChild(tg);
        });
      } else {
        g.appendChild(s('circle', { class: 'sph', cx: mn.x, cy: mn.y, r: mn.r, fill: hsl(sh.h, sh.s, sh.l, 0.95), stroke: hsl(sh.h, sh.s, sh.l + 14, 0.6), 'stroke-width': 1.5 }));
      }
      g.appendChild(s('circle', { class: 'sel', cx: mn.x, cy: mn.y, r: mn.r + 4, fill: 'none', stroke: '#fff', 'stroke-width': 2.5 }));
      function pick() { P.merchant = on ? null : m.name; rerender(); }
      g.addEventListener('click', pick);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      svg.appendChild(g);
      if (mn.r >= 34) labels.push({ mn: mn, m: m, dim: P.merchant && !on });
    });
    labels.forEach(function (L) {
      var mn = L.mn, fs = Math.max(11, Math.min(18, mn.r * 0.17)), max = Math.floor(mn.r * 1.7 / (fs * 0.6));
      var name = L.m.name.length > max ? L.m.name.slice(0, Math.max(3, max - 1)) + '…' : L.m.name;
      var amt = shortMoney(L.m.sum), w = Math.max(name.length * fs * 0.6, amt.length * fs * 0.62) + fs * 1.4, h = fs * 2.9;
      var lg = s('g', { 'pointer-events': 'none', class: L.dim ? 'pn-badge dim' : 'pn-badge' });
      lg.appendChild(s('rect', { x: mn.x - w / 2, y: mn.y - h / 2, width: w, height: h, rx: fs * 0.7, fill: 'rgba(8,9,16,.78)' }));
      lg.appendChild(s('text', { x: mn.x, y: mn.y - fs * 0.15, 'text-anchor': 'middle', fill: 'rgba(255,255,255,.9)', 'font-size': fs * 0.85, 'font-family': 'IBM Plex Sans, sans-serif' }, [name]));
      lg.appendChild(s('text', { x: mn.x, y: mn.y + fs * 1.0, 'text-anchor': 'middle', fill: '#fff', 'font-size': fs, 'font-weight': 700, 'font-family': 'Sora, sans-serif' }, [amt]));
      svg.appendChild(lg);
    });
    return svg;
  }

  /* Nested pack: categories > merchants > transactions (d3-hierarchy). */
  function bubbles(FT, agg, prevAgg, rerender) {
    var svg = s('svg', { role: 'img', 'aria-label': 'Kategori ve işyeri baloncukları' });
    if (!agg.order.length || !window.d3 || !window.d3.pack) return svg;
    var SIZE = 1000, NONE = FT.NONE;

    var cats = agg.order.map(function (c) {
      var byM = {};
      agg.tx.forEach(function (o) {
        if (o.c !== c || o.t.a <= 0) return;
        var name = FT.labelOf(o.t);
        (byM[name] = byM[name] || []).push(o);
      });
      var merchants = Object.keys(byM).map(function (name) {
        var list = byM[name];
        return { name: name, kind: 'm', children: list.length > 1 ? list.map(function (o) { return { kind: 't', o: o, value: o.t.a }; }) : null, value: list.length > 1 ? null : list[0].t.a, count: list.length, sum: list.reduce(function (a, o) { return a + o.t.a; }, 0) };
      }).sort(function (a, b) { return b.sum - a.sum; });
      return { kind: 'c', c: c, children: merchants };
    });

    var root = window.d3.hierarchy({ kind: 'root', children: cats })
      .sum(function (d) { return d.value || 0; })
      .sort(function (a, b) { return b.value - a.value; });
    window.d3.pack().size([SIZE, SIZE]).padding(function (d) { return d.depth === 0 ? 14 : d.depth === 1 ? 7 : 2; })(root);

    var pad = 8, fullVB = [-pad, -pad, SIZE + pad * 2, SIZE + pad * 2], backVB = null;
    svg.setAttribute('viewBox', fullVB.join(' '));
    var defs = s('defs', {}, [s('filter', { id: 'pn-glow', x: '-40%', y: '-40%', width: '180%', height: '180%' }, [s('feGaussianBlur', { stdDeviation: 14 })])]);
    svg.appendChild(defs);

    /* outer ring, like the reference */
    svg.appendChild(s('circle', { cx: root.x, cy: root.y, r: root.r, fill: 'rgba(120,110,255,.05)', stroke: 'rgba(255,255,255,.08)', 'stroke-width': 1.5 }));

    var labels = [];
    root.children.forEach(function (cn, i) {
      var c = cn.data.c, col = colorFor(FT, c), base = toHsl(col), amount = agg.by[c], share = pct(amount, agg.total);
      var sel = P.cat === c;
      var g = s('g', { class: 'pn-bub' + (P.cat && !sel ? ' dim' : ''), tabindex: 0, role: 'button', 'aria-pressed': sel ? 'true' : 'false', style: 'animation-delay:' + (i * 40) + 'ms' });
      g.appendChild(s('title', {}, [nameFor(FT, c) + ' · ' + FT.money(amount) + ' · ' + pctText(share) + ' · ' + agg.cnt[c] + ' harcama']));

      /* category: glow + tinted glass circle */
      g.appendChild(s('circle', { cx: cn.x, cy: cn.y, r: cn.r * 0.92, fill: col, opacity: 0.32, filter: 'url(#pn-glow)' }));
      g.appendChild(s('circle', { class: 'sph', cx: cn.x, cy: cn.y, r: cn.r, fill: hsl(base[0], base[1], 22, 0.55), stroke: hsl(base[0], Math.max(base[1], 60), 62, 0.75), 'stroke-width': 2 }));
      g.appendChild(s('circle', { class: 'sel', cx: cn.x, cy: cn.y, r: cn.r + 5, fill: 'none', stroke: '#fff', 'stroke-width': 2.5 }));

      /* merchants: distinct shades of the category hue; transactions: lighter dots */
      var ms = cn.children || [];
      ms.forEach(function (mn, j) {
        var sh = shade(base, j, ms.length);
        var mg = s('g', {});
        mg.appendChild(s('title', {}, [mn.data.name + ' · ' + FT.money(mn.data.sum) + ' · ' + mn.data.count + ' harcama · ' + nameFor(FT, c)]));
        if (mn.children) {
          mg.appendChild(s('circle', { cx: mn.x, cy: mn.y, r: mn.r, fill: hsl(sh.h, sh.s, sh.l - 14, 0.5), stroke: hsl(sh.h, sh.s, sh.l + 8, 0.55), 'stroke-width': 1 }));
          mn.children.forEach(function (tn, k) {
            mg.appendChild(s('circle', { cx: tn.x, cy: tn.y, r: tn.r, fill: hsl(sh.h + (k % 2 ? 6 : -6), sh.s, sh.l + 4 + (k % 3) * 3, 0.95) }));
          });
        } else {
          mg.appendChild(s('circle', { cx: mn.x, cy: mn.y, r: mn.r, fill: hsl(sh.h, sh.s, sh.l, 0.95), stroke: hsl(sh.h, sh.s, sh.l + 14, 0.6), 'stroke-width': 1 }));
        }
        g.appendChild(mg);
      });

      function pick() {
        var vb = [cn.x - cn.r - 12, cn.y - cn.r - 12, cn.r * 2 + 24, cn.r * 2 + 24];
        svg.classList.add('pn-zooming');
        animateViewBox(svg, fullVB, vb, 420, function () { goIn(c, FT.NONE); });
      }
      if (P.backFrom === c) backVB = [cn.x - cn.r - 12, cn.y - cn.r - 12, cn.r * 2 + 24, cn.r * 2 + 24];
      g.addEventListener('click', pick);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      svg.appendChild(g);
      labels.push({ cn: cn, c: c, col: col, share: share, amount: amount });
    });

    /* category badges on top of everything: icon + name + share (+ amount when room) */
    labels.forEach(function (L) {
      var cn = L.cn, big = cn.r >= 95, mid = cn.r >= 48;
      var lg = s('g', { class: 'pn-badge' + (P.cat && P.cat !== L.c ? ' dim' : ''), 'pointer-events': 'none' });
      if (mid) {
        var name = nameFor(FT, L.c), text = name + ' · ' + pctText(L.share);
        var fs = big ? 17 : 13, w = Math.min(cn.r * 1.7, text.length * fs * 0.58 + fs * 2.6), h = fs * 2;
        var by = cn.y - cn.r + h * 0.5 + 6;
        lg.appendChild(s('rect', { x: cn.x - w / 2, y: by - h / 2, width: w, height: h, rx: h / 2, fill: 'rgba(8,9,16,.86)', stroke: L.col, 'stroke-width': 1.5 }));
        var ic = icon(iconOf(L.c, FT.NONE), fs * 1.1, L.col);
        ic.setAttribute('x', cn.x - w / 2 + fs * 0.55); ic.setAttribute('y', by - fs * 0.55);
        lg.appendChild(ic);
        lg.appendChild(s('text', { x: cn.x + fs * 0.6, y: by + fs * 0.36, 'text-anchor': 'middle', fill: '#fff', 'font-size': fs, 'font-weight': 600, 'font-family': 'Sora, sans-serif' }, [text]));
        if (big) {
          var amt = shortMoney(L.amount), aw = amt.length * 10.5 + 22;
          lg.appendChild(s('rect', { x: cn.x - aw / 2, y: cn.y + cn.r - 40, width: aw, height: 28, rx: 14, fill: 'rgba(8,9,16,.8)' }));
          lg.appendChild(s('text', { x: cn.x, y: cn.y + cn.r - 21, 'text-anchor': 'middle', fill: '#fff', 'font-size': 16, 'font-weight': 700, 'font-family': 'Sora, sans-serif' }, [amt]));
        }
      } else {
        var rr = Math.max(11, cn.r * 0.42);
        lg.appendChild(s('circle', { cx: cn.x, cy: cn.y, r: rr, fill: 'rgba(8,9,16,.86)', stroke: L.col, 'stroke-width': 1.5 }));
        var ic2 = icon(iconOf(L.c, FT.NONE), rr * 1.1, L.col);
        ic2.setAttribute('x', cn.x - rr * 0.55); ic2.setAttribute('y', cn.y - rr * 0.55);
        lg.appendChild(ic2);
      }
      svg.appendChild(lg);
    });
    if (backVB) {
      svg.classList.add('no-pop');
      svg.setAttribute('viewBox', backVB.join(' '));
      requestAnimationFrame(function () { animateViewBox(svg, backVB, fullVB, 460); });
    }
    P.backFrom = null;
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

  function renderZoom(FT, root, agg, prev, c, sel, rerender) {
    var el = FT.el, S = FT.S, NONE = FT.NONE, col = colorFor(FT, c), base = toHsl(col);
    var ms = merchantsOf(FT, agg, c);
    if (P.merchant && !ms.some(function (m) { return m.name === P.merchant; })) P.merchant = null;
    var amount = agg.by[c], share = pct(amount, agg.total);
    var back = function () { goBack(); };

    root.appendChild(el('div', { class: 'pn-crumb' }, [
      el('button', { class: 'pn-back', type: 'button', onclick: back, 'aria-label': 'Geri' }, ['← Geri']),
      el('span', { class: 'muted', text: 'Harcama paneli' }), el('span', { class: 'muted', text: '/' }),
      el('b', { text: nameFor(FT, c) }),
      el('span', { class: 'pn-keyhint', text: 'Backspace / Esc ile geri dön' })
    ]));

    root.classList.add('pn-zoom');
    var grid = el('div', { class: 'pn-grid' }), left = el('div', { class: 'pn-left' });
    var sum = [
      el('span', { class: 'pn-ico pn-ico-lg', style: 'background:' + col }, [icon(iconOf(c, NONE), 26, '#fff')]),
      el('div', { class: 'lbl', text: nameFor(FT, c) }),
      el('div', { class: 'big num', text: FT.money(amount) }),
      el('div', { class: 'muted', style: 'font-size:13px', text: pctText(share) + ' · ' + agg.cnt[c] + ' harcama · ' + ms.length + ' işyeri' })
    ];
    if (prev && prev.by[c] > 0) {
      var d = pct(amount - prev.by[c], prev.by[c]);
      sum.push(el('div', { class: 'pn-delta ' + (d > 0 ? 'up' : 'down'), text: (d > 0 ? '▲ ' : '▼ ') + pctText(Math.abs(d)) + ' önceki döneme göre (' + FT.money(prev.by[c]) + ')' }));
    }
    left.appendChild(el('section', { class: 'pn-card pn-sum' }, sum));

    var table = el('div', { class: 'pn-table' });
    ms.forEach(function (m, j) {
      var sh = shade(base, j, ms.length);
      table.appendChild(el('button', { class: 'pn-row pn-mrow', type: 'button', 'aria-pressed': P.merchant === m.name ? 'true' : 'false',
        onclick: function () { P.merchant = P.merchant === m.name ? null : m.name; rerender(); } }, [
        el('span', { class: 'pn-dot', style: 'background:' + hsl(sh.h, sh.s, sh.l) }),
        el('span', { class: 'nm', text: m.name }),
        el('span', { class: 'ct num', text: m.count + '×' }),
        el('span', { class: 'num', text: FT.money(m.sum) })
      ]));
    });
    left.appendChild(el('section', { class: 'pn-card' }, [el('h2', { text: 'İşyerleri' }), table]));
    grid.appendChild(left);

    var stage = el('section', { class: 'pn-card pn-stage' }, [
      el('button', { class: 'pn-back pn-back-float', type: 'button', onclick: back, 'aria-label': 'Geri' }, ['← Geri']),
      el('div', { class: 'hint hint-r', text: 'İşyerine dokun: listeyi süz' })
    ]);
    stage.appendChild(zoomBubbles(FT, agg, c, rerender));
    grid.appendChild(stage);
    root.appendChild(grid);

    /* item list */
    var items = agg.tx.filter(function (o) { return o.c === c && (!P.merchant || FT.labelOf(o.t) === P.merchant); })
      .sort(function (a, b) { return a.t.d < b.t.d ? 1 : a.t.d > b.t.d ? -1 : b.t.a - a.t.a; });
    var itemsSum = items.reduce(function (a, o) { return a + o.t.a; }, 0);
    var list = el('div', { class: 'pn-items' });
    items.forEach(function (o) {
      var j = ms.findIndex(function (m) { return m.name === FT.labelOf(o.t); }), sh = shade(base, Math.max(0, j), ms.length);
      list.appendChild(el('div', { class: 'pn-item' }, [
        el('span', { class: 'dt num', text: FT.shortDate(o.t.d) }),
        el('span', { class: 'pn-dot', style: 'background:' + hsl(sh.h, sh.s, sh.l) }),
        el('span', { class: 'nm' }, [FT.labelOf(o.t), el('small', { text: o.t.r })]),
        el('span', { class: 'pd muted', text: chipLabel(FT, S.periods[o.pid]) + (o.t.i ? ' · taksit ' + o.t.i[0] + '/' + o.t.i[1] : '') }),
        el('span', { class: 'num amt', text: FT.money(o.t.a) })
      ]));
    });
    var head = [el('h2', { text: (P.merchant ? P.merchant : nameFor(FT, c)) + ' · ' + items.length + ' harcama · ' + FT.money(itemsSum) })];
    if (P.merchant) head.push(el('button', { class: 'pn-clear', type: 'button', onclick: function () { P.merchant = null; rerender(); }, text: 'Tümünü göster' }));
    root.appendChild(el('section', { class: 'pn-card' }, [el('div', { class: 'pn-listhead' }, head), list]));
  }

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
    var zoom = zoomFromHash(NONE);
    if (zoom && !agg.by[zoom]) { zoom = null; history.replaceState(null, '', location.pathname + location.search + '#panel'); }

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

    if (zoom) { renderZoom(FT, root, agg, prev, zoom, sel, rerender); main.appendChild(root); return; }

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
      table.appendChild(el('button', { class: 'pn-row', type: 'button', 'aria-pressed': P.cat === c ? 'true' : 'false', onclick: function () { goIn(c, NONE); } }, [
        el('span', { class: 'pn-ico', style: 'background:' + col }, [icon(iconOf(c, NONE), 14, '#fff')]),
        el('span', { class: 'nm', text: nameFor(FT, c) }),
        el('span', { class: 'ct num', text: pctText(pct(agg.by[c], agg.total)) }),
        el('span', { class: 'num', text: FT.money(agg.by[c]) }),
        el('span', { class: 'ar ' + (arrow || ''), 'aria-label': arrow === 'up' ? 'arttı' : arrow === 'down' ? 'azaldı' : null, text: arrow === 'up' ? '▲' : arrow === 'down' ? '▼' : '' })
      ]));
    });
    left.appendChild(el('section', { class: 'pn-card' }, [el('h2', { text: 'Kategoriler' }), table]));
    grid.appendChild(left);

    var stage = el('section', { class: 'pn-card pn-stage' }, [el('div', { class: 'hint', text: 'Kategori dağılımı · ayrıntı için baloncuğa dokun' })]);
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
})();
