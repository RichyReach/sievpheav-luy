import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  Search,
  User,
  Users,
  HeartHandshake,
  Lock,
  Plus,
  BellRing,
  CheckCircle2
} from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';
import {
  formatMonthKhmer,
  formatByDisplayCurrency,
  formatOriginalAmount,
  formatDateGroupKhmer,
  formatKHR,
  formatUSD,
  toUSD,
  shiftMonth,
  getTodayStr
} from '../utils/format';

export function HomeView({
  scope,
  setScope,
  monthKey,
  setMonthKey,
  transactions,
  categories,
  settings,
  partnerBudgetUSD,
  combinedBudgetUSD,
  reminder,
  lastRecordDate,
  noSpendDate,
  onMarkNoSpendToday,
  onToggleDisplayCurrency,
  partnerState,
  activeUser,
  partnerUser,
  users,
  onSelectTx,
  onOpenAdd,
  onGoPartnerTab
}) {
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'expense' | 'income'
  const [searchQuery, setSearchQuery] = useState('');

  const isLinked = partnerState.status === 'linked' && Boolean(partnerUser);
  const isLockedScope = !isLinked && (scope === 'partner' || scope === 'combined');
  const partnerName = partnerUser?.name || 'ដៃគូ';

  const catMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  // Scope + Month filtered transactions
  const scopedMonthTxs = useMemo(() => {
    if (isLockedScope) return [];
    return transactions
      .filter((tx) => tx.date.startsWith(monthKey))
      .filter((tx) => {
        if (scope === 'personal') return tx.userId === activeUser.id;
        if (scope === 'partner') return partnerUser && tx.userId === partnerUser.id;
        return true; // combined
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id.localeCompare(a.id)));
  }, [transactions, monthKey, scope, activeUser.id, partnerUser, isLockedScope]);

  const totals = useMemo(() => {
    let incomeUSD = 0;
    let expenseUSD = 0;
    let activeExpUSD = 0;
    let partnerExpUSD = 0;

    for (const tx of scopedMonthTxs) {
      const usd = toUSD(tx.amount, tx.currency, settings.exchangeRate);
      if (tx.type === 'income') {
        incomeUSD += usd;
      } else {
        expenseUSD += usd;
        if (tx.userId === activeUser.id) activeExpUSD += usd;
        else partnerExpUSD += usd;
      }
    }

    return {
      incomeUSD,
      expenseUSD,
      balanceUSD: incomeUSD - expenseUSD,
      activeExpUSD,
      partnerExpUSD
    };
  }, [scopedMonthTxs, settings.exchangeRate, activeUser.id]);

  // Apply search & type filter
  const visibleTxs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedMonthTxs.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (!q) return true;
      const catName = (catMap[tx.categoryId]?.name || tx.categorySnapshot?.name || '').toLowerCase();
      const note = (tx.note || '').toLowerCase();
      const person = (users[tx.userId]?.name || '').toLowerCase();
      return catName.includes(q) || note.includes(q) || person.includes(q);
    });
  }, [scopedMonthTxs, typeFilter, searchQuery, catMap, users]);

  // Group by date
  const groupedByDate = useMemo(() => {
    const map = new Map();
    for (const tx of visibleTxs) {
      if (!map.has(tx.date)) map.set(tx.date, []);
      map.get(tx.date).push(tx);
    }
    return Array.from(map.entries());
  }, [visibleTxs]);

  const activeBudgetUSD =
    scope === 'combined'
      ? combinedBudgetUSD
      : scope === 'partner'
        ? partnerBudgetUSD ?? 0
        : settings.monthlyBudgetUSD;
  const budgetPct = activeBudgetUSD > 0 ? Math.min(100, (totals.expenseUSD / activeBudgetUSD) * 100) : 0;
  const rawBudgetPct = activeBudgetUSD > 0 ? Math.round((totals.expenseUSD / activeBudgetUSD) * 100) : 0;

  const budgetLabel =
    scope === 'combined'
      ? `ថវិកាចំណាយរួមគ្នាប្រចាំខែ (${rawBudgetPct}%)`
      : scope === 'partner'
        ? `ថវិកាផ្ទាល់ខ្លួនរបស់ ${partnerName} (${rawBudgetPct}%)`
        : `ថវិកាចំណាយផ្ទាល់ខ្លួន (${rawBudgetPct}%)`;

  const secondaryBalance =
    settings.displayCurrency === 'USD'
      ? `≈ ${formatKHR(totals.balanceUSD * settings.exchangeRate)}`
      : `≈ ${formatUSD(totals.balanceUSD)}`;

  const scopeTitle =
    scope === 'personal'
      ? `សល់សុទ្ធរបស់ ${activeUser.name}`
      : scope === 'partner'
        ? `សល់សុទ្ធរបស់ ${partnerName}`
        : 'សល់សុទ្ធរួមគ្នា (ទាំងពីរនាក់)';

  const totalSplitExp = totals.activeExpUSD + totals.partnerExpUSD;
  const activeSharePct = totalSplitExp > 0 ? (totals.activeExpUSD / totalSplitExp) * 100 : 50;

  // Daily check-in reminder state (for personal view)
  const todayStr = getTodayStr();
  const hasRecordedToday =
    lastRecordDate === todayStr ||
    transactions.some((tx) => tx.userId === activeUser.id && tx.date === todayStr);
  const isNoSpendToday = noSpendDate === todayStr;
  const isCheckedInToday = hasRecordedToday || isNoSpendToday;

  const isPastReminderTime = (() => {
    if (!reminder?.startTime) return false;
    const [h, m] = reminder.startTime.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return false;
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes() >= h * 60 + m;
  })();

  const showUrgentReminder = scope === 'personal' && !isCheckedInToday && reminder?.enabled && isPastReminderTime;

  return (
    <>
      {/* Top Scope Switcher + Month Picker */}
      <div className="top-controls">
        <div className="scope-switcher" role="tablist" aria-label="របៀបមើលបញ្ជី">
          <button
            type="button"
            className={`scope-btn ${scope === 'personal' ? 'active' : ''}`}
            onClick={() => setScope('personal')}
          >
            <User size={15} />
            ផ្ទាល់ខ្លួន
          </button>
          <button
            type="button"
            className={`scope-btn ${scope === 'partner' ? 'active scope-partner' : ''}`}
            onClick={() => setScope('partner')}
          >
            <HeartHandshake size={15} />
            {partnerName}
            {!isLinked && <Lock size={12} style={{ opacity: 0.7 }} />}
          </button>
          <button
            type="button"
            className={`scope-btn ${scope === 'combined' ? 'active scope-combined' : ''}`}
            onClick={() => setScope('combined')}
          >
            <Users size={15} />
            រួមគ្នា
            {!isLinked && <Lock size={12} style={{ opacity: 0.7 }} />}
          </button>
        </div>

        <div className="month-picker">
          <button
            type="button"
            className="month-arrow"
            onClick={() => setMonthKey(shiftMonth(monthKey, -1))}
            aria-label="ខែមុន"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="month-label">{formatMonthKhmer(monthKey)}</span>
          <button
            type="button"
            className="month-arrow"
            onClick={() => setMonthKey(shiftMonth(monthKey, 1))}
            aria-label="ខែបន្ទាប់"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* Locked State when Partner not linked yet */}
      {isLockedScope ? (
        <div className="card">
          <div className="empty-box">
            <div className="empty-icon">
              <HeartHandshake size={26} />
            </div>
            <h3 style={{ margin: '4px 0 0', color: 'var(--text)', fontSize: 17 }}>
              មិនទាន់បានភ្ជាប់គណនីជាមួយដៃគូនៅឡើយទេ
            </h3>
            <p style={{ margin: 0, maxWidth: 400, fontSize: 13.5 }}>
              ដើម្បីមើលបញ្ជីរបស់ដៃគូ ឬមើលសរុបរួមគ្នាទាំងពីរនាក់ សូមផ្ញើសំណើភ្ជាប់គណនី និងឱ្យដៃគូយល់ព្រមជាមុនសិន។
            </p>
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 8 }}
              onClick={onGoPartnerTab}
            >
              ទៅទំព័រភ្ជាប់គណនីដៃគូ
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Urgent Red Daily Reminder Banner when past user's chosen time and not yet recorded today */}
          {showUrgentReminder && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                padding: '14px 16px',
                borderRadius: 16,
                background: 'var(--expense-soft)',
                border: '1px solid rgba(225, 29, 72, 0.28)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--expense)' }}>
                <BellRing size={20} style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    ថ្ងៃនេះអ្នកមិនទាន់បានកត់ចំណូល-ចំណាយទេ!
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    ដល់ម៉ោងរំលឹក ({reminder.startTime}) ហើយ — កត់ឥឡូវ ឬចុច Check-in ដើម្បីឈប់រោទ៍រំលឹក
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAdd}>
                  <Plus size={14} />
                  កត់ឥឡូវ
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onMarkNoSpendToday}
                >
                  <CheckCircle2 size={14} />
                  ថ្ងៃនេះអត់បានចាយ
                </button>
              </div>
            </div>
          )}

          {/* Subtle Check-in pill when reminder is enabled, before reminder time, or already checked in */}
          {scope === 'personal' && reminder?.enabled && !showUrgentReminder && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                padding: '10px 14px',
                borderRadius: 14,
                background: isCheckedInToday ? 'var(--income-soft)' : 'var(--surface)',
                border: '1px solid var(--border)',
                fontSize: 13
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  color: isCheckedInToday ? 'var(--income)' : 'var(--text-secondary)',
                  fontWeight: 600
                }}
              >
                {isCheckedInToday ? <CheckCircle2 size={16} /> : <BellRing size={15} />}
                {hasRecordedToday
                  ? 'ថ្ងៃនេះបានកត់ចំណូល-ចំណាយរួចហើយ (ឈប់រំលឹកស្វ័យប្រវត្តិ)'
                  : isNoSpendToday
                    ? 'បាន Check-in ថា «ថ្ងៃនេះអត់បានចាយ» រួចហើយ'
                    : `ម៉ោងរំលឹកថ្ងៃនេះ៖ ${reminder.startTime} (រៀងរាល់ ${reminder.intervalMinutes} នាទី)`}
              </span>
              {!isCheckedInToday && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onMarkNoSpendToday}
                >
                  ថ្ងៃនេះអត់បានចាយ
                </button>
              )}
            </div>
          )}

          {/* Hero Balance Card */}
          <section
            className={`hero-card ${
              scope === 'partner' ? 'partner-mode' : scope === 'combined' ? 'combined-mode' : ''
            }`}
          >
            <div className="hero-top">
              <div>
                <div className="hero-label">
                  {scopeTitle} • {formatMonthKhmer(monthKey)}
                </div>
                <div className="hero-balance num">
                  {formatByDisplayCurrency(
                    totals.balanceUSD,
                    settings.displayCurrency,
                    settings.exchangeRate
                  )}
                </div>
                <div className="hero-secondary-amt num">{secondaryBalance}</div>
              </div>
              <button
                type="button"
                className="currency-pill"
                onClick={onToggleDisplayCurrency}
                title="ចុចដើម្បីប្តូររូបិយប័ណ្ណបង្ហាញ"
              >
                បង្ហាញ៖ {settings.displayCurrency === 'USD' ? '$ ដុល្លារ' : '៛ រៀល'}
              </button>
            </div>

            <div className="hero-metrics">
              <div className="hero-metric-box">
                <div className="metric-icon inc">
                  <ArrowDownLeft size={19} />
                </div>
                <div>
                  <div className="metric-label">ចំណូលសរុប</div>
                  <div className="metric-val num">
                    {formatByDisplayCurrency(
                      totals.incomeUSD,
                      settings.displayCurrency,
                      settings.exchangeRate
                    )}
                  </div>
                </div>
              </div>

              <div className="hero-metric-box">
                <div className="metric-icon exp">
                  <ArrowUpRight size={19} />
                </div>
                <div>
                  <div className="metric-label">ចំណាយសរុប</div>
                  <div className="metric-val num">
                    {formatByDisplayCurrency(
                      totals.expenseUSD,
                      settings.displayCurrency,
                      settings.exchangeRate
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Combined Mode Couple Contribution Split */}
            {scope === 'combined' && (
              <div className="couple-split-strip">
                <div className="couple-split-row">
                  <span className="split-person">
                    <span className="split-dot" style={{ background: '#5EEAD4' }} />
                    <span>
                      {activeUser.name}៖{' '}
                      <strong className="num">
                        {formatByDisplayCurrency(
                          totals.activeExpUSD,
                          settings.displayCurrency,
                          settings.exchangeRate
                        )}
                      </strong>
                    </span>
                  </span>
                  <span className="split-person">
                    <span className="split-dot" style={{ background: '#A5B4FC' }} />
                    <span>
                      {partnerName}៖{' '}
                      <strong className="num">
                        {formatByDisplayCurrency(
                          totals.partnerExpUSD,
                          settings.displayCurrency,
                          settings.exchangeRate
                        )}
                      </strong>
                    </span>
                  </span>
                </div>
                <div className="split-bar">
                  <div style={{ width: `${activeSharePct}%`, background: '#5EEAD4' }} />
                  <div style={{ width: `${100 - activeSharePct}%`, background: '#A5B4FC' }} />
                </div>
              </div>
            )}

            {/* Slim Monthly Budget Bar */}
            {activeBudgetUSD > 0 && (
              <div className="budget-strip">
                <div className="budget-strip-head">
                  <span>{budgetLabel}</span>
                  <span className="num">
                    {formatByDisplayCurrency(
                      totals.expenseUSD,
                      settings.displayCurrency,
                      settings.exchangeRate
                    )}{' '}
                    /{' '}
                    {formatByDisplayCurrency(
                      activeBudgetUSD,
                      settings.displayCurrency,
                      settings.exchangeRate
                    )}
                  </span>
                </div>
                <div className="budget-track">
                  <div
                    className={`budget-fill ${
                      rawBudgetPct >= 100 ? 'over' : rawBudgetPct >= 80 ? 'warn' : ''
                    }`}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Daily Transactions Section */}
          <section className="card">
            <div className="section-header">
              <div>
                <h2 className="section-title">ប្រវត្តិចំណូលចំណាយប្រចាំថ្ងៃ</h2>
                <span className="section-sub">
                  សរុប {visibleTxs.length} កំណត់ត្រា ក្នុង{formatMonthKhmer(monthKey)}
                </span>
              </div>
              {scope === 'personal' && (
                <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAdd}>
                  <Plus size={15} />
                  កត់ថ្មី
                </button>
              )}
            </div>

            <div className="filter-bar">
              <div className="filter-pills">
                <button
                  type="button"
                  className={`pill-btn ${typeFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setTypeFilter('all')}
                >
                  ទាំងអស់
                </button>
                <button
                  type="button"
                  className={`pill-btn ${typeFilter === 'expense' ? 'active' : ''}`}
                  onClick={() => setTypeFilter('expense')}
                >
                  ចំណាយ
                </button>
                <button
                  type="button"
                  className={`pill-btn ${typeFilter === 'income' ? 'active' : ''}`}
                  onClick={() => setTypeFilter('income')}
                >
                  ចំណូល
                </button>
              </div>

              <div className="search-box">
                <Search size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                <input
                  type="text"
                  placeholder="ស្វែងរកចំណាំ ឬប្រភេទ..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {groupedByDate.length === 0 ? (
              <div className="empty-box">
                <div className="empty-icon">
                  <Search size={22} />
                </div>
                <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text)' }}>
                  មិនមានកំណត់ត្រាទេ
                </div>
                <div style={{ fontSize: 13 }}>
                  {scope === 'personal'
                    ? 'ចុចប៊ូតុង + ដើម្បីចាប់ផ្តើមកត់ចំណូល ឬចំណាយដំបូងរបស់អ្នក'
                    : 'មិនទាន់មានទិន្នន័យសម្រាប់ខែនេះទេ'}
                </div>
              </div>
            ) : (
              <div className="tx-groups">
                {groupedByDate.map(([dateStr, items]) => {
                  const dayExpUSD = items
                    .filter((i) => i.type === 'expense')
                    .reduce((sum, i) => sum + toUSD(i.amount, i.currency, settings.exchangeRate), 0);

                  return (
                    <div key={dateStr}>
                      <div className="tx-date-header">
                        <span>{formatDateGroupKhmer(dateStr)}</span>
                        {dayExpUSD > 0 && (
                          <span className="num">
                            ចំណាយ៖{' '}
                            {formatByDisplayCurrency(
                              dayExpUSD,
                              settings.displayCurrency,
                              settings.exchangeRate
                            )}
                          </span>
                        )}
                      </div>

                      <div className="tx-list">
                        {items.map((tx) => {
                          const cat = catMap[tx.categoryId] || tx.categorySnapshot || {
                            name: 'ផ្សេងៗ',
                            icon: 'Tag',
                            color: '#64748B'
                          };
                          const owner = users[tx.userId];
                          const usdVal = toUSD(tx.amount, tx.currency, settings.exchangeRate);

                          return (
                            <button
                              key={tx.id}
                              type="button"
                              className="tx-item"
                              onClick={() => onSelectTx(tx)}
                            >
                              <div
                                className="tx-icon-wrap"
                                style={{ background: `${cat.color}16`, color: cat.color }}
                              >
                                <CategoryIcon name={cat.icon} size={19} />
                              </div>

                              <div className="tx-main">
                                <div className="tx-title-row">
                                  <span className="tx-cat-name">{cat.name}</span>
                                  {scope === 'combined' && owner && (
                                    <span
                                      className="person-tag"
                                      style={{
                                        background: `${owner.color}18`,
                                        color: owner.color
                                      }}
                                    >
                                      {owner.name}
                                    </span>
                                  )}
                                </div>
                                {tx.note && <div className="tx-note">{tx.note}</div>}
                              </div>

                              <div className="tx-amounts">
                                <div className={`tx-amt-primary num ${tx.type}`}>
                                  {formatOriginalAmount(tx)}
                                </div>
                                {tx.currency === 'KHR' && (
                                  <div className="tx-amt-sub num">≈ {formatUSD(usdVal)}</div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
