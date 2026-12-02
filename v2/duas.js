/* فهرس الأدعية والزيارات.
 * src: ملف JSON (مصفوفة أسطر) داخل v2/. إذا كان null فالنص لم يُضف بعد.
 * لا يُضاف نص إلا من مصدر موثوق، ويُذكر المصدر في source.
 * suggest(c): متى يُقترح في شاشة «اليوم». c = { wd (0 الأحد … 6 السبت), m, d (اليوم الهجري) }
 */
(function (root) {
  'use strict';
  const LIST = [
    { id: 'nudba', kind: 'dua', title: 'دعاء الندبة', when: 'يوم الجمعة، والأعياد الأربعة',
      src: 'nudba.json', source: 'duas.org',
      suggest: function (c) { return c.wd === 5 || (c.m === 10 && c.d === 1) || (c.m === 12 && (c.d === 10 || c.d === 18)); } },
    { id: 'kumayl', kind: 'dua', title: 'دعاء كميل', when: 'ليلة الجمعة (مساء الخميس)، وليلة النصف من شعبان',
      src: null, suggest: function (c) { return c.wd === 4 || (c.m === 8 && c.d === 14); } },
    { id: 'iftitah', kind: 'dua', title: 'دعاء الافتتاح', when: 'كل ليلة من ليالي شهر رمضان',
      src: null, suggest: function (c) { return c.m === 9; } },
    { id: 'arafa', kind: 'dua', title: 'دعاء الإمام الحسين (ع) يوم عرفة', when: 'يوم عرفة (9 ذو الحجة)',
      src: null, suggest: function (c) { return c.m === 12 && c.d === 9; } },
    { id: 'ahd', kind: 'dua', title: 'دعاء العهد', when: 'بعد صلاة الصبح', src: null },
    { id: 'tawassul', kind: 'dua', title: 'دعاء التوسل', when: 'في كل وقت', src: null },
    { id: 'faraj', kind: 'dua', title: 'دعاء الفرج', when: 'في كل وقت', src: null },
    { id: 'ashura', kind: 'ziyara', title: 'زيارة عاشوراء', when: 'يوم عاشوراء، وتُقرأ في كل يوم',
      src: null, suggest: function (c) { return c.m === 1 && c.d <= 10; } },
    { id: 'arbaeen', kind: 'ziyara', title: 'زيارة الأربعين', when: 'يوم الأربعين (20 صفر)',
      src: null, suggest: function (c) { return c.m === 2 && c.d === 20; } },
    { id: 'aminallah', kind: 'ziyara', title: 'زيارة أمين الله', when: 'في زيارة أمير المؤمنين (ع)، ويوم الغدير',
      src: null, suggest: function (c) { return c.m === 12 && c.d === 18; } },
    { id: 'warith', kind: 'ziyara', title: 'زيارة وارث', when: 'في زيارة الإمام الحسين (ع)', src: null },
    { id: 'jamia', kind: 'ziyara', title: 'الزيارة الجامعة الكبيرة', when: 'في زيارة كل الأئمة (ع)', src: null }
  ];
  root.DUAS = LIST;
  if (typeof module !== 'undefined' && module.exports) module.exports = LIST;
})(typeof window !== 'undefined' ? window : globalThis);
