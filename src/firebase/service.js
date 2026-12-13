import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  sendPasswordResetEmail,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import { auth, db, googleProvider } from './config';
import { DEFAULT_CATEGORIES, INITIAL_SETTINGS } from '../data/mockData';
import { getTodayStr } from '../utils/format';

const AVATAR_COLORS = ['#0F766E', '#5B5BD6', '#0284C7', '#DB2777', '#EA580C', '#059669'];

// Prevents onAuthStateChanged race during Email/Password sign-up
let pendingRegistrationName = '';

export function getInitials(name = '') {
  const cleaned = name.trim();
  if (!cleaned) return 'អ្នក';
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2 && /^[A-Za-z]/.test(parts[0])) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return Array.from(cleaned).slice(0, 2).join('').toUpperCase();
}

export function getPairId(uidA, uidB) {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

function generateInviteCode(uid) {
  let hash = 0;
  for (let i = 0; i < uid.length; i += 1) {
    hash = (hash * 31 + uid.charCodeAt(i)) % 9000;
  }
  return `SL-${1000 + Math.abs(hash)}`;
}

function pickColor(uid) {
  let hash = 0;
  for (let i = 0; i < uid.length; i += 1) {
    hash = (hash * 17 + uid.charCodeAt(i)) % AVATAR_COLORS.length;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function translateFirebaseError(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'អ៊ីមែលនេះមានគណនីរួចហើយ សូមចុចផ្ទាំង «ចូលគណនី» វិញ';
    case 'auth/invalid-email':
      return 'ទម្រង់អ៊ីមែលមិនត្រឹមត្រូវទេ';
    case 'auth/weak-password':
      return 'ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៦ តួអក្សរ';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវទេ';
    case 'auth/too-many-requests':
      return 'សាកល្បងច្រើនដងពេក សូមរង់ចាំបន្តិចរួចសាកម្តងទៀត';
    case 'auth/popup-closed-by-user':
      return 'អ្នកបានបិទផ្ទាំងចូលគណនី Google';
    case 'auth/popup-blocked':
      return 'Browser បានរារាំងផ្ទាំង Popup — កំពុងប្តូររបៀបចូលដោយ Redirect...';
    case 'auth/unauthorized-domain':
      return 'Domain នេះមិនទាន់បានបន្ថែមក្នុង Firebase Authorized domains ទេ';
    case 'auth/network-request-failed':
      return 'គ្មានអ៊ីនធឺណិត ឬការតភ្ជាប់មានបញ្ហា សូមពិនិត្យបណ្តាញម្តងទៀត';
    case 'permission-denied':
      return 'មិនទាន់មានសិទ្ធិ Firestore — សូមដាក់ Firestore Security Rules ក្នុង Firebase Console ជាមុនសិន';
    default:
      return err?.message || 'មានបញ្ហាបច្ចេកទេស សូមសាកម្តងទៀត';
  }
}

export async function registerWithEmail(name, email, password) {
  const cleanName = name.trim();
  const cleanEmail = email.trim();
  pendingRegistrationName = cleanName;
  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName });
    }
    await ensureUserProfile(cred.user, cleanName);
    return cred.user;
  } finally {
    pendingRegistrationName = '';
  }
}

export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  await ensureUserProfile(cred.user);
  return cred.user;
}

export async function loginWithGoogle() {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserProfile(cred.user);
    return cred.user;
  } catch (err) {
    if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function resolveGoogleRedirect() {
  try {
    const res = await getRedirectResult(auth);
    if (res?.user) {
      await ensureUserProfile(res.user);
      return res.user;
    }
    return null;
  } catch (err) {
    console.warn('Redirect result error:', err);
    return null;
  }
}

export async function sendResetPassword(email) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logoutUser() {
  await signOut(auth);
}

export async function ensureUserProfile(fbUser, preferredName = '') {
  const userRef = doc(db, 'users', fbUser.uid);
  const snap = await getDoc(userRef);

  const email = fbUser.email || '';
  const emailLower = email.toLowerCase();
  const effectivePreferred = preferredName.trim() || pendingRegistrationName.trim();

  if (snap.exists()) {
    const existing = snap.data();
    const resolvedName = effectivePreferred || existing.name;
    const needsNameUpgrade = Boolean(effectivePreferred && existing.name !== effectivePreferred);

    const dirData = {
      uid: fbUser.uid,
      name: resolvedName,
      email: existing.email || email,
      inviteCode: existing.inviteCode,
      color: existing.color
    };
    const batch = writeBatch(db);
    if (needsNameUpgrade) {
      batch.update(userRef, { name: resolvedName });
    }
    if (emailLower) {
      batch.set(doc(db, 'directory', `email_${emailLower}`), dirData, { merge: true });
    }
    if (existing.inviteCode) {
      batch.set(doc(db, 'directory', `code_${existing.inviteCode.toUpperCase()}`), dirData, {
        merge: true
      });
    }
    await batch.commit();
    return {
      ...existing,
      name: resolvedName,
      initials: getInitials(resolvedName)
    };
  }

  const fallbackName =
    effectivePreferred || fbUser.displayName?.trim() || email.split('@')[0] || 'អ្នកប្រើប្រាស់';
  const inviteCode = generateInviteCode(fbUser.uid);
  const color = pickColor(fbUser.uid);

  const profile = {
    uid: fbUser.uid,
    name: fallbackName,
    email,
    emailLower,
    inviteCode,
    color,
    settings: INITIAL_SETTINGS,
    categories: DEFAULT_CATEGORIES,
    createdAt: serverTimestamp()
  };

  const dirData = {
    uid: fbUser.uid,
    name: fallbackName,
    email,
    inviteCode,
    color
  };

  const batch = writeBatch(db);
  batch.set(userRef, profile);
  if (emailLower) {
    batch.set(doc(db, 'directory', `email_${emailLower}`), dirData);
  }
  batch.set(doc(db, 'directory', `code_${inviteCode.toUpperCase()}`), dirData);
  await batch.commit();

  return {
    ...profile,
    initials: getInitials(fallbackName)
  };
}

export function subscribeUserProfile(uid, onData, onError) {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        onData({
          ...d,
          id: uid,
          uid,
          initials: getInitials(d.name)
        });
      } else {
        onData(null);
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function updateUserDoc(uid, patch, syncDirectoryProfile = null) {
  await updateDoc(doc(db, 'users', uid), patch);
  if (patch.name && auth.currentUser && auth.currentUser.uid === uid) {
    try {
      await updateProfile(auth.currentUser, { displayName: patch.name });
    } catch {
      // ignore non-fatal auth profile sync issue
    }
  }
  if (syncDirectoryProfile) {
    const { name, email, inviteCode, color } = syncDirectoryProfile;
    const dirData = { uid, name, email, inviteCode, color };
    const batch = writeBatch(db);
    if (email) {
      batch.set(doc(db, 'directory', `email_${email.toLowerCase()}`), dirData, { merge: true });
    }
    if (inviteCode) {
      batch.set(doc(db, 'directory', `code_${inviteCode.toUpperCase()}`), dirData, { merge: true });
    }
    await batch.commit();
  }
}

export async function lookupDirectoryByEmail(email) {
  if (!email) return null;
  try {
    const snap = await getDoc(doc(db, 'directory', `email_${email.toLowerCase()}`));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

export function subscribeUserTransactions(ownerUid, onData, onError) {
  const colRef = collection(db, 'users', ownerUid, 'transactions');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        userId: ownerUid
      }));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveUserTransaction(ownerUid, tx, categoryObj) {
  const txRef = doc(db, 'users', ownerUid, 'transactions', tx.id);
  const payload = {
    id: tx.id,
    userId: ownerUid,
    type: tx.type,
    amount: Number(tx.amount),
    currency: tx.currency,
    categoryId: tx.categoryId,
    categorySnapshot: categoryObj
      ? {
          id: categoryObj.id,
          name: categoryObj.name,
          icon: categoryObj.icon,
          color: categoryObj.color
        }
      : null,
    note: tx.note || '',
    date: tx.date,
    updatedAt: serverTimestamp()
  };
  await setDoc(txRef, payload, { merge: true });

  // Mark today as recorded so the 10-min reminder stops automatically!
  const todayStr = getTodayStr();
  if (tx.date === todayStr) {
    try {
      await updateDoc(doc(db, 'users', ownerUid), { lastRecordDate: todayStr });
    } catch {
      // non-fatal
    }
  }
}

export async function markNoSpendDay(ownerUid, dateStr) {
  await updateDoc(doc(db, 'users', ownerUid), { noSpendDate: dateStr });
}

export async function deleteUserTransaction(ownerUid, txId) {
  await deleteDoc(doc(db, 'users', ownerUid, 'transactions', txId));
}

export function subscribePartnerRequests(myUid, onData, onError) {
  const q = query(
    collection(db, 'partnerRequests'),
    where('participants', 'array-contains', myUid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data()
      }));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function sendPartnerRequest(myProfile, rawInput) {
  const cleaned = rawInput.trim();
  if (!cleaned) {
    throw new Error('សូមបញ្ចូល Email ឬ កូដអញ្ជើញរបស់ដៃគូ');
  }

  const lookupKey = cleaned.includes('@')
    ? `email_${cleaned.toLowerCase()}`
    : `code_${cleaned.toUpperCase()}`;

  const dirSnap = await getDoc(doc(db, 'directory', lookupKey));
  if (!dirSnap.exists()) {
    throw new Error(
      'រកមិនឃើញគណនីដៃគូនេះទេ — សូមពិនិត្យ Email ឬកូដអញ្ជើញម្តងទៀត ហើយប្រាកដថាដៃគូបានចុះឈ្មោះ (Register) រួចហើយ'
    );
  }

  const target = dirSnap.data();
  if (target.uid === myProfile.uid) {
    throw new Error('មិនអាចផ្ញើសំណើភ្ជាប់ទៅកាន់គណនីខ្លួនឯងបានទេ');
  }

  const pairDocId = getPairId(myProfile.uid, target.uid);
  const reqRef = doc(db, 'partnerRequests', pairDocId);
  const existingSnap = await getDoc(reqRef);

  const participants = [myProfile.uid, target.uid].sort();
  const payload = {
    fromUid: myProfile.uid,
    fromName: myProfile.name,
    fromEmail: myProfile.email,
    fromColor: myProfile.color || '#0F766E',
    toUid: target.uid,
    toName: target.name,
    toEmail: target.email,
    toColor: target.color || '#5B5BD6',
    participants,
    status: 'pending',
    linkedAt: null,
    updatedAt: serverTimestamp()
  };

  if (existingSnap.exists()) {
    const prev = existingSnap.data();
    if (prev.status === 'accepted') {
      throw new Error('អ្នកទាំងពីរបានភ្ជាប់គណនីរួមគ្នារួចហើយ');
    }
    if (prev.status === 'pending') {
      throw new Error('មានសំណើភ្ជាប់គណនីកំពុងរង់ចាំការយល់ព្រមរួចហើយ');
    }
    await updateDoc(reqRef, payload);
  } else {
    await setDoc(reqRef, {
      ...payload,
      createdAt: serverTimestamp()
    });
  }

  return target;
}

export async function acceptPartnerRequest(pairDocId) {
  await updateDoc(doc(db, 'partnerRequests', pairDocId), {
    status: 'accepted',
    linkedAt: getTodayStr(),
    updatedAt: serverTimestamp()
  });
}

export async function updatePartnerRequestStatus(pairDocId, nextStatus) {
  await updateDoc(doc(db, 'partnerRequests', pairDocId), {
    status: nextStatus,
    updatedAt: serverTimestamp()
  });
}

export async function updateSharedBudget(pairDocId, sharedBudgetUSD, updatedByName, updatedAtMs = Date.now()) {
  await updateDoc(doc(db, 'partnerRequests', pairDocId), {
    sharedBudgetUSD: Number(sharedBudgetUSD),
    sharedBudgetUpdatedBy: updatedByName || '',
    sharedBudgetUpdatedAt: updatedAtMs,
    updatedAt: serverTimestamp()
  });
}
