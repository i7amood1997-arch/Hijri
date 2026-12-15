// تقويم الهادي — ويدجت «المناسبة القادمة» للشاشة الرئيسية وشاشة القفل (تطبيق Scriptable).
// يسحب حساب التاريخ الهجري والمناسبات من موقع التقويم نفسه، فيتحدث تلقائياً مع تحديثات التقويم،
// ويحفظ نسخة على الجهاز فيعمل حتى بدون إنترنت.
//
// التصميم: سماء ليل، والقمر مرسوم بطوره الحقيقي ليلة المناسبة في الشهر الهجري.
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
const STYLE = 'night';        // 'night' سماء الليل، 'black' أسود بالكامل

// ---------- الألوان ----------
const C = {
  night: '#071019', sky: '#163a55', moon: '#f3e3b0', moonDark: '#1a3044', rim: '#f4e6b8',
  ink: '#f6efdf', muted: '#9fb3c3', star: '#fdf6de'
};
// لون نوع المناسبة: ولادة، شهادة، عيد، غيرها
// النسخة السوداء: أسود خالص بدون توهج السماء، والقمر الذهبي هو الضوء الوحيد
const BLACK = { night: '#000000', moonDark: '#1a1d21', muted: '#9a9aa1', ink: '#f5f1e8', star: '#ffffff' };
let black = false;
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
  for (let j = today; j < today + 400 && found.length < index + 2; j++) {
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
    next: next ? { title: split(next.ev.title)[0], rel: relText(next.jdn - today, next.ev.night), kind: typeKey(next.ev.type) } : null
  };
}

// ---------- أدوات الرسم ----------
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
// توهج ناعم: دوائر متراكبة شفافة
function glow(c, x, y, r0, r1, hexc, a, steps) {
  for (let i = 0; i < steps; i++) disc(c, x, y, r1 - (r1 - r0) * (i / steps), col(hexc, a));
}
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

// نجوم ثابتة المواقع (مولّد عشوائي ببذرة)
function stars(c, x0, y0, w, h, count, seed) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < count; i++) {
    const x = x0 + rnd() * w, y = y0 + rnd() * h, r = 0.45 + rnd() * 0.75, a = (0.18 + rnd() * 0.45) * (black ? 0.6 : 1);
    disc(c, x, y, r, col(C.star, a));
  }
}

// القمر بطوره في اليوم الهجري: يزيد من اليمين أول الشهر، ويكتمل في منتصفه، ثم ينقص من اليمين
function moon(c, cx, cy, r, day, o) {
  o = o || {};
  const lit = o.lit || C.moon, dark = o.dark || C.moonDark;
  if (o.halo !== false) glow(c, cx, cy, r, r * 1.9, o.haloColor || '#ffe7a3', black ? 0.016 : 0.022, 22);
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

// سماء الليل: أساس داكن + توهج أزرق حول القمر + لمسة بلون نوع المناسبة
function sky(c, w, h, mx, my, accent) {
  c.setFillColor(col(C.night)); c.fillRect(R(0, 0, w, h));
  if (black) return;
  glow(c, mx, my, 0, Math.max(w, h) * 1.05, C.sky, 0.028, 48);
  glow(c, mx, my, 0, h * 0.75, accent, 0.012, 24);
  // تعتيم خفيف أسفل الويدجت ليقرأ النص بوضوح
  for (let i = 0; i < 12; i++) { c.setFillColor(col(C.night, 0.05)); c.fillRect(R(0, h * (0.5 + i * 0.04), w, h)); }
}

// ---------- التخطيطات ----------
function drawSmall(d) {
  const W = 170, H = 170, P = 16, a = KIND[d.kind];
  const c = canvas(W, H);
  const mx = P + 21, my = P + 21;
  sky(c, W, H, mx, my, a);
  stars(c, 4, 4, 80, 78, 14, 7);
  moon(c, mx, my, 20, d.day);

  // العدّاد أعلى اليمين
  const x0 = 70, cw = W - P - x0;
  if (d.unit) {
    text(c, d.big, x0, 6, cw, 62, Font.heavyRoundedSystemFont(52), col(C.ink), 'right');
    text(c, d.unit, x0, 64, cw, 18, Font.semiboldSystemFont(13), col(a), 'right');
  } else {
    text(c, d.big, x0 - 6, 22, cw + 6, 36, Font.heavySystemFont(26), col(a), 'right');
  }

  // العنوان والتاريخ أسفل
  let fs = 15;
  let lines = Math.ceil(estW(d.title, fs) / (W - 2 * P));
  if (lines > 2) { fs = 13.5; lines = Math.min(3, Math.ceil(estW(d.title, fs) / (W - 2 * P))); }
  const lh = fs * 1.28, dateY = H - P - 13;
  text(c, d.title, P, dateY - 5 - lines * lh, W - 2 * P, lines * lh + 4, Font.boldSystemFont(fs), col(C.ink), 'right');
  text(c, fit(d.hijri + ' · ' + d.greg, W - 2 * P, 11), P, dateY, W - 2 * P, 15, Font.mediumSystemFont(11), col(C.muted), 'right');
  return c.getImage();
}

function drawMedium(d) {
  const W = 364, H = 170, P = 18, a = KIND[d.kind];
  const c = canvas(W, H);
  const mx = 82, my = 70;
  sky(c, W, H, mx, my, a);
  stars(c, 6, 6, 150, 100, 20, 11);
  moon(c, mx, my, 34, d.day);
  // تحت القمر: التاريخ الهجري
  text(c, d.hijri, 12, 116, 140, 20, Font.semiboldSystemFont(15), col(C.moon), 'center');
  text(c, d.greg, 12, 137, 140, 15, Font.mediumSystemFont(11), col(C.muted), 'center');
  // فاصل رفيع
  c.setFillColor(col(C.rim, 0.09)); c.fillRect(R(162, 26, 0.75, H - 52));

  const x0 = 180, x1 = W - P, cw = x1 - x0;
  if (d.unit) {
    const fsN = 46, numW = d.big.length * fsN * 0.6;
    text(c, d.big, x0, 6, cw, 56, Font.heavyRoundedSystemFont(fsN), col(C.ink), 'right');
    text(c, d.unit, x0, 32, cw - numW - 8, 20, Font.semiboldSystemFont(14), col(a), 'right');
  } else {
    text(c, d.big, x0, 16, cw, 34, Font.heavySystemFont(26), col(a), 'right');
  }

  let fs = 18;
  let lines = Math.ceil(estW(d.title, fs) / cw);
  if (lines > 2) { fs = 15.5; lines = Math.min(3, Math.ceil(estW(d.title, fs) / cw)); }
  const lh = fs * 1.28;
  text(c, d.title, x0, 62, cw, lines * lh + 4, Font.boldSystemFont(fs), col(C.ink), 'right');

  if (d.next) {
    const ny = H - P - 14;
    disc(c, x1 - 3, ny + 8, 3, col(KIND[d.next.kind]));
    text(c, fit(d.next.rel + ' · ' + d.next.title, cw - 12, 11), x0, ny, cw - 11, 16, Font.mediumSystemFont(11), col(C.muted), 'right');
  }
  return c.getImage();
}

// شاشة القفل: أبيض بدرجات شفافية (iOS يلوّنه حسب خلفية القفل)
const LOCK = { lit: '#ffffff', dark: '#ffffff', darkAlpha: 0.22, halo: false, craters: false, rimAlpha: 0.5 };

function drawCircular(d) {
  const S = 72, c = canvas(S, S);
  moon(c, S / 2, 15, 8, d.day, LOCK);
  if (d.unit) {
    text(c, d.big, 0, 21, S, 32, Font.heavyRoundedSystemFont(26), col('#ffffff'), 'center');
    text(c, d.unit, 0, 50, S, 14, Font.semiboldSystemFont(10), col('#ffffff', 0.75), 'center');
  } else {
    text(c, d.big, 0, 32, S, 22, Font.heavySystemFont(14), col('#ffffff'), 'center');
  }
  return c.getImage();
}

function drawRect(d) {
  const W = 170, H = 72, c = canvas(W, H);
  moon(c, 15, H / 2, 13, d.day, LOCK);
  const x0 = 36, cw = W - x0;
  text(c, fit(d.rel + ' · ' + d.hijri, cw, 12), x0, 2, cw, 16, Font.semiboldSystemFont(12), col('#ffffff', 0.75), 'right');
  const fs = estW(d.title, 15) > cw * 2 ? 13 : 15;
  text(c, d.title, x0, 20, cw, 50, Font.boldSystemFont(fs), col('#ffffff'), 'right');
  return c.getImage();
}

function build(data, family) {
  const w = new ListWidget();
  w.url = BASE;
  w.setPadding(0, 0, 0, 0);
  if (!data) { const t = w.addText('لا توجد مناسبات قريبة'); t.font = Font.mediumSystemFont(14); return w; }

  if (family === 'accessoryInline') { w.addText(data.rel + ' · ' + data.title); return w; }
  if (family === 'accessoryCircular' || family === 'accessoryRectangular') {
    if (family === 'accessoryCircular') w.addAccessoryWidgetBackground = true;
    const img = w.addImage(family === 'accessoryCircular' ? drawCircular(data) : drawRect(data));
    img.centerAlignImage();
    return w;
  }
  w.backgroundColor = new Color(C.night);
  w.backgroundImage = family === 'small' ? drawSmall(data) : drawMedium(data);
  return w;
}

function errorWidget(msg) {
  const w = new ListWidget();
  w.backgroundColor = new Color(C.night);
  w.setPadding(16, 16, 16, 16);
  const t = w.addText('تقويم الهادي'); t.font = Font.boldSystemFont(14); t.textColor = new Color(C.moon); t.rightAlignText();
  w.addSpacer(6);
  const m = w.addText(msg); m.font = Font.systemFont(11); m.textColor = new Color(C.muted); m.lineLimit = 5; m.rightAlignText();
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
