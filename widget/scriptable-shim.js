// محاكي مبسّط لواجهة Scriptable داخل المتصفح، يشغّل سكربت الويدجت نفسه ويرسمه على canvas
// للمعاينة في صفحة التثبيت. ليس جزءاً من الويدجت على الآيفون.
(function (root) {
  'use strict';
  var SCALE = 3, FAMILY = '"Vazirmatn", system-ui, sans-serif', ROUNDED = FAMILY;

  function Size(w, h) { this.width = w; this.height = h; }
  function Point(x, y) { this.x = x; this.y = y; }
  function Rect(x, y, w, h) { this.x = x; this.y = y; this.width = w; this.height = h; }

  function Color(hex, a) {
    var n = parseInt(String(hex).replace('#', ''), 16);
    this.hex = hex; this.alpha = a == null ? 1 : a;
    this.css = 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + this.alpha + ')';
  }
  Color.dynamic = function (l, d) { return d; };
  Color.white = function () { return new Color('#ffffff'); };
  Color.black = function () { return new Color('#000000'); };
  Color.gray = function () { return new Color('#8e8e93'); };
  Color.clear = function () { return new Color('#000000', 0); };

  function F(weight, rounded) { return function (size) { return { size: size, css: weight + ' ' + size + 'px ' + (rounded ? ROUNDED : FAMILY) }; }; }
  var WEIGHT = { Regular: 400, Medium: 500, SemiBold: 600, Bold: 700, ExtraBold: 800, Black: 900 };
  function Font(name, size) { var w = WEIGHT[String(name).split('-')[1]] || 400; this.size = size; this.css = w + ' ' + size + 'px ' + FAMILY; }
  var FontStatics = {
    systemFont: F(400), regularSystemFont: F(400), mediumSystemFont: F(500), semiboldSystemFont: F(600),
    boldSystemFont: F(700), heavySystemFont: F(800), blackSystemFont: F(900),
    regularRoundedSystemFont: F(400, 1), mediumRoundedSystemFont: F(500, 1), semiboldRoundedSystemFont: F(600, 1),
    boldRoundedSystemFont: F(700, 1), heavyRoundedSystemFont: F(800, 1), blackRoundedSystemFont: F(900, 1)
  };
  Object.keys(FontStatics).forEach(function (k) { Font[k] = FontStatics[k]; });

  function Path() { this.p = new Path2D(); }
  Path.prototype.move = function (pt) { this.p.moveTo(pt.x, pt.y); };
  Path.prototype.addLine = function (pt) { this.p.lineTo(pt.x, pt.y); };
  Path.prototype.closeSubpath = function () { this.p.closePath(); };
  Path.prototype.addEllipse = function (r) { this.p.ellipse(r.x + r.width / 2, r.y + r.height / 2, r.width / 2, r.height / 2, 0, 0, Math.PI * 2); };
  Path.prototype.addRect = function (r) { this.p.rect(r.x, r.y, r.width, r.height); };
  Path.prototype.addRoundedRect = function (r, cw) { this.p.roundRect(r.x, r.y, r.width, r.height, cw); };

  function DrawContext() { this.align = 'left'; this.font = Font.systemFont(12); this.textColor = Color.black(); this.path = null; }
  Object.defineProperty(DrawContext.prototype, 'size', {
    get: function () { return this._size; },
    set: function (s) {
      this._size = s;
      this.cv = document.createElement('canvas');
      this.cv.width = Math.round(s.width * SCALE); this.cv.height = Math.round(s.height * SCALE);
      this.g = this.cv.getContext('2d'); this.g.scale(SCALE, SCALE);
    }
  });
  var D = DrawContext.prototype;
  D.setFillColor = function (c) { this.g.fillStyle = c.css; };
  D.setStrokeColor = function (c) { this.g.strokeStyle = c.css; };
  D.setLineWidth = function (w) { this.g.lineWidth = w; };
  D.fillRect = function (r) { this.g.fillRect(r.x, r.y, r.width, r.height); };
  D.fillEllipse = function (r) { var g = this.g; g.beginPath(); g.ellipse(r.x + r.width / 2, r.y + r.height / 2, r.width / 2, r.height / 2, 0, 0, Math.PI * 2); g.fill(); };
  D.addPath = function (p) { this.path = p.p; };
  D.fillPath = function () { if (this.path) this.g.fill(this.path); };
  D.strokePath = function () { if (this.path) this.g.stroke(this.path); };
  D.setFont = function (f) { this.font = f; };
  D.setTextColor = function (c) { this.textColor = c; };
  D.setTextAlignedLeft = function () { this.align = 'left'; };
  D.setTextAlignedCenter = function () { this.align = 'center'; };
  D.setTextAlignedRight = function () { this.align = 'right'; };
  D.drawTextInRect = function (s, r) {
    var g = this.g, size = this.font.size, lh = size * 1.22;
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.width, r.height); g.clip();
    g.font = this.font.css; g.fillStyle = this.textColor.css; g.textBaseline = 'alphabetic';
    g.direction = /[؀-ۿ]/.test(s) ? 'rtl' : 'ltr'; g.textAlign = this.align;
    var words = String(s).split(' '), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (cur && g.measureText(t).width > r.width) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    var x = this.align === 'left' ? r.x : this.align === 'right' ? r.x + r.width : r.x + r.width / 2;
    lines.forEach(function (ln, i) { g.fillText(ln, x, r.y + size * 1.025 + i * lh); });
    g.restore();
  };
  D.drawText = function (s, pt) { this.drawTextInRect(s, new Rect(pt.x, pt.y, 1000, this.font.size * 1.4)); };
  D.getImage = function () { return { canvas: this.cv, size: this._size }; };

  function Stack() { this.kids = []; }
  Stack.prototype.addText = function (t) { var e = { text: t, rightAlignText: function () {}, centerAlignText: function () {}, leftAlignText: function () {} }; this.kids.push(e); return e; };
  Stack.prototype.addImage = function (img) { var e = { image: img, centerAlignImage: function () {}, rightAlignImage: function () {} }; this.kids.push(e); return e; };
  Stack.prototype.addStack = function () { var s = new Stack(); this.kids.push(s); return s; };
  Stack.prototype.addSpacer = function () {};
  ['layoutHorizontally', 'layoutVertically', 'centerAlignContent', 'topAlignContent', 'bottomAlignContent', 'setPadding'].forEach(function (k) { Stack.prototype[k] = function () {}; });
  function ListWidget() { Stack.call(this); }
  ListWidget.prototype = Object.create(Stack.prototype);
  ListWidget.prototype.presentSmall = ListWidget.prototype.presentMedium = function () { return Promise.resolve(); };

  // يشغّل السكربت ويرجع الويدجت الناتج
  function run(code, opts) {
    var mem = {}, out = {};
    var FileManager = { local: function () { return {
      documentsDirectory: function () { return '/d'; }, joinPath: function (a, b) { return a + '/' + b; },
      fileExists: function (p) { return p in mem; }, createDirectory: function (p) { mem[p] = { t: Date.now() }; },
      modificationDate: function (p) { return new Date(mem[p].t); }, writeString: function (p, s) { mem[p] = { s: s, t: Date.now() }; },
      readString: function (p) { return mem[p].s; } }; } };
    function Request(u) { this.url = u.replace(/^https:\/\/i7amood1997-arch\.github\.io\/Hijri\//, opts.base || '../'); }
    Request.prototype.loadString = function () { var self = this; return fetch(this.url).then(function (r) { self.response = { statusCode: r.status }; return r.text(); }); };
    var Script = { setWidget: function (w) { out.widget = w; }, complete: function () {} };
    var Device = { screenScale: function () { return SCALE; } };
    var config = { widgetFamily: opts.family, runsInWidget: true };
    var AsyncFn = Object.getPrototypeOf(async function () {}).constructor;
    var fn = new AsyncFn('FileManager', 'Request', 'Color', 'Font', 'ListWidget', 'DrawContext', 'Path', 'Point', 'Rect', 'Size', 'Device', 'Script', 'config', 'args', code);
    return fn(FileManager, Request, Color, Font, ListWidget, DrawContext, Path, Point, Rect, Size, Device, Script, config, { widgetParameter: opts.param || null })
      .then(function () { return out.widget; });
  }

  // يرسم الويدجت الناتج داخل عنصر
  function mount(el, w, family) {
    el.innerHTML = '';
    var img = w.backgroundImage || (w.kids.filter(function (k) { return k.image; })[0] || {}).image;
    if (img) { img.canvas.className = 'cv'; el.appendChild(img.canvas); return; }
    var t = w.kids.filter(function (k) { return k.text; }).map(function (k) { return k.text; }).join(' ');
    el.textContent = t;
  }

  root.ScriptableShim = { run: run, mount: mount };
})(window);
