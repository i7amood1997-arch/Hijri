(function () {
  'use strict';
  const H = Hijri, P = Prayer, E = Occasions, CD = CalendarData, $ = function (i) { return document.getElementById(i); };
  const read = function (k) { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; } };
  const st = Object.assign({ name: 'المنامة', lat: 26.2285, lng: 50.586, tz: 3, source: 'hawza', offset: 0, overrides: {}, adj: {} }, read('hadi.settings.v1'));
  const hj = H.create({ offset: st.offset, overrides: Object.assign({}, st.source === 'hawza' ? CD.toJdnMap(CD.HAWZA, H.gregToJdn) : {}, st.overrides) });
  const vib = function (m) { try { navigator.vibrate && navigator.vibrate(m); } catch (e) { /* */ } };
  const T0 = performance.now(), clock = function () { return window.__T != null ? window.__T : (performance.now() - T0) / 1000; };
  const clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); }, mix = function (a, b, t) { return a + (b - a) * t; }, ease = function (t) { t = clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }, out = function (t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 4); };
  function nowD() { const d = new Date(Date.now() + st.tz * 3600000); return { jdn: H.gregToJdn(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), h: d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600, doy: Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5) }; }
  let N = nowD(), TM = P.times(N.jdn, st, st.adj, CD.PRAYER_PROFILES[st.source] || CD.PRAYER_PROFILES.general);
  const months = H.HIJRI_MONTHS, day = hj.fromJdn(N.jdn);
  const hm = function (h) { let m = Math.round(h * 60); m = ((m % 1440) + 1440) % 1440; const x = Math.floor(m / 60) % 12 || 12; return x + ':' + ('0' + m % 60).slice(-2); };
  const cut = function (t) { return t.split(' — ')[0]; };
  const cnt = function (n, w) { return n === 1 ? w[0] : n === 2 ? w[1] : n + ' ' + (n <= 10 ? w[2] : w[3]); };
  const rel = function (h) { const m = Math.max(1, Math.round(h * 60)), a = Math.floor(m / 60), b = m % 60, x = ['ساعة', 'ساعتين', 'ساعات', 'ساعة'], y = ['دقيقة', 'دقيقتين', 'دقائق', 'دقيقة']; return 'بعد ' + (a ? cnt(a, x) + (b ? ' و' + cnt(b, y) : '') : cnt(b, y)); };
  const dayRel = function (n) { return n === 0 ? 'اليوم' : n === 1 ? 'غداً' : n > 1 ? 'بعد ' + cnt(n, ['يوم', 'يومين', 'أيام', 'يوماً']) : 'قبل ' + cnt(-n, ['يوم', 'يومين', 'أيام', 'يوماً']); };
  const greg = function (j) { const g = H.jdnToGreg(j); return H.WEEKDAYS[H.weekday(j)] + ' ' + g.d + ' ' + H.GREG_MONTHS[g.m - 1]; };
  const events = function (j) { const h = hj.fromJdn(j); return E.on(h.m, h.d, hj.monthLength(h.y, h.m), h.y); };

  const cv = $('w'), W = World(cv, ''); if (!W) { document.body.textContent = 'هذا الجهاز لا يدعم WebGL2'; return; }
  let vw = 0, vh = 0;
  function resize() { vw = window.innerWidth; vh = Math.max(window.innerHeight, document.documentElement.clientHeight); W.resize(vw, vh, Math.min(window.__DPR || 2.25, window.devicePixelRatio || 1)); buildArc(); const r = $('rule'); r.width = vw * 2; r.height = 104; r.style.width = vw + 'px'; }

  /* ---------- المشاهد: الكاميرا تتحرك في عالم واحد ---------- */
  const SC = {
    home:   { hy: 0.665, F: 0.95, mx: 0.255, my: 0.165, mr: 0.066, ma: 1, lx: 0.255, ly: 0.5, yaw: 0, beam: 0, cover: 0.40, scrim: 1, solid: 0, disc: 1, mi: 1 },
    month:  { hy: 1.30, F: 0.95, mx: 0.5, my: 0.315, mr: 0.150, ma: 1, lx: 0.5, ly: 0.315, yaw: 0.10, beam: 0, cover: 0.27, scrim: 0.55, solid: 0.8, disc: 0, mi: 1 },
    tasbih: { hy: 0.94, F: 0.95, mx: 0.5, my: 0.355, mr: 0.196, ma: 1, lx: 0.5, ly: 0.62, yaw: -0.05, beam: 0, cover: 0.33, scrim: 0.6, solid: 0.9, disc: 0, mi: 1 },
    qibla:  { hy: 0.56, F: 0.62, mx: 0.5, my: -0.3, mr: 0.05, ma: 0, lx: 0.5, ly: 0.2, yaw: 0, beam: 1, cover: 0.34, scrim: 0.7, solid: 0, disc: 0.6, mi: 0.06 }
  };
  let from = Object.assign({}, SC.home), cur = Object.assign({}, SC.home), scene = 'home', prev = null, tS = -9;
  const DUR = 1.5;
  function go(k) { if (k === scene) return; from = Object.assign({}, cur); prev = scene; scene = k; tS = clock(); if (k === 'month') { D.x = N.jdn; D.v = 0; } vib(6); }
  document.querySelectorAll('.nav button').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.g); }); });
  const secs = {}; document.querySelectorAll('.sc').forEach(function (s) { secs[s.dataset.s] = s; });

  /* ---------- اليوم: قوس الوقت ---------- */
  const PT = [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['maghrib', 'المغرب'], ['midnight', 'الليل']], HY = [0.86, 0.60, 0.0, 0.60, 0.90];
  const colX = function (u) { return vw - (28 + (vw - 56) * (u + 0.5) / 5); };          // الوقت يمشي من اليمين لليسار
  function uOf(h) { const t = PT.map(function (p) { return TM[p[0]]; }); if (h <= t[0]) return -0.5 + 0.5 * h / t[0]; for (let i = 1; i < 5; i++) if (h <= t[i]) return i - 1 + (h - t[i - 1]) / (t[i] - t[i - 1]); return 4 + 0.5 * (h - t[4]) / Math.max(0.1, 24 - t[4]); }
  function hOf(u) { const t = PT.map(function (p) { return TM[p[0]]; }); if (u <= 0) return clamp((u + 0.5) / 0.5, 0, 1) * t[0]; if (u >= 4) return Math.min(23.99, t[4] + (u - 4) / 0.5 * (24 - t[4])); const i = Math.floor(u); return t[i] + (u - i) * (t[i + 1] - t[i]); }
  let arcTop = 0, arcH = 0;
  function yOf(u) { const a = [1.0].concat(HY, [1.0]), x = clamp(u + 1, 0, 5.999), i = Math.floor(x), f = x - i, p0 = a[Math.max(0, i - 1)], p1 = a[i], p2 = a[i + 1], p3 = a[Math.min(6, i + 2)]; return arcTop + arcH * (p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)))); }
  function buildArc() {
    const box = $('dial'), h = vh * 0.33 - parseFloat(getComputedStyle(box).bottom || 92), hh = box.clientHeight || h; arcTop = Math.max(46, hh * 0.33); arcH = Math.max(18, hh - 56 - arcTop - 16);
    let d = ''; for (let u = -0.5; u <= 4.501; u += 0.05) d += (d ? 'L' : 'M') + colX(u).toFixed(1) + ' ' + yOf(u).toFixed(1);
    const ty = hh - 28;
    $('arc').innerHTML = '<defs><radialGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="#fff" stop-opacity=".9"/><stop offset=".3" stop-color="#ffe9c4" stop-opacity=".45"/><stop offset="1" stop-color="#ffe2b0" stop-opacity="0"/></radialGradient></defs><path d="' + d + '" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.5"/><path id="done" d="' + d + '" pathLength="1" stroke-dasharray="1" fill="none" stroke="#fff" stroke-opacity=".95" stroke-width="2" stroke-linecap="round"/>' +
      PT.map(function (p, i) { return '<g class="pt"><circle cx="' + colX(i).toFixed(1) + '" cy="' + yOf(i).toFixed(1) + '" r="2.6" fill="#fff"/><text x="' + colX(i).toFixed(1) + '" y="' + ty + '" font-size="13" font-weight="300">' + p[1] + '</text><text x="' + colX(i).toFixed(1) + '" y="' + (ty + 22) + '" font-size="17" font-weight="400">' + hm(TM[p[0]]) + '</text></g>'; }).join('') + '<circle id="bead" r="22" fill="url(#g)"/>';
  }
  let hour = N.h, scrub = null, back = null;
  $('date').innerHTML = '<b>' + day.d + '</b><b class="' + (/ /.test(months[day.m - 1]) ? 's' : '') + '">' + months[day.m - 1] + '</b><span>' + greg(N.jdn) + '</span>';
  (function () { for (let j = N.jdn; j < N.jdn + 400; j++) { const e = events(j); if (e.length) { $('occ').innerHTML = '<i>' + dayRel(j - N.jdn) + '</i><b>' + cut(e[0].title) + '</b>'; return; } } })();
  const dial = $('dial'); let lastI = -1;
  const uAt = function (x) { return clamp((vw - 28 - x) / (vw - 56) * 5 - 0.5, -0.5, 4.5); };
  dial.addEventListener('pointerdown', function (e) { dial.setPointerCapture(e.pointerId); back = null; scrub = { target: uAt(e.clientX), u: uOf(hour) }; vib(5); });
  dial.addEventListener('pointermove', function (e) { if (scrub) { let u = uAt(e.clientX); const r = Math.round(u); if (Math.abs(u - r) < 0.07) u = r; scrub.target = u; const i = Math.floor(u + 1e-6); if (i !== lastI) { lastI = i; vib(8); } } });
  const up = function () { if (scrub) { back = { h: hour, t: clock() }; scrub = null; } }; dial.addEventListener('pointerup', up); dial.addEventListener('pointercancel', up);

  function homeUI(live) {
    const u = uOf(hour), b = $('bead'); if (!b) return; b.setAttribute('cx', colX(u)); b.setAttribute('cy', yOf(u)); $('done').setAttribute('stroke-dashoffset', 1 - clamp((u + 0.5) / 5, 0, 1));
    let n = PT.findIndex(function (p) { return TM[p[0]] > hour + 0.004; }); const near = PT.findIndex(function (p) { return Math.abs(TM[p[0]] - hour) < 0.02; });
    document.querySelectorAll('#arc .pt').forEach(function (g, i) { const on = near >= 0 && !live ? i === near : i === (n < 0 ? 0 : n); g.style.opacity = on ? 1 : 0.72; g.lastChild.setAttribute('font-weight', on ? 600 : 400); g.childNodes[1].setAttribute('font-weight', on ? 500 : 300); });
    $('cd').textContent = live ? (n < 0 ? 'الفجر ' + rel(TM.nextFajr - hour) : (n === 4 ? 'منتصف الليل' : PT[n][1]) + ' ' + rel(TM[PT[n][0]] - hour)) : (near >= 0 ? (near === 4 ? 'منتصف الليل' : PT[near][1]) + ' ' : '') + hm(hour) + (hour % 24 >= 12 ? ' م' : ' ص');
  }

  /* ---------- الشهر: اسحب الأيام فيتغير وجه القمر ---------- */
  const D = { x: N.jdn, v: 0, drag: null, shown: null };
  const PX = 46;
  const mo = $('month');
  mo.addEventListener('pointerdown', function (e) { mo.setPointerCapture(e.pointerId); D.drag = { x: e.clientX, d: D.x, lx: e.clientX, lt: clock(), m: 0 }; D.v = 0; D.to = null; });
  mo.addEventListener('pointermove', function (e) { const g = D.drag; if (!g) return; D.x = g.d + (e.clientX - g.x) / PX; const t = clock(), dt = Math.max(0.004, t - g.lt); D.v = mix(D.v, (e.clientX - g.lx) / PX / dt, 0.45); g.lx = e.clientX; g.lt = t; g.m = Math.max(g.m, Math.abs(e.clientX - g.x)); });
  const mup = function (e) { const g = D.drag; if (!g) return; D.drag = null; if (g.m < 6) { const dx = (vw / 2 - e.clientX) / PX; D.to = e.clientY > vh * 0.75 ? Math.round(D.x + dx) : Math.round(D.x) + (Math.abs(dx) > 1.5 ? Math.sign(dx) : 0); } else { if (clock() - g.lt > 0.08) D.v = 0; D.to = Math.round(D.x + clamp(D.v, -60, 60) * 0.28); } };
  mo.addEventListener('pointerup', mup); mo.addEventListener('pointercancel', mup);
  function phaseOf(x) { const j = Math.floor(x + 0.5), h = hj.fromJdn(j), len = hj.monthLength(h.y, h.m), p = (h.d - 0.5 + (x - j)) / len; return p; }
  function shapePhase(p) { p = ((p % 1) + 1) % 1; const m = 0.035; return p < 0.5 ? m + p * (0.5 - m) / 0.5 : 0.5 + (p - 0.5) * (0.5 - m) / 0.5; }
  function monthUI() {
    const j = Math.round(D.x);
    if (j !== D.shown) {
      if (D.shown != null && scene === 'month') vib(4); D.shown = j; const h = hj.fromJdn(j), ev = events(j);
      $('mt').innerHTML = '<b>' + h.d + ' ' + months[h.m - 1] + '</b><span>' + greg(j) + '</span><p>' + (ev.length ? cut(ev[0].title) + '<small>' + dayRel(j - N.jdn) + '</small>' : '') + '</p>';
    }
    const c = $('rule'), g = c.getContext('2d'), w = c.width; g.clearRect(0, 0, w, 104); g.textAlign = 'center'; g.fillStyle = '#fff';
    const span = Math.ceil(vw / PX / 2) + 1;
    for (let k = -span; k <= span; k++) { const jj = Math.round(D.x) + k, x = (vw / 2 - (jj - D.x) * PX) * 2, h = hj.fromJdn(jj), a = Math.max(0, 1 - Math.pow(Math.abs(jj - D.x) / (span - 0.6), 2)), near = Math.max(0, 1 - Math.abs(jj - D.x)); const ev = events(jj);
      g.globalAlpha = a * mix(0.62, 1, near); g.font = (near > 0.5 ? 600 : 300) + ' ' + Math.round(mix(32, 40, near)) + 'px Rx'; g.fillText(h.d === 1 && near < 0.5 ? months[h.m - 1].split(' ')[0] : h.d, x, 48);
      if (ev.length) { const t = ev[0].type; g.globalAlpha = a; g.fillStyle = t === 'joy' ? '#86e6b6' : t === 'grief' ? '#ff9ea6' : t === 'eid' ? '#ffdb8f' : '#c3ceff'; g.beginPath(); g.arc(x, 74, mix(5, 6.5, near), 0, 7); g.fill(); g.fillStyle = '#fff'; } }
    g.globalAlpha = 1;
  }

  /* ---------- المسبحة: القمر يمتلئ ---------- */
  const Z = [['الله أكبر', 34], ['الحمد لله', 33], ['سبحان الله', 33]]; let z = 0, zs = 0, pulse = -9, shoot = -9;
  function zAt() { let l = z; for (let i = 0; i < 3; i++) { if (l < Z[i][1]) return { i: i, c: l }; l -= Z[i][1]; } return { i: 3, c: 0 }; }
  function tasUI() { const s = zAt(); $('ct').innerHTML = s.i === 3 ? '<b>100</b><p>تقبّل الله</p><span>المس لتبدأ من جديد</span>' : '<b>' + s.c + '</b><p>' + Z[s.i][0] + '</p><span>' + (z ? 'من ' + Z[s.i][1] : 'المس الشاشة') + '</span>'; }
  $('tas').addEventListener('pointerdown', function () { if (z >= 100) z = 0; else z++; pulse = clock(); const s = zAt(); if (z && s.c === 0) { shoot = clock(); vib([30, 60, 30]); } else vib(8); tasUI(); }); tasUI();

  /* ---------- القبلة: الكعبة نجمة على الأفق ---------- */
  const R = Math.PI / 180, Q = (function () { const a = st.lat * R, b = 21.4225 * R, d = (39.8262 - st.lng) * R; return (Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / R + 360) % 360; })();
  let off = -16, offT = -16, compass = false, okd = false; const qz = $('qib'); let qd = null;       // off: فرق اتجاه الجوال عن القبلة بالدرجات
  qz.addEventListener('pointerdown', function (e) { if (e.target.id !== 'qb') qd = { x: e.clientX, o: offT }; }); qz.addEventListener('pointermove', function (e) { if (qd && !compass) offT = qd.o - (e.clientX - qd.x) * 0.13; }); window.addEventListener('pointerup', function () { qd = null; });
  $('qb').addEventListener('click', function () {
    const h = function (e) { let d = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null; if (d == null) return; compass = true; $('qb').style.display = 'none'; let o = ((d - Q + 540) % 360) - 180; o += Math.round((offT - o) / 360) * 360; offT = o; };
    const on = function () { window.addEventListener('deviceorientation', h, true); window.addEventListener('deviceorientationabsolute', h, true); };
    if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(function (r) { if (r === 'granted') on(); else $('qb').textContent = 'لم يُسمح بالبوصلة'; }).catch(function () { $('qb').textContent = 'البوصلة غير متاحة'; }); else on();
  });
  $('hz').innerHTML = ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'].map(function (n) { return '<span class="sh">' + n + '</span>'; }).join('') + '<span class="sh" id="kb" style="font-weight:500;font-size:17px;color:#ffe9c4">الكعبة المشرفة</span>';
  function qUI() {
    const o = ((off % 360) + 540) % 360 - 180, a = Math.abs(o), ok = a < 3, F = cur.F, hy = cur.hy * vh, pos = function (d) { d = ((d % 360) + 540) % 360 - 180; return Math.abs(d) > 70 ? null : vw / 2 + Math.tan(d * R) * F * vh / Math.cos(W.s.pitch); };
    $('qt').innerHTML = ok ? '<b>أنت باتجاه القبلة</b>' : '<b>لِفّ ' + (o < 0 ? 'يميناً' : 'يساراً') + ' ' + Math.round(a) + '°</b><span>القبلة ' + Math.round(Q) + '° من ' + st.name + '</span>'; if (ok && !okd) vib([20, 40, 20]); okd = ok;
    const sp = $('hz').children; for (let i = 0; i < 9; i++) { const x = pos(i === 8 ? -o : i * 45 - Q - o); sp[i].style.opacity = x == null ? 0 : i === 8 ? 1 : 0.7; if (x != null) sp[i].style.transform = 'translate(-50%,0) translate(' + x.toFixed(1) + 'px,' + (i === 8 ? hy - F * vh * 0.075 - 66 : hy + 10).toFixed(1) + 'px)'; }
  }

  /* ---------- الحلقة ---------- */
  let last = clock(), T1 = clock(), slow = 0, intro = 2.8, skip = 0;
  function frame() {
    const t = clock(), dt = Math.min(0.05, Math.max(0, t - last)); last = t; const S = W.s, k = ease((t - tS) / DUR), to = SC[scene];
    // وقت المشهد: لقطة افتتاحية تمرّ فيها السماء حتى الآن
    const N2 = nowD(); let live = false;
    if (t - T1 < intro) { hour = mix(Math.max(0.2, N2.h - 6.5), N2.h, ease((t - T1) / intro)); }
    else if (scrub) { scrub.u += (scrub.target - scrub.u) * (1 - Math.exp(-dt * 11)); hour = hOf(scrub.u); }
    else if (back) { const q = (t - back.t - 0.35) / 1.5; hour = mix(back.h, N2.h, ease(q)); if (q >= 1) back = null; }
    else { hour = N2.h; live = true; }
    Object.keys(to).forEach(function (x) { cur[x] = mix(from[x], to[x], k); });
    S.sunEl = World.sunElevation(hour, TM.dhuhr, st.lat, N.doy); S.sunAz = 7.5 * Math.tanh((TM.dhuhr - hour) * 0.9);
    off += (offT - off) * (1 - Math.exp(-dt * 9)); const qk = scene === 'qibla' ? k : prev === 'qibla' ? 1 - k : 0;
    W.F = cur.F; S.pitch = Math.atan((cur.hy - 0.5) / cur.F); S.yaw = cur.yaw + qk * off * R; S.cover = cur.cover; S.scrim = cur.scrim; S.solid = cur.solid; S.disc = cur.disc; S.mi = cur.mi; const hh = clamp(1 - Math.abs(((off % 360) + 540) % 360 - 180) / 14, 0, 1); S.beam = cur.beam * (0.75 + 1.25 * hh * hh);
    // القمر
    if (!D.drag && D.to != null) { D.x += (D.to - D.x) * (1 - Math.exp(-dt * 7)); if (Math.abs(D.to - D.x) < 0.002) { D.x = D.to; D.to = null; } }
    zs += (z / 100 - zs) * (1 - Math.exp(-dt * 7)); const pu = Math.exp(-(t - pulse) * 5) * (t > pulse ? 1 : 0), base = phaseOf(N.jdn), mk = scene === 'month' ? k : prev === 'month' ? 1 - k : 0, tk = scene === 'tasbih' ? k : prev === 'tasbih' ? 1 - k : 0;
    let ph = base; if (mk > 0) ph = mix(base, phaseOf(D.x), mk); if (tk > 0) ph = mix(ph, 0.5 * (z || zs > 0.01 ? 0.05 + 0.95 * zs : 0.02), tk); S.phase = tk > 0.98 ? ph : shapePhase(ph);
    const ip = ease((t - T1 - 0.2) / 2.4), bob = Math.sin(t * 0.35) * 0.0016; S.moon.x = cur.mx; S.moon.y = cur.my + bob + (1 - ip) * 0.30; S.moon.r = cur.mr * (1 + pu * 0.022); S.moon.a = cur.ma * ip; S.moon.lx = cur.lx; S.moon.ly = cur.ly; S.spin = (D.x - N.jdn) * 0.018 * mk + Math.sin(t * 0.12) * 0.025; S.glow = 1 + pu * 1.5;
    const se = t - shoot, auto = (t % 23) / 1.1; S.shootT = se > 0 && se < 1.1 ? se / 1.1 : scene !== 'tasbih' && auto < 1 && t > 6 ? auto : 0; S.shoot = [vw / vh * 0.94, 0.95];
    // الواجهة
    const ui = out((t - T1 - 1.5) / 1.2);
    Object.keys(secs).forEach(function (n) { const q = (t - tS) / DUR, a = n === scene ? clamp((q - 0.42) / 0.45, 0, 1) : n === prev ? 1 - clamp(q / 0.28, 0, 1) : 0, e = secs[n], dy = n === scene ? (1 - out(a)) * 22 : -(1 - a) * 14; e.style.visibility = a > 0.002 ? 'visible' : 'hidden'; e.style.pointerEvents = n === scene ? 'auto' : 'none'; e.style.opacity = a * ui; e.style.transform = 'translateY(' + (dy + (1 - ui) * 18).toFixed(1) + 'px)'; });
    $('date').style.opacity = $('occ').style.opacity = 1;
    const o = ['home', 'month', 'tasbih', 'qibla'], pw = (vw - 56 - 12) / 4, pk = ease((t - tS) / 0.55), pi = mix(o.indexOf(prev || scene), o.indexOf(scene), pk); $('pill').style.width = pw + 'px'; $('pill').style.right = 6 + pi * pw + 'px'; $('nav').style.opacity = ui; $('nav').style.transform = 'translateY(' + (1 - ui) * 30 + 'px)';
    if (scene === 'home' || prev === 'home') homeUI(live); if (mk > 0) monthUI(); if (qk > 0) qUI();
    W.render(t + 40);
  }
  window.__frame = frame; window.__go = go;
  resize(); window.addEventListener('resize', resize);
  function loop() {
    if (window.__T == null) {
      const busy = scrub || back || D.drag || D.to != null || clock() - tS < DUR + 0.2 || clock() - T1 < intro + 1 || clock() - pulse < 1 || scene === 'qibla';
      if (busy || (skip = !skip)) { const a = performance.now(); if (loop.p && busy) { const f = a - loop.p; slow = mix(slow, f, 0.06); if (slow > 24 && W.quality > 0.5) { W.quality -= 0.1; slow = 16; } } loop.p = busy ? a : 0; frame(); }
      requestAnimationFrame(loop);
    }
  }
  Promise.all([W.ready, document.fonts.load('300 20px Rx', 'رجب'), document.fonts.load('500 20px Rx', 'رجب')]).then(function () { T1 = last = clock(); window.__READY = 1; if (window.__T == null) { requestAnimationFrame(loop); document.addEventListener('visibilitychange', function () { if (!document.hidden) { N = nowD(); last = clock(); } }); } });
})();
