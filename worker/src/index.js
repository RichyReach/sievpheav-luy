import { buildWebPushRequest } from './webpush.js';

const ALLOWED_ORIGINS = new Set([
  'https://richyreach.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : 'https://richyreach.github.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin'
  };
}

function base64UrlEncode(input) {
  const bytes =
    typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem) {
  const cleaned = pem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getGoogleAccessToken(clientEmail, privateKeyPem) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600
    })
  );

  const signingInput = `${header}.${claim}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(privateKeyPem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput)
  );
  const jwt = `${signingInput}.${base64UrlEncode(sig)}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    })
  });

  if (!res.ok) {
    throw new Error(`Google OAuth failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token;
}

function fromFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(fromFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function parseTimeMinutes(hhmm, fallbackMins) {
  if (typeof hhmm !== 'string' || !/^\d{1,2}:\d{2}$/.test(hhmm)) return fallbackMins;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function getLocalClock(nowMs, tzOffsetMinutes = 420) {
  const shifted = new Date(nowMs + tzOffsetMinutes * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const mins = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
  return { todayStr: `${y}-${m}-${d}`, currentMinutes: mins };
}

function isWithinWindow(currentMins, startMins, stopMins) {
  if (startMins <= stopMins) {
    return currentMins >= startMins && currentMins <= stopMins;
  }
  // Overnight wrap (e.g. 21:00 to 01:00)
  return currentMins >= startMins || currentMins <= stopMins;
}

async function sendWebPush(subscription, payloadObj, env) {
  const vapid = {
    subject: env.VAPID_SUBJECT || 'mailto:admin@sievpheav-luy.app',
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY
  };

  const req = await buildWebPushRequest(payloadObj, subscription, vapid, 900);
  const res = await fetch(req.endpoint, {
    method: req.method,
    headers: req.headers,
    body: req.body
  });
  return res;
}

async function runDailyReminderSweep(env) {
  const token = await getGoogleAccessToken(env.FIREBASE_CLIENT_EMAIL, env.FIREBASE_PRIVATE_KEY);
  const projectId = env.FIREBASE_PROJECT_ID || 'sievpheav-luy';
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;

  const listRes = await fetch(`${baseUrl}/users?pageSize=200`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!listRes.ok) {
    throw new Error(`Firestore list users failed (${listRes.status}): ${await listRes.text()}`);
  }

  const listJson = await listRes.json();
  const docs = listJson.documents || [];
  const nowMs = Date.now();
  const summary = { checked: docs.length, sent: 0, skipped: 0, pruned: 0 };

  for (const docItem of docs) {
    const uid = docItem.name.split('/').pop();
    const user = fromFirestoreValue({ mapValue: { fields: docItem.fields || {} } }) || {};
    const rem = user.reminder;

    if (!rem || !rem.enabled || !Array.isArray(rem.pushSubscriptions) || rem.pushSubscriptions.length === 0) {
      summary.skipped += 1;
      continue;
    }

    const tzOffset = typeof rem.timezoneOffset === 'number' ? rem.timezoneOffset : 420;
    const { todayStr, currentMinutes } = getLocalClock(nowMs, tzOffset);

    // Already recorded a transaction OR marked no-spend today -> stay silent!
    if (user.lastRecordDate === todayStr || user.noSpendDate === todayStr) {
      summary.skipped += 1;
      continue;
    }

    const startMins = parseTimeMinutes(rem.startTime, 20 * 60);
    const stopMins = parseTimeMinutes(rem.stopTime, 23 * 60);
    if (!isWithinWindow(currentMinutes, startMins, stopMins)) {
      summary.skipped += 1;
      continue;
    }

    const intervalMins = Math.max(5, Number(rem.intervalMinutes) || 10);
    const lastNotifiedAt = Number(rem.lastNotifiedAt) || 0;
    // 30-second buffer so 5-minute cron ticks never miss a 10/15/30-min cadence
    if (nowMs - lastNotifiedAt < intervalMins * 60 * 1000 - 30000) {
      summary.skipped += 1;
      continue;
    }

    const payload = {
      title: '⏰ សៀវភៅលុយ — រំលឹកកត់ចំណូលចំណាយ',
      body: `${user.name || 'អ្នក'}! ថ្ងៃនេះមិនទាន់បានកត់ចំណូល-ចំណាយទេ — ចុចទីនេះកត់ឥឡូវ ឬចុច «ថ្ងៃនេះអត់បានចាយ»។`,
      url: env.APP_URL || 'https://richyreach.github.io/sievpheav-luy/',
      tag: `daily-reminder-${todayStr}`
    };

    const validSubs = [];
    let anySent = false;

    for (const sub of rem.pushSubscriptions) {
      if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) continue;
      try {
        const pushRes = await sendWebPush(sub, payload, env);
        if (pushRes.ok || pushRes.status === 201) {
          anySent = true;
          validSubs.push(sub);
        } else if (pushRes.status === 404 || pushRes.status === 410) {
          summary.pruned += 1;
        } else {
          // Temporary push error: keep subscription for next retry
          validSubs.push(sub);
        }
      } catch {
        validSubs.push(sub);
      }
    }

    if (anySent || validSubs.length !== rem.pushSubscriptions.length) {
      if (anySent) summary.sent += 1;
      const updatedReminder = {
        ...rem,
        lastNotifiedAt: anySent ? nowMs : lastNotifiedAt,
        pushSubscriptions: validSubs
      };
      await fetch(
        `${baseUrl}/users/${encodeURIComponent(uid)}?updateMask.fieldPaths=reminder`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            fields: {
              reminder: toFirestoreValue(updatedReminder)
            }
          })
        }
      );
    }
  }

  return summary;
}

async function verifyFirebaseIdToken(idToken, webApiKey) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken })
    }
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data.users?.[0] || null;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true, service: 'sievpheav-luy-push' }), {
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }

    if (url.pathname === '/test-push' && request.method === 'POST') {
      try {
        const authHeader = request.headers.get('Authorization') || '';
        const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
        if (!idToken) {
          return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            headers: { ...headers, 'Content-Type': 'application/json' }
          });
        }

        const fbUser = await verifyFirebaseIdToken(idToken, env.FIREBASE_WEB_API_KEY);
        if (!fbUser) {
          return new Response(JSON.stringify({ error: 'Invalid Firebase token' }), {
            status: 401,
            headers: { ...headers, 'Content-Type': 'application/json' }
          });
        }

        const body = await request.json();
        const subscription = body?.subscription;
        if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
          return new Response(JSON.stringify({ error: 'Missing push subscription' }), {
            status: 400,
            headers: { ...headers, 'Content-Type': 'application/json' }
          });
        }

        const delayMs = Math.min(5000, Math.max(0, Number(body?.delayMs) || 0));
        if (delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }

        const pushRes = await sendWebPush(
          subscription,
          {
            title: '🔔 សាកល្បងការជូនដំណឹងជោគជ័យ!',
            body: 'សៀវភៅលុយអាចផ្ញើ Notification ដាស់តឿនលើអេក្រង់ Lock Screen បាន ១០០% ហើយ!',
            url: env.APP_URL || 'https://richyreach.github.io/sievpheav-luy/',
            tag: `test-push-${Date.now()}`
          },
          env
        );

        const pushText = await pushRes.text().catch(() => '');
        return new Response(
          JSON.stringify({
            ok: pushRes.ok || pushRes.status === 201,
            status: pushRes.status,
            detail: pushText.slice(0, 200)
          }),
          {
            status: pushRes.ok || pushRes.status === 201 ? 200 : 502,
            headers: { ...headers, 'Content-Type': 'application/json' }
          }
        );
      } catch (err) {
        return new Response(JSON.stringify({ error: err?.message || 'Push failed' }), {
          status: 500,
          headers: { ...headers, 'Content-Type': 'application/json' }
        });
      }
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { ...headers, 'Content-Type': 'application/json' }
    });
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      runDailyReminderSweep(env)
        .then((res) => console.log('Daily reminder sweep:', JSON.stringify(res)))
        .catch((err) => console.error('Daily reminder sweep error:', err))
    );
  }
};
