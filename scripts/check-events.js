#!/usr/bin/env node
/* يتحقق من مناسبات التطبيق مقابل ألوان صفوف جداول حوزة الهدى (PDF).
 *   أخضر = ولادة/فرح   |   أسود = شهادة/حزن   (الرمادي والأبيض يُتجاهلان)
 *
 * لكل شهر منشور: يرسم الصفحة صورة، ويقرأ لون خلفية صف كل يوم، ثم يقارن بـ js/events.js:
 *   - MISSING: الحوزة لوّنت يوماً ولا توجد عندنا مناسبة من نوعه  → فشل
 *   - EXTRA  : عندنا ولادة/شهادة في يوم لم تلوّنه الحوزة         → فشل (إلا إذا استثناء مكتوب)
 * الاستثناءات المقصودة في scripts/event-exceptions.json (مع السبب).
 *
 *   node scripts/check-events.js            # يفحص كل الشهور، وينتهي بـ 1 عند أي اختلاف
 *   node scripts/check-events.js --write    # ويكتب المفقود في js/calendar-data.js (EXTRA) ليظهر في التطبيق فوراً
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const H = require('../js/hijri.js');
const E = require('../js/events.js');
const U = require('./update-months.js');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'js', 'calendar-data.js');
const WRITE = process.argv.includes('--write');
const DPI = 100;

/** يقرأ ملف PPM (P6) الناتج من pdftoppm. */
function readPpm(file) {
  const b = fs.readFileSync(file);
  let p = 0;
  const tok = function () {
    while (b[p] === 0x20 || b[p] === 0x0a || b[p] === 0x0d || b[p] === 0x09) p++;
    if (b[p] === 0x23) { while (b[p] !== 0x0a) p++; return tok(); }
    let s = ''; while (b[p] > 0x20) s += String.fromCharCode(b[p++]); return s;
  };
  if (tok() !== 'P6') throw new Error('صيغة صورة غير متوقعة');
  const w = +tok(), h = +tok(); tok(); p++;
  return { w: w, h: h, px: function (x, y) { const i = p + (y * w + x) * 3; return [b[i], b[i + 1], b[i + 2]]; } };
}

/** green | black | gray | none */
function classify(rgb) {
  const r = rgb[0], g = rgb[1], bl = rgb[2], lum = 0.299 * r + 0.587 * g + 0.114 * bl;
  if (lum < 70) return 'black';
  if (g > r + 14 && g > bl + 14 && lum > 170) return 'green';
  if (Math.abs(r - g) < 12 && Math.abs(g - bl) < 12 && lum > 150 && lum < 232) return 'gray';
  return 'none';
}

/** لون صف كل يوم: نأخذ الغالب من عدة نقاط على هامش عمود المناسبات (بعيداً عن النص). */
function rowColors(pdf) {
  const bbox = U.pdfBbox(pdf);
  const dr = U.dayRows(bbox);                       // { pw, rows: {day: y(pt)} }
  const prefix = path.join(os.tmpdir(), 'hawza-row-' + process.pid + '-' + path.basename(pdf, '.pdf'));
  execFileSync('pdftoppm', ['-r', String(DPI), '-f', '1', '-l', '1', '-singlefile', pdf, prefix]);
  const img = readPpm(prefix + '.ppm');
  fs.unlinkSync(prefix + '.ppm');
  const k = DPI / 72, out = {};
  Object.keys(dr.rows).forEach(function (d) {
    const y = Math.round(dr.rows[d] * k), votes = {};
    [0.045, 0.06, 0.075, 0.36, 0.385, 0.40].forEach(function (fx) {
      [-3, 0, 3].forEach(function (dy) {
        const x = Math.round(dr.pw * fx * k), yy = Math.max(0, Math.min(img.h - 1, y + dy));
        const c = classify(img.px(Math.min(img.w - 1, x), yy));
        votes[c] = (votes[c] || 0) + 1;
      });
    });
    out[d] = Object.keys(votes).sort(function (a, b) { return votes[b] - votes[a]; })[0];
  });
  return out;
}

function loadExceptions() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'event-exceptions.json'), 'utf8')); } catch (e) { return []; }
}
const excepted = function (ex, m, d, kind) { return ex.some(function (x) { return x.m === m && x.d === d && (!x.kind || x.kind === kind); }); };

/** مناسبات التطبيق لشهر هجري: { day: 'green'|'black' } (الولادة والعيد أخضر، والشهادة أسود) */
function ours(m, len) {
  const out = {};
  for (let d = 1; d <= len; d++) {
    E.LIST.filter(function (e) { return e.m === m && e.d === d; }).forEach(function (e) {
      if (e.type === 'joy' || e.type === 'eid') out[d] = out[d] === 'black' ? 'both' : 'green';
      else if (e.type === 'grief') out[d] = out[d] === 'green' ? 'both' : 'black';
    });
  }
  return out;
}

function compare(m, len, hawza, exceptions) {
  const mine = ours(m, len), problems = [];
  for (let d = 1; d <= len; d++) {
    const h = hawza[d] === 'green' || hawza[d] === 'black' ? hawza[d] : null, o = mine[d] || null;
    if (h && o !== h && o !== 'both') problems.push({ kind: 'MISSING', d: d, want: h, have: o });
    else if (h && o === 'both' && !excepted(exceptions, m, d, 'EXTRA')) problems.push({ kind: 'EXTRA', d: d, have: o });
    else if (!h && o && !excepted(exceptions, m, d, 'EXTRA')) problems.push({ kind: 'EXTRA', d: d, have: o });
  }
  return problems;
}

function main() {
  const CD = JSON.parse(JSON.stringify(require('../js/calendar-data.js').HAWZA));
  const keys = Object.keys(CD).sort(function (a, b) { const x = a.split('-').map(Number), y = b.split('-').map(Number); return x[0] - y[0] || x[1] - y[1]; });
  const hj = H.create({ overrides: require('../js/calendar-data.js').toJdnMap(CD, H.gregToJdn) });
  const ex = loadExceptions();
  const missingAll = {};
  let bad = 0, unreadable = 0, checked = 0;

  keys.forEach(function (k) {
    const p = k.split('-').map(Number), y = p[0], m = p[1];
    const file = String(y) + String(m).padStart(2, '0');
    const pdf = U.fetchPdf(file);
    if (!pdf) { console.log(k + ': لا يوجد جدول منشور'); return; }
    let colors;
    try { colors = rowColors(pdf); }
    catch (e) { unreadable++; console.error(k + ': تعذّرت قراءة الألوان (' + e.message + ')'); return; }
    const nxt = H.nextYM(y, m), known = !!CD[nxt[0] + '-' + nxt[1]];
    const len = known ? hj.monthLength(y, m) : 30;      // آخر شهر منشور: طوله لم يتأكد بعد
    const problems = compare(m, len, colors, ex);
    checked++;
    const greens = Object.keys(colors).filter(function (d) { return colors[d] === 'green'; }).length;
    const blacks = Object.keys(colors).filter(function (d) { return colors[d] === 'black'; }).length;
    if (!problems.length) { console.log(k + ': مطابق (' + greens + ' خضراء، ' + blacks + ' سوداء)'); return; }
    problems.forEach(function (q) {
      bad++;
      if (q.kind === 'MISSING') {
        console.error(k + ' يوم ' + q.d + ': الحوزة لوّنته ' + (q.want === 'green' ? 'أخضر (ولادة)' : 'أسود (شهادة)') + ' وعندنا ' + (q.have || 'لا شيء'));
        (missingAll[k] = missingAll[k] || {})[q.d] = q.want === 'green' ? 'joy' : 'grief';
      } else console.error(k + ' يوم ' + q.d + ': عندنا مناسبة ولم تلوّنها الحوزة (أضف استثناءً في scripts/event-exceptions.json إن كانت مقصودة)');
    });
  });

  if (WRITE && Object.keys(missingAll).length) writeExtra(missingAll);
  console.log('فُحص ' + checked + ' شهراً، اختلافات: ' + bad + (unreadable ? '، غير مقروء: ' + unreadable : ''));
  process.exit(bad || unreadable ? 1 : 0);
}

/** المفقود يُكتب في كتلة EXTRA ليظهر في التطبيق كمناسبة بلا اسم حتى تُسمّى يدوياً. */
function writeExtra(missing) {
  let src = fs.readFileSync(DATA, 'utf8');
  const cur = require('../js/calendar-data.js').EXTRA || {};
  const all = Object.assign({}, cur);
  Object.keys(missing).forEach(function (k) { Object.keys(missing[k]).forEach(function (d) { all[k + '-' + d] = missing[k][d]; }); });
  const rows = Object.keys(all).sort().map(function (k, i, a) { return "    '" + k + "': '" + all[k] + "'" + (i < a.length - 1 ? ',' : ''); });
  src = src.replace(/ {2}\/\/ BEGIN-EXTRA[\s\S]*?\/\/ END-EXTRA/, '  // BEGIN-EXTRA\n  const EXTRA = {\n' + rows.join('\n') + '\n  };\n  // END-EXTRA');
  fs.writeFileSync(DATA, src);
  console.log('كُتب ' + Object.keys(all).length + ' يوماً في EXTRA');
}

if (require.main === module) main();
module.exports = { classify, compare, ours };
