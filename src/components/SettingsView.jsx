import React, { useState, useEffect } from 'react';
import {
  Sun,
  Moon,
  Plus,
  X,
  LogOut,
  Download,
  Check
} from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';

const PRESET_COLORS = ['#0F766E', '#EA580C', '#0284C7', '#7C3AED', '#DB2777', '#059669', '#CA8A04'];

export function SettingsView({
  activeUser,
  settings,
  onUpdateSettings,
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
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('expense');

  useEffect(() => {
    setNameInput(activeUser.name || '');
  }, [activeUser.name]);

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

      {/* Currency, Exchange Rate, Budget, Theme */}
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
            <input
              type="number"
              className="input num"
              style={{ width: 130, textAlign: 'right', fontWeight: 600 }}
              value={settings.exchangeRate}
              min={1000}
              step={50}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (v > 0) onUpdateSettings({ exchangeRate: v });
              }}
            />
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <h4>ថវិកាចំណាយផ្ទាល់ខ្លួនប្រចាំខែ (USD)</h4>
              <p>ជួយព្រមានពេលការចំណាយផ្ទាល់ខ្លួនជិតដល់ដែនកំណត់</p>
            </div>
            <input
              type="number"
              className="input num"
              style={{ width: 130, textAlign: 'right', fontWeight: 600 }}
              value={settings.monthlyBudgetUSD}
              min={0}
              step={50}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (v >= 0) onUpdateSettings({ monthlyBudgetUSD: v });
              }}
            />
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <h4>ថវិកាចំណាយរួមគ្នាប្រចាំខែ (USD)</h4>
              <p>ប្រើសម្រាប់របៀបមើល «រួមគ្នា» ទាំងពីរនាក់</p>
            </div>
            <input
              type="number"
              className="input num"
              style={{ width: 130, textAlign: 'right', fontWeight: 600 }}
              value={settings.combinedBudgetUSD}
              min={0}
              step={50}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (v >= 0) onUpdateSettings({ combinedBudgetUSD: v });
              }}
            />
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

      {/* Data Tools */}
      <section className="card">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onExportAll}>
            <Download size={15} />
            ទាញយកទិន្នន័យទាំងអស់ (CSV)
          </button>
        </div>
      </section>
    </>
  );
}
