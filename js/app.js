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
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pop1 = function (el, dy) { if (!calm && el && el.animate) el.animate([{ opacity: 0, transform: 'translateY(' + dy + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' }); };
  const bump = function (el) { if (!calm && el.animate) el.animate([{ transform: 'scale(1.07)' }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
  const vib = function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ } };
  const $ = function (sel, el) { return (el || document).querySelector(sel); };
  const $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };

  const ICON = {
    widget: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M4 13h16"/>',
    today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="4"/><path d="M3.5 10h17M8 3v3.4M16 3v3.4"/>',
    book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    more: '<path d="M4 8h16M4 16h16"/><circle cx="9" cy="8" r="2.3" fill="currentColor"/><circle cx="15" cy="16" r="2.3" fill="currentColor"/>',
    compass: '<circle cx="12" cy="12" r="10"/><path d="M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
    beads: '<circle cx="12" cy="9.8" r="7" stroke-width="3.3" stroke-dasharray="0 4.398"/><path d="M12 18.4v3.2"/>',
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
    grid: '<path d="M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01" stroke-width="3.4"/>',
    list: '<path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/><path d="M9 6h11M9 12h11M9 18h7"/>',
    reset: '<path d="M4.500 12a7.500 7.500 0 1 0 2.400-5.500M4.500 4v4.200h4.200"/>',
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
  function rebuild() { hj = buildCal(); save(); syncWorld(); }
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
  const UNIT = { h: ['ساعة', 'ساعتين', 'ساعات', 'ساعة'], m: ['دقيقة', 'دقيقتين', 'دقائق', 'دقيقة'], s: ['ثانية', 'ثانيتين', 'ثوانٍ', 'ثانية'], d: ['يوم', 'يومان', 'أيام', 'يوماً'] };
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
    { k: 'today', n: 'اليوم', i: 'today' }, { k: 'cal', n: 'الشهر', i: 'moon' },
    { k: 'duas', n: 'الأدعية', i: 'book' }, { k: 'tasbih', n: 'المسبحة', i: 'beads' }, { k: 'more', n: 'المزيد', i: 'more' }
  ];
  let tab = 'today';
  const stacks = { today: [{ s: 'today' }], cal: [{ s: 'cal' }], duas: [{ s: 'duas' }], tasbih: [{ s: 'tasbih' }], more: [{ s: 'more' }] };
  let cur = null;          // { el, def, params }
  const keepY = function () { if (cur) cur.entry.y = Math.max(0, $('.content', cur.el).scrollTop); };
  const putY = function (scr) { const y = scr.entry.y || 0; if (y) { $('.content', scr.el).scrollTop = y; scr.el.classList.toggle('compact', y > 12); } };
  let busy = false;

  function buildScreen(entry, depth) {
    const def = SCREENS[entry.s];
    const p = entry.p || {};
    const title = typeof def.title === 'function' ? def.title(p) : def.title;
    const el = document.createElement('section');
    const sub = depth > 0;
    el.className = 'screen' + (sub ? ' sub' : '') + (def.full ? ' full' : '') + (def.scene ? ' w-' + def.scene : '');
    el.setAttribute('aria-label', title);
    el.innerHTML = (sub ? '<header class="bar"><button class="glassbtn" data-a="back" aria-label="رجوع">' + ic('back') + '</button><div class="bt" role="heading" aria-level="1">' + esc(title) + '</div><div>' + (def.actions ? def.actions(p) : '') + '</div></header>' : '') +
      '<div class="content">' + (sub ? (def.sub && def.sub(p) ? '<div class="lead">' + def.sub(p) + '</div>' : '') : def.noLarge ? '' : '<div class="large"><h1>' + esc(title) + '</h1></div>') + def.render(p) + '</div>';
    const content = $('.content', el);
    content.addEventListener('scroll', function () { el.classList.toggle('compact', content.scrollTop > 12); if (def.scene === 'home' || def.scene === 'month') Live.scrollY = content.scrollTop / Live.vh; }, { passive: true });
    return { el: el, def: def, entry: entry };
  }
  // العالم خلف الشاشات (scene.js): كل شاشة تحدد موضع الكاميرا
  const Live = window.Live;
  function syncWorld() {
    const t = now(), d = new Date(Date.now() + st.tz * 3600000);
    Live.source({ now: function () { return now().sec / 3600; }, jdn: t.jdn, times: dayTimes(t.jdn), lat: st.lat, doy: Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5),
      phase: function (x) { if (x == null) x = t.jdn; const j = Math.floor(x + 0.5), h = hj.fromJdn(j); return (h.d - 0.5 + (x - j)) / hj.monthLength(h.y, h.m); } });
  }
  function mount(scr) { document.body.classList.toggle('deep', stacks[tab].length > 1); Live.tick = null; Live.busy = false; const sc = scr.def.scene || 'list'; Live.scrollY = sc === 'home' || sc === 'month' ? $('.content', scr.el).scrollTop / (Live.vh || 1) : 0; Live.go(sc); if (scr.def.mount) scr.def.mount(scr.el, scr.entry.p || {}); }
  function unmount(scr) { if (scr && scr.def.unmount) scr.def.unmount(scr.el); }

  function showTab(k, animate) {
    keepY(); unmount(cur);
    const old = cur, same = tab === k; tab = k;
    const stack = stacks[k], entry = stack[stack.length - 1]; if (same && old && entry !== old.entry) entry.y = 0;
    const scr = buildScreen(entry, stack.length - 1);
    $$('.screen', stage).forEach(function (x) { if (!old || x !== old.el) x.remove(); });
    if (old) { if (animate) { const o = old.el; o.className += ' tab-out'; o.classList.remove('tab-in', 'anim'); setTimeout(function () { o.remove(); }, 200); } else old.el.remove(); }
    // نزيل الصنف بعد الحركة، وإلا بقي يغلب تلاشي الشاشة عند فتح شاشة فوقها
    if (animate) { scr.el.classList.add('tab-in'); scr.el.addEventListener('animationend', function f(e) { if (e.target === scr.el) { scr.el.classList.remove('tab-in'); scr.el.removeEventListener('animationend', f); } }); }
    stage.appendChild(scr.el);
    putY(scr); cur = scr;
    mount(scr);
    $$('.tabbar button').forEach(function (b, i) { if (b.dataset.t === k) { b.setAttribute('aria-current', 'page'); $('.tabbar').style.setProperty('--i', i); } else b.removeAttribute('aria-current'); });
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
    scr.el.classList.toggle('compact', y > 12);
    mount(scr);
  }
  function push(s, p, backLabel) {
    if (busy) return;
    keepY();
    const prevTitle = (function () { const d = SCREENS[cur.entry.s]; return typeof d.title === 'function' ? d.title(cur.entry.p || {}) : d.title; })();
    const entry = { s: s, p: p || {}, backLabel: backLabel || prevTitle };
    stacks[tab].push(entry);
    const scr = buildScreen(entry, stacks[tab].length - 1);
    const old = cur;
    busy = true;
    scr.el.classList.add('anim', 'off-start');
    old.el.classList.remove('tab-in'); old.el.classList.add('anim');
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
  // done: الشاشة التي تحتها جاهزة أصلاً من إيماءة السحب
  function pop(ready) {
    if (busy || stacks[tab].length < 2) return;
    stacks[tab].pop();
    const stack = stacks[tab], top = cur, under = ready || buildScreen(stack[stack.length - 1], stack.length - 1);
    busy = true;
    unmount(top);
    if (!ready) { under.el.classList.add('behind'); stage.insertBefore(under.el, top.el); putY(under); }
    cur = under;
    mount(under);
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      under.el.classList.add('anim'); top.el.classList.add('anim');
      under.el.classList.remove('behind'); under.el.style.transform = under.el.style.opacity = '';
      top.el.style.transform = top.el.style.opacity = ''; top.el.classList.add('off-start');
    }); });
    setTimeout(function () { top.el.remove(); under.el.classList.remove('anim'); busy = false; }, 470);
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
        under.el.style.transform = 'translateX(22%)'; under.el.style.opacity = '0';
        stage.insertBefore(under.el, cur.el); putY(under);
      }
      const w = window.innerWidth, f = Math.max(0, Math.min(1, dx / w));
      cur.el.style.transform = 'translateX(' + (-f * 100) + '%)';
      under.el.style.transform = 'translateX(' + (22 * (1 - f)) + '%)'; under.el.style.opacity = f; cur.el.style.opacity = 1 - f;
    }, { passive: true });
    const end = function (e) {
      if (sx === null) return;
      sx = null;
      if (!active) return;
      active = false; const u = under, c = cur; under = null;
      if (e.type === 'touchend' && dx > window.innerWidth * 0.3) { pop(u); return; }
      u.el.classList.add('anim'); c.el.classList.add('anim');
      requestAnimationFrame(function () { u.el.style.transform = 'translateX(22%)'; u.el.style.opacity = '0'; c.el.style.transform = c.el.style.opacity = ''; });
      setTimeout(function () { u.el.remove(); c.el.classList.remove('anim'); }, 470);
    };
    stage.addEventListener('touchend', end); stage.addEventListener('touchcancel', end);
  })();

  /* =========================================================
     النوافذ السفلية
     ========================================================= */
  let sheetOpen = null, stale = false;          // stale: تغيّر اليوم والنافذة مفتوحة
  function openSheet(o) {
    closeSheet(true);
    const scrim = document.createElement('div'); scrim.className = 'scrim';
    const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', o.title); sh.tabIndex = -1; const backTo = document.activeElement;
    sh.innerHTML = '<div class="grab"><i></i></div><div class="sh"><div><h2>' + esc(o.title) + '</h2>' + (o.sub ? '<div class="s">' + o.sub + '</div>' : '') + '</div>' +
      '<button class="x" data-a="closeSheet" aria-label="إغلاق">' + ic('x') + '</button></div><div class="sb">' + o.html + '</div>';
    document.body.appendChild(scrim); document.body.appendChild(sh);
    scrim.addEventListener('click', function () { closeSheet(); });
    sheetOpen = { scrim: scrim, sh: sh, onClose: o.onClose, backTo: backTo };
    requestAnimationFrame(function () { requestAnimationFrame(function () { scrim.classList.add('on'); sh.classList.add('on'); }); });
    if (o.mount) o.mount(sh);
    // السحب للأسفل للإغلاق
    let y0 = null, dy = 0;
    const startDrag = function (e) { y0 = e.touches ? e.touches[0].clientY : e.clientY; dy = 0; sh.classList.add('drag'); };
    const moveDrag = function (e) { if (y0 === null) return; dy = Math.max(0, (e.touches ? e.touches[0].clientY : e.clientY) - y0); sh.style.transform = 'translateY(' + dy + 'px)'; };
    const endDrag = function () { if (y0 === null) return; y0 = null; sh.classList.remove('drag'); sh.style.transform = ''; if (dy > 90) closeSheet(); };
    ['.grab', '.sh'].forEach(function (s) {
      const h = $(s, sh);
      h.addEventListener('touchstart', startDrag, { passive: true });
      h.addEventListener('touchmove', moveDrag, { passive: true });
      h.addEventListener('touchend', endDrag); h.addEventListener('touchcancel', function () { dy = 0; endDrag(); });
    });
    sh.focus({ preventScroll: true });
  }
  function closeSheet(instant) {
    if (!sheetOpen) return;
    const s = sheetOpen; sheetOpen = null;
    if (s.onClose) s.onClose();
    if (s.backTo && s.backTo.isConnected && s.backTo !== document.body) s.backTo.focus({ preventScroll: true });
    if (stale) { stale = false; refresh(); }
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
  const SHORT = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', sunset: 'الغروب', maghrib: 'المغرب', midnight: 'الليل' };

  const HOME = PRAYERS.filter(function (p) { return p.k !== 'sunset'; }), LONG = ['الفجر', 'الشروق', 'الظهر', 'المغرب', 'منتصف الليل'];
  function suggested(jdn) {
    const h = hj.fromJdn(jdn), c = { wd: H.weekday(jdn), m: h.m, d: h.d, titles: E.on(h.m, h.d, hj.monthLength(h.y, h.m), h.y).map(function (e) { return e.title; }) };
    return DUAS.filter(function (x) { return window.DUAS_SUGGESTED(x, c); });
  }
  function dayNotes(h) {
    const out = [];
    if (isSalih(h)) out.push('يوم صالح');
    if ((h.d === 13 || h.d === 14 || h.d === 15) && h.m !== 9 && h.m !== 12) out.push('من الأيام البيض');
    if (h.m === 1 && h.d <= 10) out.push('عشرة محرم');
    return out;
  }
  function occRow(i, today, withYear) {
    const tt = splitTitle(i.ev.title), n = i.jdn - today;
    return '<button class="row ' + typeClass(i.ev.type) + '" data-a="occAt" data-j="' + i.jdn + '" data-title="' + esc(i.ev.title) + '"><span class="dot"></span><span class="tx"><span class="t">' + esc(tt[0]) + '</span><span class="s">' + fmtH(i.h, false) + '، ' + fmtG(i.jdn, true, !!withYear) + '</span></span><span class="v">' + (n >= 0 ? daysRel(n) : '') + '</span></button>';
  }
  SCREENS.today = {
    title: 'اليوم', noLarge: true, scene: 'home',
    render: function () {
      const t = now(), h = hj.fromJdn(t.jdn), ups = upcoming(t.jdn, 400, 6), f = ups[0], tm = dayTimes(t.jdn), notes = dayNotes(h);
      let html = '<div class="home"><div class="up"><div class="hd"><div><h1 class="d">' + ar(h.d) + '<br>' + (/ /.test(H.HIJRI_MONTHS[h.m - 1]) ? '<span class="m2">' + H.HIJRI_MONTHS[h.m - 1] + '</span>' : H.HIJRI_MONTHS[h.m - 1]) + '</h1><div class="g">' + fmtG(t.jdn, true, false) + (notes.length ? '<br>' + notes.join('، ') : '') + '</div></div>' +
        '</div>';
      if (f) {
        const n = f.jdn - t.jdn, tt = splitTitle(f.ev.title), same = ups.filter(function (x) { return x.jdn === f.jdn; }).slice(1);
        html += '<button class="oc" data-a="occAt" data-j="' + f.jdn + '" data-title="' + esc(f.ev.title) + '"><span class="w">' + (n === 1 && f.ev.night ? 'الليلة' : daysRel(n)) + '</span><span class="o' + (tt[0].length > 30 ? ' lg' : '') + '">' + esc(tt[0]) + '</span>' +
          (same.length ? '<span class="n">' + same.map(function (x) { return 'و' + esc(splitTitle(x.ev.title)[0]); }).join(' ') + '</span>' : '') + '</button>';
      }
      html += '</div><div class="dial" id="dial" role="group" aria-label="مواقيت الصلاة، اسحب لتحريك الوقت"><div class="cd" id="cd" role="status"></div><svg id="arc" aria-hidden="true"></svg><button class="sr" data-a="prayers">كل المواقيت</button></div></div><div class="below">';
      const sug = suggested(t.jdn);
      if (sug.length) html += '<div class="sec-h">لهذا اليوم</div><div class="group">' + sug.slice(0, 3).map(duaRow).join('') + '</div>';
      const rest = ups.slice(1);
      if (rest.length) html += '<div class="sec-h">بعدها<button class="link" data-a="allOcc">كل المناسبات</button></div><div class="group">' + rest.map(function (i) { return occRow(i, t.jdn); }).join('') + '</div>';
      return html + '</div>';
    },
    // قوس الوقت: خمس محطات متساوية، والوقت بينها يتناسب مع المدة. السحب يحرك الشمس والسماء
    mount: function (el) {
      const jdn = now().jdn, tm = dayTimes(jdn), T = HOME.map(function (p) { return tm[p.k]; }), box = $('#dial', el), svg = $('#arc', el), cd = $('#cd', el), clamp = Live.clamp, HY = [1, 0.86, 0.6, 0, 0.6, 0.9, 1];
      let vw = 0, top = 0, H0 = 0, bead, done, pts, on0 = -1;
      const X = function (u) { return vw - (28 + (vw - 56) * (u + 0.5) / 5); };
      const Y = function (u) { const x = clamp(u + 1, 0, 5.999), i = Math.floor(x), f = x - i, a = HY[Math.max(0, i - 1)], b = HY[i], c = HY[i + 1], d = HY[Math.min(6, i + 2)]; return top + H0 * (b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))); };
      // الوقت يتباطأ تحت الإصبع قرب كل موعد، حتى يأخذ الشروق والغروب حقهما
      const slowAt = function (f) { return f - 0.62 * Math.sin(2 * Math.PI * f) / (2 * Math.PI); };
      const unslow = function (g) { let a = 0, b = 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (slowAt(m) < g) a = m; else b = m; } return (a + b) / 2; };
      const uOf = function (h) { if (h <= T[0]) return -0.5 + 0.5 * h / T[0]; for (let i = 1; i < 5; i++) if (h <= T[i]) return i - 1 + unslow((h - T[i - 1]) / (T[i] - T[i - 1])); return 4 + 0.5 * (h - T[4]) / Math.max(0.1, 24 - T[4]); };
      const hOf = function (u) { if (u <= 0) return clamp((u + 0.5) / 0.5, 0, 1) * T[0]; if (u >= 4) return Math.min(23.99, T[4] + (u - 4) / 0.5 * (24 - T[4])); const i = Math.floor(u); return T[i] + slowAt(u - i) * (T[i + 1] - T[i]); };
      const uAt = function (x) { return clamp((vw - 28 - x) / (vw - 56) * 5 - 0.5, -0.5, 4.5); };
      const build = function () {
        vw = box.clientWidth; const hh = box.clientHeight; top = hh < 118 ? 30 : Math.max(46, hh * 0.33); H0 = hh < 118 ? Math.max(8, hh - 82) : Math.max(18, hh - 72 - top); let d = '';
        for (let u = -0.5; u <= 4.501; u += 0.05) d += (d ? 'L' : 'M') + X(u).toFixed(1) + ' ' + Y(u).toFixed(1);
        svg.innerHTML = '<defs><radialGradient id="bg"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="#fff" stop-opacity=".9"/><stop offset=".3" stop-color="#ffe9c4" stop-opacity=".45"/><stop offset="1" stop-color="#ffe2b0" stop-opacity="0"/></radialGradient></defs><path d="' + d + '" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.5"/><path class="dn" d="' + d + '" pathLength="1" stroke-dasharray="1" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
          HOME.map(function (p, i) { const x = X(i).toFixed(1); return '<g class="pt"><circle cx="' + x + '" cy="' + Y(i).toFixed(1) + '" r="2.6" fill="#fff"/><text x="' + x + '" y="' + (hh - 28) + '" font-size="13">' + SHORT[p.k] + '</text><text x="' + x + '" y="' + (hh - 6) + '" font-size="17">' + clockShort(T[i]) + '</text></g>'; }).join('') + '<circle class="bd" r="22" fill="url(#bg)"/>';
        bead = $('.bd', svg); done = $('.dn', svg); pts = $$('.pt', svg); on0 = -1;
      };
      build(); this._r = build; window.addEventListener('resize', build);
      let g = null, li = -9, txt = '', moved = false, pu = '';
      box.addEventListener('pointerdown', function (e) { moved = false; if (e.target.closest('.sr') || !Live.introDone()) return; try { box.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } g = { x: e.clientX, on: false }; });
      box.addEventListener('pointermove', function (e) {
        if (!g) return; if (!g.on) { if (Math.abs(e.clientX - g.x) < 7) return; g.on = true; Live.scrubStart(); vib(5); }
        let u = uAt(e.clientX); const q = Math.round(u); if (Math.abs(u - q) < 0.07) u = q; Live.scrubTo(hOf(u)); const i = Math.floor(u + 1e-6); if (i !== li) { li = i; vib(8); }
      });
      const up = function () { if (!g) return; moved = g.on; g = null; if (moved) Live.scrubEnd(); };
      box.addEventListener('click', function (e) { if (!moved && !e.target.closest('.sr')) prayerSheet(); moved = false; });
      box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
      Live.tick = function () {
        const h = Live.hour, u = uOf(h), su = u.toFixed(4);
        if (su !== pu || on0 < 0) { pu = su; bead.setAttribute('cx', X(u).toFixed(1)); bead.setAttribute('cy', Y(u).toFixed(1)); done.setAttribute('stroke-dashoffset', (1 - clamp((u + 0.5) / 5, 0, 1)).toFixed(4)); }
        const near = T.findIndex(function (x) { return Math.abs(x - h) < 0.02; }), nx = T.findIndex(function (x) { return x > h + 0.0001; }), on = !Live.live && near >= 0 ? near : nx < 0 ? 0 : nx;
        if (on !== on0) { on0 = on; pts.forEach(function (p, i) { p.setAttribute('class', i === on ? 'pt on' : 'pt'); }); }
        const real = Live.live || !Live.introDone(), n = real ? now().sec / 3600 : h, nn = T.findIndex(function (x) { return x > n; });
        const s = real ? (nn < 0 ? 'الفجر ' + relText((tm.nextFajr - n) * 3600) : LONG[nn] + ' ' + relText((T[nn] - n) * 3600)) : (near >= 0 ? LONG[near] + ' ' : '') + clock(h);
        if (s !== txt) { txt = s; cd.textContent = s; }
      };
    },
    unmount: function () { Live.scrubEnd(); window.removeEventListener('resize', this._r); }
  };

  /* ---------- التقويم ---------- */
  let calYM = null, occFilter = 'all';
  const D = { x: null, v: 0, to: null, drag: null };      // اليوم المعروض في مشهد الشهر (رقم يولياني عشري)
  const FILTERS = {
    all: null,
    joy: function (ev) { return ev.type === 'joy'; },
    grief: function (ev) { return ev.type === 'grief'; },
    other: function (ev) { return ev.type === 'eid' || ev.type === 'ibadah' || ev.type === 'month' || ev.type === 'history'; }
  };
  // شبكة الشهر: كل يوم بقمره
  function gridHtml(y, m) {
    const t = now(), start = hj.monthStart(y, m), len = hj.monthLength(y, m), lead = (H.weekday(start) + 1) % 7;
    let g = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'].map(function (n) { return '<em>' + n + '</em>'; }).join('');
    for (let i = 0; i < lead; i++) g += '<i></i>';
    for (let d = 1; d <= len; d++) {
      const j = start + d - 1, evs = E.on(m, d, len, y);
      g += '<button class="cell' + (evs.length ? ' has ' + typeClass(evs[0].type) : '') + (j === t.jdn ? ' today' : '') + '" data-a="pick" data-j="' + j + '" aria-label="' + ar(d) + ' ' + H.HIJRI_MONTHS[m - 1] + '، ' + fmtG(j, true, false) + (evs.length ? '، ' + esc(evs[0].title) : '') + '"><canvas data-moon="33" data-day="' + d + '"></canvas>' + ar(d) + '</button>';
    }
    return g;
  }
  function monthEvents(y, m) {
    const start = hj.monthStart(y, m), len = hj.monthLength(y, m), t = now(), sal = [];
    let rows = '';
    for (let d = 1; d <= len; d++) {
      if (isSalih({ y: y, m: m, d: d })) sal.push(ar(d));
      E.on(m, d, len, y).forEach(function (ev) { rows += occRow({ jdn: start + d - 1, h: { y: y, m: m, d: d }, ev: ev }, t.jdn); });
    }
    const est = st.source === 'hawza' && CD.HAWZA[y + '-' + m] == null && st.overrides[y + '-' + m] == null ? '<p class="note warnline">بداية هذا الشهر تقديرية حتى تُعلن الرؤية، ويتحدث تلقائياً عند نزول تقويم الحوزة.</p>' : '';
    return est + (rows ? '<div class="sec-h">مناسبات ' + H.HIJRI_MONTHS[m - 1] + '</div><div class="group">' + rows + '</div>' : '<p class="note">لا مناسبات في هذا الشهر.</p>') +
      (sal.length ? '<div class="sec-h">الأيام الصالحة</div><p class="note" style="margin-top:2px;color:#fff;font-size:17px">' + sal.join('، ') + '</p>' : '');
  }
  const DOT = { joy: '#86e6b6', grief: '#ff9ea6', eid: '#ffdb8f', info: '#c3ceff' }, PX = 46;
  function belowMonth() { return monthEvents(calYM.y, calYM.m) + '<button class="btn ghost" data-a="adjustMonth">ضبط بداية ' + H.HIJRI_MONTHS[calYM.m - 1] + '</button>'; }
  // «الشهر»: القمر قريب، والأيام مسطرة تُسحب فيتغير وجهه
  SCREENS.cal = {
    title: 'الشهر', noLarge: true, scene: 'month',
    render: function () {
      const t = now().jdn; if (D.x == null) D.x = t; const h = hj.fromJdn(Math.round(D.x)); calYM = { y: h.y, m: h.m };
      return '<div class="mon" id="mon"><div class="mtop"><button class="glassbtn" data-a="gridSheet" aria-label="أيام الشهر">' + ic('grid') + '</button><button class="glassbtn" data-a="occList" aria-label="كل المناسبات">' + ic('list') + '</button><button class="pillbtn" id="backT" data-a="toToday">اليوم</button></div>' +
        '<div class="mt" id="mt"></div><canvas class="rule" id="rule" aria-hidden="true"></canvas></div><div class="below" id="mbelow">' + belowMonth() + '</div>';
    },
    mount: function (el) {
      const mo = $('#mon', el), c = $('#rule', el), g = c.getContext('2d'), mt = $('#mt', el), bk = $('#backT', el), t = now().jdn, clamp = Live.clamp, mix = Live.mix; let shown = null, vw = 0, tapped = false, fam = '"Readex Pro"';
      const size = function () { vw = mo.clientWidth; c.width = vw * 2; c.height = 104; }; size(); this._r = size; window.addEventListener('resize', size);
      mo.addEventListener('pointerdown', function (e) { if (e.target.closest('.mtop')) return; D.drag = { x: e.clientX, y: e.clientY, d: D.x, lx: e.clientX, lt: Live.clock(), m: 0 }; D.v = 0; D.to = null; });
      mo.addEventListener('pointermove', function (e) {
        const q = D.drag; if (!q) return; const tt = Live.clock(), dt = Math.max(0.004, tt - q.lt); q.m = Math.max(q.m, Math.abs(e.clientX - q.x)); if (q.m > 6 && !q.cap) { q.cap = true; try { mo.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } }
        D.x = q.d + (e.clientX - q.x) / PX; D.v = mix(D.v, (e.clientX - q.lx) / PX / dt, 0.45); q.lx = e.clientX; q.lt = tt;
      });
      const up = function (e) {
        const q = D.drag; if (!q) return; D.drag = null;
        tapped = q.m < 7; if (tapped) D.to = Math.round(D.x);
        else { if (Live.clock() - q.lt > 0.08) D.v = 0; D.to = Math.round(D.x + clamp(D.v, -60, 60) * 0.28); }
      };
      mo.addEventListener('pointerup', up); mo.addEventListener('pointercancel', up);
      mo.addEventListener('click', function (e) {
        if (!tapped || e.target.closest('.mtop')) return; tapped = false; const k = Math.round((vw / 2 - e.clientX) / PX), j = Math.round(D.x);
        if (e.clientY > c.getBoundingClientRect().top - 16 && k) D.to = j + k; else daySheet(j);
      });
      Live.monthX = D.x;
      Live.tick = function (tm, dt) {
        if (!D.drag && D.to != null) { D.x += (D.to - D.x) * (1 - Math.exp(-dt * 7)); if (Math.abs(D.to - D.x) < 0.002) { D.x = D.to; D.to = null; } }
        const moving = !!D.drag || D.to != null; Live.busy = moving; Live.monthX = D.x; const j = Math.round(D.x);
        if (j !== shown) {
          if (shown != null) vib(4); shown = j; const h = hj.fromJdn(j), ev = E.on(h.m, h.d, hj.monthLength(h.y, h.m), h.y), n = j - t;
          mt.innerHTML = '<b>' + ar(h.d) + ' ' + H.HIJRI_MONTHS[h.m - 1] + '</b><span>' + fmtG(j, true, H.jdnToGreg(j).y !== H.jdnToGreg(t).y) + '</span><p>' + (ev.length ? esc(splitTitle(ev[0].title)[0]) + '<small>' + (ev.length > 1 ? 'و' + esc(splitTitle(ev[1].title)[0]) + '، ' : '') + (n >= 0 ? daysRel(n) : 'قبل ' + plural(-n, ['يوم', 'يومين', 'أيام', 'يوماً'])) + '</small>' : isSalih(h) ? '<small>يوم صالح</small>' : '') + '</p>';
          bk.classList.toggle('on', n !== 0); pop1($('p', mt), 6);
        }
        if (!moving) { const h = hj.fromJdn(j); if (h.y !== calYM.y || h.m !== calYM.m) { calYM = { y: h.y, m: h.m }; $('#mbelow', el).innerHTML = belowMonth(); } }
        const span = Math.ceil(vw / PX / 2) + 1; g.clearRect(0, 0, c.width, 104); g.textAlign = 'center';
        for (let k = -span; k <= span; k++) {
          const jj = j + k, x = (vw / 2 - (jj - D.x) * PX) * 2, h = hj.fromJdn(jj), d = Math.abs(jj - D.x), a = Math.max(0, 1 - Math.pow(d / (span - 0.6), 2)), near = Math.max(0, 1 - d), ev = E.on(h.m, h.d, hj.monthLength(h.y, h.m), h.y);
          g.globalAlpha = a * mix(0.64, 1, near); g.fillStyle = '#fff'; g.font = (near > 0.5 ? 600 : 300) + ' ' + Math.round(mix(32, 40, near)) + 'px ' + fam; g.fillText(h.d === 1 && near < 0.5 ? H.HIJRI_MONTHS[h.m - 1].split(' ')[0] : ar(h.d), x, 48);
          if (ev.length) { g.globalAlpha = a; g.fillStyle = DOT[typeClass(ev[0].type)]; g.beginPath(); g.arc(x, 74, mix(5, 6.5, near), 0, 7); g.fill(); }
        }
        g.globalAlpha = 1;
      };
    },
    unmount: function () { D.drag = null; if (D.to != null) { D.x = D.to; D.to = null; } D.x = Math.round(D.x); window.removeEventListener('resize', this._r); }
  };
  function gridSheet() {
    openSheet({ title: H.HIJRI_MONTHS[calYM.m - 1] + ' ' + ar(calYM.y), html: '<div class="gnav"><button class="glassbtn" data-a="gPrev" aria-label="الشهر السابق">' + ic('prev') + '</button><button class="glassbtn" data-a="gNext" aria-label="الشهر التالي">' + ic('next') + '</button></div><div class="grid">' + gridHtml(calYM.y, calYM.m) + '</div>', mount: function (sh) { window.Sky.paint(sh); } });
  }
  SCREENS.occ = {
    title: 'المناسبات',
    render: function () {
      const t = now(), yr = H.jdnToGreg(t.jdn).y; let last = '', html = '<div class="chips" role="group" aria-label="تصفية">' + [['all', 'الكل'], ['joy', 'أفراح'], ['grief', 'أحزان'], ['other', 'أعياد وعبادات']].map(function (f) {
        return '<button class="chip" data-a="filter" data-f="' + f[0] + '" aria-pressed="' + (occFilter === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>';
      upcoming(t.jdn, 370, 150, FILTERS[occFilter]).forEach(function (i) {
        const key = i.h.y + '-' + i.h.m;
        if (key !== last) { html += (last ? '</div>' : '') + '<div class="sec-h">' + H.HIJRI_MONTHS[i.h.m - 1] + ' ' + ar(i.h.y) + '</div><div class="group">'; last = key; }
        html += occRow(i, t.jdn, H.jdnToGreg(i.jdn).y !== yr);
      });
      return html + (last ? '</div>' : '<div class="empty">لا توجد مناسبات</div>');
    }
  };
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
    return '<button class="row" data-a="dua" data-id="' + x.id + '"><span class="tx"><span class="t">' + x.title + '</span>' + (x.when ? '<span class="s">' + x.when + '</span>' : '') + '</span>' + (x.src ? '' : '<span class="badge">قريباً</span>') + '</button>';
  }
  SCREENS.duas = {
    title: 'الأدعية والزيارات',
    render: function () {
      const t = now().jdn, today = suggested(t), sug = today.length ? today : suggested(t + 1), f = sug[0];
      let html = f ? '<button class="feat" data-a="dua" data-id="' + f.id + '"><span class="w">' + (today.length ? 'لهذا اليوم' : 'لغدٍ') + '</span><span class="o">' + f.title + '</span><span class="n">' + (f.when || '') + '</span></button>' : '';
      if (sug.length > 1) html += '<div class="group">' + sug.slice(1).map(duaRow).join('') + '</div>';
      html += '<div class="sec-h">الأدعية</div><div class="group">' + DUAS.filter(function (x) { return x.kind === 'dua'; }).map(duaRow).join('') + '</div>';
      html += '<div class="sec-h">الزيارات</div><div class="group">' + DUAS.filter(function (x) { return x.kind === 'ziyara'; }).map(duaRow).join('') + '</div>';
      return html + '<div class="sec-h">التسبيح</div><div class="group"><button class="row" data-a="tasbih"><span class="tx"><span class="t">تسبيح الزهراء (ع)</span><span class="s">' + ar(34) + ' تكبيرة، ' + ar(33) + ' تحميدة، ' + ar(33) + ' تسبيحة</span></span></button></div>';
    }
  };
  SCREENS.reader = {
    scene: 'read',
    title: function (p) { const d = DUAS.filter(function (x) { return x.id === p.id; })[0]; return d ? d.title : ''; },
    sub: function (p) { const d = DUAS.filter(function (x) { return x.id === p.id; })[0]; return d ? d.when : ''; },
    actions: function () { return '<button class="glassbtn" data-a="fontSheet" aria-label="حجم الخط">' + ic('text') + '</button>'; },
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
      return '<div class="tiles"><button data-a="qibla">' + ic('compass') + 'القبلة</button><button data-a="occList">' + ic('list') + 'المناسبات</button><a href="widget/">' + ic('widget') + 'الويدجت</a></div>' +
        '<div class="sec-h">التنبيهات</div><div class="group"><button class="row" data-a="notify"><span class="tx"><span class="t">الأذان والمناسبات</span></span><span class="v">' + (lo.notify.enabled ? 'مفعّلة' : 'غير مفعّلة') + '</span>' + ic('fwd', 'chev') + '</button></div>' +
        SCREENS.settings.render() + '<div class="sec-h">التطبيق</div><div class="group"><button class="row" data-a="about"><span class="tx"><span class="t">عن التطبيق</span></span></button></div>';
    }
  };

  /* ---------- القبلة ---------- */
  const KAABA = { lat: 21.4225, lng: 39.8262 };
  function qiblaBearing(lat, lng) {
    const r = Math.PI / 180, p1 = lat * r, p2 = KAABA.lat * r, dl = (KAABA.lng - lng) * r;
    const b = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / r;
    return (b + 360) % 360;
  }
  // القبلة: الكعبة نجمة على الأفق، والعالم يدور مع الجوال
  const DIRS = ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'];
  const wrap180 = function (d) { return ((d % 360) + 540) % 360 - 180; };
  let compassOn = false;
  SCREENS.qibla = {
    title: 'القبلة', scene: 'qibla', full: true,
    render: function () {
      return '<div class="qt"><b id="qdeg" role="status"></b><span id="qsub"></span></div><div id="hz" aria-hidden="true">' + DIRS.map(function (n) { return '<span>' + n + '</span>'; }).join('') + '<span class="kb">الكعبة المشرفة</span></div><div class="qfoot"><button class="btn" data-a="compass" id="cbtn">تشغيل البوصلة</button><p id="qhint">أو اسحب لتنظر حولك</p></div>';
    },
    mount: function (el) {
      const b = qiblaBearing(st.lat, st.lng), sp = $('#hz', el).children, qt = $('#qdeg', el), qs = $('#qsub', el), self = this; let to = Live.off, okd = false, drag = null, msg = '', got = false;
      qs.textContent = 'القبلة ' + ar(Math.round(b)) + '° من ' + st.name;
      self._h = function (e) {
        const d = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : e.absolute && typeof e.alpha === 'number' ? 360 - e.alpha : null; if (d == null) return;
        if (!got) { got = true; const f = $('.qfoot', el); if (f) f.classList.add('off'); } const o = wrap180(d - b); to = o + Math.round((to - o) / 360) * 360;
      };
      if (compassOn) startCompass();
      el.addEventListener('pointerdown', function (e) { if (!e.target.closest('button')) drag = { x: e.clientX, o: to }; });
      el.addEventListener('pointermove', function (e) { if (drag && !got) to = drag.o - (e.clientX - drag.x) * 0.13; });
      self._u = function () { drag = null; }; window.addEventListener('pointerup', self._u); window.addEventListener('pointercancel', self._u);
      Live.tick = function (t, dt) {
        Live.off += (to - Live.off) * (1 - Math.exp(-dt * 9)); const o = wrap180(Live.off), a = Math.abs(o), ok = a < 3, C = Live.cur, hy = C.hy * Live.vh, w = Live.vw, m = ok ? 'أنت باتجاه القبلة' : 'لِفّ ' + (o < 0 ? 'يميناً' : 'يساراً') + ' ' + ar(Math.round(a)) + '°';
        if (m !== msg) { msg = m; qt.textContent = m; } if (ok && !okd) vib([20, 40, 20]); okd = ok;
        for (let i = 0; i < 9; i++) { const d = wrap180(i === 8 ? -o : i * 45 - b - o), hid = Math.abs(d) > 62; sp[i].style.opacity = hid ? 0 : i === 8 ? 1 : 0.92; if (!hid) sp[i].style.transform = 'translate(-50%,0) translate(' + (w / 2 + Math.tan(d * Math.PI / 180) * C.F * Live.vh).toFixed(1) + 'px,' + (i === 8 ? hy - C.F * Live.vh * 0.075 - 66 : hy + 10).toFixed(1) + 'px)'; }
      };
    },
    unmount: function () {
      window.removeEventListener('pointerup', this._u); window.removeEventListener('pointercancel', this._u);
      if (this._h) { window.removeEventListener('deviceorientation', this._h, true); window.removeEventListener('deviceorientationabsolute', this._h, true); }
    }
  };
  function startCompass() {
    const h = SCREENS.qibla._h; if (!h) return;
    const go = function () {
      window.addEventListener('deviceorientationabsolute', h, true);
      window.addEventListener('deviceorientation', h, true);
      compassOn = true;
    };
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (r) { if (r === 'granted') go(); else { const s = $('#qhint'); if (s) s.textContent = 'لم يُسمح بالوصول إلى البوصلة'; } }).catch(function () { const s = $('#qhint'); if (s) s.textContent = 'البوصلة غير متاحة على هذا الجهاز'; });
    } else if ('ondeviceorientationabsolute' in window || 'ondeviceorientation' in window) go();
    else { const s = $('#qhint'); if (s) s.textContent = 'البوصلة غير متاحة على هذا الجهاز'; }
  }

  /* ---------- المسبحة ---------- */
  const ZAHRA = [{ t: 'الله أكبر', n: 34 }, { t: 'الحمد لله', n: 33 }, { t: 'سبحان الله', n: 33 }];
  function zahraState(z) {
    let left = z;
    for (let i = 0; i < ZAHRA.length; i++) { if (left < ZAHRA[i].n) return { i: i, c: left }; left -= ZAHRA[i].n; }
    return { i: 3, c: 0 };
  }
  // القمر يمتلئ نوراً مع العدّ
  SCREENS.tasbih = {
    title: 'المسبحة', full: true, noLarge: true, scene: 'tasbih',
    render: function () {
      const T = lo.tasbih, z = T.mode === 'zahra';
      return '<div class="ttop"><div class="seg" role="group" aria-label="النوع"><button data-a="tmode" data-v="zahra" aria-pressed="' + z + '">تسبيح الزهراء (ع)</button><button data-a="tmode" data-v="free" aria-pressed="' + !z + '">عدّاد حر</button></div><button class="glassbtn" data-a="treset" aria-label="تصفير العدّاد">' + ic('reset') + '</button></div>' +
        '<button class="tap" id="tap"><span class="num" id="tnum"></span><span class="say" id="tsay"></span><span class="hint" id="thint"></span></button>' +
        (z ? '' : '<div class="chips tg">' + [33, 100, 0].map(function (n) { return '<button class="chip" data-a="ttarget" data-v="' + n + '" aria-pressed="' + (T.target === n) + '">' + (n ? ar(n) : 'بلا حد') + '</button>'; }).join('') + '</div>');
    },
    mount: function (el) {
      let to = 0;
      const paint = function () {
        const T = lo.tasbih; let num, say, hint;
        if (T.mode === 'zahra') { const s = zahraState(T.z), end = s.i === 3; to = T.z / 100; num = end ? 100 : s.c; say = end ? 'تقبّل الله' : ZAHRA[s.i].t; hint = end ? 'المس لتبدأ من جديد' : T.z ? 'من ' + ar(ZAHRA[s.i].n) : 'المس الشاشة للتسبيح'; }
        else { const g = T.target || 100, r = T.free % g; to = T.free > 0 && r === 0 ? 1 : r / g; num = T.free; say = ''; hint = T.free ? (T.target ? 'من ' + ar(T.target) : '') : 'المس الشاشة للتسبيح'; }
        const tn = $('#tnum', el), nv = ar(num); if (tn.textContent && tn.textContent !== nv) bump(tn); tn.textContent = nv; $('#tsay', el).textContent = say; $('#thint', el).textContent = hint;
      };
      paint(); if (Live.fill == null) Live.fill = to;
      Live.tick = function (t, dt) { Live.fill += (to - Live.fill) * (1 - Math.exp(-dt * 7)); if (Math.abs(to - Live.fill) < 0.0005) Live.fill = to; };
      $('#tap', el).addEventListener('pointerdown', hit); $('#tap', el).addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') hit(); });
      function hit() {
        const T = lo.tasbih; let done = false;
        if (T.mode === 'zahra') { T.z = T.z >= 100 ? 0 : T.z + 1; done = T.z > 0 && (zahraState(T.z).c === 0 || T.z === 100); } else { T.free++; done = !!T.target && T.free % T.target === 0; }
        Live.pulse = Live.clock(); if (done) { Live.shoot = Live.clock(); vib([30, 60, 30]); } else vib(8);
        saveLo(); paint();
      }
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
        html += '<p class="note" id="nStatus">' + statusText() + '</p>' +
          '<div class="btnrow"><button class="btn ghost" data-a="nTest">تنبيه تجريبي</button><button class="btn ghost" data-a="nOff">إيقاف</button></div>';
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
        html += '<div class="chips wrap">' +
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
        '<p class="note">سطح القمر من خرائط USGS (ملكية عامة)، ودرب التبانة تصوير Axel Mellinger، جامعة بوتسدام.</p>' +
        '<p class="note">نصوص الأدعية والزيارات من «حقيبة المؤمن» (hmomen.com) التابع للعتبة العباسية المقدسة.</p>' +
        '<p class="note">الخطوط: Readex Pro وأميري (رخصة SIL المفتوحة).</p>'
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
      case 'allOcc': push('occ'); break;
      case 'goDuas': goTabPush('duas'); break;
      case 'goNotify': goTabPush('more', 'notify'); break;
      case 'showInCal': { const j = +el.dataset.j; D.to = null; D.x = j; goTabPush('cal'); break; }
      case 'dua': push('reader', { id: el.dataset.id }); break;
      case 'tasbih': goTabPush('tasbih'); break;
      case 'occList': push('occ'); break;
      case 'gridSheet': gridSheet(); break;
      case 'toToday': D.to = now().jdn; D.x = D.to + Live.clamp(D.x - D.to, -14, 14); break;
      case 'pick': closeSheet(); D.x = +el.dataset.j + Live.clamp(D.x - (+el.dataset.j), -6, 6); D.to = +el.dataset.j; break;
      case 'gPrev': case 'gNext': { const p = a === 'gNext' ? H.nextYM(calYM.y, calYM.m) : H.prevYM(calYM.y, calYM.m); calYM = { y: p[0], m: p[1] }; const sh = $('.sheet'); if (sh) { $('.grid', sh).innerHTML = gridHtml(calYM.y, calYM.m); $('h2', sh).textContent = H.HIJRI_MONTHS[calYM.m - 1] + ' ' + ar(calYM.y); window.Sky.paint(sh); } break; }
      case 'qibla': push('qibla'); break;
      case 'notify': push('notify'); break;
      case 'settings': push('settings'); break;
      case 'about': aboutSheet(); break;
      case 'filter': occFilter = el.dataset.f; refresh(); break;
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
        const h = $('#thint');
        if (el.dataset.confirm !== '1') { el.dataset.confirm = '1'; const old = h ? h.textContent : ''; if (h) h.textContent = 'اضغط التصفير مرة ثانية للتأكيد'; setTimeout(function () { if (el.isConnected) { el.dataset.confirm = ''; if (h) h.textContent = old; } }, 2500); break; }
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
        else { const p = k.slice(2); st.adj[p] = Math.max(-30, Math.min(30, (st.adj[p] || 0) + d)); save(); syncWorld(); }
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
    else if (a === 'city') { const c = CITIES.filter(function (x) { return x.id === t.value; })[0]; if (c) { st.cityId = c.id; st.name = c.name; st.lat = c.lat; st.lng = c.lng; st.tz = 3; save(); syncWorld(); refresh(); } }
    else if (a === 'nPrayer') { const k = t.dataset.k, L = lo.notify.prayers.filter(function (x) { return x !== k; }); if (t.checked) L.push(k); lo.notify.prayers = L; saveLo(); scheduleSync(); vib(5); }
    else if (a === 'nOcc') { lo.notify.occ = t.checked; saveLo(); scheduleSync(); vib(5); refresh(); }
  });
  function geolocate() {
    const msg = $('#geoMsg');
    if (!navigator.geolocation) { if (msg) msg.textContent = 'المتصفح لا يدعم تحديد الموقع.'; return; }
    if (msg) msg.textContent = 'جارٍ تحديد الموقع…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      st.cityId = 'gps'; st.name = 'موقعي الحالي'; st.lat = pos.coords.latitude; st.lng = pos.coords.longitude; st.tz = -new Date().getTimezoneOffset() / 60;
      save(); syncWorld(); refresh();
    }, function () { const m = $('#geoMsg'); if (m) m.textContent = 'تعذّر تحديد الموقع. اسمح للمتصفح بالوصول للموقع.'; }, { timeout: 10000 });
  }

  /* ---------- التشغيل ---------- */
  document.addEventListener('dblclick', function (e) { e.preventDefault(); });
  $('.tabbar').innerHTML = TABS.map(function (t) { return '<button data-a="tab" data-t="' + t.k + '" aria-label="' + t.n + '">' + ic(t.i) + '</button>'; }).join('') + '<em aria-hidden="true"></em>';
  if (navigator.standalone) document.documentElement.classList.add('app');
  // الصفحة نفسها لا تُمرَّر أبداً، إلا أثناء الكتابة
  window.addEventListener('scroll', function () { if (window.scrollY && !/INPUT|SELECT/.test((document.activeElement || {}).tagName || '')) window.scrollTo(0, 0); }, { passive: true });
  document.addEventListener('focusout', function () { setTimeout(function () { window.scrollTo(0, 0); }, 60); });
  syncWorld();
  Live.start('img/', function (cv) { const t = now(); window.Sky.draw(cv, Live.vw, Live.vh, dayTimes(t.jdn), Live.hour); }).then(function () { document.body.classList.add('up'); });
  showTab('today', false);
  // تجديد عند تغيّر اليوم أو العودة للتطبيق
  let lastDay = now().jdn;
  function dayChanged() { const t = now().jdn; if (D.x != null && Math.abs(D.x - t) <= 1 && !D.drag) D.x = t; syncWorld(); if (sheetOpen) stale = true; else refresh(); }
  setInterval(function () { const d = now().jdn; if (d !== lastDay) { lastDay = d; dayChanged(); } }, 30000);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    if (now().jdn !== lastDay) { lastDay = now().jdn; dayChanged(); }
    if (lo.notify.enabled && Date.now() - (lo.notify.lastSync || 0) > 6 * 3600000) scheduleSync();
  });
  if (lo.notify.enabled) setTimeout(scheduleSync, 1500);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () { /* ignore */ });
  }
})();
