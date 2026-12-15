(function () {
  'use strict';

  const H = window.Hijri, P = window.Prayer, E = window.Occasions, CD = window.CalendarData, DUAS = window.DUAS;

  /* =========================================================
     الإعدادات والتخزين
     ========================================================= */
  const KEY = 'hadi.settings.v1';            // مشترك مع النسخة الحالية
  const DEFAULTS = {
    cityId: 'manama', name: 'المنامة', lat: 26.2285, lng: 50.5860, tz: 3,
    source: 'hawza', digits: 'latin', offset: 0, overrides: {}, adj: {}
  };
  const LKEY = 'hadi.v2.local';
  const LDEF = {
    tasbih: { mode: 'zahra', z: 0, free: 0, target: 33 },
    fontSize: 26,
    notify: { enabled: false, server: '', prayers: ['fajr', 'dhuhr', 'maghrib'], occ: true, leads: [0, 1440], lastSync: 0, until: null }
  };
  function readJSON(k) { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  let st = (function () { const s = readJSON(KEY); return Object.assign({}, DEFAULTS, s, { overrides: s.overrides || {}, adj: s.adj || {} }); })();
  let lo = (function () { const s = readJSON(LKEY); return { tasbih: Object.assign({}, LDEF.tasbih, s.tasbih), fontSize: s.fontSize || LDEF.fontSize, notify: Object.assign({}, LDEF.notify, s.notify) }; })();
  const save = function () { writeJSON(KEY, st); scheduleSync(); };
  const saveLo = function () { writeJSON(LKEY, lo); };

  /* =========================================================
     أدوات
     ========================================================= */
  const AR = '٠١٢٣٤٥٦٧٨٩';
  const ar = function (n) { return st.digits === 'arabic' ? String(n).replace(/\d/g, function (d) { return AR[d]; }) : String(n); };
  const pad = function (n) { return (n < 10 ? '0' : '') + n; };
  const esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const vib = function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ } };
  const $ = function (sel, el) { return (el || document).querySelector(sel); };
  const $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };

  const ICON = {
    today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cal: '<path d="M7 2v3M17 2v3M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>',
    book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    more: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    compass: '<circle cx="12" cy="12" r="10"/><path d="M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
    beads: '<circle cx="12" cy="4.5" r="2"/><circle cx="6.5" cy="8.5" r="2"/><circle cx="17.5" cy="8.5" r="2"/><circle cx="8" cy="14.5" r="2"/><circle cx="16" cy="14.5" r="2"/><path d="M12 16.5v5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    fwd: '<path d="M15 18l-6-6 6-6"/>',          // للأمام في اتجاه عربي
    back: '<path d="M9 18l6-6-6-6"/>',          // للرجوع في اتجاه عربي
    prev: '<path d="M9 18l6-6-6-6"/>',
    next: '<path d="M15 18l-6-6 6-6"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    adjust: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    text: '<path d="M4 7V5h16v2M9 20h6M12 5v15"/>'
  };
  const ic = function (k, cls) { return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + '</svg>'; };

  const CITIES = [
    { id: 'manama', name: 'المنامة', lat: 26.2285, lng: 50.5860 },
    { id: 'muharraq', name: 'المحرق', lat: 26.2572, lng: 50.6119 },
    { id: 'jidhafs', name: 'جدحفص', lat: 26.2167, lng: 50.5500 },
    { id: 'budaiya', name: 'البديع', lat: 26.2125, lng: 50.4560 },
    { id: 'isa', name: 'مدينة عيسى', lat: 26.1736, lng: 50.5478 },
    { id: 'sitra', name: 'سترة', lat: 26.1547, lng: 50.6206 },
    { id: 'riffa', name: 'الرفاع', lat: 26.1300, lng: 50.5550 },
    { id: 'hamad', name: 'مدينة حمد', lat: 26.1150, lng: 50.5070 }
  ];
  const PRAYERS = [
    { k: 'fajr', n: 'الفجر' }, { k: 'sunrise', n: 'الشروق' }, { k: 'dhuhr', n: 'الظهر' },
    { k: 'sunset', n: 'الغروب' }, { k: 'maghrib', n: 'المغرب' }, { k: 'midnight', n: 'منتصف الليل' }
  ];

  /* ---------- التقويم والوقت ---------- */
  function buildCal() {
    const base = st.source === 'hawza' ? CD.toJdnMap(CD.HAWZA, H.gregToJdn) : {};
    return H.create({ offset: st.offset, overrides: Object.assign({}, base, st.overrides) });
  }
  let hj = buildCal();
  function rebuild() { hj = buildCal(); save(); }
  function prayerOpts() { return CD.PRAYER_PROFILES[st.source] || CD.PRAYER_PROFILES.general; }
  function now() {
    const d = new Date(Date.now() + st.tz * 3600000);
    return { jdn: H.gregToJdn(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), sec: d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds() };
  }
  function dayTimes(jdn) { return P.times(jdn, st, st.adj, prayerOpts()); }
  function clock(h) {
    if (h == null || isNaN(h)) return '—';
    let m = Math.round(h * 60); m = ((m % 1440) + 1440) % 1440;
    const hh = Math.floor(m / 60), mm = m % 60;
    let h12 = hh % 12; if (h12 === 0) h12 = 12;
    return ar(h12) + ':' + ar(pad(mm)) + ' ' + (hh >= 12 ? 'م' : 'ص');
  }
  function fmtG(jdn, withDay, withYear) {
    const g = H.jdnToGreg(jdn);
    return (withDay ? H.WEEKDAYS[H.weekday(jdn)] + ' ' : '') + ar(g.d) + ' ' + H.GREG_MONTHS[g.m - 1] + (withYear === false ? '' : ' ' + ar(g.y));
  }
  function fmtH(h, withYear) { return ar(h.d) + ' ' + H.HIJRI_MONTHS[h.m - 1] + (withYear === false ? '' : ' ' + ar(h.y)); }
  function plural(n, w) { if (n === 1) return w[0]; if (n === 2) return w[1]; return ar(n) + ' ' + (n >= 3 && n <= 10 ? w[2] : w[3]); }
  const UNIT = { h: ['ساعة', 'ساعتان', 'ساعات', 'ساعة'], m: ['دقيقة', 'دقيقتان', 'دقائق', 'دقيقة'], s: ['ثانية', 'ثانيتان', 'ثوانٍ', 'ثانية'], d: ['يوم', 'يومان', 'أيام', 'يوماً'] };
  function relText(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    if (h > 0) return 'بعد ' + plural(h, UNIT.h) + (m > 0 ? ' و' + plural(m, UNIT.m) : '');
    if (m > 0) return 'بعد ' + plural(m, UNIT.m);
    return 'بعد ' + plural(s, UNIT.s);
  }
  function daysRel(n) { return n === 0 ? 'اليوم' : n === 1 ? 'غداً' : n === 2 ? 'بعد يومين' : 'بعد ' + ar(n) + (n <= 10 ? ' أيام' : ' يوماً'); }
  const typeClass = function (t) { return t === 'joy' ? 'joy' : t === 'grief' ? 'grief' : t === 'eid' ? 'eid' : 'info'; };

  function upcoming(fromJdn, days, limit, filter) {
    const out = [];
    for (let j = fromJdn; j < fromJdn + days && out.length < limit; j++) {
      const h = hj.fromJdn(j);
      E.on(h.m, h.d, hj.monthLength(h.y, h.m), h.y).forEach(function (ev) { if (!filter || filter(ev)) out.push({ jdn: j, h: h, ev: ev }); });
    }
    return out;
  }
  function isSalih(h) {
    if (st.source !== 'hawza') return false;
    const a = CD.SALIH[h.y + '-' + h.m];
    return !!a && a.indexOf(h.d) >= 0;
  }
  function nextPrayer() {
    const t = now(), times = dayTimes(t.jdn);
    const list = PRAYERS.map(function (p) { return { k: p.k, n: p.n, at: times[p.k] * 3600 }; });
    list.push({ k: 'fajr', n: 'الفجر', at: times.nextFajr * 3600 });
    let ni = list.findIndex(function (x) { return x.at > t.sec; });
    if (ni < 0) ni = list.length - 1;
    let cur = -1;
    for (let i = 0; i < PRAYERS.length; i++) if (list[i].at <= t.sec) cur = i;
    return { t: t, times: times, list: list, ni: ni, cur: cur, nx: list[ni] };
  }

  /* =========================================================
     الموجّه: تبويبات، وكل تبويب كومة شاشات
     ========================================================= */
  const stage = $('#stage');
  const TABS = [
    { k: 'today', n: 'اليوم', i: 'today' }, { k: 'cal', n: 'التقويم', i: 'cal' },
    { k: 'duas', n: 'الأدعية', i: 'book' }, { k: 'more', n: 'المزيد', i: 'more' }
  ];
  let tab = 'today';
  const stacks = { today: [{ s: 'today' }], cal: [{ s: 'cal' }], duas: [{ s: 'duas' }], more: [{ s: 'more' }] };
  let cur = null;          // { el, def, params }
  let busy = false;

  function buildScreen(entry, depth) {
    const def = SCREENS[entry.s];
    const p = entry.p || {};
    const title = typeof def.title === 'function' ? def.title(p) : def.title;
    const el = document.createElement('section');
    el.className = 'screen';
    el.setAttribute('aria-label', title);
    el.innerHTML =
      '<header class="bar' + (def.alwaysTitle ? ' always' : '') + '">' +
        '<div class="bs">' + (depth > 0 ? '<button class="navbtn" data-a="back" aria-label="رجوع">' + ic('back') + '<span>' + esc(entry.backLabel || 'رجوع') + '</span></button>' : '') + '</div>' +
        '<div class="bt">' + esc(title) + '</div>' +
        '<div class="be">' + (def.actions ? def.actions(p) : '') + '</div>' +
      '</header>' +
      '<div class="content">' + (def.noLarge ? '' : '<div class="large"><h1>' + esc(title) + '</h1>' + (def.sub ? '<div class="sub">' + def.sub(p) + '</div>' : '') + '</div>') + def.render(p) + '</div>';
    const content = $('.content', el);
    content.addEventListener('scroll', function () { el.classList.toggle('compact', content.scrollTop > 38); }, { passive: true });
    if (def.noLarge) el.classList.add('compact');
    return { el: el, def: def, entry: entry };
  }
  function mount(scr) { if (scr.def.mount) scr.def.mount(scr.el, scr.entry.p || {}); }
  function unmount(scr) { if (scr && scr.def.unmount) scr.def.unmount(scr.el); }

  function showTab(k, animate) {
    unmount(cur);
    tab = k;
    const stack = stacks[k];
    const scr = buildScreen(stack[stack.length - 1], stack.length - 1);
    stage.innerHTML = '';
    if (animate) scr.el.classList.add('tab-in');
    stage.appendChild(scr.el);
    cur = scr;
    mount(scr);
    $$('.tabbar button').forEach(function (b) { if (b.dataset.t === k) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  // إعادة رسم الشاشة الحالية مع الحفاظ على موضع التمرير
  function refresh() {
    const y = cur ? $('.content', cur.el).scrollTop : 0;
    unmount(cur);
    const stack = stacks[tab];
    const scr = buildScreen(stack[stack.length - 1], stack.length - 1);
    stage.replaceChild(scr.el, cur.el);
    cur = scr;
    $('.content', scr.el).scrollTop = y;
    scr.el.classList.toggle('compact', y > 38 || !!scr.def.noLarge);
    mount(scr);
  }
  function push(s, p, backLabel) {
    if (busy) return;
    const prevTitle = (function () { const d = SCREENS[cur.entry.s]; return typeof d.title === 'function' ? d.title(cur.entry.p || {}) : d.title; })();
    const entry = { s: s, p: p || {}, backLabel: backLabel || prevTitle };
    stacks[tab].push(entry);
    const scr = buildScreen(entry, stacks[tab].length - 1);
    const old = cur;
    busy = true;
    scr.el.classList.add('anim', 'off-start');
    old.el.classList.add('anim');
    stage.appendChild(scr.el);
    unmount(old);
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      scr.el.classList.remove('off-start');
      old.el.classList.add('behind');
    }); });
    setTimeout(function () { old.el.remove(); scr.el.classList.remove('anim'); busy = false; }, 440);
    cur = scr;
    mount(scr);
  }
  function pop(fromGesture) {
    if (busy || stacks[tab].length < 2) return;
    stacks[tab].pop();
    const stack = stacks[tab];
    const under = buildScreen(stack[stack.length - 1], stack.length - 1);
    const top = cur;
    busy = true;
    unmount(top);
    under.el.classList.add('anim', 'behind');
    stage.insertBefore(under.el, top.el);
    top.el.classList.add('anim');
    if (fromGesture) { top.el.style.transform = ''; }
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      under.el.classList.remove('behind');
      top.el.classList.add('off-start');
    }); });
    setTimeout(function () { top.el.remove(); under.el.classList.remove('anim'); busy = false; }, 440);
    cur = under;
    mount(under);
  }

  // الرجوع بالسحب من الحافة اليمنى (اتجاه عربي)
  (function edgeSwipe() {
    let sx = null, sy = 0, dx = 0, under = null, active = false;
    stage.addEventListener('touchstart', function (e) {
      if (busy || stacks[tab].length < 2) return;
      const t = e.touches[0];
      if (t.clientX < window.innerWidth - 28) return;
      sx = t.clientX; sy = t.clientY; dx = 0; active = false;
    }, { passive: true });
    stage.addEventListener('touchmove', function (e) {
      if (sx === null) return;
      const t = e.touches[0];
      dx = sx - t.clientX;
      if (!active) {
        if (Math.abs(t.clientY - sy) > Math.abs(dx)) { sx = null; return; }
        if (dx < 8) return;
        active = true;
        const stack = stacks[tab];
        under = buildScreen(stack[stack.length - 2], stack.length - 2);
        under.el.style.transform = 'translateX(28%)'; under.el.style.filter = 'brightness(.92)';
        stage.insertBefore(under.el, cur.el);
      }
      const w = window.innerWidth, f = Math.max(0, Math.min(1, dx / w));
      cur.el.style.transform = 'translateX(' + (-f * 100) + '%)';
      under.el.style.transform = 'translateX(' + (28 * (1 - f)) + '%)';
    }, { passive: true });
    stage.addEventListener('touchend', function () {
      if (sx === null) return;
      sx = null;
      if (!active) return;
      const done = dx > window.innerWidth * 0.3;
      under.el.remove(); under = null;
      if (done) { cur.el.style.transform = ''; pop(true); }
      else {
        cur.el.classList.add('anim'); cur.el.style.transform = '';
        setTimeout(function () { if (cur) cur.el.classList.remove('anim'); }, 440);
      }
    });
  })();

  /* =========================================================
     النوافذ السفلية
     ========================================================= */
  let sheetOpen = null;
  function openSheet(o) {
    closeSheet(true);
    const scrim = document.createElement('div'); scrim.className = 'scrim';
    const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', o.title);
    sh.innerHTML = '<div class="grab"><i></i></div><div class="sh"><div><h2>' + esc(o.title) + '</h2>' + (o.sub ? '<div class="s">' + o.sub + '</div>' : '') + '</div>' +
      '<button class="x" data-a="closeSheet" aria-label="إغلاق">' + ic('x') + '</button></div><div class="sb">' + o.html + '</div>';
    document.body.appendChild(scrim); document.body.appendChild(sh);
    scrim.addEventListener('click', function () { closeSheet(); });
    sheetOpen = { scrim: scrim, sh: sh, onClose: o.onClose };
    requestAnimationFrame(function () { requestAnimationFrame(function () { scrim.classList.add('on'); sh.classList.add('on'); }); });
    if (o.mount) o.mount(sh);
    // السحب للأسفل للإغلاق
    let y0 = null, dy = 0;
    const startDrag = function (e) { y0 = e.touches ? e.touches[0].clientY : e.clientY; dy = 0; sh.classList.add('drag'); };
    const moveDrag = function (e) { if (y0 === null) return; dy = Math.max(0, (e.touches ? e.touches[0].clientY : e.clientY) - y0); sh.style.transform = 'translateY(' + dy + 'px)'; };
    const endDrag = function () { if (y0 === null) return; y0 = null; sh.classList.remove('drag'); sh.style.transform = ''; if (dy > 110) closeSheet(); };
    ['.grab', '.sh'].forEach(function (s) {
      const h = $(s, sh);
      h.addEventListener('touchstart', startDrag, { passive: true });
      h.addEventListener('touchmove', moveDrag, { passive: true });
      h.addEventListener('touchend', endDrag);
    });
    setTimeout(function () { const x = $('.x', sh); if (x) x.focus({ preventScroll: true }); }, 60);
  }
  function closeSheet(instant) {
    if (!sheetOpen) return;
    const s = sheetOpen; sheetOpen = null;
    if (s.onClose) s.onClose();
    if (instant) { s.scrim.remove(); s.sh.remove(); return; }
    s.scrim.classList.remove('on'); s.sh.classList.remove('on');
    setTimeout(function () { s.scrim.remove(); s.sh.remove(); }, 420);
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  /* ---------- نوافذ مشتركة ---------- */
  function timesGrid(jdn, markCurrent) {
    const tm = dayTimes(jdn);
    let curK = null;
    if (markCurrent) { const np = nextPrayer(); curK = np.nx.k; }
    return '<div class="times">' + PRAYERS.map(function (p) {
      return '<div class="' + (p.k === curK ? 'cur' : '') + '"><span>' + p.n + '</span><b>' + clock(tm[p.k]).replace(/ (ص|م)$/, '<small> $1</small>') + '</b></div>';
    }).join('') + '</div>';
  }
  function prayerSheet() {
    const t = now();
    openSheet({
      title: 'مواقيت اليوم', sub: fmtH(hj.fromJdn(t.jdn)) + ' · ' + esc(st.name),
      html: timesGrid(t.jdn, true) +
        '<p class="note">' + (st.source === 'hawza' ? 'على تقويم حوزة الهدى (البحرين). منتصف الليل بين الغروب والشروق، ويُحتاط ' + ar(3) + ' دقائق بعد وقت الفجر.' : 'حسب المذهب الجعفري: الفجر ' + ar(16) + '°، والمغرب بعد ذهاب الحمرة المشرقية.') + '</p>' +
        '<button class="btn ghost" data-a="goNotify">تنبيهات الأذان</button>'
    });
  }
  function occSheet(item) {
    const t = now(), n = item.jdn - t.jdn, ev = item.ev;
    openSheet({
      title: ev.title, sub: fmtH(item.h) + ' · ' + fmtG(item.jdn, true),
      html: '<div class="group plain" style="margin-top:12px">' +
        '<div class="row"><span class="dot ' + typeClass(ev.type) + '"></span><div class="tx"><div class="t">' + E.TYPE_LABEL[ev.type] + '</div></div><div class="v">' + daysRel(n) + '</div></div>' +
        (ev.note ? '<div class="row"><div class="tx"><div class="s">' + esc(ev.note) + '</div></div></div>' : '') +
        (ev.night ? '<div class="row"><div class="tx"><div class="s">ليلة: تبدأ عند مغرب اليوم السابق لهذا التاريخ</div></div></div>' : '') +
        '</div><button class="btn ghost" data-a="showInCal" data-j="' + item.jdn + '">عرض في التقويم</button>'
    });
  }
  function daySheet(jdn) {
    const h = hj.fromJdn(jdn), len = hj.monthLength(h.y, h.m), evs = E.on(h.m, h.d, len, h.y);
    const extra = [];
    if (isSalih(h)) extra.push('من الأيام الصالحة حسب تقويم الحوزة');
    if ((h.d === 13 || h.d === 14 || h.d === 15) && h.m !== 9 && h.m !== 12) extra.push('من الأيام البيض: يُستحب صيامها');
    openSheet({
      title: H.WEEKDAYS[H.weekday(jdn)] + ' ' + fmtH(h, false), sub: fmtG(jdn) + ' · ' + ar(h.y),
      html: ((evs.length || extra.length) ? '<div class="group plain" style="margin-top:12px">' +
        evs.map(function (ev) { return '<div class="row"><span class="dot ' + typeClass(ev.type) + '"></span><div class="tx"><div class="t">' + esc(ev.title) + '</div>' + (ev.note ? '<div class="s">' + esc(ev.note) + '</div>' : '') + '</div></div>'; }).join('') +
        extra.map(function (x) { return '<div class="row"><span class="dot info"></span><div class="tx"><div class="s">' + x + '</div></div></div>'; }).join('') +
        '</div>' : '<p class="note" style="margin-top:12px">لا مناسبة مسجّلة في هذا اليوم.</p>') +
        timesGrid(jdn, false)
    });
  }

  /* =========================================================
     الشاشات
     ========================================================= */
  const SCREENS = {};

  /* ---------- اليوم ---------- */
  // «ولادة الإمام الباقر (ع) — غرة رجب» ← عنوان + إضافة
  function splitTitle(t) { const i = t.indexOf(' — '); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i + 3)]; }
  function clockShort(h) {
    let m = Math.round(h * 60); m = ((m % 1440) + 1440) % 1440;
    let h12 = Math.floor(m / 60) % 12; if (h12 === 0) h12 = 12;
    return ar(h12) + ':' + ar(pad(m % 60));
  }
  const IS_PRAYER = { fajr: 'صلاة الفجر', dhuhr: 'صلاة الظهر', maghrib: 'صلاة المغرب' };
  const SHORT = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', sunset: 'الغروب', maghrib: 'المغرب', midnight: 'الليل' };

  // طور القمر لليوم الهجري (مع حد أدنى لعرض الهلال حتى يُرى)
  function moonSvg(d, size) {
    const p = (d - 0.5) / 29.53, k = Math.cos(2 * Math.PI * p), r = 10, rx = (k > 0 ? Math.min(k, 0.78) : Math.abs(k)) * r;
    const path = 'M0,' + (-r) + ' A' + r + ',' + r + ' 0 0 1 0,' + r + ' A' + rx.toFixed(2) + ',' + r + ' 0 0 ' + (k >= 0 ? 0 : 1) + ' 0,' + (-r) + 'Z';
    return '<svg viewBox="-11 -11 22 22" width="' + size + '" height="' + size + '" aria-hidden="true"><circle r="10" fill="var(--fill)" stroke="var(--line)" stroke-width=".6"/><path transform="' + (p < 0.5 ? '' : 'scale(-1,1)') + '" d="' + path + '" fill="var(--eid)"/></svg>';
  }
  function moonLabel(d, len) {
    if (d === len) return 'آخر يوم في الشهر';
    if (d <= 3) return 'الهلال';
    if (d >= 13 && d <= 15) return 'البدر';
    if (d >= 7 && d <= 8) return 'التربيع الأول';
    if (d >= 21 && d <= 22) return 'التربيع الثاني';
    if (d >= 27) return 'آخر الشهر';
    return d < 15 ? 'القمر يكبر' : 'القمر يصغر';
  }
  const ringSvg = function (id) { return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="none" stroke="var(--fill)" stroke-width="5"/><circle id="' + id + '" cx="20" cy="20" r="16" fill="none" stroke="var(--accent)" stroke-width="5" stroke-linecap="round" stroke-dasharray="100.5" stroke-dashoffset="100.5"/></svg>'; };
  const shortRel = function (sec) { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h || m ? 'بعد ' + (h ? ar(h) + ' س ' : '') + ar(m) + ' د' : 'الآن'; };

  SCREENS.today = {
    title: function () { return fmtH(hj.fromJdn(now().jdn), false); },
    sub: function () { const t = now(); return H.WEEKDAYS[H.weekday(t.jdn)] + '، ' + fmtG(t.jdn) + ' · ' + ar(hj.fromJdn(t.jdn).y) + 'هـ'; },
    render: function () {
      const t = now(), h = hj.fromJdn(t.jdn), wd = H.weekday(t.jdn), len = hj.monthLength(h.y, h.m);
      const ups = upcoming(t.jdn, 400, 3);
      let html = '<div class="wg">';

      // المناسبة القادمة
      if (ups.length) {
        const f = ups[0], n = f.jdn - t.jdn, tt = splitTitle(f.ev.title);
        const big = n === 0 ? 'اليوم' : n === 1 ? (f.ev.night ? 'الليلة' : 'غداً') : n === 2 ? 'يومين' : ar(n) + '<small>' + (n <= 10 ? ' أيام' : ' يوماً') + '</small>';
        html += '<button class="w full tint ' + typeClass(f.ev.type) + '" data-a="occ0" aria-label="المناسبة القادمة: ' + esc(f.ev.title) + '">' +
          '<span class="k"><span class="dot ' + typeClass(f.ev.type) + '"></span>المناسبة القادمة</span>' +
          '<span class="occrow"><span class="tx"><span class="t lg">' + esc(tt[0]) + '</span><span class="m">' + (tt[1] ? esc(tt[1]) + ' · ' : '') + fmtG(f.jdn, true, false) + '</span></span><span class="cntw">' + big + '</span></span></button>';
      }
      // الصلاة القادمة (حلقة)
      html += '<button class="w" data-a="prayers" aria-label="مواقيت الصلاة"><span class="k" id="wpName"></span><span class="ring">' + ringSvg('wpRing') + '<b id="wpTime"></b></span><span class="m c" id="wpRel"></span></button>';
      // القمر
      html += '<button class="w" data-a="goCal" aria-label="التقويم"><span class="k">القمر</span><span class="moonw">' + moonSvg(h.d, 56) + '</span><span class="t c">' + moonLabel(h.d, len) + '</span><span class="m c">اليوم ' + ar(h.d) + ' من ' + ar(len) + '</span></button>';
      // مواقيت اليوم
      const tm = dayTimes(t.jdn);
      html += '<button class="w full" data-a="prayers" aria-label="مواقيت اليوم"><span class="k">مواقيت اليوم · ' + esc(st.name) + '</span><span class="strip" id="strip">' + PRAYERS.map(function (p) {
        return '<span class="pi" data-k="' + p.k + '"><span>' + SHORT[p.k] + '</span><b>' + clockShort(tm[p.k]) + '</b></span>';
      }).join('') + '</span></button>';
      // الدعاء المقترح
      const c = { wd: wd, m: h.m, d: h.d, titles: E.on(h.m, h.d, len, h.y).map(function (e) { return e.title; }) };
      const sug = DUAS.filter(function (x) { return window.DUAS_SUGGESTED(x, c); });
      if (sug.length) {
        const x = sug[0];
        html += '<button class="w tint info" data-a="dua" data-id="' + x.id + '"><span class="k">' + (wd === 4 && x.id === 'dua_8' ? 'الليلة' : 'لليوم') + '</span><span class="ic">' + ic(x.kind === 'ziyara' ? 'star' : 'book') + '</span><span class="t bot">' + x.title + '</span><span class="m">' + (sug.length > 1 ? 'و' + ar(sug.length - 1) + ' غيره' : (x.when || '')) + '</span></button>';
      } else {
        html += '<button class="w tint info" data-a="goDuas"><span class="k">الأدعية</span><span class="ic">' + ic('book') + '</span><span class="t bot">الأدعية والزيارات</span><span class="m">' + ar(DUAS.length) + ' نصاً</span></button>';
      }
      // المسبحة
      html += '<button class="w" data-a="tasbih" aria-label="المسبحة"><span class="k">المسبحة</span><span class="ring">' + ringSvg('wtRing') + '<b id="wtNum"></b></span><span class="m c" id="wtSub"></span></button>';
      // تنبيهات اليوم
      const notes = [];
      if (isSalih(h)) notes.push('يوم صالح حسب تقويم الحوزة');
      if ((h.d === 13 || h.d === 14 || h.d === 15) && h.m !== 9 && h.m !== 12) notes.push('من الأيام البيض: يُستحب صيامها');
      if (h.m === 1 && h.d <= 10) notes.push('عشرة محرم: أيام عزاء الإمام الحسين (ع)');
      if (notes.length) html += '<div class="w full note-w">' + notes.map(function (x) { return '<span class="nl">' + ic('check') + x + '</span>'; }).join('') + '</div>';
      // بعدها
      const rest = ups.slice(1, 3);
      if (rest.length) {
        html += '<div class="w full list-w"><span class="k sp"><span>بعدها</span><button class="link" data-a="allOcc">الكل</button></span>' + rest.map(function (i) {
          const tt = splitTitle(i.ev.title);
          return '<button class="lrow" data-a="occAt" data-j="' + i.jdn + '" data-title="' + esc(i.ev.title) + '"><span class="dot ' + typeClass(i.ev.type) + '"></span><span class="tx"><span class="t">' + esc(tt[0]) + '</span><span class="m">' + fmtH(i.h, false) + ' · ' + fmtG(i.jdn, true, false) + '</span></span><span class="m">' + daysRel(i.jdn - t.jdn) + '</span></button>';
        }).join('') + '</div>';
      }
      return html + '</div>';
    },
    mount: function (el) {
      const upd = function () {
        const np = nextPrayer(), n = $('#wpName', el); if (!n) return;
        n.textContent = np.nx.n;
        $('#wpTime', el).textContent = clockShort(np.nx.at / 3600);
        $('#wpRel', el).textContent = shortRel(np.nx.at - np.t.sec);
        const prevAt = np.cur >= 0 ? np.list[np.cur].at : dayTimes(np.t.jdn - 1).midnight * 3600 - 86400;
        const frac = Math.max(0, Math.min(1, (np.t.sec - prevAt) / Math.max(1, np.nx.at - prevAt)));
        $('#wpRing', el).setAttribute('stroke-dashoffset', (100.5 * (1 - frac)).toFixed(1));
        $$('#strip .pi', el).forEach(function (x, i) { x.className = 'pi' + (i === np.ni ? ' next' : i <= np.cur ? ' pass' : ''); });
        const T = lo.tasbih;
        if (T.mode === 'free') { $('#wtNum', el).textContent = ar(T.free); $('#wtSub', el).textContent = 'عدّاد حر'; $('#wtRing', el).setAttribute('stroke-dashoffset', (100.5 * (1 - (T.target ? (T.free % T.target) / T.target : 0))).toFixed(1)); }
        else {
          const zs = zahraState(T.z);
          $('#wtNum', el).textContent = ar(T.z);
          $('#wtSub', el).textContent = zs.i === 3 ? 'تقبّل الله' : ZAHRA[zs.i].t + ' · ' + ar(zs.c) + ' من ' + ar(ZAHRA[zs.i].n);
          $('#wtRing', el).setAttribute('stroke-dashoffset', (100.5 * (1 - T.z / 100)).toFixed(1));
        }
      };
      upd();
      this._t = setInterval(upd, 1000);
    },
    unmount: function () { clearInterval(this._t); }
  };

  /* ---------- التقويم ---------- */
  let calYM = null, calMode = 'month', occFilter = 'all';
  const FILTERS = {
    all: null,
    joy: function (ev) { return ev.type === 'joy'; },
    grief: function (ev) { return ev.type === 'grief'; },
    other: function (ev) { return ev.type === 'eid' || ev.type === 'ibadah' || ev.type === 'month' || ev.type === 'history'; }
  };
  function gridHtml(y, m) {
    const t = now();
    const start = hj.monthStart(y, m), len = hj.monthLength(y, m), lead = (H.weekday(start) + 1) % 7;
    let g = ['سبت', 'أحد', 'اثن', 'ثلا', 'أرب', 'خمس', 'جمع'].map(function (n) { return '<div class="wd">' + n + '</div>'; }).join('');
    for (let i = 0; i < lead; i++) g += '<div class="cell void"></div>';
    for (let d = 1; d <= len; d++) {
      const j = start + d - 1, evs = E.on(m, d, len, y), wd = H.weekday(j);
      g += '<button class="cell ' + (evs.length ? typeClass(evs[0].type) : '') + (wd === 5 ? ' fri' : '') + (j === t.jdn ? ' today' : '') + '" data-a="day" data-j="' + j + '" aria-label="' + ar(d) + ' ' + H.HIJRI_MONTHS[m - 1] + (evs.length ? '، ' + esc(evs[0].title) : '') + '">' +
        '<span class="nn">' + ar(d) + '</span><span class="gg">' + ar(H.jdnToGreg(j).d) + '</span>' + (evs.length ? '<i class="ev"></i>' : '') + '</button>';
    }
    return g;
  }
  function monthHead(y, m) {
    const start = hj.monthStart(y, m), len = hj.monthLength(y, m);
    const g1 = H.jdnToGreg(start), g2 = H.jdnToGreg(start + len - 1);
    const gt = g1.m === g2.m ? H.GREG_MONTHS[g1.m - 1] + ' ' + ar(g1.y) : H.GREG_MONTHS[g1.m - 1] + (g1.y !== g2.y ? ' ' + ar(g1.y) : '') + ' – ' + H.GREG_MONTHS[g2.m - 1] + ' ' + ar(g2.y);
    return H.HIJRI_MONTHS[m - 1] + ' ' + ar(y) + '<small>' + gt + ' · ' + ar(len) + ' يوماً</small>';
  }
  function monthTiles(y, m) {
    const start = hj.monthStart(y, m), len = hj.monthLength(y, m), t = now();
    let out = '';
    for (let d = 1; d <= len; d++) {
      E.on(m, d, len, y).forEach(function (ev) {
        const j = start + d - 1, tt = splitTitle(ev.title);
        out += '<button class="w tint ' + typeClass(ev.type) + '" data-a="occAt" data-j="' + j + '" data-title="' + esc(ev.title) + '"><span class="k"><span class="dot ' + typeClass(ev.type) + '"></span>' + ar(d) + ' ' + H.HIJRI_MONTHS[m - 1] + '</span><span class="t bot">' + esc(tt[0]) + '</span><span class="m">' + (tt[1] ? esc(tt[1]) : fmtG(j, true, false)) + (j >= t.jdn ? ' · ' + daysRel(j - t.jdn) : '') + '</span></button>';
      });
    }
    return out;
  }
  function monthEvents(y, m) {
    const start = hj.monthStart(y, m), len = hj.monthLength(y, m), t = now();
    let out = '';
    for (let d = 1; d <= len; d++) {
      E.on(m, d, len, y).forEach(function (ev) {
        const j = start + d - 1;
        const tt = splitTitle(ev.title);
        out += '<button class="row" data-a="occAt" data-j="' + j + '" data-title="' + esc(ev.title) + '"><span class="dot ' + typeClass(ev.type) + '"></span><div class="tx"><div class="t">' + esc(tt[0]) + '</div><div class="s">' + (tt[1] ? esc(tt[1]) + ' · ' : '') + ar(d) + ' ' + H.HIJRI_MONTHS[m - 1] + ' · ' + fmtG(j, true, false) + '</div></div><div class="v">' + (j >= t.jdn ? daysRel(j - t.jdn) : '') + '</div></button>';
      });
    }
    return out;
  }
  SCREENS.cal = {
    title: 'التقويم',
    actions: function () { return calMode === 'month' ? '<button class="navbtn" data-a="adjustMonth" aria-label="ضبط بداية الشهر">' + ic('adjust') + '</button>' : ''; },
    render: function () {
      if (!calYM) { const h = hj.fromJdn(now().jdn); calYM = { y: h.y, m: h.m }; }
      let html = '<div class="seg" role="group" aria-label="العرض"><button data-a="calMode" data-v="month" aria-pressed="' + (calMode === 'month') + '">الشهر</button><button data-a="calMode" data-v="occ" aria-pressed="' + (calMode === 'occ') + '">المناسبات</button></div>';
      if (calMode === 'month') {
        const y = calYM.y, m = calYM.m;
        html += '<div class="wg"><div class="w full calw"><div class="mhead"><button class="navbtn" data-a="mPrev" aria-label="الشهر السابق">' + ic('prev') + '</button><div class="n" id="mTitle">' + monthHead(y, m) + '</div><button class="navbtn" data-a="mNext" aria-label="الشهر التالي">' + ic('next') + '</button></div>' +
          '<div class="gwrap" id="gwrap"><div class="grid" id="grid">' + gridHtml(y, m) + '</div></div></div></div>' +
          '<div class="hint-swipe">اسحب يميناً ويساراً للتنقل بين الشهور</div>';
        if (st.source === 'hawza' && CD.HAWZA[y + '-' + m] == null && st.overrides[y + '-' + m] == null) {
          html += '<p class="note">بداية هذا الشهر تقديرية حتى تُعلن الرؤية، ويتحدث تلقائياً عند نزول تقويم الحوزة.</p>';
        }
        const tiles = monthTiles(y, m);
        html += tiles ? '<div class="wg" id="mEvents">' + tiles + '</div>' : '<p class="note">لا مناسبات في هذا الشهر.</p>';
      } else {
        const t = now();
        const items = upcoming(t.jdn, 370, 150, FILTERS[occFilter]);
        html += '<div class="chips" role="group" aria-label="تصفية">' + [['all', 'الكل'], ['joy', 'أفراح'], ['grief', 'أحزان'], ['other', 'أعياد وعبادات']].map(function (f) {
          return '<button class="chip" data-a="filter" data-f="' + f[0] + '" aria-pressed="' + (occFilter === f[0]) + '">' + f[1] + '</button>';
        }).join('') + '</div>';
        let last = '', open = false;
        items.forEach(function (i) {
          const key = i.h.y + '-' + i.h.m;
          if (key !== last) { if (open) html += '</div>'; html += '<div class="sec-h">' + H.HIJRI_MONTHS[i.h.m - 1] + ' ' + ar(i.h.y) + '</div><div class="group">'; last = key; open = true; }
          const tt = splitTitle(i.ev.title);
          html += '<button class="row" data-a="occAt" data-j="' + i.jdn + '" data-title="' + esc(i.ev.title) + '"><span class="dot ' + typeClass(i.ev.type) + '"></span><div class="tx"><div class="t">' + esc(tt[0]) + '</div><div class="s">' + (tt[1] ? esc(tt[1]) + ' · ' : '') + fmtH(i.h, false) + ' · ' + fmtG(i.jdn, true, H.jdnToGreg(i.jdn).y !== H.jdnToGreg(t.jdn).y) + '</div></div><div class="v">' + daysRel(i.jdn - t.jdn) + '</div></button>';
        });
        if (open) html += '</div>';
        if (!items.length) html += '<div class="empty">لا توجد مناسبات</div>';
      }
      return html;
    },
    mount: function (el) {
      const wrap = $('#gwrap', el); if (!wrap) return;
      let x0 = null, y0 = 0;
      wrap.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      wrap.addEventListener('touchmove', function (e) {
        if (x0 === null) return;
        const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
        if (Math.abs(dx) > Math.abs(dy)) $('#grid', el).style.transform = 'translateX(' + dx * 0.5 + 'px)';
      }, { passive: true });
      wrap.addEventListener('touchend', function (e) {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
        x0 = null;
        const g = $('#grid', el);
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) changeMonth(el, dx > 0 ? 1 : -1);   // في العربي: السحب لليمين يكشف الشهر التالي
        else { g.classList.add('anim'); g.style.transform = ''; setTimeout(function () { g.classList.remove('anim'); }, 320); }
      });
    }
  };
  function changeMonth(el, dir) {
    const p = dir > 0 ? H.nextYM(calYM.y, calYM.m) : H.prevYM(calYM.y, calYM.m);
    calYM = { y: p[0], m: p[1] };
    const g = $('#grid', el);
    if (!g) { refresh(); return; }
    vib(8);
    const out = dir > 0 ? 1 : -1;                       // التالي يخرج لليمين ويدخل من اليسار
    g.classList.add('anim'); g.style.transform = 'translateX(' + out * 40 + '%)'; g.style.opacity = '0';
    setTimeout(function () {
      g.classList.remove('anim');
      g.innerHTML = gridHtml(calYM.y, calYM.m);
      $('#mTitle', el).innerHTML = monthHead(calYM.y, calYM.m);
      g.style.transform = 'translateX(' + (-out) * 40 + '%)';
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        g.classList.add('anim'); g.style.transform = ''; g.style.opacity = '';
        setTimeout(function () { g.classList.remove('anim'); refresh(); }, 320);
      }); });
    }, 200);
  }
  function adjustSheet() {
    const y = calYM.y, m = calYM.m, start = hj.monthStart(y, m);
    const isOv = st.overrides[y + '-' + m] != null, fromSrc = !isOv && st.source === 'hawza' && CD.HAWZA[y + '-' + m] != null;
    openSheet({
      title: 'بداية ' + H.HIJRI_MONTHS[m - 1] + ' ' + ar(y), sub: fmtG(start, true) + (isOv ? ' · معدّلة يدوياً' : fromSrc ? ' · من تقويم الحوزة' : ' · تقديرية'),
      html: '<div class="group" style="margin-top:14px"><div class="row"><div class="tx"><div class="t">تحريك أول الشهر</div></div><div class="step"><button data-a="ms" data-d="-1" aria-label="يوم قبل">−</button><span>' + ar(1) + '</span><button data-a="ms" data-d="1" aria-label="يوم بعد">+</button></div></div></div>' +
        '<p class="note">يبدأ الشهر عند الشيعة بالرؤية. حرّكه حسب إعلان مرجعك إذا اختلف. تغيير بداية الشهر يغيّر طول الشهر الذي قبله تلقائياً.</p>' +
        (isOv ? '<button class="btn ghost" data-a="msreset">إعادة للتاريخ الأصلي</button>' : '')
    });
  }

  /* ---------- الأدعية ---------- */
  const duaCache = {};
  function duaRow(x) {
    return '<button class="row" data-a="dua" data-id="' + x.id + '"><span class="ic' + (x.src ? '' : ' soft') + '">' + ic('book') + '</span><div class="tx"><div class="t">' + x.title + '</div><div class="s">' + x.when + '</div></div>' + (x.src ? '' : '<span class="badge">قريباً</span>') + ic('fwd', 'chev') + '</button>';
  }
  SCREENS.duas = {
    title: 'الأدعية والزيارات',
    render: function () {
      const t = now(), h = hj.fromJdn(t.jdn), c = { wd: H.weekday(t.jdn), m: h.m, d: h.d, titles: E.on(h.m, h.d, hj.monthLength(h.y, h.m), h.y).map(function (e) { return e.title; }) };
      const sug = DUAS.filter(function (x) { return window.DUAS_SUGGESTED(x, c); });
      let html = '';
      if (sug.length) html += '<div class="sec-h">مقترح لليوم</div><div class="group">' + sug.map(duaRow).join('') + '</div>';
      html += '<div class="sec-h">الأدعية</div><div class="group">' + DUAS.filter(function (x) { return x.kind === 'dua'; }).map(duaRow).join('') + '</div>';
      html += '<div class="sec-h">الزيارات</div><div class="group">' + DUAS.filter(function (x) { return x.kind === 'ziyara'; }).map(duaRow).join('') + '</div>';
      html += '<div class="sec-h">التسبيح</div><div class="group"><button class="row" data-a="tasbih"><span class="ic">' + ic('beads') + '</span><div class="tx"><div class="t">تسبيح الزهراء (ع)</div><div class="s">٣٤ تكبيرة، ٣٣ تحميدة، ٣٣ تسبيحة</div></div>' + ic('fwd', 'chev') + '</button></div>';
      return html.replace('٣٤ تكبيرة، ٣٣ تحميدة، ٣٣ تسبيحة', ar(34) + ' تكبيرة، ' + ar(33) + ' تحميدة، ' + ar(33) + ' تسبيحة');
    }
  };
  SCREENS.reader = {
    title: function (p) { const d = DUAS.filter(function (x) { return x.id === p.id; })[0]; return d ? d.title : ''; },
    sub: function (p) { const d = DUAS.filter(function (x) { return x.id === p.id; })[0]; return d ? d.when : ''; },
    actions: function () { return '<button class="navbtn" data-a="fontSheet" aria-label="حجم الخط">' + ic('text') + '</button>'; },
    render: function (p) {
      const d = DUAS.filter(function (x) { return x.id === p.id; })[0];
      if (!d || !d.src) return '<div class="empty"><b>النص لم يُضف بعد</b>نضيف نصوص الأدعية من مصادر موثوقة فقط، حتى ما يكون فيها أي خطأ. هذا الدعاء في الطريق.</div>';
      return '<article class="reader" id="reader" style="font-size:' + lo.fontSize + 'px"><p style="color:var(--muted)">…</p></article>';
    },
    mount: function (el, p) {
      const d = DUAS.filter(function (x) { return x.id === p.id; })[0];
      const box = $('#reader', el); if (!d || !d.src || !box) return;
      // الفقرة قليلة التشكيل = تعليمات أو رواية (تُعرض بخط أصغر)
      const isNote = function (l) {
        const letters = (l.match(/[\u0621-\u064A]/g) || []).length, marks = (l.match(/[\u064B-\u0652]/g) || []).length;
        return letters > 0 && marks / letters < 0.25;
      };
      const show = function (lines) {
        box.innerHTML = lines.map(function (l) { return '<p' + (isNote(l) ? ' class="ins"' : '') + '>' + esc(l) + '</p>'; }).join('') + '<div class="src">المصدر: ' + esc(d.source || '') + '</div>';
      };
      if (duaCache[d.id]) { show(duaCache[d.id]); return; }
      fetch(d.src).then(function (r) { return r.json(); }).then(function (lines) { duaCache[d.id] = lines; show(lines); })
        .catch(function () { box.innerHTML = '<div class="empty"><b>تعذّر تحميل النص</b>تأكد من الاتصال وافتح الدعاء مرة ثانية. بعد أول فتح يشتغل بدون إنترنت.</div>'; });
    }
  };
  function fontSheet() {
    openSheet({
      title: 'حجم الخط',
      html: '<div class="group" style="margin-top:14px"><div class="row"><div class="tx"><div class="t">الحجم</div></div><div class="step"><button data-a="fs" data-d="-2" aria-label="أصغر">−</button><span id="fsv">' + ar(lo.fontSize) + '</span><button data-a="fs" data-d="2" aria-label="أكبر">+</button></div></div></div>'
    });
  }

  /* ---------- المزيد ---------- */
  SCREENS.more = {
    title: 'المزيد',
    render: function () {
      const row = function (a, i, t, s) { return '<button class="row" data-a="' + a + '"><span class="ic">' + ic(i) + '</span><div class="tx"><div class="t">' + t + '</div>' + (s ? '<div class="s">' + s + '</div>' : '') + '</div>' + ic('fwd', 'chev') + '</button>'; };
      return '<div class="sec-h">الأدوات</div><div class="group">' +
        row('qibla', 'compass', 'القبلة', 'اتجاه القبلة من موقعك') +
        row('tasbih', 'beads', 'المسبحة', 'تسبيح الزهراء (ع) وعدّاد حر') +
        row('notify', 'bell', 'التنبيهات', 'الأذان والمناسبات') +
        '<a class="row" href="widget/" style="text-decoration:none;color:inherit"><span class="ic">' + ic('today') + '</span><div class="tx"><div class="t">ويدجت الآيفون</div><div class="s">المناسبة القادمة على الشاشة الرئيسية</div></div>' + ic('fwd', 'chev') + '</a>' +
        '</div><div class="sec-h">التطبيق</div><div class="group">' +
        row('settings', 'gear', 'الإعدادات', 'المرجع، المدينة، الأرقام، المواقيت') +
        row('about', 'info', 'عن التطبيق', '') + '</div>';
    }
  };

  /* ---------- القبلة ---------- */
  const KAABA = { lat: 21.4225, lng: 39.8262 };
  function qiblaBearing(lat, lng) {
    const r = Math.PI / 180, p1 = lat * r, p2 = KAABA.lat * r, dl = (KAABA.lng - lng) * r;
    const b = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / r;
    return (b + 360) % 360;
  }
  function dialSvg(bearing) {
    let ticks = '';
    for (let a = 0; a < 360; a += 10) {
      const long = a % 90 === 0, r1 = long ? 128 : 134, rad = (a - 90) * Math.PI / 180;
      ticks += '<line x1="' + (150 + Math.cos(rad) * r1).toFixed(1) + '" y1="' + (150 + Math.sin(rad) * r1).toFixed(1) + '" x2="' + (150 + Math.cos(rad) * 142).toFixed(1) + '" y2="' + (150 + Math.sin(rad) * 142).toFixed(1) + '" stroke="currentColor" stroke-opacity="' + (long ? '.7' : '.3') + '" stroke-width="' + (long ? 2.5 : 1.5) + '"/>';
    }
    const lab = function (a, t) { const rad = (a - 90) * Math.PI / 180; return '<text x="' + (150 + Math.cos(rad) * 110).toFixed(1) + '" y="' + (150 + Math.sin(rad) * 110 + 6).toFixed(1) + '" text-anchor="middle" font-size="17" font-weight="700" fill="currentColor" fill-opacity="' + (a === 0 ? '1' : '.55') + '">' + t + '</text>'; };
    const rad = (bearing - 90) * Math.PI / 180, kx = 150 + Math.cos(rad) * 82, ky = 150 + Math.sin(rad) * 82;
    return '<svg viewBox="0 0 300 300" aria-hidden="true"><g class="rose" id="rose">' +
      '<circle cx="150" cy="150" r="146" fill="var(--surface)"/>' + ticks + lab(0, 'ش') + lab(90, 'شر') + lab(180, 'ج') + lab(270, 'غ') +
      '<line x1="150" y1="150" x2="' + kx.toFixed(1) + '" y2="' + ky.toFixed(1) + '" stroke="var(--accent)" stroke-width="6" stroke-linecap="round"/>' +
      '<rect x="' + (kx - 13).toFixed(1) + '" y="' + (ky - 13).toFixed(1) + '" width="26" height="26" rx="4" fill="#15181b" stroke="var(--eid)" stroke-width="3" transform="rotate(' + bearing.toFixed(1) + ' ' + kx.toFixed(1) + ' ' + ky.toFixed(1) + ')"/>' +
      '<circle cx="150" cy="150" r="9" fill="var(--accent)"/></g>' +
      '<path d="M150 2 l9 16 h-18z" fill="var(--ink)"/></svg>';
  }
  SCREENS.qibla = {
    title: 'القبلة',
    render: function () {
      const b = qiblaBearing(st.lat, st.lng);
      return '<div class="qibla"><div class="dial" id="dial">' + dialSvg(b) + '</div></div>' +
        '<div class="qdeg" id="qdeg">' + ar(Math.round(b)) + '°</div><div class="qsub" id="qsub">اتجاه القبلة من الشمال · ' + esc(st.name) + '</div>' +
        '<button class="btn" data-a="compass" id="cbtn">تشغيل البوصلة</button>' +
        '<p class="note">بدون البوصلة: وجّه أعلى الجوال نحو الشمال، والسهم الأخضر يدلّك على القبلة. مع البوصلة يدور القرص مع جوالك. ضع الجوال مسطحاً وبعيداً عن المعادن.</p>';
    },
    mount: function (el) {
      const self = this, b = qiblaBearing(st.lat, st.lng);
      self._h = function (e) {
        let heading = null;
        if (typeof e.webkitCompassHeading === 'number') heading = e.webkitCompassHeading;
        else if (e.absolute && typeof e.alpha === 'number') heading = 360 - e.alpha;
        if (heading == null) return;
        const rose = $('#rose', el); if (!rose) return;
        rose.style.transform = 'rotate(' + (-heading) + 'deg)'; rose.style.transformOrigin = '50% 50%';
        const diff = Math.abs(((b - heading + 540) % 360) - 180);
        el.classList.toggle('aligned', diff < 4);
        $('#qsub', el).textContent = diff < 4 ? 'أنت باتجاه القبلة' : 'لفّ ' + (((b - heading + 360) % 360) < 180 ? 'يميناً' : 'يساراً') + ' ' + ar(Math.round(diff)) + '°';
        if (diff < 4 && !self._buzz) { vib(20); self._buzz = true; } else if (diff >= 4) self._buzz = false;
      };
    },
    unmount: function () {
      if (this._h) { window.removeEventListener('deviceorientation', this._h, true); window.removeEventListener('deviceorientationabsolute', this._h, true); }
    }
  };
  function startCompass() {
    const h = SCREENS.qibla._h; if (!h) return;
    const go = function () {
      window.addEventListener('deviceorientationabsolute', h, true);
      window.addEventListener('deviceorientation', h, true);
      const btn = $('#cbtn'); if (btn) { btn.textContent = 'البوصلة تعمل'; btn.classList.add('ghost'); }
    };
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (r) { if (r === 'granted') go(); else { const s = $('#qsub'); if (s) s.textContent = 'لم يُسمح بالوصول إلى البوصلة'; } }).catch(function () { const s = $('#qsub'); if (s) s.textContent = 'البوصلة غير متاحة على هذا الجهاز'; });
    } else if ('ondeviceorientationabsolute' in window || 'ondeviceorientation' in window) go();
    else { const s = $('#qsub'); if (s) s.textContent = 'البوصلة غير متاحة على هذا الجهاز'; }
  }

  /* ---------- المسبحة ---------- */
  const ZAHRA = [{ t: 'الله أكبر', n: 34 }, { t: 'الحمد لله', n: 33 }, { t: 'سبحان الله', n: 33 }];
  function zahraState(z) {
    let left = z;
    for (let i = 0; i < ZAHRA.length; i++) { if (left < ZAHRA[i].n) return { i: i, c: left }; left -= ZAHRA[i].n; }
    return { i: 3, c: 0 };
  }
  SCREENS.tasbih = {
    title: 'المسبحة',
    render: function () {
      const T = lo.tasbih;
      return '<div class="seg" role="group" aria-label="النوع"><button data-a="tmode" data-v="zahra" aria-pressed="' + (T.mode === 'zahra') + '">تسبيح الزهراء (ع)</button><button data-a="tmode" data-v="free" aria-pressed="' + (T.mode === 'free') + '">عدّاد حر</button></div>' +
        '<div class="beads"><button class="tap" id="tap" aria-label="سبّح"><svg viewBox="0 0 100 100"><circle class="ring" cx="50" cy="50" r="45"/><circle class="prog" id="prog" cx="50" cy="50" r="45" stroke-dasharray="282.7" stroke-dashoffset="282.7"/></svg><div class="face" id="face"></div></button></div>' +
        (T.mode === 'zahra' ? '<div class="phases" id="phases"></div>' :
          '<div class="chips" style="justify-content:center">' + [33, 100, 0].map(function (n) { return '<button class="chip" data-a="ttarget" data-v="' + n + '" aria-pressed="' + (T.target === n) + '">' + (n ? ar(n) : 'بلا حد') + '</button>'; }).join('') + '</div>') +
        '<button class="btn ghost" data-a="treset" id="treset">تصفير</button>';
    },
    mount: function (el) {
      const paint = function () {
        const T = lo.tasbih, face = $('#face', el), prog = $('#prog', el);
        if (!face) return;
        let frac = 0;
        if (T.mode === 'zahra') {
          const s = zahraState(T.z);
          if (s.i === 3) { face.innerHTML = '<span>تقبّل الله</span><small>اكتمل التسبيح</small>'; frac = 1; }
          else { face.innerHTML = '<b>' + ar(s.c) + '</b><span>' + ZAHRA[s.i].t + '</span><small>من ' + ar(ZAHRA[s.i].n) + '</small>'; frac = T.z / 100; }
          $('#phases', el).innerHTML = ZAHRA.map(function (p, i) { return '<span class="' + (i === s.i ? 'on' : i < s.i ? 'done' : '') + '">' + p.t + ' ' + ar(p.n) + '</span>'; }).join('');
        } else {
          face.innerHTML = '<b>' + ar(T.free) + '</b>' + (T.target ? '<small>من ' + ar(T.target) + '</small>' : '<small>تسبيحة</small>');
          frac = T.target ? (T.free % T.target) / T.target : 0;
          if (T.target && T.free > 0 && T.free % T.target === 0) frac = 1;
        }
        prog.style.strokeDashoffset = (282.7 * (1 - frac)).toFixed(1);
      };
      paint();
      $('#tap', el).addEventListener('click', function () {
        const T = lo.tasbih;
        if (T.mode === 'zahra') {
          if (T.z >= 100) return;
          T.z++;
          const s = zahraState(T.z);
          if (s.c === 0 || T.z === 100) vib([30, 60, 30]); else vib(8);
        } else {
          T.free++;
          if (T.target && T.free % T.target === 0) vib([30, 60, 30]); else vib(8);
        }
        saveLo(); paint();
      });
      this._paint = paint;
    }
  };

  /* ---------- التنبيهات (Web Push عبر خادم الهادي) ---------- */
  const DEPLOY_URL = 'https://deploy.workers.cloudflare.com/?url=https://github.com/i7amood1997-arch/Hijri';
  const PRESET_LEADS = [[0, 'عند دخولها'], [180, 'قبلها بـ3 ساعات'], [1440, 'قبلها بيوم'], [2880, 'قبلها بيومين'], [10080, 'قبلها بأسبوع']];
  const UNIT_G = { h: ['ساعة', 'ساعتين', 'ساعات', 'ساعة'], d: ['يوم', 'يومين', 'أيام', 'يوماً'] };   // بعد حرف جر
  function leadText(min) { return min % 1440 === 0 ? plural(min / 1440, UNIT_G.d) : plural(Math.round(min / 60), UNIT_G.h); }
  function leadLabel(min) { const p = PRESET_LEADS.filter(function (x) { return x[0] === min; })[0]; return p ? p[1] : 'قبلها بـ' + leadText(min); }
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent);
  const isStandalone = function () { return navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); };
  const pushSupported = function () { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; };
  function cleanServer(u) { u = String(u || '').trim().replace(/\/+$/, ''); return /^https:\/\/[^\s/]+/.test(u) || /^http:\/\/localhost(:\d+)?$/.test(u) ? u : ''; }

  // كل المواعيد القادمة بالمللي ثانية (UTC) كما تظهر في التطبيق
  function buildJobs() {
    const N = lo.notify, t = now(), jobs = [], nowMs = Date.now();
    const at = function (jdn, h) { const g = H.jdnToGreg(jdn); return Date.UTC(g.y, g.m - 1, g.d) + Math.round(h * 60) * 60000 - st.tz * 3600000; };
    const PN = { fajr: 'صلاة الفجر', sunrise: 'الشروق', dhuhr: 'صلاة الظهر', sunset: 'الغروب', maghrib: 'صلاة المغرب', midnight: 'منتصف الليل الشرعي' };
    for (let j = t.jdn; j < t.jdn + 30; j++) {
      const tm = dayTimes(j);
      N.prayers.forEach(function (k) {
        const h = tm[k]; if (h == null || isNaN(h)) return;
        const ms = at(j, h); if (ms <= nowMs) return;
        const isP = k === 'fajr' || k === 'dhuhr' || k === 'maghrib';
        jobs.push({ at: ms, title: isP ? 'حان وقت ' + PN[k] : PN[k], body: clock(h) + ' · ' + st.name, tag: 'p-' + k, ttl: 900, urgency: 'high', url: './' });
      });
    }
    if (N.occ && N.leads.length) {
      upcoming(t.jdn, 120, 300).forEach(function (i) {
        const start = at(i.jdn - 1, dayTimes(i.jdn - 1).maghrib);     // اليوم الهجري يبدأ مع مغرب الليلة السابقة
        const tt = splitTitle(i.ev.title);
        N.leads.forEach(function (lead) {
          const ms = start - lead * 60000; if (ms <= nowMs) return;
          jobs.push({ at: ms, title: tt[0], body: (lead === 0 ? 'دخلت الآن مع المغرب' : 'بعد ' + leadText(lead)) + ' · ' + fmtH(i.h, false) + ' · ' + fmtG(i.jdn, true, false), tag: 'o-' + i.jdn + '-' + lead, ttl: 86400, url: './' });
        });
      });
    }
    return jobs;
  }
  async function currentSub() {
    if (!pushSupported()) return null;
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  }
  async function api(path, body) {
    const r = await fetch(lo.notify.server + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status));
    return j;
  }
  async function syncNotify() {
    const N = lo.notify;
    if (!N.enabled || !N.server || !pushSupported()) return null;     // وجود الاشتراك يكفي دليلاً على الإذن
    const sub = await currentSub();
    if (!sub) { N.enabled = false; saveLo(); return null; }
    const jobs = buildJobs(), pr = jobs.filter(function (j) { return j.tag.indexOf('p-') === 0; });
    const r = await api('/api/schedule', { sub: sub.toJSON(), jobs: jobs });
    N.lastSync = Date.now(); N.until = pr.length ? pr[pr.length - 1].at : null; saveLo();
    return r;
  }
  let syncTimer = null;
  function scheduleSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      syncNotify().then(function (r) { const el = $('#nStatus'); if (r && el) el.textContent = statusText(); })
        .catch(function (e) { const el = $('#nStatus'); if (el) el.textContent = 'تعذّرت المزامنة مع الخادم: ' + e.message; });
    }, 700);
  }
  function statusText() {
    const N = lo.notify;
    if (!N.enabled) return 'التنبيهات غير مفعّلة';
    let until = '';
    if (N.until) { const d = new Date(N.until + st.tz * 3600000); until = ' · الأذان مجدول حتى ' + fmtG(H.gregToJdn(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), true, false); }
    return 'مفعّلة' + until + '. المواعيد تتجدد كل ما فتحت التطبيق.';
  }
  async function enableNotify() {
    const N = lo.notify, msg = function (t) { const el = $('#nStatus'); if (el) el.textContent = t; };
    const inp = $('#nServer'); if (inp) N.server = cleanServer(inp.value);
    if (!N.server) { msg('الصق عنوان خادم التنبيهات أولاً (يبدأ بـ https://).'); return; }
    saveLo();
    if (!pushSupported()) { msg('هذا المتصفح لا يدعم التنبيهات.'); return; }
    if (isIOS && !isStandalone()) { msg('على الآيفون: افتح التطبيق من أيقونته في الشاشة الرئيسية، ثم فعّل التنبيهات من هناك.'); return; }
    try {
      msg('جارٍ التفعيل…');
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { msg('لم يُسمح بالتنبيهات. فعّلها من إعدادات الجوال ← الإشعارات ← الهادي.'); return; }
      const v = await fetch(N.server + '/api/vapid').then(function (r) { return r.json(); });
      const key = Uint8Array.from(atob(v.publicKey.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((v.publicKey.length + 3) % 4)), function (c) { return c.charCodeAt(0); });
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      N.enabled = true; saveLo();
      await syncNotify();
      await api('/api/test', { sub: sub.toJSON() });
      vib(20);
      refresh();
      setTimeout(function () { msg(statusText() + ' أرسلنا لك تنبيهاً تجريبياً.'); }, 50);
    } catch (e) { msg('تعذّر التفعيل: ' + e.message); }
  }
  async function disableNotify() {
    const N = lo.notify;
    try { const sub = await currentSub(); if (sub) { await api('/api/unsubscribe', { sub: sub.toJSON() }).catch(function () {}); await sub.unsubscribe(); } } catch (e) { /* ignore */ }
    N.enabled = false; N.until = null; saveLo(); refresh();
  }
  async function testNotify() {
    const msg = function (t) { const el = $('#nStatus'); if (el) el.textContent = t; };
    try { const sub = await currentSub(); if (!sub) { msg('الاشتراك غير موجود. فعّل التنبيهات من جديد.'); return; } await api('/api/test', { sub: sub.toJSON() }); msg('أُرسل تنبيه تجريبي.'); }
    catch (e) { msg('تعذّر الإرسال: ' + e.message); }
  }

  SCREENS.notify = {
    title: 'التنبيهات',
    render: function () {
      const N = lo.notify;
      const sw = function (a, k, label, on) { return '<label class="row"><div class="tx"><div class="t">' + label + '</div></div><span class="sw"><input type="checkbox" data-a="' + a + '"' + (k ? ' data-k="' + k + '"' : '') + (on ? ' checked' : '') + '><i></i></span></label>'; };
      let html = '';
      if (N.enabled) {
        html += '<div class="card"><div class="t" style="font-weight:700">التنبيهات مفعّلة</div><div class="s" id="nStatus" style="color:var(--muted);font-size:14px">' + statusText() + '</div>' +
          '<div class="btnrow"><button class="btn ghost" data-a="nTest">تنبيه تجريبي</button><button class="btn ghost" data-a="nOff">إيقاف</button></div></div>';
      } else {
        html += '<p class="note" style="margin-top:4px">يرسل لك التطبيق تنبيه الأذان في وقته بالضبط، وتذكير المناسبات قبلها بالمدة اللي تختارها، حتى والتطبيق مقفل.</p>';
        if (isIOS && !isStandalone()) html += '<p class="note warnline">على الآيفون: أضف التطبيق للشاشة الرئيسية (مشاركة ← إضافة إلى الشاشة الرئيسية)، وافتحه من الأيقونة، ثم فعّل التنبيهات.</p>';
        html += '<div class="sec-h">خادم التنبيهات</div><div class="group plain"><div class="row"><input class="inp" id="nServer" type="url" inputmode="url" autocomplete="off" spellcheck="false" dir="ltr" placeholder="https://hadi-notify.….workers.dev" value="' + esc(N.server) + '"></div></div>' +
          '<p class="note">ما عندك خادم؟ <a href="' + DEPLOY_URL + '" target="_blank" rel="noopener">انشره على Cloudflare بضغطة</a> (مجاني، نفس طريقة تطبيق التورنت)، ثم الصق العنوان هنا.</p>' +
          '<button class="btn" data-a="nOn">تفعيل التنبيهات</button><p class="note" id="nStatus"></p>';
      }
      html += '<div class="sec-h">الأذان (في وقته بالضبط)</div><div class="group plain">' +
        PRAYERS.map(function (p) { return sw('nPrayer', p.k, p.n, N.prayers.indexOf(p.k) >= 0); }).join('') + '</div>';
      html += '<div class="sec-h">المناسبات</div><div class="group plain">' + sw('nOcc', '', 'تذكير بالمناسبات', N.occ) + '</div>';
      if (N.occ) {
        const custom = N.leads.filter(function (m) { return !PRESET_LEADS.some(function (x) { return x[0] === m; }); });
        html += '<div class="chips" style="flex-wrap:wrap">' +
          PRESET_LEADS.map(function (x) { return '<button class="chip" data-a="nLead" data-v="' + x[0] + '" aria-pressed="' + (N.leads.indexOf(x[0]) >= 0) + '">' + x[1] + '</button>'; }).join('') +
          custom.map(function (m) { return '<button class="chip" data-a="nLead" data-v="' + m + '" aria-pressed="true">' + leadLabel(m) + ' ✕</button>'; }).join('') + '</div>' +
          '<div class="group plain" style="margin-top:12px"><div class="row"><div class="tx"><div class="t">تذكير مخصص: قبلها بـ</div></div>' +
          '<input class="inp num" id="nNum" type="number" inputmode="numeric" min="1" max="60" value="3" aria-label="المدة">' +
          '<select class="sel" id="nUnit" aria-label="الوحدة"><option value="60">ساعات</option><option value="1440" selected>أيام</option></select>' +
          '<button class="navbtn" data-a="nAddLead">إضافة</button></div></div>' +
          '<p class="note">المناسبة تدخل مع مغرب الليلة السابقة لها، والتذكير يُحسب من هذا الوقت.</p>';
      }
      html += '<p class="note">صوت التنبيه هو صوت تنبيهات الجوال المعتاد؛ تطبيقات الويب لا تستطيع تشغيل صوت أذان كامل.</p>';
      return html;
    }
  };

  /* ---------- الإعدادات ---------- */
  SCREENS.settings = {
    title: 'الإعدادات',
    render: function () {
      const opt = function (v, label, cur) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + label + '</option>'; };
      const step = function (key, val) { return '<div class="step"><button data-a="adj" data-k="' + key + '" data-d="-1" aria-label="إنقاص">−</button><span>' + (val > 0 ? '+' : '') + ar(val) + '</span><button data-a="adj" data-k="' + key + '" data-d="1" aria-label="زيادة">+</button></div>'; };
      let html = '<div class="sec-h">المرجع</div><div class="group plain"><div class="row"><div class="tx"><div class="t">التقويم والمواقيت</div></div><select class="sel" data-a="source" aria-label="المرجع">' + opt('hawza', 'حوزة الهدى', st.source) + opt('general', 'حساب عام', st.source) + '</select></div></div>' +
        '<p class="note">' + (st.source === 'hawza' ? 'بدايات الشهور من تقويم حوزة الهدى المعلن، وتتحدث تلقائياً كل شهر.' : 'تقويم حسابي. اضبط بدايات الشهور من شاشة التقويم.') + '</p>';
      html += '<div class="sec-h">الموقع</div><div class="group plain"><div class="row"><div class="tx"><div class="t">المدينة</div></div><select class="sel" data-a="city" aria-label="المدينة">' +
        CITIES.map(function (c) { return opt(c.id, c.name, st.cityId); }).join('') + (st.cityId === 'gps' ? opt('gps', 'موقعي الحالي', 'gps') : '') + '</select></div>' +
        '<button class="row" data-a="geo"><div class="tx"><div class="t" style="color:var(--accent)">استخدام موقعي الحالي</div><div class="s" id="geoMsg"></div></div></button></div>';
      html += '<div class="sec-h">العرض</div><div class="group plain"><div class="row"><div class="tx"><div class="t">الأرقام</div></div><select class="sel" data-a="digits" aria-label="الأرقام">' + opt('latin', 'إنجليزية 123', st.digits) + opt('arabic', 'عربية ١٢٣', st.digits) + '</select></div></div>';
      html += '<div class="sec-h">تعديل المواقيت بالدقائق</div><div class="group plain">' + PRAYERS.map(function (p) { return '<div class="row"><div class="tx"><div class="t">' + p.n + '</div></div>' + step('p:' + p.k, st.adj[p.k] || 0) + '</div>'; }).join('') + '</div>';
      html += '<div class="sec-h">التقويم الهجري</div><div class="group plain"><div class="row"><div class="tx"><div class="t">إزاحة عامة</div><div class="s">على كل الشهور غير المعلنة</div></div>' + step('offset', st.offset) + '</div>' +
        Object.keys(st.overrides).map(function (k) { const p = k.split('-'); return '<div class="row"><div class="tx"><div class="t">' + H.HIJRI_MONTHS[p[1] - 1] + ' ' + ar(p[0]) + '</div><div class="s">معدّل: يبدأ ' + fmtG(st.overrides[k], true) + '</div></div><button class="navbtn" data-a="delov" data-k="' + k + '">إلغاء</button></div>'; }).join('') + '</div>';
      return html;
    }
  };
  function aboutSheet() {
    openSheet({
      title: 'تقويم الهادي',
      html: '<p class="note" style="margin-top:12px">تقويم هجري شيعي على تقويم حوزة الهدى (البحرين). المواقيت تُحسب على الجهاز بدون إنترنت وفق المذهب الجعفري، والشهور تتحدث تلقائياً عند نزول تقويم الحوزة.</p>' +
        '<p class="note">الحسابات للاستئناس؛ يُرجى الرجوع لمكتب مرجعك عند الاحتياط، خاصة في بدايات الشهور والأعياد.</p>' +
        '<p class="note">نصوص الأدعية والزيارات من «حقيبة المؤمن» (hmomen.com) التابع للعتبة العباسية المقدسة.</p>' +
        '<p class="note">الخطوط: فازير وأميري (رخصة SIL المفتوحة).</p>'
    });
  }

  /* =========================================================
     الأحداث
     ========================================================= */
  function goTabPush(t, s, p) {
    closeSheet();
    stacks[t] = [stacks[t][0]];
    showTab(t, true);
    if (s) setTimeout(function () { push(s, p); }, 60);
  }
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-a]');
    if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
    const a = el.dataset.a;
    switch (a) {
      case 'tab': {
        const k = el.dataset.t;
        if (k === tab) { if (stacks[k].length > 1) { stacks[k] = [stacks[k][0]]; showTab(k, true); } else { const c = $('.content', cur.el); c.scrollTo({ top: 0, behavior: 'smooth' }); } }
        else showTab(k, true);
        vib(5);
        break;
      }
      case 'back': pop(); break;
      case 'closeSheet': closeSheet(); break;
      case 'occ0': { const u = upcoming(now().jdn, 400, 1)[0]; if (u) occSheet(u); break; }
      case 'occAt': {
        const j = +el.dataset.j, h = hj.fromJdn(j), title = el.dataset.title;
        const ev = E.on(h.m, h.d, hj.monthLength(h.y, h.m), h.y).filter(function (x) { return x.title === title; })[0];
        if (ev) occSheet({ jdn: j, h: h, ev: ev });
        break;
      }
      case 'prayers': prayerSheet(); break;
      case 'allOcc': calMode = 'occ'; goTabPush('cal'); break;
      case 'goCal': calYM = null; calMode = 'month'; goTabPush('cal'); break;
      case 'goDuas': goTabPush('duas'); break;
      case 'goNotify': goTabPush('more', 'notify'); break;
      case 'showInCal': { const h = hj.fromJdn(+el.dataset.j); calYM = { y: h.y, m: h.m }; calMode = 'month'; goTabPush('cal'); setTimeout(function () { daySheet(+el.dataset.j); }, 350); break; }
      case 'dua': push('reader', { id: el.dataset.id }); break;
      case 'tasbih': push('tasbih'); break;
      case 'qibla': push('qibla'); break;
      case 'notify': push('notify'); break;
      case 'settings': push('settings'); break;
      case 'about': aboutSheet(); break;
      case 'calMode': calMode = el.dataset.v; refresh(); break;
      case 'filter': occFilter = el.dataset.f; refresh(); break;
      case 'mPrev': changeMonth(cur.el, -1); break;
      case 'mNext': changeMonth(cur.el, 1); break;
      case 'day': vib(5); daySheet(+el.dataset.j); break;
      case 'adjustMonth': adjustSheet(); break;
      case 'ms': st.overrides[calYM.y + '-' + calYM.m] = hj.monthStart(calYM.y, calYM.m) + (+el.dataset.d); rebuild(); refresh(); adjustSheet(); break;
      case 'msreset': delete st.overrides[calYM.y + '-' + calYM.m]; rebuild(); refresh(); adjustSheet(); break;
      case 'fontSheet': fontSheet(); break;
      case 'fs': {
        lo.fontSize = Math.max(18, Math.min(44, lo.fontSize + (+el.dataset.d))); saveLo();
        const v = $('#fsv'); if (v) v.textContent = ar(lo.fontSize);
        const r = $('#reader'); if (r) r.style.fontSize = lo.fontSize + 'px';
        break;
      }
      case 'compass': startCompass(); break;
      case 'tmode': lo.tasbih.mode = el.dataset.v; saveLo(); refresh(); break;
      case 'ttarget': lo.tasbih.target = +el.dataset.v; saveLo(); refresh(); break;
      case 'treset': {
        if (el.dataset.confirm !== '1') { el.dataset.confirm = '1'; el.textContent = 'اضغط مرة ثانية للتصفير'; setTimeout(function () { if (el.isConnected) { el.dataset.confirm = ''; el.textContent = 'تصفير'; } }, 2500); break; }
        if (lo.tasbih.mode === 'zahra') lo.tasbih.z = 0; else lo.tasbih.free = 0;
        saveLo(); vib(15); refresh(); break;
      }
      case 'nOn': enableNotify(); break;
      case 'nOff': disableNotify(); break;
      case 'nTest': testNotify(); break;
      case 'nLead': { const v = +el.dataset.v, L = lo.notify.leads; const i = L.indexOf(v); if (i >= 0) L.splice(i, 1); else L.push(v); L.sort(function (x, y) { return x - y; }); saveLo(); scheduleSync(); vib(5); refresh(); break; }
      case 'nAddLead': { const n = Math.max(1, Math.min(60, parseInt(($('#nNum') || {}).value, 10) || 0)), u = +(($('#nUnit') || {}).value || 1440), v = n * u; if (lo.notify.leads.indexOf(v) < 0) { lo.notify.leads.push(v); lo.notify.leads.sort(function (x, y) { return x - y; }); saveLo(); scheduleSync(); } refresh(); break; }
      case 'geo': geolocate(); break;
      case 'adj': {
        const k = el.dataset.k, d = +el.dataset.d;
        if (k === 'offset') { st.offset = Math.max(-3, Math.min(3, st.offset + d)); rebuild(); }
        else { const p = k.slice(2); st.adj[p] = Math.max(-30, Math.min(30, (st.adj[p] || 0) + d)); save(); }
        refresh(); break;
      }
      case 'delov': delete st.overrides[el.dataset.k]; rebuild(); refresh(); break;
    }
  });
  document.addEventListener('change', function (e) {
    const t = e.target, a = t.dataset.a;
    if (t.id === 'nServer') { lo.notify.server = cleanServer(t.value); saveLo(); return; }
    if (a === 'source') { st.source = t.value; rebuild(); refresh(); }
    else if (a === 'digits') { st.digits = t.value; save(); refresh(); }
    else if (a === 'city') { const c = CITIES.filter(function (x) { return x.id === t.value; })[0]; if (c) { st.cityId = c.id; st.name = c.name; st.lat = c.lat; st.lng = c.lng; st.tz = 3; save(); refresh(); } }
    else if (a === 'nPrayer') { const k = t.dataset.k, L = lo.notify.prayers.filter(function (x) { return x !== k; }); if (t.checked) L.push(k); lo.notify.prayers = L; saveLo(); scheduleSync(); vib(5); }
    else if (a === 'nOcc') { lo.notify.occ = t.checked; saveLo(); scheduleSync(); vib(5); refresh(); }
  });
  function geolocate() {
    const msg = $('#geoMsg');
    if (!navigator.geolocation) { if (msg) msg.textContent = 'المتصفح لا يدعم تحديد الموقع.'; return; }
    if (msg) msg.textContent = 'جارٍ تحديد الموقع…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      st.cityId = 'gps'; st.name = 'موقعي الحالي'; st.lat = pos.coords.latitude; st.lng = pos.coords.longitude; st.tz = -new Date().getTimezoneOffset() / 60;
      save(); refresh();
    }, function () { const m = $('#geoMsg'); if (m) m.textContent = 'تعذّر تحديد الموقع. اسمح للمتصفح بالوصول للموقع.'; }, { timeout: 10000 });
  }

  /* ---------- التشغيل ---------- */
  $('.tabbar').innerHTML = TABS.map(function (t) { return '<button data-a="tab" data-t="' + t.k + '" aria-label="' + t.n + '">' + ic(t.i) + '<span>' + t.n + '</span></button>'; }).join('');
  showTab('today', false);
  // تجديد عند تغيّر اليوم أو العودة للتطبيق
  let lastDay = now().jdn;
  setInterval(function () { const d = now().jdn; if (d !== lastDay) { lastDay = d; if (!sheetOpen) refresh(); } }, 30000);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    if (now().jdn !== lastDay) { lastDay = now().jdn; refresh(); }
    if (lo.notify.enabled && Date.now() - (lo.notify.lastSync || 0) > 6 * 3600000) scheduleSync();
  });
  if (lo.notify.enabled) setTimeout(scheduleSync, 1500);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () { /* ignore */ });
  }
})();
