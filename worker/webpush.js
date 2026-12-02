/**
 * Web Push بدون مكتبات، بـ WebCrypto فقط (يعمل في Cloudflare Workers):
 *  - VAPID (RFC 8292): مفتاح الخادم يوقّع رمزاً قصيراً حتى تعرف خدمة التنبيهات المرسل.
 *  - تشفير الرسالة (RFC 8291، aes128gcm / RFC 8188): لا يقرأها إلا الجهاز المشترك.
 * منقول من مشروع Torrent-streaming (lib/server/webpush.ts) مع خيارات TTL والأولوية.
 */

const enc = new TextEncoder();

export const b64u = (b) => {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const unb64u = (s) => {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '==='.slice((t.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

/** زوج مفاتيح VAPID جديد (يُنشأ مرة ويُحفظ). */
export async function makeVapid(subject) {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  return { publicKey: b64u(pub), privateJwk: await crypto.subtle.exportKey('jwk', kp.privateKey), subject };
}

/** ترويسة Authorization لخدمة التنبيهات (RFC 8292). */
export async function vapidAuth(endpoint, v, now = Date.now()) {
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: v.subject })));
  const key = await crypto.subtle.importKey('jwk', v.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${header}.${claims}`)));
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${v.publicKey}`;
}

/** تشفير رسالة لاشتراك واحد (RFC 8291). */
export async function encryptPush(payload, sub) {
  const uaPublic = unb64u(sub.keys.p256dh);
  const authSecret = unb64u(sub.keys.auth);
  const asKeys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', asKeys.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asKeys.privateKey, 256));
  const ikm = await hkdf(authSecret, ecdh, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(payload, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // حجم السجل 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, ct);
}

/** إرسال تنبيه واحد. 'gone' يعني أن الاشتراك انتهى (يُنسى). */
export async function sendPush(sub, message, v, opts = {}, f = fetch) {
  try {
    const body = await encryptPush(enc.encode(JSON.stringify(message)), sub);
    const res = await f(sub.endpoint, {
      method: 'POST',
      headers: {
        TTL: String(opts.ttl || 3600), Urgency: opts.urgency || 'normal', 'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream', Authorization: await vapidAuth(sub.endpoint, v)
      },
      body
    });
    if (res.status === 404 || res.status === 410) return 'gone';
    return res.ok ? 'sent' : 'failed';
  } catch (e) {
    return 'failed';
  }
}
