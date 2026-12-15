// تقويم الهادي — ويدجت «المناسبة القادمة» للشاشة الرئيسية وشاشة القفل (تطبيق Scriptable).
// يسحب حساب التاريخ الهجري والمناسبات من موقع التقويم نفسه، فيتحدث تلقائياً مع تحديثات التقويم،
// ويحفظ نسخة على الجهاز فيعمل حتى بدون إنترنت.
//
// التصميم: بسيط على خلفية مسطّحة، والقمر مرسوم بطوره الحقيقي ليلة المناسبة في الشهر الهجري.
//
// معامل الويدجت (اختياري): رقم المناسبة. اتركه فارغاً للقادمة، 2 للتي بعدها، 3 وهكذا.
//   حتى تضيف أكثر من ويدجت بمناسبات مختلفة.
//   واكتب «أسود» في المعامل (مثل: أسود أو 2 أسود) للنسخة السوداء لويدجت واحد فقط.
//
// icon-color: deep-blue; icon-glyph: moon;

const BASE = 'https://i7amood1997-arch.github.io/Hijri/';
const FILES = ['js/hijri.js', 'js/calendar-data.js', 'js/events.js'];
const TZ = 3;                 // توقيت البحرين
const REFRESH_HOURS = 6;      // كل كم ساعة نجدد ملفات الحساب من الموقع
const STYLE = 'night';        // 'night' كحلي ليلي، 'black' أسود بالكامل
const LAYOUT = 'cur';         // 'cur' الحالي، 'a' هادئ، 'b' العدّاد، 'c' القائمة

// ---------- الألوان ----------
const C = { night: '#0d1924', moon: '#f1e2b4', moonDark: '#1e2d3b', rim: '#f4e6b8', ink: '#f4f1ea', muted: '#8d9caa' };
// النسخة السوداء: أسود خالص، والقمر هو اللون الوحيد
const BLACK = { night: '#000000', moonDark: '#1f1f23', muted: '#8e8e93' };
let black = false;
// لون نوع المناسبة: ولادة، شهادة، عيد، غيرها
const KIND = { joy: '#62d29f', grief: '#ee8d9c', eid: '#f2c462', info: '#63cdb6' };
const typeKey = (t) => (t === 'joy' ? 'joy' : t === 'grief' ? 'grief' : t === 'eid' ? 'eid' : 'info');

// ---------- تحميل ملفات الحساب (مع نسخة محلية) ----------
async function loadLibs() {
  const fm = FileManager.local();
  const dir = fm.joinPath(fm.documentsDirectory(), 'hadi-widget');
  if (!fm.fileExists(dir)) fm.createDirectory(dir);
  let code = '';
  for (const f of FILES) {
    const p = fm.joinPath(dir, f.replace('/', '_'));
    let txt = null;
    const stale = !fm.fileExists(p) || Date.now() - fm.modificationDate(p).getTime() > REFRESH_HOURS * 3600e3;
    if (stale) {
      try {
        const r = new Request(BASE + f + '?t=' + Date.now());
        r.timeoutInterval = 15;
        const s = await r.loadString();
        if (r.response && r.response.statusCode === 200 && s.length > 200) { txt = s; fm.writeString(p, s); }
      } catch (e) { /* بدون إنترنت: نستخدم النسخة المحفوظة */ }
    }
    if (!txt && fm.fileExists(p)) txt = fm.readString(p);
    if (!txt) throw new Error('تعذّر تحميل ' + f + '. افتح السكربت مرة وأنت متصل بالإنترنت.');
    code += txt + '\n';
  }
  new Function(code)();       // يعرّف Hijri و CalendarData و Occasions
}

// ---------- الحساب ----------
const daysWord = (n) => (n <= 10 ? 'أيام' : 'يوماً');
const relText = (n, night) => (n === 0 ? 'اليوم' : n === 1 ? (night ? 'الليلة' : 'غداً') : n === 2 ? 'بعد يومين' : 'بعد ' + n + ' ' + daysWord(n));

function compute(index) {
  const H = globalThis.Hijri, CD = globalThis.CalendarData, E = globalThis.Occasions;
  const hj = H.create({ offset: 0, overrides: CD.toJdnMap(CD.HAWZA, H.gregToJdn) });
  const d = new Date(Date.now() + TZ * 3600e3);
  const today = H.gregToJdn(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  const found = [];
  for (let j = today; j < today + 400 && found.length < index + 3; j++) {
    const h = hj.fromJdn(j);
    E.on(h.m, h.d, hj.monthLength(h.y, h.m), h.y).forEach((ev) => found.push({ jdn: j, h: h, ev: ev }));
  }
  const pick = found[index], next = found[index + 1];
  if (!pick) return null;
  const n = pick.jdn - today;
  const split = (t) => { const i = t.indexOf(' — '); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i + 3)]; };
  const g = H.jdnToGreg(pick.jdn);
  const word = n === 0 ? 'اليوم' : n === 1 ? (pick.ev.night ? 'الليلة' : 'غداً') : n === 2 ? 'يومان' : null;
  return {
    kind: typeKey(pick.ev.type), n: n,
    big: word || String(n), unit: word ? '' : daysWord(n),
    rel: relText(n, pick.ev.night),
    title: split(pick.ev.title)[0],
    day: pick.h.d,
    hijri: pick.h.d + ' ' + H.HIJRI_MONTHS[pick.h.m - 1],
    greg: H.WEEKDAYS[H.weekday(pick.jdn)] + ' ' + g.d + ' ' + H.GREG_MONTHS[g.m - 1],
    list: found.slice(index, index + 3).map((f) => {
      const gg = H.jdnToGreg(f.jdn);
      return { title: split(f.ev.title)[0], rel: relText(f.jdn - today, f.ev.night), kind: typeKey(f.ev.type), day: f.h.d,
        hijri: f.h.d + ' ' + H.HIJRI_MONTHS[f.h.m - 1], greg: H.WEEKDAYS[H.weekday(f.jdn)] + ' ' + gg.d + ' ' + H.GREG_MONTHS[gg.m - 1] };
    }),
    next: next ? { title: split(next.ev.title)[0], rel: relText(next.jdn - today, next.ev.night), kind: typeKey(next.ev.type) } : null
  };
}

// ---------- أدوات الرسم ----------
// خط Vazirmatn (نفس خط التطبيق) إذا كان مثبّتاً على الآيفون من صفحة الويدجت، وإلا خط النظام
const VZ = { 400: 'Vazirmatn-Regular', 500: 'Vazirmatn-Medium', 600: 'Vazirmatn-SemiBold', 700: 'Vazirmatn-Bold', 800: 'Vazirmatn-ExtraBold' };
const F = (weight, size) => new Font(VZ[weight], size);
const col = (h, a) => new Color(h, a == null ? 1 : a);
const R = (x, y, w, h) => new Rect(x, y, w, h);

function canvas(w, h) {
  const c = new DrawContext();
  c.size = new Size(w, h);
  c.opaque = false;
  c.respectScreenScale = true;
  return c;
}
function disc(c, x, y, r, color) { c.setFillColor(color); c.fillEllipse(R(x - r, y - r, r * 2, r * 2)); }
// عرض تقريبي للنص (لاختيار عدد الأسطر والاختصار)
const estW = (s, size, k) => s.length * size * (k || 0.42);
function fit(s, w, size) {
  if (estW(s, size, 0.37) <= w) return s;
  const max = Math.max(4, Math.floor(w / (size * 0.37)) - 1);
  return s.slice(0, max).replace(/\s+\S*$/, '') + '…';
}
function text(c, s, x, y, w, h, font, color, align) {
  c.setFont(font); c.setTextColor(color);
  if (align === 'center') c.setTextAlignedCenter(); else if (align === 'left') c.setTextAlignedLeft(); else c.setTextAlignedRight();
  c.drawTextInRect(s, R(x, y, w, h));
}

// القمر بطوره في اليوم الهجري: يزيد من اليمين أول الشهر، ويكتمل في منتصفه، ثم ينقص من اليمين
function moon(c, cx, cy, r, day, o) {
  o = o || {};
  const lit = o.lit || C.moon, dark = o.dark || C.moonDark;
    disc(c, cx, cy, r, col(dark, o.darkAlpha == null ? 1 : o.darkAlpha));
  let p = ((day - 0.5) / 29.53) % 1;
  const waning = p > 0.5;
  if (waning) p = 1 - p;
  let k = Math.cos(2 * Math.PI * p);           // 1 = محاق، -1 = بدر
  k = Math.min(k, 0.8);                         // الهلال يبقى ظاهراً
  const side = waning ? -1 : 1, N = 48;
  const path = new Path();
  for (let i = 0; i <= N; i++) {                // الحافة الخارجية من الأعلى للأسفل
    const t = -Math.PI / 2 + Math.PI * (i / N);
    const pt = new Point(cx + side * r * Math.cos(t), cy + r * Math.sin(t));
    if (i === 0) path.move(pt); else path.addLine(pt);
  }
  for (let i = N; i >= 0; i--) {                // خط الظل من الأسفل للأعلى
    const t = -Math.PI / 2 + Math.PI * (i / N);
    path.addLine(new Point(cx + side * k * r * Math.cos(t), cy + r * Math.sin(t)));
  }
  path.closeSubpath();
  c.addPath(path); c.setFillColor(col(lit, o.litAlpha == null ? 1 : o.litAlpha)); c.fillPath();
  // تضاريس خفيفة على الجزء المضيء فقط
  if (o.craters !== false) {
    [[-0.28, -0.22, 0.17], [0.22, 0.18, 0.2], [0.02, 0.45, 0.1], [0.38, -0.35, 0.09]].forEach(([fx, fy, fr]) => {
      const px = fx * r, py = fy * r, cr = fr * r, t = Math.asin(Math.max(-1, Math.min(1, py / r)));
      const lo = side > 0 ? k * r * Math.cos(t) : -r * Math.cos(t), hi = side > 0 ? r * Math.cos(t) : -k * r * Math.cos(t);
      if (px - cr > lo && px + cr < hi) disc(c, cx + px, cy + py, cr, col('#cfa955', 0.22));
    });
  }
  c.setStrokeColor(col(C.rim, o.rimAlpha == null ? 0.22 : o.rimAlpha)); c.setLineWidth(1);
  const rim = new Path(); rim.addEllipse(R(cx - r, cy - r, r * 2, r * 2)); c.addPath(rim); c.strokePath();
}

// الخلفية: لون واحد مسطّح (كحلي ليلي أو أسود خالص)
function base(c, w, h) { c.setFillColor(col(C.night)); c.fillRect(R(0, 0, w, h)); }
const FLAT = { halo: false, craters: false, rimAlpha: 0.16 };

// العدّاد: الرقم ووحدته على نفس الخط، والوحدة بلون نوع المناسبة
function count(c, d, x0, x1, y, size) {
  const accent = col(KIND[d.kind]);
  if (d.unit) {
    text(c, d.big, x0, y, x1 - x0, size * 1.2, F(600, size), col(C.ink), 'right');
    const numW = d.big.length * size * 0.58;
    text(c, d.unit, x0, y + size * 0.5, x1 - x0 - numW - 6, size * 0.4, F(600, Math.round(size * 0.28)), accent, 'right');
  } else {
    text(c, d.big, x0, y + size * 0.22, x1 - x0, size * 0.8, F(700, Math.round(size * 0.56)), accent, 'right');
  }
}

// عدد أسطر العنوان وحجمه
function titleFit(t, w, size) {
  let fs = size, lines = Math.ceil(estW(t, fs) / w);
  if (lines > 2) { fs = size - 1.5; lines = Math.min(3, Math.ceil(estW(t, fs) / w)); }
  return { fs: fs, lines: Math.max(1, lines), lh: fs * 1.32 };
}

// ---------- التخطيطات ----------
const hair = (c, x, y, w) => { c.setFillColor(col(C.rim, 0.1)); c.fillRect(R(x, y, w, 0.75)); };

// (أ) هادئ: القمر محور التصميم، والعنوان هو البطل، والعدّ سطر ملوّن
function smallA(d) {
  const W = 170, H = 170, P = 16, c = canvas(W, H);
  base(c, W, H);
  moon(c, W / 2, 34, 15, d.day, FLAT);
  text(c, d.hijri, P, 55, W - 2 * P, 18, F(600, 12), col(C.moon), 'center');
  const t = titleFit(d.title, W - 2 * P, 15), n = Math.min(t.lines, 2);
  text(c, d.title, P, 78 + (52 - n * t.lh) / 2, W - 2 * P, n * t.lh + 4, F(600, t.fs), col(C.ink), 'center');
  text(c, d.rel, P, H - P - 17, W - 2 * P, 19, F(600, 13.5), col(KIND[d.kind]), 'center');
  return c.getImage();
}
function mediumA(d) {
  const W = 364, H = 170, P = 18, c = canvas(W, H);
  base(c, W, H);
  moon(c, 80, H / 2, 40, d.day, FLAT);
  const x0 = 160, x1 = W - P, w = x1 - x0;
  text(c, fit(d.hijri + ' · ' + d.greg, w, 12), x0, 18, w, 17, F(500, 12), col(C.moon, 0.9), 'right');
  const t = titleFit(d.title, w, 19), n = Math.min(t.lines, 2);
  text(c, d.title, x0, 42, w, n * t.lh + 4, F(600, t.fs), col(C.ink), 'right');
  text(c, d.rel, x0, 46 + n * t.lh, w, 20, F(600, 14), col(KIND[d.kind]), 'right');
  if (d.next) {
    hair(c, x0, H - P - 24, w);
    text(c, fit('ثم ' + d.next.rel + ' · ' + d.next.title, w, 11), x0, H - P - 16, w, 16, F(400, 11), col(C.muted), 'right');
  }
  return c.getImage();
}

// (ب) العدّاد: رقم كبير يُقرأ من بعيد، وكل شيء آخر يخدمه
function smallB(d) {
  const W = 170, H = 170, P = 16, c = canvas(W, H);
  base(c, W, H);
  moon(c, P + 8, P + 8, 8, d.day, FLAT);
  text(c, d.hijri, P + 22, P - 1, W - 2 * P - 22, 18, F(500, 12), col(C.moon), 'right');
  count(c, d, P, W - P, 24, 72);
  const t = titleFit(d.title, W - 2 * P, 14), n = Math.min(t.lines, 2);
  text(c, d.title, P, H - P - n * t.lh, W - 2 * P, n * t.lh + 4, F(600, t.fs), col(C.ink), 'right');
  return c.getImage();
}
function mediumB(d) {
  const W = 364, H = 170, P = 18, c = canvas(W, H);
  base(c, W, H);
  const a = col(KIND[d.kind]);
  if (d.unit) {
    text(c, d.big, P, 14, 130, 110, F(600, 92), col(C.ink), 'center');
    text(c, d.unit, P, 118, 130, 22, F(600, 15), a, 'center');
  } else {
    text(c, d.big, P, 58, 130, 44, F(700, 32), a, 'center');
  }
  c.setFillColor(col(C.rim, 0.1)); c.fillRect(R(158, P + 6, 0.75, H - 2 * P - 12));
  const x0 = 176, x1 = W - P, w = x1 - x0;
  moon(c, x1 - 8, 27, 8, d.day, FLAT);
  text(c, d.hijri, x0, 18, w - 22, 18, F(600, 12.5), col(C.moon), 'right');
  const t = titleFit(d.title, w, 18), n = Math.min(t.lines, 2);
  text(c, d.title, x0, 46, w, n * t.lh + 4, F(600, t.fs), col(C.ink), 'right');
  text(c, d.greg, x0, 50 + n * t.lh, w, 16, F(400, 11.5), col(C.muted), 'right');
  if (d.next) text(c, fit('ثم ' + d.next.rel + ' · ' + d.next.title, w, 11), x0, H - P - 16, w, 16, F(400, 11), col(C.muted, 0.85), 'right');
  return c.getImage();
}

// (ج) القائمة: جدول المناسبات القادمة، لكل واحدة قمرها
function smallC(d) {
  const W = 170, H = 170, P = 16, c = canvas(W, H);
  base(c, W, H);
  moon(c, W - P - 8, P + 8, 8, d.day, FLAT);
  text(c, d.hijri, P, P - 1, W - 2 * P - 22, 18, F(600, 12), col(C.moon), 'right');
  const t = titleFit(d.title, W - 2 * P, 15), n = Math.min(t.lines, 2);
  text(c, d.title, P, 38, W - 2 * P, n * t.lh + 4, F(600, t.fs), col(C.ink), 'right');
  text(c, d.rel, P, 42 + n * t.lh, W - 2 * P, 19, F(600, 13), col(KIND[d.kind]), 'right');
  if (d.next) {
    hair(c, P, 120, W - 2 * P);
    text(c, fit(d.next.title, W - 2 * P, 11.5), P, 127, W - 2 * P, 16, F(500, 11.5), col(C.ink, 0.8), 'right');
    text(c, d.next.rel, P, 143, W - 2 * P, 15, F(400, 10.5), col(C.muted), 'right');
  }
  return c.getImage();
}
function mediumC(d) {
  const W = 364, H = 170, P = 14, c = canvas(W, H);
  base(c, W, H);
  const rows = d.list.slice(0, 3), rh = (H - 2 * P) / 3;
  rows.forEach((e, i) => {
    const y = P + i * rh, first = i === 0;
    if (i) hair(c, 20, y, W - 40);
    moon(c, 34, y + rh / 2, first ? 13 : 11, e.day, FLAT);
    text(c, e.rel, 56, y + rh / 2 - (first ? 10 : 9), 92, 22, F(600, first ? 14 : 12.5), col(KIND[e.kind], first ? 1 : 0.85), 'left');
    const x0 = 150, x1 = W - 20, w = x1 - x0;
    text(c, fit(e.title, w, first ? 15 : 13.5), x0, y + 7, w, 21, F(600, first ? 15 : 13.5), col(C.ink, first ? 1 : 0.88), 'right');
    text(c, e.hijri + ' · ' + e.greg, x0, y + (first ? 27 : 26), w, 15, F(400, 10.5), col(C.muted), 'right');
  });
  return c.getImage();
}

// التصميم الحالي (قبل اختيار أحد الخيارات)
function drawSmall(d) {
  const W = 170, H = 170, P = 16, c = canvas(W, H);
  base(c, W, H);
  moon(c, P + 9, P + 8, 9, d.day, FLAT);
  text(c, d.hijri, P + 24, P - 1, W - 2 * P - 24, 18, F(600, 12.5), col(C.moon), 'right');
  count(c, d, P, W - P, 30, 52);
  // العنوان مثبّت من الأسفل فوق التاريخ الميلادي
  const dateY = H - P - 14, t = titleFit(d.title, W - 2 * P, 14);
  text(c, d.title, P, dateY - 3 - t.lines * t.lh, W - 2 * P, t.lines * t.lh + 4, F(600, t.fs), col(C.ink), 'right');
  text(c, fit(d.greg, W - 2 * P, 11), P, dateY, W - 2 * P, 16, F(400, 11), col(C.muted), 'right');
  return c.getImage();
}

function drawMedium(d) {
  const W = 364, H = 170, P = 18, c = canvas(W, H);
  base(c, W, H);
  // العمود الأيسر: القمر وتاريخ المناسبة
  const cx = 82;
  moon(c, cx, 64, 36, d.day, FLAT);
  text(c, d.hijri, cx - 66, 110, 132, 20, F(600, 15), col(C.moon), 'center');
  text(c, d.greg, cx - 66, 131, 132, 16, F(400, 11), col(C.muted), 'center');

  // العمود الأيمن: العدّاد، ثم العنوان، ثم التالية تحت خط رفيع
  const x0 = 170, x1 = W - P, w = x1 - x0;
  count(c, d, x0, x1, 10, 46);
  const t = titleFit(d.title, w, 17);
  const maxLines = d.next ? 2 : 3;
  text(c, d.title, x0, 68, w, Math.min(t.lines, maxLines) * t.lh + 4, F(600, t.fs), col(C.ink), 'right');
  if (d.next) {
    const ny = H - P - 16;
    c.setFillColor(col(C.rim, 0.1)); c.fillRect(R(x0, ny - 9, w, 0.75));
    disc(c, x1 - 2.5, ny + 8, 2.5, col(KIND[d.next.kind]));
    text(c, fit(d.next.rel + ' · ' + d.next.title, w - 11, 11), x0, ny, w - 10, 16, F(400, 11), col(C.muted), 'right');
  }
  return c.getImage();
}

const LAYOUTS = { cur: { small: drawSmall, medium: drawMedium }, a: { small: smallA, medium: mediumA }, b: { small: smallB, medium: mediumB }, c: { small: smallC, medium: mediumC } };

// شاشة القفل: أبيض بدرجات شفافية (iOS يلوّنه حسب خلفية القفل)
const LOCK = { lit: '#ffffff', dark: '#ffffff', darkAlpha: 0.22, halo: false, craters: false, rimAlpha: 0.5 };

function drawCircular(d) {
  const S = 72, c = canvas(S, S);
  moon(c, S / 2, 15, 8, d.day, LOCK);
  if (d.unit) {
    text(c, d.big, 0, 21, S, 32, F(800, 26), col('#ffffff'), 'center');
    text(c, d.unit, 0, 50, S, 14, F(600, 10), col('#ffffff', 0.75), 'center');
  } else {
    text(c, d.big, 0, 32, S, 22, F(800, 14), col('#ffffff'), 'center');
  }
  return c.getImage();
}

function drawRect(d) {
  const W = 170, H = 72, c = canvas(W, H);
  moon(c, 15, H / 2, 13, d.day, LOCK);
  const x0 = 36, cw = W - x0;
  text(c, fit(d.rel + ' · ' + d.hijri, cw, 12), x0, 2, cw, 16, F(600, 12), col('#ffffff', 0.75), 'right');
  const fs = estW(d.title, 15) > cw * 2 ? 13 : 15;
  text(c, d.title, x0, 20, cw, 50, F(700, fs), col('#ffffff'), 'right');
  return c.getImage();
}

function build(data, family) {
  const w = new ListWidget();
  w.url = BASE;
  w.setPadding(0, 0, 0, 0);
  if (!data) { const t = w.addText('لا توجد مناسبات قريبة'); t.font = F(500, 14); return w; }

  if (family === 'accessoryInline') { w.addText(data.rel + ' · ' + data.title); return w; }
  if (family === 'accessoryCircular' || family === 'accessoryRectangular') {
    if (family === 'accessoryCircular') w.addAccessoryWidgetBackground = true;
    const img = w.addImage(family === 'accessoryCircular' ? drawCircular(data) : drawRect(data));
    img.centerAlignImage();
    return w;
  }
  w.backgroundColor = new Color(C.night);
  const L = LAYOUTS[LAYOUT] || LAYOUTS.cur;
  w.backgroundImage = family === 'small' ? L.small(data) : L.medium(data);
  return w;
}

function errorWidget(msg) {
  const w = new ListWidget();
  w.backgroundColor = new Color(C.night);
  w.setPadding(16, 16, 16, 16);
  const t = w.addText('تقويم الهادي'); t.font = F(700, 14); t.textColor = new Color(C.moon); t.rightAlignText();
  w.addSpacer(6);
  const m = w.addText(msg); m.font = F(400, 11); m.textColor = new Color(C.muted); m.lineLimit = 5; m.rightAlignText();
  return w;
}

// ---------- التشغيل ----------
async function main() {
  const fam = config.widgetFamily || 'medium';
  let widget;
  try {
    await loadLibs();
    const param = String(args.widgetParameter || '');
    black = STYLE === 'black' || /[أا]سود|black/i.test(param);
    if (black) Object.assign(C, BLACK);
    const idx = Math.max(0, (parseInt(param.replace(/[^0-9]/g, ''), 10) || 1) - 1);
    widget = build(compute(idx), fam);
    // تجديد بعد منتصف الليل بتوقيت البحرين
    const now = Date.now() + TZ * 3600e3, nextMid = Math.floor(now / 86400e3 + 1) * 86400e3 - TZ * 3600e3 + 60e3;
    widget.refreshAfterDate = new Date(nextMid);
  } catch (e) {
    widget = errorWidget(String(e.message || e));
  }
  if (config.runsInWidget) Script.setWidget(widget);
  else if (fam === 'small') await widget.presentSmall();
  else await widget.presentMedium();
  Script.complete();
}
await main();
