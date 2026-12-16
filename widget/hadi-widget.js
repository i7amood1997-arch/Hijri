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
const LAYOUT = 'd';           // 'd' التحية، 'a' اليوم، 'b' البدر، 'c' التقويم

// ---------- الألوان ----------
const C = { night: '#0b1620', top: '#16293a', moon: '#f1e2b4', moonDark: '#1e2d3b', rim: '#f4e6b8', ink: '#f4f1ea', muted: '#8d9caa' };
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
  const th = hj.fromJdn(today), hour = d.getUTCHours();
  const todayInfo = { weekday: H.WEEKDAYS[H.weekday(today)], hijri: th.d + ' ' + H.HIJRI_MONTHS[th.m - 1], day: th.d,
    greet: hour >= 4 && hour < 12 ? 'صباح الخير.' : 'مساء الخير.' };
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
    month: H.HIJRI_MONTHS[pick.h.m - 1],
    greg: H.WEEKDAYS[H.weekday(pick.jdn)] + ' ' + g.d + ' ' + H.GREG_MONTHS[g.m - 1],
    today: todayInfo, night: !!pick.ev.night,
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
const estW = (s, size) => measure(s, 600, size);
const fit = (s, w, size) => clip(s, 600, size, w);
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

// ---------- الطباعة: قياس دقيق لخط Vazirmatn ----------
// عرض كل حرف عربي بأشكاله الأربعة (منفصل، آخر، أول، وسط) بالألف من حجم الخط، مستخرج من ملف الخط نفسه.
const MET = {"400":{"g":{"آ":[232,262,232,262],"أ":[232,262,232,262],"ؤ":[444,445,444,445],"إ":[232,262,232,262],"ئ":[706,649,307,358],"ا":[232,262,232,262],"ب":[875,929,295,347],"ة":[466,519,466,519],"ت":[875,929,307,358],"ث":[875,929,307,358],"ج":[669,688,670,682],"ح":[669,688,670,682],"خ":[669,688,670,682],"د":[479,532,479,532],"ذ":[479,532,479,532],"ر":[342,386,264,308],"ز":[342,386,264,308],"س":[1182,1237,789,844],"ش":[1182,1237,789,844],"ص":[1248,1271,836,860],"ض":[1248,1271,836,860],"ط":[740,764,651,675],"ظ":[740,764,651,675],"ع":[619,601,521,572],"غ":[619,601,521,572],"ف":[867,929,457,498],"ق":[692,688,457,498],"ك":[881,910,444,511],"ل":[640,670,288,318],"م":[595,634,533,573],"ن":[677,721,285,337],"ه":[466,519,695,498],"و":[444,445,444,445],"ى":[706,649,285,337],"ي":[706,649,312,363],"ٱ":[232,262,232,262],"0":562,"1":562,"2":562,"3":562,"4":562,"5":562,"6":562,"7":562,"8":562,"9":562," ":269,"(":342,")":342,"·":261,":":271,"…":669,"-":466,".":271,"،":271,"/":412,"؟":426,"!":271,"«":448,"»":448,"٠":376,"١":289,"٢":523,"٣":659,"٤":463,"٥":529,"٦":490,"٧":589,"٨":589,"٩":482,"ء":405},"la":{"ا":[568,603],"أ":[568,603],"إ":[568,603],"آ":[568,603]},"alef":672},"500":{"g":{"آ":[247,269,247,269],"أ":[247,269,247,269],"ؤ":[455,449,455,449],"إ":[247,269,247,269],"ئ":[714,654,312,358],"ا":[247,269,247,269],"ب":[885,935,300,347],"ة":[477,526,477,526],"ت":[885,935,312,358],"ث":[885,935,312,358],"ج":[680,693,675,682],"ح":[680,693,675,682],"خ":[680,693,675,682],"د":[489,537,489,537],"ذ":[489,537,489,537],"ر":[353,392,275,313],"ز":[353,392,275,313],"س":[1192,1242,794,844],"ش":[1192,1242,794,844],"ص":[1258,1276,842,860],"ض":[1258,1276,842,860],"ط":[751,769,657,675],"ظ":[751,769,657,675],"ع":[629,606,527,572],"غ":[629,606,527,572],"ف":[877,935,462,498],"ق":[703,693,462,498],"ك":[894,915,449,511],"ل":[652,675,295,318],"م":[605,639,539,573],"ن":[688,727,291,337],"ه":[477,526,700,498],"و":[455,449,455,449],"ى":[714,654,291,337],"ي":[714,654,317,363],"ٱ":[247,269,247,269],"0":568,"1":568,"2":568,"3":568,"4":568,"5":568,"6":568,"7":568,"8":568,"9":568," ":260,"(":347,")":347,"·":283,":":286,"…":708,"-":474,".":286,"،":286,"/":390,"؟":431,"!":282,"«":461,"»":461,"٠":378,"١":299,"٢":534,"٣":669,"٤":474,"٥":540,"٦":500,"٧":600,"٨":600,"٩":491,"ء":419},"la":{"ا":[581,608],"أ":[581,608],"إ":[581,608],"آ":[581,608]},"alef":678},"600":{"g":{"آ":[252,272,252,272],"أ":[252,272,252,272],"ؤ":[459,450,459,450],"إ":[252,272,252,272],"ئ":[718,657,314,358],"ا":[252,272,252,272],"ب":[890,937,303,347],"ة":[481,529,481,529],"ت":[890,937,314,358],"ث":[890,937,314,358],"ج":[685,696,678,682],"ح":[685,696,678,682],"خ":[685,696,678,682],"د":[494,540,494,540],"ذ":[494,540,494,540],"ر":[358,394,280,316],"ز":[358,394,280,316],"س":[1197,1245,796,844],"ش":[1197,1245,796,844],"ص":[1263,1278,844,860],"ض":[1263,1278,844,860],"ط":[756,771,659,675],"ظ":[756,771,659,675],"ع":[634,608,529,572],"غ":[634,608,529,572],"ف":[882,937,465,498],"ق":[708,696,465,498],"ك":[899,917,452,511],"ل":[658,678,298,318],"م":[610,642,541,573],"ن":[692,729,293,337],"ه":[481,529,703,498],"و":[459,450,459,450],"ى":[718,657,293,337],"ي":[718,657,319,363],"ٱ":[252,272,252,272],"0":571,"1":571,"2":571,"3":571,"4":571,"5":571,"6":571,"7":571,"8":571,"9":571," ":256,"(":350,")":350,"·":292,":":292,"…":724,"-":477,".":292,"،":292,"/":380,"؟":434,"!":287,"«":466,"»":466,"٠":379,"١":304,"٢":539,"٣":674,"٤":479,"٥":544,"٦":505,"٧":604,"٨":604,"٩":495,"ء":425},"la":{"ا":[586,610],"أ":[586,610],"إ":[586,610],"آ":[586,610]},"alef":680},"700":{"g":{"آ":[259,275,259,275],"أ":[259,275,259,275],"ؤ":[464,452,464,452],"إ":[259,275,259,275],"ئ":[722,659,316,358],"ا":[259,275,259,275],"ب":[895,939,305,347],"ة":[486,532,486,532],"ت":[895,939,316,358],"ث":[895,939,316,358],"ج":[689,698,680,682],"ح":[689,698,680,682],"خ":[689,698,680,682],"د":[499,542,499,542],"ذ":[499,542,499,542],"ر":[362,396,284,318],"ز":[362,396,284,318],"س":[1202,1247,798,844],"ش":[1202,1247,798,844],"ص":[1268,1281,847,860],"ض":[1268,1281,847,860],"ط":[760,773,662,675],"ظ":[760,773,662,675],"ع":[639,611,531,572],"غ":[639,611,531,572],"ف":[887,939,467,498],"ق":[712,698,467,498],"ك":[904,919,454,511],"ل":[663,680,301,318],"م":[615,644,543,573],"ن":[696,731,295,337],"ه":[486,532,705,498],"و":[464,452,464,452],"ى":[722,659,295,337],"ي":[722,659,321,363],"ٱ":[259,275,259,275],"0":574,"1":574,"2":574,"3":574,"4":574,"5":574,"6":574,"7":574,"8":574,"9":574," ":252,"(":352,")":352,"·":302,":":298,"…":741,"-":479,".":298,"،":298,"/":371,"؟":436,"!":292,"«":471,"»":471,"٠":380,"١":309,"٢":543,"٣":679,"٤":483,"٥":549,"٦":510,"٧":609,"٨":609,"٩":499,"ء":431},"la":{"ا":[591,612],"أ":[591,612],"إ":[591,612],"آ":[591,612]},"alef":682}};
const RJ = 'آأؤإاةدذرزوٱ';
function measure(s, wt, size) {
  const m = MET[wt] || MET[600], g = m.g, cs = Array.from(String(s)).filter((ch) => !/[ً-ٰٟ]/.test(ch));
  const joins = (ch) => Array.isArray(g[ch]), dual = (ch) => joins(ch) && RJ.indexOf(ch) < 0;
  let w = 0;
  for (let i = 0; i < cs.length; i++) {
    const ch = cs[i], prev = cs[i - 1], next = cs[i + 1], pj = prev !== undefined && dual(prev) && joins(ch);
    if (ch === 'ل' && next && m.la[next]) { w += m.la[next][pj ? 1 : 0]; i++; continue; }
    if (joins(ch)) { const nj = dual(ch) && next !== undefined && joins(next); w += g[ch][pj && nj ? 3 : pj ? 1 : nj ? 2 : 0]; }
    else w += typeof g[ch] === 'number' ? g[ch] : 560;
  }
  return w / 1000 * size;
}
const SAFE = 0.96;                                   // هامش أمان لفرق القياس
const ALEF = (wt, size) => (MET[wt] || MET[600]).alef / 1000 * size;   // ارتفاع الألف فوق خط القاعدة
const DIGIT = (size) => 0.72 * size;                                     // ارتفاع الأرقام
const DESC = (size) => 0.3 * size;                                       // نزول الحروف تحت القاعدة

// يختصر النص بنقاط إذا زاد عن العرض
function clip(s, wt, size, w) {
  if (measure(s, wt, size) <= w * SAFE) return s;
  const words = String(s).split(' ');
  while (words.length > 1) { words.pop(); const t = words.join(' ') + '…'; if (measure(t, wt, size) <= w * SAFE) return t; }
  let t = words[0];
  while (t.length > 1 && measure(t + '…', wt, size) > w * SAFE) t = t.slice(0, -1);
  return t + '…';
}
// تقسيم متوازن للأسطر: نفس عدد الأسطر بأقصر طول ممكن، فما تبقى كلمة وحدها في سطر
function wrap(s, wt, size, w, max) {
  const words = String(s).split(' ');
  const greedy = (lim) => {
    const out = []; let cur = '';
    words.forEach((x) => { const t = cur ? cur + ' ' + x : x; if (cur && measure(t, wt, size) > lim) { out.push(cur); cur = x; } else cur = t; });
    if (cur) out.push(cur);
    return out;
  };
  const lim = w * SAFE;
  let lines = greedy(lim);
  if (lines.length > max) {
    const head = greedy(lim).slice(0, max - 1);
    const rest = words.slice(head.join(' ').split(' ').length).join(' ');
    return head.concat([clip(rest, wt, size, w)]);
  }
  if (lines.length > 1) {
    let lo = lim * 0.4, hi = lim;
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (greedy(mid).length > lines.length) lo = mid; else hi = mid; }
    lines = greedy(hi);
  }
  return lines;
}
// سطر واحد بخط قاعدة محدد. المحاذاة: يمين عند x1، يسار عند x0، أو وسط بينهما
function lineAt(c, s, x0, x1, base, wt, size, color, align) {
  const a = 1.025 * size, h = a + 0.6 * size, slack = 40;
  align = align || 'right';
  const rx = align === 'right' ? x0 - slack : align === 'left' ? x0 : x0 - slack;
  const rw = align === 'center' ? x1 - x0 + 2 * slack : x1 - x0 + slack;
  text(c, s, rx, base - a, rw, h, F(wt, size), color, align);
}
// كتلة أسطر: ترجع خط قاعدة آخر سطر
function blockAt(c, lines, x0, x1, base, wt, size, lh, color, align) {
  lines.forEach((ln, i) => lineAt(c, ln, x0, x1, base + i * lh, wt, size, color, align));
  return base + (lines.length - 1) * lh;
}
// العدّ: الرقم بمحاذاة x1 والوحدة على يساره على نفس خط القاعدة. يرجع الحافة اليسرى
function countAt(c, d, x0, x1, base, numSize, unitSize, wordSize) {
  const accent = col(KIND[d.kind]);
  if (!d.unit) { lineAt(c, d.big, x0, x1, base, 600, wordSize, accent, 'right'); return x1 - measure(d.big, 600, wordSize); }
  lineAt(c, d.big, x0, x1, base, 600, numSize, col(C.ink), 'right');
  const nx = x1 - measure(d.big, 600, numSize) - unitSize * 0.45;
  lineAt(c, d.unit, x0, nx, base, 500, unitSize, accent, 'right');
  return nx - measure(d.unit, 500, unitSize);
}
const hairH = (c, x0, x1, y) => { c.setFillColor(col(C.rim, 0.1)); c.fillRect(R(x0, y, x1 - x0, 0.75)); };
const hairV = (c, x, y0, y1) => { c.setFillColor(col(C.rim, 0.1)); c.fillRect(R(x, y0, 0.75, y1 - y0)); };
// يوسّط كتلة العنوان عمودياً بين حدّين (أعلى وأسفل مرئيين)
function centeredBase(lines, wt, size, lh, top, bottom) {
  const hgt = ALEF(wt, size) + (lines.length - 1) * lh + DESC(size) * 0.6;
  return top + (bottom - top - hgt) / 2 + ALEF(wt, size);
}

// الخلفية: كحلي بتدرّج خفيف جداً من الأعلى، أو أسود خالص
function base(c, w, h) {
  c.setFillColor(col(C.night)); c.fillRect(R(0, 0, w, h));
  if (black) return;
  for (let i = 0; i < 18; i++) { c.setFillColor(col(C.top, 0.045)); c.fillRect(R(0, 0, w, h * (1 - i / 18))); }
}
const FLAT = { halo: false, craters: false, rimAlpha: 0.16 };

// ---------- التصاميم ----------
const S = 170, MW = 364, P = 16, TOP = 30, FOOT = 153;

// (أ) «اليوم» — بنية ويدجت آبل: رأس، ثم المحتوى، ثم الرقم أسفل. المتوسط يضيف قائمة «بعدها».
function mainColumn(c, d, x0, x1, titleSize) {
  moon(c, x1 - 9, TOP - 5, 9, d.day, FLAT);
  lineAt(c, d.hijri, x0, x1 - 26, TOP, 500, 12, col(C.muted), 'left');
  const countTop = FOOT - DIGIT(34);
  const lines = wrap(d.title, 600, titleSize, x1 - x0, 3), lh = titleSize * 1.28;
  blockAt(c, lines, x0, x1, centeredBase(lines, 600, titleSize, lh, TOP + 8, countTop - 6), 600, titleSize, lh, col(C.ink), 'right');
  countAt(c, d, x0, x1, FOOT, 34, 15, 24);
}
function smallA(d) {
  const c = canvas(S, S); base(c, S, S);
  mainColumn(c, d, P, S - P, 16);
  return c.getImage();
}
function mediumA(d) {
  const c = canvas(MW, S); base(c, MW, S);
  mainColumn(c, d, 196, MW - P, 17);
  hairV(c, 180, P, S - P);
  const x0 = P, x1 = 164, rows = d.list.slice(1, 3);
  lineAt(c, 'بعدها', x0, x1, TOP, 600, 12, col(C.muted), 'right');
  rows.forEach((e, i) => {
    const tb = 70 + i * 69;
    if (i) hairH(c, x0, x1, tb - 34);
    lineAt(c, clip(e.title, 600, 13.5, x1 - x0 - 4), x0, x1, tb, 600, 13.5, col(C.ink), 'right');
    lineAt(c, e.rel + ' · ' + e.hijri, x0, x1, tb + 18, 500, 11.5, col(KIND[e.kind]), 'right');
  });
  return c.getImage();
}

// (ب) «البدر» — القمر لوحة الويدجت، والنص بجانبه وتحته
function smallB(d) {
  const c = canvas(S, S); base(c, S, S);
  const r = 26, cy = P + r;
  moon(c, P + r, cy, r, d.day, FLAT);
  if (d.unit) {
    lineAt(c, d.big, P, S - P, cy + 4, 600, 40, col(C.ink), 'right');
    lineAt(c, d.unit, P, S - P, cy + 21, 500, 13, col(KIND[d.kind]), 'right');
  } else lineAt(c, d.big, P, S - P, cy + 7, 600, 21, col(KIND[d.kind]), 'right');
  const lines = wrap(d.title, 600, 15, S - 2 * P, 2), lh = 19.5;
  const first = FOOT - (lines.length - 1) * lh;
  blockAt(c, lines, P, S - P, first, 600, 15, lh, col(C.ink), 'right');
  lineAt(c, d.hijri, P, S - P, first - 23, 500, 12, col(C.moon), 'right');
  return c.getImage();
}
function mediumB(d) {
  const c = canvas(MW, S); base(c, MW, S);
  moon(c, 80, S / 2, 56, d.day, FLAT);
  const x0 = 168, x1 = MW - P;
  lineAt(c, d.hijri, x0, x1, TOP, 600, 12.5, col(C.moon), 'right');
  const left = countAt(c, d, x0, x1, FOOT, 32, 14, 22);
  lineAt(c, clip(d.greg, 500, 12, left - x0 - 12), x0, left - 12, FOOT, 500, 12, col(C.muted), 'left');
  const lines = wrap(d.title, 600, 20, x1 - x0, 2), lh = 25.5;
  blockAt(c, lines, x0, x1, centeredBase(lines, 600, 20, lh, TOP + 7, FOOT - DIGIT(32) - 4), 600, 20, lh, col(C.ink), 'right');
  return c.getImage();
}

// (ج) «التقويم» — اليوم الهجري بخط كبير مثل ورقة التقويم، والمناسبة تحته
function smallC(d) {
  const c = canvas(S, S); base(c, S, S);
  moon(c, P + 9, TOP - 5, 9, d.day, FLAT);
  lineAt(c, d.month, P, S - P, TOP, 600, 13, col(C.moon), 'right');
  lineAt(c, String(d.day), P, S - P, TOP + 46, 400, 46, col(C.ink), 'right');
  lineAt(c, d.rel, P, S - P, FOOT, 600, 12.5, col(KIND[d.kind]), 'right');
  const lines = wrap(d.title, 600, 14.5, S - 2 * P, 2), lh = 19;
  blockAt(c, lines, P, S - P, FOOT - 21 - (lines.length - 1) * lh, 600, 14.5, lh, col(C.ink), 'right');
  return c.getImage();
}
function mediumC(d) {
  const c = canvas(MW, S); base(c, MW, S);
  const dx0 = 254, dx1 = MW - P;
  lineAt(c, d.month, dx0, dx1, TOP, 600, 14, col(C.moon), 'right');
  lineAt(c, String(d.day), dx0, dx1, TOP + 60, 400, 62, col(C.ink), 'right');
  lineAt(c, clip(d.greg, 500, 11.5, dx1 - dx0), dx0, dx1, TOP + 82, 500, 11.5, col(C.muted), 'right');
  moon(c, dx1 - 9, FOOT - 6, 9, d.day, FLAT);
  hairV(c, 238, P, S - P);
  const x0 = P, x1 = 222;
  lineAt(c, d.rel, x0, x1, TOP, 600, 13, col(KIND[d.kind]), 'right');
  if (d.next) lineAt(c, clip('ثم ' + d.next.rel + ' · ' + d.next.title, 500, 11.5, x1 - x0), x0, x1, FOOT, 500, 11.5, col(C.muted), 'right');
  const lines = wrap(d.title, 600, 19, x1 - x0, 2), lh = 24.5;
  blockAt(c, lines, x0, x1, centeredBase(lines, 600, 19, lh, TOP + 7, FOOT - 16), 600, 19, lh, col(C.ink), 'right');
  return c.getImage();
}

// (د) «التحية» — مثل ويدجتات التحية: قمر الليلة، وجمل قصيرة بخط كبير
function sentences(d) {
  const t = d.title;
  const occ = d.n === 0 ? 'اليوم ' + t + '.' : d.n === 1 ? (d.night ? 'الليلة ' + t + '.' : 'غداً ' + t + '.')
    : 'باقي ' + (d.n === 2 ? 'يومان' : d.n + ' ' + d.unit) + ' على ' + t + '.';
  return [d.today.greet, 'اليوم ' + d.today.weekday + ' ' + d.today.hijri + '.', occ];
}
function greetBase(c, w, h) {
  c.setFillColor(col(C.night)); c.fillRect(R(0, 0, w, h));
  const top = black ? '#262628' : C.top;
  for (let i = 0; i < 18; i++) { c.setFillColor(col(top, 0.05)); c.fillRect(R(0, 0, w, h * (0.55 - i * 0.03))); }
}
function greetText(c, d, x0, x1, top, bottom, size, maxSize) {
  let fs = maxSize, lines, lh;
  for (; fs >= size; fs -= 0.5) {
    lh = fs * 1.3;
    lines = [];
    sentences(d).forEach((st) => { lines = lines.concat(wrap(st, 600, fs, x1 - x0, 3)); });
    if (ALEF(600, fs) + (lines.length - 1) * lh + DESC(fs) <= bottom - top) break;
  }
  blockAt(c, lines, x0, x1, centeredBase(lines, 600, fs, lh, top, bottom), 600, fs, lh, col(C.ink), 'right');
}
function smallD(d) {
  const c = canvas(S, S); greetBase(c, S, S);
  moon(c, S - P - 16, P + 16, 16, d.today.day, FLAT);
  greetText(c, d, P, S - P, P + 40, S - P, 11.5, 14);
  return c.getImage();
}
function mediumD(d) {
  const c = canvas(MW, S); greetBase(c, MW, S);
  moon(c, 82, S / 2, 40, d.today.day, FLAT);
  greetText(c, d, 152, MW - 20, P + 4, S - P - 4, 13, 16.5);
  return c.getImage();
}

const LAYOUTS = { d: { small: smallD, medium: mediumD }, a: { small: smallA, medium: mediumA }, b: { small: smallB, medium: mediumB }, c: { small: smallC, medium: mediumC } };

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
  const L = LAYOUTS[LAYOUT] || LAYOUTS.d;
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
