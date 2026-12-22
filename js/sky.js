// السماء والقمر: يُرسمان على الجهاز. لون السماء يتبع مواقيت اليوم، والقمر بطوره في الشهر الهجري.
(function (root) {
  'use strict';
  /* ---------- ضوضاء ناعمة ---------- */
  function hash(x, y, z) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 873309474); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function vn(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const l = function (a, b, t) { return a + (b - a) * t; };
    return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w);
  }
  function fbm(x, y, z, o) { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, z); t += a; a *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03; } return s / t; }
  function smooth(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function rng(seed) { let s = seed; return function () { return (s = (s * 16807) % 2147483647) / 2147483647; }; }

  /* ---------- القمر ---------- */
  const craters = (function () {
    const r = rng(11), out = [];
    for (let i = 0; i < 150; i++) { const a = r() * 6.283, z = r() * 2 - 1, q = Math.sqrt(1 - z * z), s = 0.018 + Math.pow(r(), 3.2) * 0.13; if (z > -0.2) out.push([q * Math.cos(a), q * Math.sin(a), z, s]); }
    return out;
  })();
  const geoCache = {};
  // سطح القمر يُحسب مرة لكل حجم، ثم تُعاد إضاءته بسرعة لأي طور
  function geometry(px) {
    if (geoCache[px]) return geoCache[px];
    const S = px * 2, R = S / 2 - 1.5, n = S * S, N = new Float32Array(n * 3), P = new Float32Array(n * 3), A = new Float32Array(n), E = new Float32Array(n), det = px > 44, k = px > 120 ? 20 : 13, e = 0.012;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = (i - S / 2 + 0.5) / R, y = (j - S / 2 + 0.5) / R, r2 = x * x + y * y; if (r2 > 1.03) continue;
      const z = Math.sqrt(Math.max(0, 1 - r2)), q = j * S + i; let nx = x, ny = y, alb = 0.94;
      if (det) {
        alb -= 0.36 * smooth(0.47, 0.64, fbm(x * 1.7 + 4, y * 1.7 + 1, z * 1.7 + 7, 4)) + 0.12 * (fbm(x * 9, y * 9, z * 9, 3) - 0.5);
        const b = fbm(x * k, y * k, z * k, 3);
        nx += (b - fbm((x + e) * k, y * k, z * k, 3)) * 0.9; ny += (b - fbm(x * k, (y + e) * k, z * k, 3)) * 0.9;
        for (let c = 0; c < craters.length; c++) {
          const C = craters[c], dx = x - C[0], lim = C[3] * 1.35; if (dx > lim || dx < -lim) continue;
          const dy = y - C[1]; if (dy > lim || dy < -lim) continue;
          const dz = z - C[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) / C[3];
          if (d < 1.35) { const s = d < 1 ? -0.55 * d * d * d : 0.75 * (1.35 - d), l = Math.max(0.001, Math.hypot(dx, dy)); nx += dx / l * s * 0.8; ny += dy / l * s * 0.8; if (d < 0.8) alb -= 0.05; }
        }
      }
      const nl = Math.hypot(nx, ny, z) || 1;
      N[q * 3] = nx / nl; N[q * 3 + 1] = ny / nl; N[q * 3 + 2] = z / nl; P[q * 3] = x; P[q * 3 + 1] = y; P[q * 3 + 2] = z;
      A[q] = alb * (0.9 + 0.1 * z) * 1.16; E[q] = Math.max(0, Math.min(1, (1 - Math.sqrt(r2)) * R + 0.5));
    }
    return (geoCache[px] = { S: S, N: N, P: P, A: A, E: E });
  }
  // day: اليوم في الشهر (0.5 محاق، 15.3 بدر). dim: ظهور الجزء المظلم (0..1)
  function moon(cv, px, day, dim) {
    const G = geometry(px), S = G.S; if (cv.width !== S) { cv.width = cv.height = S; }
    const g = cv.getContext('2d'), im = g.createImageData(S, S), D = im.data, ph = 2 * Math.PI * (day - 0.5) / 29.53, lx = Math.sin(ph), lz = -Math.cos(ph), ly = -0.12;
    for (let q = 0; q < S * S; q++) {
      const e = G.E[q]; if (!e) continue; const t = q * 3, k = q * 4;
      const geo = G.P[t] * lx + G.P[t + 1] * ly + G.P[t + 2] * lz; let L = 0;
      if (geo > -0.05) { const df = G.N[t] * lx + G.N[t + 1] * ly + G.N[t + 2] * lz; if (df > 0) L = Math.pow(df, 0.62) * smooth(-0.05, 0.16, geo) * G.A[q]; }
      const lit = smooth(0, 0.25, L), d = 1 - lit;
      D[k] = 275 * L + 40 * d; D[k + 1] = 265 * L + 48 * d; D[k + 2] = 246 * L + 78 * d; D[k + 3] = 255 * e * Math.max(lit, dim);
    }
    g.putImageData(im, 0, 0);
  }
  const mini = {};
  function clampDay(d) { return Math.min(27.4, Math.max(2, d)); }    // الهلال يبقى مرئياً أول الشهر وآخره
  function paint(el) {
    Array.prototype.forEach.call(el.querySelectorAll('canvas[data-moon]'), function (cv) {
      const px = +cv.dataset.moon, day = clampDay(+cv.dataset.day), dim = +(cv.dataset.dim || 0.1);
      if (px > 44) { moon(cv, px, day, dim); return; }
      const key = px + '/' + day; if (!mini[key]) { mini[key] = document.createElement('canvas'); moon(mini[key], px, day, 0.16); }
      cv.width = cv.height = px * 2; cv.getContext('2d').drawImage(mini[key], 0, 0);
    });
  }

  /* ---------- السماء ---------- */
  const AT = [0, 0.34, 0.62, 0.81, 0.93, 1], SEA = [0, 0.055, 0.28, 1], HORIZON = 0.665;
  const PAL = {
    night: { s: ['#050817', '#0a1030', '#111a42', '#1a2757', '#25356b', '#32437c'], w: ['#2a3869', '#17224f', '#0e173c', '#080d28'], g: [196, 212, 255], ga: 0.2, x: 0.26, st: 1, cl: [120, 140, 200], cd: [6, 10, 34], ca: 0.1, rf: 0.2 },
    dawn: { s: ['#0a1a3c', '#143362', '#2f5f88', '#7ba3ab', '#e2c5a4', '#f6dcae'], w: ['#dcc7a8', '#7f9ea6', '#2a5779', '#0a1c3e'], g: [255, 228, 182], ga: 0.85, x: 0.78, st: 0.45, cl: [255, 238, 214], cd: [40, 82, 116], ca: 0.3, rf: 0.42 },
    day: { s: ['#154a8c', '#2463a4', '#387ab2', '#6aa3c8', '#a5cadd', '#d3e4ea'], w: ['#9cc3d4', '#4f93b6', '#256a9b', '#0f3f74'], g: [255, 255, 255], ga: 0.5, x: 0.5, st: 0, cl: [255, 255, 255], cd: [255, 255, 255], ca: 0.26, rf: 0.42 },
    dusk: { s: ['#141b45', '#2f2c66', '#633f7a', '#b25f7b', '#eb9a7c', '#fbcf9b'], w: ['#d98f7c', '#8c5475', '#3d2f61', '#12143a'], g: [255, 206, 146], ga: 0.85, x: 0.2, st: 0.4, cl: [255, 190, 150], cd: [96, 50, 100], ca: 0.3, rf: 0.42 }
  };
  const rgb = function (h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mixN = function (a, b, t) { return a + (b - a) * t; };
  const mixC = function (a, b, t) { return a.map(function (v, i) { return Math.round(mixN(v, b[i], t)); }); };
  function blend(A, B, t) {
    const o = { s: A.s.map(function (c, i) { return mixC(rgb(c), rgb(B.s[i]), t); }), w: A.w.map(function (c, i) { return mixC(rgb(c), rgb(B.w[i]), t); }) };
    ['g', 'cl', 'cd'].forEach(function (k) { o[k] = mixC(A[k], B[k], t); });
    ['ga', 'st', 'ca', 'rf', 'x'].forEach(function (k) { o[k] = mixN(A[k], B[k], t); });
    return o;
  }
  // t: مواقيت اليوم بالساعات، h: الساعة الحالية
  function stateAt(t, h) {
    const K = [[0, 'night'], [t.fajr - 0.2, 'night'], [t.sunrise - 0.45, 'dawn'], [t.sunrise + 0.05, 'dawn'], [t.sunrise + 1.3, 'day'], [t.sunset - 1.4, 'day'], [t.sunset - 0.4, 'dusk'], [t.maghrib + 0.1, 'dusk'], [t.maghrib + 1.1, 'night'], [24, 'night']];
    for (let i = 1; i < K.length; i++) if (h <= K[i][0]) {
      const a = K[i - 1], b = K[i]; return blend(PAL[a[1]], PAL[b[1]], Math.max(0, Math.min(1, (h - a[0]) / Math.max(0.01, b[0] - a[0]))));
    }
    return blend(PAL.night, PAL.night, 0);
  }
  let noise = null;
  function noiseTile() {
    if (noise) return noise;
    noise = document.createElement('canvas'); noise.width = noise.height = 192; const g = noise.getContext('2d'), im = g.createImageData(192, 192), d = im.data;
    for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = Math.random() < 0.5 ? 0 : 255; d[i + 3] = Math.random() * 9; }
    g.putImageData(im, 0, 0); return noise;
  }
  function draw(cv, w, h, times, hour) {
    const k = Math.min(2, root.devicePixelRatio || 1), P = stateAt(times, hour), hz = h * HORIZON, u = Math.min(w, 520);
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const g = cv.getContext('2d'); g.scale(k, k);
    const c = function (a, o) { return 'rgba(' + a[0] + ',' + a[1] + ',' + a[2] + ',' + (o == null ? 1 : o) + ')'; };
    let G = g.createLinearGradient(0, 0, 0, hz); P.s.forEach(function (x, i) { G.addColorStop(AT[i], c(x)); }); g.fillStyle = G; g.fillRect(0, 0, w, hz + 1);
    let r = rng(5);
    if (P.st > 0.02) for (let i = 0; i < Math.round(w * 0.42); i++) {
      const x = r() * w, y = Math.pow(r(), 1.4) * hz * 0.85, q = 0.35 + Math.pow(r(), 4) * 1.1, a = P.st * (0.2 + r() * 0.7) * (1 - y / hz);
      g.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill();
    }
    const sx = w / 2 + (P.x - 0.5) * u;
    G = g.createRadialGradient(sx, hz, 0, sx, hz, u * 0.88); G.addColorStop(0, c(P.g, P.ga)); G.addColorStop(0.28, c(P.g, P.ga * 0.38)); G.addColorStop(1, c(P.g, 0)); g.fillStyle = G; g.fillRect(0, 0, w, hz);
    // غيوم: بيضاويات بتدرّج شعاعي (بدون فلتر، لأن سفاري لا يدعمه على canvas)
    r = rng(31);
    for (let i = 0; i < 13; i++) {
      const y = hz * (0.7 + r() * 0.27), x = r() * w, rx = (90 + r() * 230) * Math.max(1, w / 520), ry = 5 + r() * 9, col = i % 2 ? P.cl : P.cd;
      g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, c(col, P.ca)); q.addColorStop(0.45, c(col, P.ca * 0.7)); q.addColorStop(1, c(col, 0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
    }
    // البحر وانعكاس الضوء
    G = g.createLinearGradient(0, hz, 0, h); P.w.forEach(function (x, i) { G.addColorStop(SEA[i], c(x)); }); g.fillStyle = G; g.fillRect(0, hz, w, h - hz);
    g.save(); g.beginPath(); g.rect(0, hz, w, h - hz); g.clip(); r = rng(77);
    for (let i = 0; i < 150; i++) {
      const t = Math.pow(r(), 1.7), y = hz + 1 + t * (h - hz) * 0.62, x = sx + (r() + r() - 1) * (8 + t * 60) * 1.6;
      g.fillStyle = c(P.g, P.rf * (1 - t) + 0.02); g.beginPath(); g.ellipse(x, y, 5 + t * 26 * r() + 4, 0.5 + t * 1.1, 0, 0, 7); g.fill();
    }
    g.restore(); g.fillStyle = c(P.g, 0.12 + P.ga * 0.35); g.fillRect(0, hz - 0.5, w, 0.8);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(noiseTile(), 'repeat'); g.fillRect(0, 0, cv.width, cv.height);
    const top = P.s[0]; return { top: '#' + top.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''), day: 1 - P.st, stars: P.st };
  }
  root.Sky = { draw: draw, moon: moon, paint: paint, warm: geometry, HORIZON: HORIZON };
})(window);
