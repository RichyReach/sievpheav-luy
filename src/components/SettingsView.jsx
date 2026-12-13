import React, { useState, useEffect } from 'react';
import {
  Sun,
  Moon,
  Plus,
  X,
  LogOut,
  Download,
  Check,
  Lock,
  Users,
  RefreshCw,
  Bell,
  BellOff,
  Send
} from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';
import { formatUSD } from '../utils/format';

const PRESET_COLORS = ['#0F766E', '#EA580C', '#0284C7', '#7C3AED', '#DB2777', '#059669', '#CA8A04'];
const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_STEP5 = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

function splitHHMM(hhmm, fallbackH = '20', fallbackM = '00') {
  if (typeof hhmm !== 'string' || !hhmm.includes(':')) return [fallbackH, fallbackM];
  const [h, m] = hhmm.split(':');
  const hh = HOURS_24.includes(h.padStart(2, '0')) ? h.padStart(2, '0') : fallbackH;
  const roundedM = String(Math.floor((Number(m) || 0) / 5) * 5).padStart(2, '0');
  const mm = MINUTES_STEP5.includes(roundedM) ? roundedM : fallbackM;
  return [hh, mm];
}

export function SettingsView({
  activeUser,
  partnerUser,
  isLinked,
  partnerBudgetUSD,
  combinedBudgetUSD,
  sharedBudgetUpdatedBy,
  settings,
  reminder,
  onUpdateSettings,
  onUpdateSharedBudget,
  onToggleReminderPush,
  onUpdateReminderSchedule,
  onTestReminderPush,
  onUpdateDisplayName,
  categories,
  onAddCategory,
  onDeleteCategory,
  onLogout,
  onExportAll,
  onNotify
}) {
  const [nameInput, setNameInput] = useState(activeUser.name || '');
  const [savingName, setSavingName] = useState(false);

  const [rateInput, setRateInput] = useState(String(settings.exchangeRate));
  const [personalBudgetInput, setPersonalBudgetInput] = useState(String(settings.monthlyBudgetUSD));
  const [sharedBudgetInput, setSharedBudgetInput] = useState(String(combinedBudgetUSD));
  const [savingShared, setSavingShared] = useState(false);

  const [startTimeInput, setStartTimeInput] = useState(reminder.startTime || '20:00');
  const [stopTimeInput, setStopTimeInput] = useState(reminder.stopTime || '23:00');
  const [intervalInput, setIntervalInput] = useState(String(reminder.intervalMinutes || 10));
  const [pushBusy, setPushBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const [pushError, setPushError] = useState('');

  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('expense');

  useEffect(() => {
    setNameInput(activeUser.name || '');
  }, [activeUser.name]);

  useEffect(() => {
    setRateInput(String(settings.exchangeRate));
  }, [settings.exchangeRate]);

  useEffect(() => {
    setPersonalBudgetInput(String(settings.monthlyBudgetUSD));
  }, [settings.monthlyBudgetUSD]);

  useEffect(() => {
    setSharedBudgetInput(String(combinedBudgetUSD));
  }, [combinedBudgetUSD]);

  useEffect(() => {
    setStartTimeInput(reminder.startTime || '20:00');
    setStopTimeInput(reminder.stopTime || '23:00');
    setIntervalInput(String(reminder.intervalMinutes || 10));
  }, [reminder.startTime, reminder.stopTime, reminder.intervalMinutes]);

  const handleSaveName = async (e) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned || cleaned === activeUser.name) return;
    setSavingName(true);
    try {
      await onUpdateDisplayName(cleaned);
    } finally {
      setSavingName(false);
    }
  };

  const handleSaveRate = async () => {
    const v = Number(rateInput);
    if (v >= 1000 && v !== settings.exchangeRate) {
      await onUpdateSettings({ exchangeRate: v });
      onNotify(`បានកំណត់អត្រាប្តូរប្រាក់ $1 = ${v.toLocaleString('en-US')} ៛`);
    }
  };

  const handleSavePersonalBudget = async () => {
    const v = Number(personalBudgetInput);
    if (!Number.isNaN(v) && v >= 0 && v !== settings.monthlyBudgetUSD) {
      await onUpdateSettings({ monthlyBudgetUSD: v });
      onNotify(`បានរក្សាទុកថវិកាផ្ទាល់ខ្លួន ${formatUSD(v)}`);
    }
  };

  const handleSaveSharedBudget = async () => {
    const v = Number(sharedBudgetInput);
    if (Number.isNaN(v) || v < 0 || v === combinedBudgetUSD) return;
    setSavingShared(true);
    try {
      await onUpdateSharedBudget(v);
    } finally {
      setSavingShared(false);
    }
  };

  const handleTogglePushClick = async () => {
    setPushError('');
    setPushBusy(true);
    try {
      await onToggleReminderPush(!reminder.enabled);
    } catch (err) {
      setPushError(err?.message || 'មិនអាចបើកការជូនដំណឹងបានទេ');
    } finally {
      setPushBusy(false);
    }
  };

  const handleSaveScheduleClick = async () => {
    setPushError('');
    await onUpdateReminderSchedule({
      startTime: startTimeInput,
      stopTime: stopTimeInput,
      intervalMinutes: Number(intervalInput) || 10
    });
  };

  const handleTestPushClick = async () => {
    setPushError('');
    setTestBusy(true);
    try {
      await onTestReminderPush();
    } catch (err) {
      setPushError(err?.message || 'មិនអាចផ្ញើ Notification សាកល្បងបានទេ');
    } finally {
      setTestBusy(false);
    }
  };

  const scheduleDirty =
    startTimeInput !== (reminder.startTime || '20:00') ||
    stopTimeInput !== (reminder.stopTime || '23:00') ||
    Number(intervalInput) !== Number(reminder.intervalMinutes || 10);

  const handleAddCat = (e) => {
    e.preventDefault();
    const cleaned = newCatName.trim();
    if (!cleaned) return;
    const color = PRESET_COLORS[categories.length % PRESET_COLORS.length];
    onAddCategory({
      id: `custom-${Date.now()}`,
      name: cleaned,
      type: newCatType,
      icon: newCatType === 'income' ? 'Wallet' : 'Tag',
      color
    });
    setNewCatName('');
    onNotify(`បានបន្ថែមប្រភេទ «${cleaned}» រួចរាល់`);
  };

  const rateDirty = Number(rateInput) >= 1000 && Number(rateInput) !== settings.exchangeRate;
  const personalDirty =
    personalBudgetInput !== '' &&
    !Number.isNaN(Number(personalBudgetInput)) &&
    Number(personalBudgetInput) >= 0 &&
    Number(personalBudgetInput) !== settings.monthlyBudgetUSD;
  const sharedDirty =
    sharedBudgetInput !== '' &&
    !Number.isNaN(Number(sharedBudgetInput)) &&
    Number(sharedBudgetInput) >= 0 &&
    Number(sharedBudgetInput) !== combinedBudgetUSD;

  return (
    <>
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: 19 }}>
            ការកំណត់
          </h2>
          <span className="section-sub">កែសម្រួលគណនី រូបិយប័ណ្ណ ថវិកា ប្រភេទចំណាយ និងរូបរាង</span>
        </div>
      </div>

      {/* Account Profile Card */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="avatar-circle lg" style={{ background: activeUser.color }}>
              {activeUser.initials}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{activeUser.name}</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{activeUser.email}</div>
              <span
                style={{
                  display: 'inline-block',
                  marginTop: 4,
                  fontSize: 11.5,
                  fontWeight: 600,
                  padding: '2px 9px',
                  borderRadius: 999,
                  background: 'var(--income-soft)',
                  color: 'var(--income)'
                }}
              >
                Firebase Sync សកម្ម • កូដ {activeUser.inviteCode}
              </span>
            </div>
          </div>

          <button type="button" className="btn btn-danger-soft btn-sm" onClick={onLogout}>
            <LogOut size={15} />
            ចាកចេញ
          </button>
        </div>

        <form onSubmit={handleSaveName} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            type="text"
            className="input"
            style={{ flex: 1, minWidth: 180 }}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="ឈ្មោះបង្ហាញក្នុងកម្មវិធី"
          />
          <button
            type="submit"
            className="btn btn-secondary btn-sm"
            disabled={savingName || !nameInput.trim() || nameInput.trim() === activeUser.name}
          >
            <Check size={15} />
            {savingName ? 'កំពុងរក្សាទុក...' : 'ប្តូរឈ្មោះ'}
          </button>
        </form>
      </section>

      {/* Currency, Exchange Rate, Personal & Shared Budgets, Theme */}
      <section className="card">
        <div className="settings-list">
          <div className="setting-row">
            <div className="setting-info">
              <h4>រូបិយប័ណ្ណបង្ហាញសរុប</h4>
              <p>ជ្រើសរើសបង្ហាញតួលេខសរុបជាដុល្លារ ($) ឬ រៀល (៛)</p>
            </div>
            <div className="curr-switch">
              <button
                type="button"
                className={settings.displayCurrency === 'USD' ? 'active' : ''}
                onClick={() => onUpdateSettings({ displayCurrency: 'USD' })}
              >
                $ ដុល្លារ
              </button>
              <button
                type="button"
                className={settings.displayCurrency === 'KHR' ? 'active' : ''}
                onClick={() => onUpdateSettings({ displayCurrency: 'KHR' })}
              >
                ៛ រៀល
              </button>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <h4>អត្រាប្តូរប្រាក់ ($1 ស្មើប៉ុន្មានរៀល)</h4>
              <p>ប្រើសម្រាប់គណនាបំប្លែងស្វ័យប្រវត្តិរវាងដុល្លារ និងរៀល</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="number"
                inputMode="numeric"
                className="input num"
                style={{ width: 120, textAlign: 'right', fontWeight: 600 }}
                value={rateInput}
                min={1000}
                step={50}
                onChange={(e) => setRateInput(e.target.value)}
                onBlur={handleSaveRate}
              />
              {rateDirty && (
                <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveRate}>
                  រក្សាទុក
                </button>
              )}
            </div>
          </div>

          {/* Personal Budget (Private to each person, partner read-only) */}
          <div className="setting-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div className="setting-info">
                <h4>ថវិកាចំណាយផ្ទាល់ខ្លួនរបស់អ្នក (USD)</h4>
                <p>កំណត់ផ្ទាល់ខ្លួន — ដៃគូអាចមើលឃើញ តែមិនអាចកែរបស់អ្នកបានទេ</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="number"
                  inputMode="decimal"
                  className="input num"
                  style={{ width: 120, textAlign: 'right', fontWeight: 600 }}
                  value={personalBudgetInput}
                  min={0}
                  step={50}
                  onChange={(e) => setPersonalBudgetInput(e.target.value)}
                  onBlur={handleSavePersonalBudget}
                />
                {personalDirty && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleSavePersonalBudget}
                  >
                    រក្សាទុក
                  </button>
                )}
              </div>
            </div>

            {isLinked && partnerUser && partnerBudgetUSD !== null && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 12px',
                  borderRadius: 12,
                  background: 'var(--surface-subtle)',
                  fontSize: 13
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: 'var(--text-secondary)' }}>
                  <Lock size={14} style={{ color: 'var(--partner)' }} />
                  ថវិកាផ្ទាល់ខ្លួនរបស់ <strong>{partnerUser.name}</strong> (មើលបានតែប៉ុណ្ណោះ)
                </span>
                <strong className="num" style={{ color: 'var(--partner)' }}>
                  {formatUSD(partnerBudgetUSD)}
                </strong>
              </div>
            )}
          </div>

          {/* Shared Combined Budget (Synced in real-time between BOTH partners) */}
          <div className="setting-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div className="setting-info">
                <h4>ថវិកាចំណាយរួមគ្នាប្រចាំខែ (USD)</h4>
                <p>
                  {isLinked && partnerUser
                    ? `ប្រើរួមគ្នាជាមួយ ${partnerUser.name} — អ្នកណាកែ ក៏ភាគីទាំងពីរឃើញតួលេខដូចគ្នាភ្លាម`
                    : 'ប្រើសម្រាប់របៀបមើល «រួមគ្នា» ពេលភ្ជាប់ដៃគូ'}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="number"
                  inputMode="decimal"
                  className="input num"
                  style={{ width: 120, textAlign: 'right', fontWeight: 600 }}
                  value={sharedBudgetInput}
                  min={0}
                  step={50}
                  onChange={(e) => setSharedBudgetInput(e.target.value)}
                  onBlur={handleSaveSharedBudget}
                />
                {sharedDirty && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={savingShared}
                    onClick={handleSaveSharedBudget}
                  >
                    {savingShared ? '...' : 'រក្សាទុក'}
                  </button>
                )}
              </div>
            </div>

            {isLinked && partnerUser && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '8px 12px',
                  borderRadius: 12,
                  background: 'var(--brand-soft)',
                  color: 'var(--brand)',
                  fontSize: 12.5,
                  fontWeight: 500
                }}
              >
                <Users size={14} style={{ flexShrink: 0 }} />
                <span>
                  Sync រួមគ្នាទាំងពីរនាក់
                  {sharedBudgetUpdatedBy ? ` • កែចុងក្រោយដោយ ${sharedBudgetUpdatedBy}` : ''}
                </span>
              </div>
            )}
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <h4>រូបរាងកម្មវិធី (Theme)</h4>
              <p>ប្តូររវាងផ្ទៃភ្លឺ និងផ្ទៃងងឹតដើម្បីស្រួលភ្នែក</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                onUpdateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })
              }
            >
              {settings.theme === 'light' ? (
                <>
                  <Moon size={15} />
                  ប្តូរទៅផ្ទៃងងឹត
                </>
              ) : (
                <>
                  <Sun size={15} />
                  ប្តូរទៅផ្ទៃភ្លឺ
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Lock-Screen Daily Reminder Notifications Card */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="section-header" style={{ marginBottom: 0 }}>
          <div>
            <h3 className="section-title">ការជូនដំណឹងរំលឹកប្រចាំថ្ងៃ (Lock-Screen Alert)</h3>
            <span className="section-sub">
              ផ្ញើ Notification ចូលទូរសព្ទសូម្បីបិទអេក្រង់ រហូតដល់អ្នកចូលកត់ចំណូល-ចំណាយថ្ងៃនេះ
            </span>
          </div>
          <button
            type="button"
            className={`btn btn-sm ${reminder.enabled ? 'btn-danger-soft' : 'btn-primary'}`}
            disabled={pushBusy}
            onClick={handleTogglePushClick}
          >
            {reminder.enabled ? <BellOff size={15} /> : <Bell size={15} />}
            {pushBusy
              ? 'កំពុងដំណើរការ...'
              : reminder.enabled
                ? 'បិទការជូនដំណឹង'
                : 'បើកការជូនដំណឹង'}
          </button>
        </div>

        {pushError && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              background: 'var(--expense-soft)',
              color: 'var(--expense)',
              fontSize: 13,
              fontWeight: 500
            }}
          >
            {pushError}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label>ម៉ោងចាប់ផ្តើមរំលឹក</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select
                className="input num"
                value={splitHHMM(startTimeInput, '20', '00')[0]}
                onChange={(e) => {
                  const [, mm] = splitHHMM(startTimeInput, '20', '00');
                  setStartTimeInput(`${e.target.value}:${mm}`);
                }}
              >
                {HOURS_24.map((h) => (
                  <option key={h} value={h}>
                    ម៉ោង {h}
                  </option>
                ))}
              </select>
              <select
                className="input num"
                value={splitHHMM(startTimeInput, '20', '00')[1]}
                onChange={(e) => {
                  const [hh] = splitHHMM(startTimeInput, '20', '00');
                  setStartTimeInput(`${hh}:${e.target.value}`);
                }}
              >
                {MINUTES_STEP5.map((m) => (
                  <option key={m} value={m}>
                    {m} នាទី
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label>ម៉ោងឈប់រំលឹក (ពេលយប់)</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select
                className="input num"
                value={splitHHMM(stopTimeInput, '23', '00')[0]}
                onChange={(e) => {
                  const [, mm] = splitHHMM(stopTimeInput, '23', '00');
                  setStopTimeInput(`${e.target.value}:${mm}`);
                }}
              >
                {HOURS_24.map((h) => (
                  <option key={h} value={h}>
                    ម៉ោង {h}
                  </option>
                ))}
              </select>
              <select
                className="input num"
                value={splitHHMM(stopTimeInput, '23', '00')[1]}
                onChange={(e) => {
                  const [hh] = splitHHMM(stopTimeInput, '23', '00');
                  setStopTimeInput(`${hh}:${e.target.value}`);
                }}
              >
                {MINUTES_STEP5.map((m) => (
                  <option key={m} value={m}>
                    {m} នាទី
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label>ផ្ញើរំលឹករៀងរាល់</label>
            <select
              className="input"
              value={intervalInput}
              onChange={(e) => setIntervalInput(e.target.value)}
            >
              <option value="10">១០ នាទីម្តង</option>
              <option value="15">១៥ នាទីម្តង</option>
              <option value="30">៣០ នាទីម្តង</option>
              <option value="60">១ ម៉ោងម្តង</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {reminder.enabled
              ? `✅ សកម្មលើឧបករណ៍ ${reminder.pushSubscriptions?.length || 0} គ្រឿង (ឈប់ផ្ញើភ្លាមពេលកត់រួច)`
              : 'ចុច «បើកការជូនដំណឹង» ពី Icon App លើ Home Screen ដើម្បីទទួល Notification លើ Lock Screen'}
          </span>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {scheduleDirty && (
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveScheduleClick}>
                <Check size={14} />
                រក្សាទុកម៉ោងរំលឹក
              </button>
            )}
            {reminder.enabled && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={testBusy}
                onClick={handleTestPushClick}
              >
                <Send size={14} />
                {testBusy ? 'កំពុងផ្ញើ (សាកចាក់សោអេក្រង់)...' : 'សាកល្បង Notification (៥ វិនាទី)'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Custom Categories Manager */}
      <section className="card">
        <div className="section-header">
          <div>
            <h3 className="section-title">គ្រប់គ្រងប្រភេទចំណូល-ចំណាយ</h3>
            <span className="section-sub">បន្ថែមប្រភេទផ្ទាល់ខ្លួនតាមតម្រូវការប្រើប្រាស់ប្រចាំថ្ងៃ</span>
          </div>
        </div>

        <form
          onSubmit={handleAddCat}
          style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}
        >
          <select
            className="input"
            style={{ width: 120 }}
            value={newCatType}
            onChange={(e) => setNewCatType(e.target.value)}
          >
            <option value="expense">ចំណាយ</option>
            <option value="income">ចំណូល</option>
          </select>
          <input
            type="text"
            className="input"
            style={{ flex: 1, minWidth: 180 }}
            placeholder="ឈ្មោះប្រភេទថ្មី (ឧ. កូន, ជួសជុលឡាន...)"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            <Plus size={15} />
            បន្ថែម
          </button>
        </form>

        <div className="cat-chip-grid">
          {categories.map((cat) => (
            <span key={cat.id} className="cat-manage-chip">
              <span style={{ color: cat.color, display: 'inline-flex' }}>
                <CategoryIcon name={cat.icon} size={14} />
              </span>
              <span>{cat.name}</span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                ({cat.type === 'income' ? 'ចំណូល' : 'ចំណាយ'})
              </span>
              {cat.id.startsWith('custom-') && (
                <button
                  type="button"
                  onClick={() => onDeleteCategory(cat.id)}
                  style={{ display: 'inline-flex', color: 'var(--text-muted)' }}
                  aria-label="លុបប្រភេទ"
                >
                  <X size={13} />
                </button>
              )}
            </span>
          ))}
        </div>
      </section>

      {/* Data & App Update Tools */}
      <section className="card">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onExportAll}>
            <Download size={15} />
            ទាញយកទិន្នន័យទាំងអស់ (CSV)
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={async () => {
              if ('caches' in window) {
                const keys = await caches.keys();
                await Promise.all(keys.map((k) => caches.delete(k)));
              }
              window.location.replace(window.location.pathname + '?v=' + Date.now());
            }}
          >
            <RefreshCw size={15} />
            អាប់ដេត / ផ្ទុកកម្មវិធីឡើងវិញ
          </button>
        </div>
      </section>
    </>
  );
}
