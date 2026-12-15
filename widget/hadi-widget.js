// تقويم الهادي — ويدجت «المناسبة القادمة» للشاشة الرئيسية وشاشة القفل (تطبيق Scriptable).
// يسحب حساب التاريخ الهجري والمناسبات من موقع التقويم نفسه، فيتحدث تلقائياً مع تحديثات التقويم،
// ويحفظ نسخة على الجهاز فيعمل حتى بدون إنترنت.
//
// معامل الويدجت (اختياري): رقم المناسبة. اتركه فارغاً للقادمة، 2 للتي بعدها، 3 وهكذا.
//   حتى تضيف أكثر من ويدجت بمناسبات مختلفة.
//
// icon-color: teal; icon-glyph: calendar-alt;

const BASE = 'https://i7amood1997-arch.github.io/Hijri/';
const FILES = ['js/hijri.js', 'js/calendar-data.js', 'js/events.js'];
const TZ = 3;                 // توقيت البحرين
const REFRESH_HOURS = 6;      // كل كم ساعة نجدد ملفات الحساب من الموقع

// ألوان أنواع المناسبات (فاتح / داكن) — نفس ألوان التطبيق
const KIND = {
  joy:    { l: '#1f8a5b', d: '#4cc58d' },
  grief:  { l: '#a2394b', d: '#e07a8b' },
  eid:    { l: '#b27a12', d: '#e0b04e' },
  info:   { l: '#0b6b5c', d: '#44c1a4' }
};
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
  const tt = split(pick.ev.title);
  const word = n === 0 ? 'اليوم' : n === 1 ? (pick.ev.night ? 'الليلة' : 'غداً') : n === 2 ? 'يومان' : null;
  return {
    kind: typeKey(pick.ev.type), n: n,
    big: word || String(n), unit: word ? '' : (n <= 10 ? 'أيام' : 'يوماً'),
    rel: word || ('بعد ' + n + (n <= 10 ? ' أيام' : ' يوماً')),
    title: tt[0], extra: tt[1],
    hijri: pick.h.d + ' ' + H.HIJRI_MONTHS[pick.h.m - 1],
    greg: H.WEEKDAYS[H.weekday(pick.jdn)] + ' ' + g.d + ' ' + H.GREG_MONTHS[g.m - 1],
    next: next ? { title: split(next.ev.title)[0], rel: (next.jdn - today === 0 ? 'اليوم' : next.jdn - today === 1 ? 'غداً' : 'بعد ' + (next.jdn - today) + (next.jdn - today <= 10 ? ' أيام' : ' يوماً')), kind: typeKey(next.ev.type) } : null
  };
}

// ---------- ألوان ----------
const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v * t + B[i] * (1 - t)).toString(16).padStart(2, '0')).join(''); };
const dyn = (l, d) => Color.dynamic(new Color(l), new Color(d));

// ---------- الرسم ----------
function rtlRow(parent) { const r = parent.addStack(); r.layoutHorizontally(); r.centerAlignContent(); r.addSpacer(); return r; }

function build(data, family) {
  const w = new ListWidget();
  w.url = BASE;
  if (!data) { const t = w.addText('لا توجد مناسبات قريبة'); t.font = Font.mediumSystemFont(14); return w; }
  const k = KIND[data.kind];
  const accent = dyn(k.l, k.d), ink = dyn('#111518', '#eef1f2'), muted = dyn('#667078', '#9aa4aa');

  // شاشة القفل
  if (family === 'accessoryInline') {
    w.addText(data.rel + ' · ' + data.title);
    return w;
  }
  if (family === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    const a = s.addText(data.big); a.font = Font.boldSystemFont(data.unit ? 24 : 15); a.centerAlignText();
    if (data.unit) { const b = s.addText(data.unit); b.font = Font.systemFont(9); b.centerAlignText(); }
    return w;
  }
  if (family === 'accessoryRectangular') {
    const a = w.addText(data.title); a.font = Font.boldSystemFont(13); a.lineLimit = 2; a.rightAlignText();
    const b = w.addText(data.rel + ' · ' + data.hijri); b.font = Font.systemFont(11); b.rightAlignText();
    return w;
  }

  // الشاشة الرئيسية
  w.backgroundColor = dyn(mix(k.l, '#ffffff', 0.13), mix(k.d, '#16191b', 0.2));
  const small = family === 'small';
  w.setPadding(small ? 14 : 16, 16, small ? 14 : 16, 16);

  const head = rtlRow(w);
  const lab = head.addText('المناسبة القادمة'); lab.font = Font.semiboldSystemFont(small ? 11 : 12); lab.textColor = muted;
  head.addSpacer(5);
  const dot = head.addText('●'); dot.font = Font.systemFont(9); dot.textColor = accent;

  w.addSpacer(small ? 4 : 6);

  if (small) {
    const r1 = rtlRow(w);
    // قراءة عربية: الرقم أقصى اليمين ثم الوحدة على يساره
    if (data.unit) { const u = r1.addText(data.unit); u.font = Font.semiboldSystemFont(13); u.textColor = accent; r1.addSpacer(4); }
    const num = r1.addText(data.big); num.font = Font.boldSystemFont(data.unit ? 36 : 28); num.textColor = accent; num.minimumScaleFactor = 0.6;
    w.addSpacer();
    const r2 = rtlRow(w);
    const t = r2.addText(data.title); t.font = Font.boldSystemFont(14); t.textColor = ink; t.lineLimit = 2; t.minimumScaleFactor = 0.8; t.rightAlignText();
    const r3 = rtlRow(w);
    const d = r3.addText(data.hijri + ' · ' + data.greg); d.font = Font.systemFont(10.5); d.textColor = muted; d.lineLimit = 1; d.minimumScaleFactor = 0.7; d.rightAlignText();
    return w;
  }

  // متوسط: العدد على اليمين (بداية القراءة)، والنص على يساره، وتحتهما «بعدها»
  const row = w.addStack(); row.layoutHorizontally(); row.centerAlignContent();
  const tx = row.addStack(); tx.layoutVertically();
  const t = tx.addText(data.title); t.font = Font.boldSystemFont(17); t.textColor = ink; t.lineLimit = 2; t.minimumScaleFactor = 0.8; t.rightAlignText();
  if (data.extra) { const e = tx.addText(data.extra); e.font = Font.systemFont(11.5); e.textColor = muted; e.lineLimit = 1; e.rightAlignText(); }
  const d = tx.addText(data.hijri + ' · ' + data.greg); d.font = Font.systemFont(11.5); d.textColor = muted; d.lineLimit = 1; d.rightAlignText();
  row.addSpacer(12);
  const cnt = row.addStack(); cnt.layoutVertically(); cnt.centerAlignContent(); cnt.size = new Size(78, 0);
  const num = cnt.addText(data.big); num.font = Font.boldSystemFont(data.unit ? 38 : 24); num.textColor = accent; num.centerAlignText(); num.minimumScaleFactor = 0.6;
  if (data.unit) { const u = cnt.addText(data.unit); u.font = Font.semiboldSystemFont(12); u.textColor = accent; u.centerAlignText(); }

  w.addSpacer();
  if (data.next) {
    const nr = rtlRow(w);
    const a = nr.addText('بعدها: ' + data.next.title + ' · ' + data.next.rel);
    a.font = Font.mediumSystemFont(11.5); a.textColor = muted; a.lineLimit = 1; a.minimumScaleFactor = 0.75; a.rightAlignText();
  }
  return w;
}

// ---------- التشغيل ----------
async function main() {
  const fam = config.widgetFamily || 'medium';
  let widget;
  try {
    await loadLibs();
    const idx = Math.max(0, (parseInt(args.widgetParameter, 10) || 1) - 1);
    widget = build(compute(idx), fam);
    // تجديد بعد منتصف الليل بتوقيت البحرين
    const now = Date.now() + TZ * 3600e3, nextMid = Math.floor(now / 86400e3 + 1) * 86400e3 - TZ * 3600e3 + 60e3;
    widget.refreshAfterDate = new Date(nextMid);
  } catch (e) {
    widget = new ListWidget();
    const t = widget.addText('تقويم الهادي'); t.font = Font.boldSystemFont(14);
    const m = widget.addText(String(e.message || e)); m.font = Font.systemFont(11); m.textColor = Color.gray(); m.lineLimit = 4;
  }
  if (config.runsInWidget) Script.setWidget(widget);
  else if (fam === 'small') await widget.presentSmall();
  else await widget.presentMedium();
  Script.complete();
}
await main();
