import React, { useState, useEffect, useMemo } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Home,
  BarChart3,
  HeartHandshake,
  Settings,
  Plus,
  Wallet,
  LogOut,
  Check,
  X,
  AlertTriangle
} from 'lucide-react';
import { auth } from './firebase/config';
import {
  ensureUserProfile,
  resolveGoogleRedirect,
  subscribeUserProfile,
  subscribeUserTransactions,
  subscribePartnerRequests,
  saveUserTransaction,
  deleteUserTransaction,
  markNoSpendDay,
  updateUserDoc,
  sendPartnerRequest,
  acceptPartnerRequest,
  updatePartnerRequestStatus,
  updateSharedBudget,
  logoutUser,
  getInitials,
  translateFirebaseError,
  lookupDirectoryByEmail
} from './firebase/service';
import {
  subscribeCurrentDevicePush,
  unsubscribeCurrentDevicePush,
  getCurrentDevicePushSubscription,
  sendTestPushToDevice
} from './firebase/push';
import { DEFAULT_CATEGORIES, INITIAL_SETTINGS, INITIAL_REMINDER } from './data/mockData';
import { exportTransactionsCSV, getTodayStr } from './utils/format';
import { AuthScreen } from './components/AuthScreen';
import { HomeView } from './components/HomeView';
import { SummaryView } from './components/SummaryView';
import { PartnerView } from './components/PartnerView';
import { SettingsView } from './components/SettingsView';
import { TransactionModal } from './components/TransactionModal';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState(null);
  const [myProfile, setMyProfile] = useState(null);
  const [partnerProfile, setPartnerProfile] = useState(null);

  const [myTransactions, setMyTransactions] = useState([]);
  const [partnerTransactions, setPartnerTransactions] = useState([]);
  const [partnerRequests, setPartnerRequests] = useState([]);
  const [directoryProfiles, setDirectoryProfiles] = useState({});
  const [dbError, setDbError] = useState('');

  const [activeTab, setActiveTab] = useState('home');
  const [scope, setScope] = useState('personal');
  const [monthKey, setMonthKey] = useState(getTodayStr().slice(0, 7));

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  // Resolve Google redirect login on mobile if applicable
  useEffect(() => {
    resolveGoogleRedirect();
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (!user) {
        setMyProfile(null);
        setPartnerProfile(null);
        setMyTransactions([]);
        setPartnerTransactions([]);
        setPartnerRequests([]);
        setDbError('');
        setScope('personal');
        setActiveTab('home');
      }
    });
    return () => unsub();
  }, []);

  // Bootstrap & subscribe to active user's profile, transactions, and partner requests
  useEffect(() => {
    if (!fbUser) return;
    let unsubProfile = null;
    let unsubTx = null;
    let unsubReqs = null;
    let active = true;

    const handleDbError = (err) => {
      setDbError(translateFirebaseError(err));
    };

    ensureUserProfile(fbUser)
      .then((initialProfile) => {
        if (!active) return;
        setDbError('');
        setMyProfile({ ...initialProfile, id: fbUser.uid, uid: fbUser.uid });

        unsubProfile = subscribeUserProfile(
          fbUser.uid,
          (prof) => {
            if (prof) setMyProfile(prof);
          },
          handleDbError
        );

        unsubTx = subscribeUserTransactions(fbUser.uid, setMyTransactions, handleDbError);
        unsubReqs = subscribePartnerRequests(fbUser.uid, setPartnerRequests, handleDbError);
      })
      .catch(handleDbError);

    return () => {
      active = false;
      if (unsubProfile) unsubProfile();
      if (unsubTx) unsubTx();
      if (unsubReqs) unsubReqs();
    };
  }, [fbUser]);

  // Keep live directory names synced for all pending/linked partner requests
  useEffect(() => {
    if (!fbUser || partnerRequests.length === 0) return;
    let cancelled = false;

    const emailsToFetch = new Set();
    for (const r of partnerRequests) {
      if (r.fromUid !== fbUser.uid && r.fromEmail) emailsToFetch.add(r.fromEmail);
      if (r.toUid !== fbUser.uid && r.toEmail) emailsToFetch.add(r.toEmail);
    }

    Promise.all(
      Array.from(emailsToFetch).map(async (em) => {
        const entry = await lookupDirectoryByEmail(em);
        return entry ? [entry.uid, entry] : null;
      })
    ).then((results) => {
      if (cancelled) return;
      const nextMap = {};
      for (const item of results) {
        if (item) nextMap[item[0]] = item[1];
      }
      if (Object.keys(nextMap).length > 0) {
        setDirectoryProfiles((prev) => ({ ...prev, ...nextMap }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [partnerRequests, fbUser]);

  // Enrich partner requests with live latest display names from directory/profile
  const enrichedPartnerRequests = useMemo(() => {
    return partnerRequests.map((r) => {
      const liveFrom =
        r.fromUid === partnerProfile?.uid
          ? partnerProfile
          : directoryProfiles[r.fromUid] || null;
      const liveTo =
        r.toUid === partnerProfile?.uid
          ? partnerProfile
          : directoryProfiles[r.toUid] || null;

      return {
        ...r,
        fromName: liveFrom?.name || r.fromName,
        fromColor: liveFrom?.color || r.fromColor,
        toName: liveTo?.name || r.toName,
        toColor: liveTo?.color || r.toColor
      };
    });
  }, [partnerRequests, directoryProfiles, partnerProfile]);

  // Derive partner relationship from realtime partnerRequests
  const acceptedLink = useMemo(
    () => enrichedPartnerRequests.find((r) => r.status === 'accepted') || null,
    [enrichedPartnerRequests]
  );

  const incomingRequests = useMemo(
    () =>
      fbUser
        ? enrichedPartnerRequests.filter((r) => r.status === 'pending' && r.toUid === fbUser.uid)
        : [],
    [enrichedPartnerRequests, fbUser]
  );

  const outgoingRequests = useMemo(
    () =>
      fbUser
        ? enrichedPartnerRequests.filter((r) => r.status === 'pending' && r.fromUid === fbUser.uid)
        : [],
    [enrichedPartnerRequests, fbUser]
  );

  const partnerUid = useMemo(() => {
    if (!acceptedLink || !fbUser) return null;
    return acceptedLink.fromUid === fbUser.uid ? acceptedLink.toUid : acceptedLink.fromUid;
  }, [acceptedLink, fbUser]);

  // Subscribe realtime to linked partner's profile & transactions with retry on optimistic-accept race
  useEffect(() => {
    if (!partnerUid) {
      setPartnerProfile(null);
      setPartnerTransactions([]);
      return;
    }

    let cancelled = false;
    let unsubP = null;
    let unsubPTx = null;
    let retryTimerP = null;
    let retryTimerTx = null;

    const startProfileSub = (attempt = 0) => {
      if (cancelled) return;
      unsubP = subscribeUserProfile(partnerUid, setPartnerProfile, (err) => {
        if (err?.code === 'permission-denied' && attempt < 4 && !cancelled) {
          retryTimerP = setTimeout(() => startProfileSub(attempt + 1), 900 * (attempt + 1));
        }
      });
    };

    const startTxSub = (attempt = 0) => {
      if (cancelled) return;
      unsubPTx = subscribeUserTransactions(partnerUid, setPartnerTransactions, (err) => {
        if (err?.code === 'permission-denied' && attempt < 4 && !cancelled) {
          retryTimerTx = setTimeout(() => startTxSub(attempt + 1), 900 * (attempt + 1));
        }
      });
    };

    startProfileSub(0);
    startTxSub(0);

    return () => {
      cancelled = true;
      if (retryTimerP) clearTimeout(retryTimerP);
      if (retryTimerTx) clearTimeout(retryTimerTx);
      if (unsubP) unsubP();
      if (unsubPTx) unsubPTx();
    };
  }, [partnerUid]);

  // Fallback partner object from live directory / acceptedLink metadata while profile loads
  const resolvedPartner = useMemo(() => {
    if (!acceptedLink || !fbUser) return null;
    if (partnerProfile) return partnerProfile;
    const liveDir = directoryProfiles[partnerUid];
    const isSender = acceptedLink.fromUid === fbUser.uid;
    const name = liveDir?.name || (isSender ? acceptedLink.toName : acceptedLink.fromName);
    const email = liveDir?.email || (isSender ? acceptedLink.toEmail : acceptedLink.fromEmail);
    const color = liveDir?.color || (isSender ? acceptedLink.toColor : acceptedLink.fromColor);
    return {
      id: partnerUid,
      uid: partnerUid,
      name: name || 'ដៃគូ',
      email: email || '',
      color: color || '#5B5BD6',
      initials: getInitials(name || 'ដៃគូ')
    };
  }, [acceptedLink, fbUser, partnerProfile, partnerUid, directoryProfiles]);

  const activeUser = useMemo(() => {
    if (myProfile) return myProfile;
    if (!fbUser) return null;
    const name = fbUser.displayName || fbUser.email?.split('@')[0] || 'អ្នកប្រើប្រាស់';
    return {
      id: fbUser.uid,
      uid: fbUser.uid,
      name,
      email: fbUser.email || '',
      color: '#0F766E',
      initials: getInitials(name),
      inviteCode: '---'
    };
  }, [myProfile, fbUser]);

  const settings = useMemo(
    () => ({ ...INITIAL_SETTINGS, ...(myProfile?.settings || {}) }),
    [myProfile]
  );

  const reminder = useMemo(
    () => ({ ...INITIAL_REMINDER, ...(myProfile?.reminder || {}) }),
    [myProfile]
  );

  const partnerBudgetUSD = useMemo(() => {
    if (!acceptedLink || !partnerProfile) return null;
    const val = partnerProfile.settings?.monthlyBudgetUSD;
    return typeof val === 'number' ? val : INITIAL_SETTINGS.monthlyBudgetUSD;
  }, [acceptedLink, partnerProfile]);

  const { effectiveCombinedBudgetUSD, sharedBudgetUpdatedBy } = useMemo(() => {
    const candidates = [];

    const myBudget = myProfile?.settings?.combinedBudgetUSD;
    const myTs = Number(myProfile?.settings?.combinedBudgetUpdatedAt) || 0;
    const myBy = myProfile?.settings?.combinedBudgetUpdatedBy || '';
    if (typeof myBudget === 'number') {
      candidates.push({ amount: myBudget, ts: myTs, by: myBy });
    }

    if (acceptedLink) {
      const pBudget = partnerProfile?.settings?.combinedBudgetUSD;
      const pTs = Number(partnerProfile?.settings?.combinedBudgetUpdatedAt) || 0;
      const pBy = partnerProfile?.settings?.combinedBudgetUpdatedBy || partnerProfile?.name || '';
      if (typeof pBudget === 'number' && pTs > 0) {
        candidates.push({ amount: pBudget, ts: pTs, by: pBy });
      }

      if (typeof acceptedLink.sharedBudgetUSD === 'number') {
        const linkTs = Number(acceptedLink.sharedBudgetUpdatedAt) || 1;
        candidates.push({
          amount: acceptedLink.sharedBudgetUSD,
          ts: linkTs,
          by: acceptedLink.sharedBudgetUpdatedBy || ''
        });
      }
    }

    if (candidates.length === 0) {
      return {
        effectiveCombinedBudgetUSD: settings.combinedBudgetUSD,
        sharedBudgetUpdatedBy: ''
      };
    }

    candidates.sort((a, b) => b.ts - a.ts);
    return {
      effectiveCombinedBudgetUSD: candidates[0].amount,
      sharedBudgetUpdatedBy: candidates[0].by
    };
  }, [acceptedLink, myProfile, partnerProfile, settings.combinedBudgetUSD]);

  const categories = useMemo(
    () => (myProfile?.categories?.length ? myProfile.categories : DEFAULT_CATEGORIES),
    [myProfile]
  );

  const allTransactions = useMemo(
    () => [...myTransactions, ...partnerTransactions],
    [myTransactions, partnerTransactions]
  );

  const usersMap = useMemo(() => {
    const map = {};
    if (activeUser) map[activeUser.id] = activeUser;
    if (resolvedPartner) map[resolvedPartner.id] = resolvedPartner;
    return map;
  }, [activeUser, resolvedPartner]);

  const partnerState = useMemo(
    () => ({
      status: acceptedLink ? 'linked' : incomingRequests.length || outgoingRequests.length ? 'pending' : 'unlinked',
      linkedAt: acceptedLink?.linkedAt || null
    }),
    [acceptedLink, incomingRequests.length, outgoingRequests.length]
  );

  // Sync theme attribute to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  // Lock background page scroll cleanly on iOS/Android when modal is open
  useEffect(() => {
    if (!modalOpen) return;
    const scrollY = window.scrollY;
    document.body.classList.add('modal-open');
    document.body.style.top = `-${scrollY}px`;
    return () => {
      document.body.classList.remove('modal-open');
      document.body.style.top = '';
      window.scrollTo(0, scrollY);
    };
  }, [modalOpen]);

  // Handlers
  const handleSaveTx = async (tx) => {
    if (!fbUser) return;
    try {
      const catObj = categories.find((c) => c.id === tx.categoryId) || null;
      await saveUserTransaction(fbUser.uid, tx, catObj);
      setMonthKey(tx.date.slice(0, 7));
      showToast(editingTx ? 'បានកែសម្រួលកំណត់ត្រារួចរាល់' : 'បានរក្សាទុកកំណត់ត្រាថ្មីរួចរាល់');
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleDeleteTx = async (id) => {
    if (!fbUser) return;
    try {
      await deleteUserTransaction(fbUser.uid, id);
      showToast('បានលុបកំណត់ត្រារួចរាល់');
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleUpdateSettings = async (patch) => {
    if (!fbUser) return;
    const nextSettings = { ...settings, ...patch };
    setMyProfile((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
    try {
      await updateUserDoc(fbUser.uid, { settings: nextSettings });
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleUpdateSharedBudget = async (amountUSD) => {
    if (!fbUser || !activeUser) return;
    const numVal = Math.max(0, Number(amountUSD) || 0);
    const nowTs = Date.now();
    const nextSettings = {
      ...settings,
      combinedBudgetUSD: numVal,
      combinedBudgetUpdatedAt: nowTs,
      combinedBudgetUpdatedBy: activeUser.name
    };
    setMyProfile((prev) => (prev ? { ...prev, settings: nextSettings } : prev));

    try {
      // Always save to own user doc (partner reads this in real time via subscribeUserProfile!)
      await updateUserDoc(fbUser.uid, { settings: nextSettings });
      // Also mirror onto partnerRequests if rules permit (non-fatal if older rules are still active)
      if (acceptedLink) {
        updateSharedBudget(acceptedLink.id, numVal, activeUser.name, nowTs).catch(() => {});
        showToast('បានកែថវិការួមគ្នារួចរាល់ — ដៃគូនឹងឃើញតួលេខថ្មីភ្លាម!');
      } else {
        showToast('បានរក្សាទុកថវិការួមគ្នារួចរាល់');
      }
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleMarkNoSpendToday = async () => {
    if (!fbUser) return;
    const todayStr = getTodayStr();
    setMyProfile((prev) => (prev ? { ...prev, noSpendDate: todayStr } : prev));
    try {
      await markNoSpendDay(fbUser.uid, todayStr);
      showToast('បាន Check-in «ថ្ងៃនេះអត់បានចាយ» — ឈប់ផ្ញើរំលឹកថ្ងៃនេះហើយ!');
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleToggleReminderPush = async (enable) => {
    if (!fbUser) return;
    if (enable) {
      const sub = await subscribeCurrentDevicePush();
      const existingSubs = Array.isArray(reminder.pushSubscriptions)
        ? reminder.pushSubscriptions.filter((s) => s.endpoint !== sub.endpoint)
        : [];
      const tzOffset = -new Date().getTimezoneOffset(); // +420 for UTC+7
      const nextReminder = {
        ...reminder,
        enabled: true,
        timezoneOffset: tzOffset,
        pushSubscriptions: [...existingSubs, sub]
      };
      setMyProfile((prev) => (prev ? { ...prev, reminder: nextReminder } : prev));
      await updateUserDoc(fbUser.uid, { reminder: nextReminder });
      showToast('បានបើកការជូនដំណឹងលើ Lock Screen រួចរាល់!');
    } else {
      const removedEndpoint = await unsubscribeCurrentDevicePush();
      const remainingSubs = Array.isArray(reminder.pushSubscriptions)
        ? reminder.pushSubscriptions.filter((s) => s.endpoint !== removedEndpoint)
        : [];
      const nextReminder = {
        ...reminder,
        enabled: false,
        pushSubscriptions: remainingSubs
      };
      setMyProfile((prev) => (prev ? { ...prev, reminder: nextReminder } : prev));
      await updateUserDoc(fbUser.uid, { reminder: nextReminder });
      showToast('បានបិទការជូនដំណឹងរំលឹកប្រចាំថ្ងៃហើយ');
    }
  };

  const handleUpdateReminderSchedule = async (patch) => {
    if (!fbUser) return;
    const tzOffset = -new Date().getTimezoneOffset();
    const nextReminder = {
      ...reminder,
      ...patch,
      timezoneOffset: tzOffset,
      lastNotifiedAt: 0 // reset cooldown so new schedule takes effect immediately
    };
    setMyProfile((prev) => (prev ? { ...prev, reminder: nextReminder } : prev));
    try {
      await updateUserDoc(fbUser.uid, { reminder: nextReminder });
      showToast(
        `បានរក្សាទុកម៉ោងរំលឹក ${nextReminder.startTime}–${nextReminder.stopTime} (រៀងរាល់ ${nextReminder.intervalMinutes} នាទី)`
      );
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleTestReminderPush = async () => {
    if (!fbUser) return;
    let sub = await getCurrentDevicePushSubscription();
    if (!sub) {
      sub = await subscribeCurrentDevicePush();
    }
    const idToken = await fbUser.getIdToken();
    showToast('នឹងលោត Notification ក្នុង ៥ វិនាទី — បងអាចចុចចាក់សោអេក្រង់តេស្តឥឡូវ!');
    await sendTestPushToDevice(idToken, sub, 4500);
  };

  const handleUpdateDisplayName = async (newName) => {
    if (!fbUser || !activeUser) return;
    setMyProfile((prev) =>
      prev ? { ...prev, name: newName, initials: getInitials(newName) } : prev
    );
    try {
      await updateUserDoc(
        fbUser.uid,
        { name: newName },
        {
          name: newName,
          email: activeUser.email,
          inviteCode: activeUser.inviteCode,
          color: activeUser.color
        }
      );
      showToast('បានប្តូរឈ្មោះរួចរាល់');
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleAddCategory = async (cat) => {
    if (!fbUser) return;
    const nextCats = [...categories, cat];
    setMyProfile((prev) => (prev ? { ...prev, categories: nextCats } : prev));
    try {
      await updateUserDoc(fbUser.uid, { categories: nextCats });
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!fbUser) return;
    const nextCats = categories.filter((c) => c.id !== id);
    setMyProfile((prev) => (prev ? { ...prev, categories: nextCats } : prev));
    try {
      await updateUserDoc(fbUser.uid, { categories: nextCats });
      showToast('បានលុបប្រភេទរួចរាល់');
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleSendPartnerReq = async (rawTarget) => {
    const target = await sendPartnerRequest(activeUser, rawTarget);
    showToast(`បានផ្ញើសំណើភ្ជាប់ទៅកាន់ ${target.name} រួចរាល់!`);
  };

  const handleAcceptPartnerReq = async (reqId) => {
    try {
      await acceptPartnerRequest(reqId);
      showToast('បានភ្ជាប់បញ្ជីរួមគ្នាដោយជោគជ័យ! ឥឡូវអាចមើលរបៀប «រួមគ្នា» បានហើយ');
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleDeclinePartnerReq = async (reqId) => {
    try {
      await updatePartnerRequestStatus(reqId, 'declined');
      showToast('បានបដិសេធសំណើភ្ជាប់គណនី');
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleCancelPartnerReq = async (reqId) => {
    try {
      await updatePartnerRequestStatus(reqId, 'cancelled');
      showToast('បានបោះបង់សំណើភ្ជាប់គណនី');
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleUnlinkPartner = async (reqId) => {
    try {
      await updatePartnerRequestStatus(reqId, 'unlinked');
      if (scope !== 'personal') setScope('personal');
      showToast('បានផ្តាច់ការភ្ជាប់គណនីរួចរាល់');
    } catch (err) {
      showToast(translateFirebaseError(err));
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    showToast('បានចាកចេញពីគណនីរួចរាល់');
  };

  // Loading Splash while checking Firebase Auth session
  if (!authReady) {
    return (
      <div className="login-screen">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <div className="brand-mark" style={{ width: 54, height: 54, borderRadius: 16 }}>
            <Wallet size={28} />
          </div>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-secondary)' }}>
            កំពុងផ្ទុកសៀវភៅលុយ...
          </div>
        </div>
      </div>
    );
  }

  // Real Firebase Auth Screen
  if (!fbUser || !activeUser) {
    return <AuthScreen />;
  }

  const navItems = [
    { id: 'home', label: 'ទំព័រដើម', icon: Home },
    { id: 'summary', label: 'សរុបខែ', icon: BarChart3 },
    { id: 'partner', label: 'ដៃគូ', icon: HeartHandshake },
    { id: 'settings', label: 'ការកំណត់', icon: Settings }
  ];

  return (
    <div className="app-shell">
      {/* Desktop Left Sidebar */}
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark">
            <Wallet size={21} />
          </div>
          <div>
            <div className="brand-title">សៀវភៅលុយ</div>
            <div className="brand-sub">ចំណូល-ចំណាយផ្ទាល់ខ្លួន & គូស្នេហ៍</div>
          </div>
        </div>

        <button
          type="button"
          className="primary-add-btn"
          onClick={() => {
            setEditingTx(null);
            setModalOpen(true);
          }}
        >
          <Plus size={18} />
          កត់ចំណូល / ចំណាយថ្មី
        </button>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {item.id === 'partner' && incomingRequests.length > 0 && (
                  <span className="nav-badge">{incomingRequests.length}</span>
                )}
                {item.id === 'partner' && acceptedLink && (
                  <span className="nav-dot-ok" title="បានភ្ជាប់ដៃគូ" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Signed-in Account */}
        <div className="sidebar-account-box">
          <div className="account-row">
            <div className="avatar-circle" style={{ background: activeUser.color }}>
              {activeUser.initials}
            </div>
            <div className="account-meta">
              <div className="account-name">{activeUser.name}</div>
              <div className="account-email">{activeUser.email}</div>
            </div>
          </div>
          <button type="button" className="demo-switch-btn" onClick={handleLogout}>
            <LogOut size={13} />
            ចាកចេញពីគណនី
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main-area">
        {/* Mobile Sticky Header */}
        <header className="mobile-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <div className="brand-mark" style={{ width: 34, height: 34, borderRadius: 10 }}>
              <Wallet size={18} />
            </div>
            <span style={{ fontWeight: 700, fontSize: 16 }}>សៀវភៅលុយ</span>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '5px 10px 5px 6px',
              borderRadius: 999,
              background: 'var(--surface-subtle)',
              border: '1px solid var(--border)',
              fontSize: 12.5,
              fontWeight: 600
            }}
          >
            <span
              className="avatar-circle sm"
              style={{ background: activeUser.color, width: 24, height: 24, fontSize: 10 }}
            >
              {activeUser.initials}
            </span>
            <span>{activeUser.name}</span>
          </button>
        </header>

        <div className="content-container">
          {/* Firestore Rules Warning Banner (only if permission-denied) */}
          {dbError && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                padding: '13px 15px',
                borderRadius: 14,
                background: 'var(--expense-soft)',
                color: 'var(--expense)',
                fontSize: 13.5,
                fontWeight: 500
              }}
            >
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{dbError}</span>
            </div>
          )}

          {/* Global Incoming Partner Confirmation Banner */}
          {incomingRequests.length > 0 && activeTab !== 'partner' && (
            <div className="pending-alert">
              <div className="pending-alert-text">
                <HeartHandshake size={20} style={{ color: 'var(--partner)', flexShrink: 0 }} />
                <span>
                  <strong>{incomingRequests[0].fromName}</strong> ស្នើសុំភ្ជាប់បញ្ជីចំណូល-ចំណាយរួមគ្នាជាមួយអ្នក
                </span>
              </div>
              <div className="pending-alert-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleAcceptPartnerReq(incomingRequests[0].id)}
                >
                  <Check size={14} />
                  យល់ព្រម
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleDeclinePartnerReq(incomingRequests[0].id)}
                >
                  <X size={14} />
                  បដិសេធ
                </button>
              </div>
            </div>
          )}

          {activeTab === 'home' && (
            <HomeView
              scope={scope}
              setScope={setScope}
              monthKey={monthKey}
              setMonthKey={setMonthKey}
              transactions={allTransactions}
              categories={categories}
              settings={settings}
              partnerBudgetUSD={partnerBudgetUSD}
              combinedBudgetUSD={effectiveCombinedBudgetUSD}
              reminder={reminder}
              lastRecordDate={myProfile?.lastRecordDate || ''}
              noSpendDate={myProfile?.noSpendDate || ''}
              onMarkNoSpendToday={handleMarkNoSpendToday}
              onToggleDisplayCurrency={() =>
                handleUpdateSettings({
                  displayCurrency: settings.displayCurrency === 'USD' ? 'KHR' : 'USD'
                })
              }
              partnerState={partnerState}
              activeUser={activeUser}
              partnerUser={resolvedPartner}
              users={usersMap}
              onSelectTx={(tx) => {
                setEditingTx(tx);
                setModalOpen(true);
              }}
              onOpenAdd={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
              onGoPartnerTab={() => setActiveTab('partner')}
            />
          )}

          {activeTab === 'summary' && (
            <SummaryView
              scope={scope}
              setScope={setScope}
              monthKey={monthKey}
              setMonthKey={setMonthKey}
              transactions={allTransactions}
              categories={categories}
              settings={settings}
              partnerState={partnerState}
              activeUser={activeUser}
              partnerUser={resolvedPartner}
              users={usersMap}
              onGoPartnerTab={() => setActiveTab('partner')}
              onNotify={showToast}
            />
          )}

          {activeTab === 'partner' && (
            <PartnerView
              activeUser={activeUser}
              partnerUser={resolvedPartner}
              acceptedLink={acceptedLink}
              incomingRequests={incomingRequests}
              outgoingRequests={outgoingRequests}
              onSendRequest={handleSendPartnerReq}
              onCancelRequest={handleCancelPartnerReq}
              onAcceptRequest={handleAcceptPartnerReq}
              onDeclineRequest={handleDeclinePartnerReq}
              onUnlink={handleUnlinkPartner}
              onNotify={showToast}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              activeUser={activeUser}
              partnerUser={resolvedPartner}
              isLinked={Boolean(acceptedLink)}
              partnerBudgetUSD={partnerBudgetUSD}
              combinedBudgetUSD={effectiveCombinedBudgetUSD}
              sharedBudgetUpdatedBy={sharedBudgetUpdatedBy}
              settings={settings}
              reminder={reminder}
              onUpdateSettings={handleUpdateSettings}
              onUpdateSharedBudget={handleUpdateSharedBudget}
              onToggleReminderPush={handleToggleReminderPush}
              onUpdateReminderSchedule={handleUpdateReminderSchedule}
              onTestReminderPush={handleTestReminderPush}
              onUpdateDisplayName={handleUpdateDisplayName}
              categories={categories}
              onAddCategory={handleAddCategory}
              onDeleteCategory={handleDeleteCategory}
              onLogout={handleLogout}
              onExportAll={() => {
                exportTransactionsCSV(
                  allTransactions,
                  categories,
                  usersMap,
                  settings.exchangeRate,
                  'all'
                );
                showToast('បានទាញយកទិន្នន័យទាំងអស់ជា CSV');
              }}
              onNotify={showToast}
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar with Central Quick-Add FAB */}
      <nav className="bottom-nav" aria-label="ម៉ឺនុយខាងក្រោម">
        <button
          type="button"
          className={`bottom-tab ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => setActiveTab('home')}
        >
          <Home size={20} />
          <span>ទំព័រដើម</span>
        </button>

        <button
          type="button"
          className={`bottom-tab ${activeTab === 'summary' ? 'active' : ''}`}
          onClick={() => setActiveTab('summary')}
        >
          <BarChart3 size={20} />
          <span>សរុបខែ</span>
        </button>

        <div className="mobile-fab-wrap">
          <button
            type="button"
            className="mobile-fab"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            aria-label="កត់ថ្មី"
          >
            <Plus size={25} />
          </button>
        </div>

        <button
          type="button"
          className={`bottom-tab ${activeTab === 'partner' ? 'active' : ''}`}
          onClick={() => setActiveTab('partner')}
        >
          <HeartHandshake size={20} />
          <span>ដៃគូ</span>
          {incomingRequests.length > 0 && (
            <span
              style={{
                position: 'absolute',
                top: 8,
                right: '24%',
                width: 8,
                height: 8,
                borderRadius: 999,
                background: 'var(--expense)'
              }}
            />
          )}
        </button>

        <button
          type="button"
          className={`bottom-tab ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={20} />
          <span>ការកំណត់</span>
        </button>
      </nav>

      {/* Quick Add / Edit Modal */}
      <TransactionModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTx}
        onDelete={handleDeleteTx}
        editingTx={editingTx}
        categories={categories}
        exchangeRate={settings.exchangeRate}
        activeUserId={activeUser.id}
        users={usersMap}
      />

      {/* Clean Toast */}
      {toast && (
        <div className="toast" role="status">
          <Check size={15} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
