// المشهد: عالم واحد خلف كل الشاشات. كل شاشة موضع كاميرا، والانتقال بينها حركة كاميرا.
(function (root) {
  'use strict';
  const R = Math.PI / 180, T0 = performance.now();
  const clock = function () { return root.__T != null ? root.__T : (performance.now() - T0) / 1000; };
  const clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); }, mix = function (a, b, t) { return a + (b - a) * t; };
  const ease = function (t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const still = root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // hy: ارتفاع الأفق من أعلى الشاشة، F: البعد البؤري، m*: القمر، l*: مصدر ضوء القمر، veil: الستارة، solid: القمر بطل المشهد
  const CAM = {
    home:   { hy: 0.665, F: 0.95, mx: 0.255, my: 0.175, mr: 0.066, ma: 1, lx: 0.255, ly: 0.5, yaw: 0, beam: 0, cover: 0.40, scrim: 1, solid: 0, disc: 1, mi: 1, veil: 0 },
    month:  { hy: 1.30, F: 0.95, mx: 0.5, my: 0.335, mr: 0.150, ma: 1, lx: 0.5, ly: 0.335, yaw: 0.10, beam: 0, cover: 0.27, scrim: 0.55, solid: 0.8, disc: 0, mi: 1, veil: 0 },
    tasbih: { hy: 0.94, F: 0.95, mx: 0.5, my: 0.370, mr: 0.188, ma: 1, lx: 0.5, ly: 0.62, yaw: -0.05, beam: 0, cover: 0.33, scrim: 0.6, solid: 0.9, disc: 0, mi: 1, veil: 0 },
    qibla:  { hy: 0.56, F: 0.62, mx: 0.5, my: -0.3, mr: 0.05, ma: 0, lx: 0.5, ly: 0.2, yaw: 0, beam: 1, cover: 0.34, scrim: 0.7, solid: 0, disc: 0.6, mi: 0.06, veil: 0 },
    list:   { hy: 0.90, F: 0.80, mx: 0.18, my: -0.15, mr: 0.07, ma: 0, lx: 0.3, ly: 0.7, yaw: -0.12, beam: 0, cover: 0.36, scrim: 1, solid: 0, disc: 0, mi: 1, veil: 0.72 },
    read:   { hy: 1.12, F: 0.80, mx: 0.5, my: -0.2, mr: 0.07, ma: 0, lx: 0.5, ly: 0.7, yaw: 0.06, beam: 0, cover: 0.26, scrim: 1, solid: 0, disc: 0, mi: 1, veil: 0.84 }
  };
  // نطاقات النص في كل مشهد: [من، إلى، نعومة الأعلى، نعومة الأسفل] نسبة من الارتفاع
  const ZONES = {
    home: [[0.0, 0.52, 0.01, 0.12], [0.682, 1.0, 0.018, 0.1]],
    month: [[0.0, 1.0, 0.01, 0.1]],
    tasbih: [[0.0, 0.10, 0.01, 0.14], [0.62, 1.0, 0.16, 0.1]],
    qibla: [[0.0, 0.50, 0.01, 0.06], [0.572, 1.0, 0.014, 0.1]]
  };
  const DUR = 1.15;
  const L = {
    ok: false, clock: clock, clamp: clamp, mix: mix, ease: ease, cam: CAM, cur: Object.assign({}, CAM.home), name: 'home', hour: 12, live: false,
    scrollY: 0, monthX: null, fill: null, off: -16, pulse: -9, shoot: -9, tick: null, busy: false,
    vw: 0, vh: 0
  };
  let dprMax = 2.25, W = null, sky = null, from = Object.assign({}, L.cur), prev = null, tS = -9, T1 = 0, last = 0, seen = 0, skip = 0, slow = 16, lastF = 0, scr = 0, scrP = 0, texAt = null, src = null, scrub = null, back = null;
  const intro = still ? 0 : 1.9;
  const seg = {};                                   // وزن كل مشهد (0..1) حتى تختلط أطوار القمر بنعومة
  function weight(n) { const k = ease((clock() - tS) / DUR); return n === L.name ? k : n === prev ? 1 - k : 0; }
  L.weight = weight;
  L.go = function (n) { if (n === L.name) return; from = Object.assign({}, L.cur); prev = L.name; scrP = prev === 'home' || prev === 'month' ? scr : 0; scr = L.scrollY; L.name = n; tS = clock(); };
  // src: { now():ساعة, times, lat, doy, phase(jdnFloat|null) }
  L.source = function (s) { src = s; };
  L.scrubStart = function (h) { back = null; scrub = { h: L.hour, to: h }; }; L.scrubTo = function (h) { if (scrub) scrub.to = h; };
  L.scrubEnd = function () { if (scrub) { back = { h: L.hour, t: clock() }; scrub = null; } };
  L.scrubbing = function () { return !!(scrub || back); };
  function shape(p) { p = ((p % 1) + 1) % 1; const m = 0.035; return p < 0.5 ? m + p * (0.5 - m) / 0.5 : 0.5 + (p - 0.5) * (0.5 - m) / 0.5; }
  L.resize = function () {
    const cv = document.getElementById('w'); L.vw = root.innerWidth; L.vh = cv.clientHeight || root.innerHeight;
    if (W) W.resize(L.vw, L.vh, Math.min(root.__DPR || dprMax, root.devicePixelRatio || 1));
  };
  L.introDone = function () { return clock() - T1 >= intro; };
  L.uiIn = function () { return still ? 1 : 1 - Math.pow(1 - clamp((clock() - T1 - 0.25) / 0.75, 0, 1), 4); };
  L.frame = function () {
    const t = clock(), dt = Math.min(0.05, Math.max(0, t - last)); last = t; if (!src) return; const nowH = src.now(), k = ease((t - tS) / DUR), to = CAM[L.name], C = L.cur;
    L.live = false;
    if (t - T1 < intro) L.hour = mix(Math.max(0.2, nowH - 6), nowH, ease((t - T1) / intro));
    else if (scrub) L.hour += (scrub.to - L.hour) * (1 - Math.exp(-dt * 12));
    else if (back) { const q = (t - back.t - 0.3) / 1.4; L.hour = mix(back.h, nowH, ease(q)); if (q >= 1) back = null; }
    else { L.hour = nowH; L.live = true; }
    Object.keys(to).forEach(function (x) { C[x] = mix(from[x], to[x], k); });
    const fast = clamp((t - tS) / DUR, 0, 1); if (!to.ma) C.ma = from.ma * (1 - ease(fast / 0.3)); if (to.veil > from.veil) C.veil = mix(from.veil, to.veil, ease(fast / 0.45));      // القوائم: القمر يختفي والستارة تنزل قبل النص
    scr += (L.scrollY - scr) * (1 - Math.exp(-dt * 45));
    const wh = weight('home'), wm = weight('month'), wt = weight('tasbih'), wq = weight('qibla'), sy = (L.name === 'home' || L.name === 'month' ? scr * k : 0) + scrP * (1 - k), pu = t > L.pulse ? Math.exp(-(t - L.pulse) * 5) : 0;
    document.getElementById('veil').style.opacity = clamp(C.veil + Math.min(0.66, sy * 1.25), 0, 0.95).toFixed(3);
    if (W) {
      const S = W.s, a = Math.abs(((L.off % 360) + 540) % 360 - 180), hh = clamp(1 - a / 14, 0, 1), ip = still ? 1 : ease((t - T1 - 0.1) / 2.1);
      S.sunEl = World.sunElevation(L.hour, src.times.dhuhr, src.lat, src.doy); S.sunAz = 7.5 * Math.tanh((src.times.dhuhr - L.hour) * 0.9);
      W.F = C.F; S.pitch = Math.atan((Math.max(-1.1, C.hy - sy) - 0.5) / C.F); S.yaw = C.yaw + wq * L.off * R; S.cover = C.cover; S.scrim = C.scrim * (1 - clamp(sy * 2, 0, 1)); S.solid = C.solid; S.zones = [[L.name, k], [prev, 1 - k]].reduce(function (o, q) { (ZONES[q[0]] || []).forEach(function (z) { if (q[1] > 0.01) o.push([z[0] - sy, z[1] - sy, z[2], z[3], q[1]]); }); return o; }, []); S.spec = 1 - clamp(sy * 2.2, 0, 1); S.disc = C.disc * S.spec * clamp((15 - S.sunEl) / 7, 0, 1); S.mi = C.mi * S.spec; S.beam = C.beam * (0.75 + 1.25 * hh * hh);
      const base = src.phase(null); let ph = shape(base); if (wm > 0 && L.monthX != null) ph = mix(ph, shape(src.phase(L.monthX)), wm); if (wt > 0 && L.fill != null) ph = mix(ph, 0.5 * (L.fill > 0 ? 0.05 + 0.95 * L.fill : 0.025), wt); S.phase = ph;
      S.moon.x = C.mx; S.moon.y = C.my - sy + Math.sin(t * 0.35) * 0.0016 + (1 - ip) * 0.3; S.moon.r = C.mr * (1 + pu * 0.022); S.moon.a = C.ma * ip * (texAt == null ? 0 : clamp((t - texAt) / 0.7, 0, 1)); S.moon.lx = C.lx; S.moon.ly = C.ly - sy; S.spin = (wm && L.monthX != null ? (L.monthX - src.jdn) * 0.018 * wm : 0) + Math.sin(t * 0.12) * 0.025; S.glow = 1 + pu * 1.5;
      const se = t - L.shoot, au = (t % 23) / 1.1; S.shootT = se > 0 && se < 1.1 ? se / 1.1 : !wt && au < 1 && t > 6 ? au : 0; S.shoot = [L.vw / L.vh * 0.94, 0.95];
    }
    const ui = L.uiIn(), st = document.getElementById('stage'), nv = document.querySelector('.tabbar'); if (seen < 1 || ui < 1) { st.style.opacity = ui; nv.style.opacity = ui; if (ui >= 1) { seen = 1; st.style.opacity = nv.style.opacity = ''; } }
    if (L.tick) L.tick(t, dt);
    if (W) W.render(t + 40); else if (sky && !L.lost) sky();
  };
  function loop() {
    if (root.__T == null) {
      const t = clock(), busy = L.busy || scrub || back || t - tS < DUR + 0.3 || t - T1 < intro + 1.2 || t - L.pulse < 1.2 || t - L.shoot < 1.2 || Math.abs(L.scrollY - scr) > 0.001 || L.name === 'qibla', every = busy ? 1 : L.cur.veil > 0.5 ? 4 : 2;
      if (++skip >= every) {
        skip = 0; const a = performance.now();
        if (busy && lastF && W) { slow = mix(slow, a - lastF, 0.06); if (slow > 23) { if (W.quality > 0.65) W.quality -= 0.12; else if (dprMax > 1.3) { dprMax -= 0.35; L.resize(); } slow = 16; } }
        lastF = busy ? a : 0; L.frame();
      }
      requestAnimationFrame(loop);
    }
  }
  L.start = function (base, fallback) {
    const cv = document.getElementById('w'); try { W = root.World(cv, base); } catch (e) { W = null; }
    L.ok = !!W; L.world = W; if (!W) { const c2 = cv.cloneNode(); cv.replaceWith(c2); sky = function () { fallback(c2); }; }
    L.resize(); root.addEventListener('resize', L.resize);
    // الآيفون يعلن الارتفاع النهائي متأخراً أحياناً عند فتح التطبيق
    setInterval(function () { const c = document.getElementById('w'); if (c.clientHeight !== L.vh || root.innerWidth !== L.vw) root.dispatchEvent(new Event('resize')); }, 700);
    const cap = new Promise(function (r) { setTimeout(r, 900); });
    const tex = function () { texAt = clock(); }; if (W) W.ready.then(tex);
    // iOS قد يوقف الرسم والتطبيق في الخلفية: نعيد بناء العالم عند الرجوع
    if (W) { const c = document.getElementById('w'); c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); W = null; L.lost = true; }); c.addEventListener('webglcontextrestored', function () { try { W = root.World(c, base); } catch (e) { W = null; } L.world = W; L.lost = false; texAt = null; if (W) { L.resize(); W.ready.then(tex); } }); }
    return Promise.race([Promise.all([document.fonts.load('300 20px "Readex Pro"', 'رجب'), document.fonts.load('500 20px "Readex Pro"', 'رجب')]), cap]).then(function () { T1 = last = clock(); root.__READY = 1; if (root.__T == null) requestAnimationFrame(loop); });
  };
  root.Live = L;
})(window);
