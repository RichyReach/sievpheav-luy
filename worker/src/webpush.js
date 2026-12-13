// Pure Web Crypto RFC 8291 (aes128gcm) + RFC 8292 (VAPID) Web Push implementation
// 100% compatible with Apple iOS Safari Push (web.push.apple.com), FCM, and Firefox

function b64UrlEncode(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < arr.length; i += 1) {
    bin += String.fromCharCode(arr[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64UrlDecode(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function concatBytes(...parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

async function hmacSha256(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, dataBytes);
  return new Uint8Array(sig);
}

async function hkdfExpand(prk, info, length) {
  // RFC 5869 single-block expansion (valid for length <= 32)
  const block = await hmacSha256(prk, concatBytes(info, new Uint8Array([0x01])));
  return block.subarray(0, length);
}

export async function createVapidJwt(endpoint, vapid) {
  const aud = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const headerB64 = b64UrlEncode(new TextEncoder().encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payloadB64 = b64UrlEncode(
    new TextEncoder().encode(JSON.stringify({ aud, exp, sub: vapid.subject }))
  );
  const signingInput = `${headerB64}.${payloadB64}`;

  const rawPub = b64UrlDecode(vapid.publicKey);
  if (rawPub.length !== 65 || rawPub[0] !== 0x04) {
    throw new Error('Invalid VAPID public key (expected 65-byte uncompressed P-256 point)');
  }

  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: b64UrlEncode(rawPub.subarray(1, 33)),
    y: b64UrlEncode(rawPub.subarray(33, 65)),
    d: vapid.privateKey
  };

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    new TextEncoder().encode(signingInput)
  );

  return `${signingInput}.${b64UrlEncode(new Uint8Array(sig))}`;
}

export async function encryptAes128GcmPayload(plaintextBytes, subscription) {
  const uaPublic = b64UrlDecode(subscription.keys.p256dh);
  const authSecret = b64UrlDecode(subscription.keys.auth);

  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('Invalid subscription p256dh public key');
  }
  if (authSecret.length !== 16) {
    throw new Error('Invalid subscription auth secret');
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const asKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', asKeyPair.publicKey));

  const uaCryptoKey = await crypto.subtle.importKey(
    'raw',
    uaPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaCryptoKey },
      asKeyPair.privateKey,
      256
    )
  );

  // RFC 8291 Section 3.3 Key Derivation
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const keyInfo = concatBytes(
    new TextEncoder().encode('WebPush: info\0'),
    uaPublic,
    asPublic
  );
  const ikm = await hkdfExpand(prkKey, keyInfo, 32);

  // RFC 8291 Section 3.4 Content Encryption Key & Nonce
  const prk = await hmacSha256(salt, ikm);
  const cek = await hkdfExpand(prk, new TextEncoder().encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdfExpand(prk, new TextEncoder().encode('Content-Encoding: nonce\0'), 12);

  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const paddedPlaintext = concatBytes(plaintextBytes, new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aesKey, paddedPlaintext)
  );

  // RFC 8188 aes128gcm header: salt (16) || rs (4, BE=4096) || idlen (1, =65) || asPublic (65)
  const rsBytes = new Uint8Array([0x00, 0x00, 0x10, 0x00]);
  const idLenByte = new Uint8Array([asPublic.length]);
  return concatBytes(salt, rsBytes, idLenByte, asPublic, ciphertext);
}

export async function buildWebPushRequest(payloadObj, subscription, vapid, ttl = 900) {
  const plaintext = new TextEncoder().encode(
    typeof payloadObj === 'string' ? payloadObj : JSON.stringify(payloadObj)
  );
  const body = await encryptAes128GcmPayload(plaintext, subscription);
  const jwt = await createVapidJwt(subscription.endpoint, vapid);

  return {
    endpoint: subscription.endpoint,
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttl),
      Urgency: 'high'
    },
    body
  };
}
