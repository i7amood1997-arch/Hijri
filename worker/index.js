/**
 * خادم تنبيهات تقويم الهادي (Cloudflare Worker).
 *
 * التطبيق يحسب مواعيد الأذان والمناسبات على الجهاز، ويرسلها هنا مع اشتراك Web Push.
 * لكل جهاز «Notifier» (Durable Object) يحفظ مواعيده ويضبط منبّهاً (alarm) على أقرب موعد،
 * فيُرسَل التنبيه في وقته بالثانية، ثم يُضبط المنبّه للموعد الذي بعده.
 *
 *   GET  /api/vapid        المفتاح العام للاشتراك
 *   POST /api/schedule     { sub, jobs: [{ at, title, body, tag, ttl, urgency, url }] }
 *   POST /api/test         { sub }   تنبيه تجريبي فوري
 *   POST /api/unsubscribe  { sub }
 */
import { makeVapid, sendPush } from './webpush.js';

const MAX_JOBS = 800;
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...h } });

function cors(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!origin || !(allowed.includes('*') || allowed.includes(origin))) return null;
  return {
    'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400', Vary: 'Origin'
  };
}

async function getVapid(env) {
  const stub = env.KEYS.get(env.KEYS.idFromName('vapid'));
  return (await stub.fetch('https://do/vapid')).json();
}

function validSub(s, env) {
  if (!s || typeof s.endpoint !== 'string' || !s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') return false;
  if (s.endpoint.length > 1000) return false;
  if (/^https:\/\//.test(s.endpoint)) return true;
  return env.ALLOW_HTTP_ENDPOINTS === '1' && /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(s.endpoint);   // للاختبار المحلي فقط
}

export default {
  async fetch(req, env) {
    const c = cors(req, env) || {};
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/') return json({ ok: true, name: 'hadi-notify' }, 200, c);
      if (url.pathname === '/api/vapid') return json({ publicKey: (await getVapid(env)).publicKey }, 200, c);
      if (req.method === 'POST' && ['/api/schedule', '/api/test', '/api/unsubscribe'].includes(url.pathname)) {
        if (!c['Access-Control-Allow-Origin']) return json({ error: 'origin not allowed' }, 403);
        const body = await req.json();
        if (!validSub(body.sub, env)) return json({ error: 'bad subscription' }, 400, c);
        const stub = env.NOTIFIER.get(env.NOTIFIER.idFromName(body.sub.endpoint));
        const r = await stub.fetch('https://do' + url.pathname, { method: 'POST', body: JSON.stringify(body) });
        return new Response(r.body, { status: r.status, headers: { ...c, 'content-type': 'application/json; charset=utf-8' } });
      }
      return json({ error: 'not found' }, 404, c);
    } catch (e) {
      return json({ error: String((e && e.message) || e) }, 500, c);
    }
  }
};

/** مفاتيح VAPID: تُنشأ مرة واحدة وتبقى. */
export class Keys {
  constructor(state, env) { this.state = state; this.env = env; }
  async fetch() {
    let v = await this.state.storage.get('vapid');
    if (!v) {
      v = await makeVapid(this.env.VAPID_SUBJECT || 'https://i7amood1997-arch.github.io/Hijri/');
      await this.state.storage.put('vapid', v);
    }
    return json(v);
  }
}

/** جهاز واحد: اشتراكه ومواعيده ومنبّهه. */
export class Notifier {
  constructor(state, env) { this.s = state.storage; this.env = env; }

  async fetch(req) {
    const path = new URL(req.url).pathname;
    const body = await req.json();
    if (path === '/api/unsubscribe') { await this.s.deleteAlarm(); await this.s.deleteAll(); return json({ ok: true }); }
    await this.s.put('sub', body.sub);
    if (path === '/api/test') {
      const r = await sendPush(body.sub, { title: 'تقويم الهادي', body: 'التنبيهات تعمل', tag: 'test' }, await getVapid(this.env), { ttl: 300, urgency: 'high' });
      return json({ result: r });
    }
    const now = Date.now();
    const jobs = (Array.isArray(body.jobs) ? body.jobs : [])
      .filter((j) => j && typeof j.at === 'number' && j.at > now - 60000 && j.at < now + 400 * 864e5)
      .slice(0, MAX_JOBS)
      .map((j) => ({
        at: Math.round(j.at), title: String(j.title || '').slice(0, 120), body: String(j.body || '').slice(0, 300),
        tag: String(j.tag || '').slice(0, 64), url: String(j.url || '').slice(0, 300),
        ttl: Math.max(60, Math.min(86400, Number(j.ttl) || 3600)), urgency: j.urgency === 'high' ? 'high' : 'normal'
      }))
      .sort((a, b) => a.at - b.at);
    await this.s.put('jobs', jobs);
    if (jobs.length) await this.s.setAlarm(jobs[0].at); else await this.s.deleteAlarm();
    return json({ ok: true, count: jobs.length, next: jobs.length ? jobs[0].at : null, until: jobs.length ? jobs[jobs.length - 1].at : null });
  }

  async alarm() {
    const now = Date.now();
    const sub = await this.s.get('sub');
    let jobs = (await this.s.get('jobs')) || [];
    if (!sub) { await this.s.deleteAll(); return; }
    const due = jobs.filter((j) => j.at <= now + 1500);
    jobs = jobs.filter((j) => j.at > now + 1500);
    await this.s.put('jobs', jobs);
    if (jobs.length) await this.s.setAlarm(jobs[0].at);
    if (!due.length) return;
    const v = await getVapid(this.env);
    for (const j of due) {
      if (now - j.at > j.ttl * 1000) continue;            // فات وقته بكثير: لا يُرسل
      const r = await sendPush(sub, { title: j.title, body: j.body, tag: j.tag, url: j.url }, v, { ttl: j.ttl, urgency: j.urgency });
      if (r === 'gone') { await this.s.deleteAlarm(); await this.s.deleteAll(); return; }
    }
  }
}
