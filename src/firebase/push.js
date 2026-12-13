export const VAPID_PUBLIC_KEY =
  'BA1u0wcD3P_9Lk0sDoi1AG3flEgUmvN4zpES2axyHsOcNcoeyeTF3X0amdmNUaWzVS_Oo4Bv8wJ49c31Q3PY2vc';

export const PUSH_WORKER_URL = 'https://sievpheav-luy-push.sievpheav-luy-push-worker.workers.dev';

export function isIOSDevice() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isStandalonePWA() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function isPushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function detectDeviceLabel() {
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac/i.test(ua)) return 'Mac';
  return 'Web Device';
}

export async function subscribeCurrentDevicePush() {
  if (isIOSDevice() && !isStandalonePWA()) {
    throw new Error(
      'លើ iPhone សូមបើក App ពីរូប Icon «សៀវភៅលុយ» លើអេក្រង់ Home Screen ទើបអាចបើក Lock-Screen Notification បាន!'
    );
  }
  if (!isPushSupported()) {
    throw new Error('Browser ឬឧបករណ៍នេះមិនគាំទ្រ Web Push Notification ទេ');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(
      'អ្នកបានបដិសេធសិទ្ធិ Notification — សូមចូល iPhone Settings → Notifications → សៀវភៅលុយ ដើម្បីបើក Allow'
    );
  }

  let reg = await navigator.serviceWorker.getRegistration('./sw.js');
  if (!reg) {
    reg = await navigator.serviceWorker.register('./sw.js');
  }
  await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
  }

  const json = sub.toJSON();
  return {
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys?.p256dh || '',
      auth: json.keys?.auth || ''
    },
    deviceLabel: detectDeviceLabel(),
    updatedAt: Date.now()
  };
}

export async function getCurrentDevicePushSubscription() {
  if (!isPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration('./sw.js');
    if (!reg) return null;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return null;
    const json = sub.toJSON();
    return {
      endpoint: json.endpoint,
      keys: {
        p256dh: json.keys?.p256dh || '',
        auth: json.keys?.auth || ''
      }
    };
  } catch {
    return null;
  }
}

export async function unsubscribeCurrentDevicePush() {
  if (!isPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration('./sw.js');
    if (!reg) return null;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return null;
    const endpoint = sub.endpoint;
    await sub.unsubscribe();
    return endpoint;
  } catch {
    return null;
  }
}

export async function sendTestPushToDevice(idToken, subscription, delayMs = 4000) {
  if (!PUSH_WORKER_URL) {
    throw new Error('មិនទាន់បានភ្ជាប់ Push Worker Server ទេ');
  }
  const res = await fetch(`${PUSH_WORKER_URL}/test-push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`
    },
    body: JSON.stringify({ subscription, delayMs })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Push server returned ${res.status}`);
  }
  return data;
}
