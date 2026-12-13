import React, { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  TrendingDown,
  TrendingUp,
  User,
  Users,
  HeartHandshake,
  Lock
} from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';
import {
  formatMonthKhmer,
  formatByDisplayCurrency,
  toUSD,
  shiftMonth,
  exportTransactionsCSV
} from '../utils/format';

export function SummaryView({
  scope,
  setScope,
  monthKey,
  setMonthKey,
  transactions,
  categories,
  settings,
  partnerState,
  activeUser,
  partnerUser,
  users,
  onGoPartnerTab,
  onNotify
}) {
  const isLinked = partnerState.status === 'linked' && Boolean(partnerUser);
  const isLockedScope = !isLinked && (scope === 'partner' || scope === 'combined');
  const partnerName = partnerUser?.name || 'ដៃគូ';

  const catMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filterByScope = (list) =>
    list.filter((tx) => {
      if (scope === 'personal') return tx.userId === activeUser.id;
      if (scope === 'partner') return partnerUser && tx.userId === partnerUser.id;
      return true;
    });

  const monthTxs = useMemo(() => {
    if (isLockedScope) return [];
    return filterByScope(transactions.filter((tx) => tx.date.startsWith(monthKey)));
  }, [transactions, monthKey, scope, activeUser.id, partnerUser, isLockedScope]);

  const prevMonthKey = shiftMonth(monthKey, -1);
  const prevMonthExpUSD = useMemo(() => {
    if (isLockedScope) return 0;
    return filterByScope(transactions.filter((tx) => tx.date.startsWith(prevMonthKey)))
      .filter((tx) => tx.type === 'expense')
      .reduce((sum, tx) => sum + toUSD(tx.amount, tx.currency, settings.exchangeRate), 0);
  }, [transactions, prevMonthKey, scope, activeUser.id, partnerUser, settings.exchangeRate, isLockedScope]);

  const stats = useMemo(() => {
    let incomeUSD = 0;
    let expenseUSD = 0;
    const expByCat = new Map();
    const incByCat = new Map();
    const catSnapshots = {};
    const weekly = [0, 0, 0, 0];
    const perUser = {
      [activeUser.id]: { income: 0, expense: 0 }
    };
    if (partnerUser) {
      perUser[partnerUser.id] = { income: 0, expense: 0 };
    }

    for (const tx of monthTxs) {
      if (tx.categorySnapshot) catSnapshots[tx.categoryId] = tx.categorySnapshot;
      const usd = toUSD(tx.amount, tx.currency, settings.exchangeRate);
      if (perUser[tx.userId]) {
        perUser[tx.userId][tx.type] += usd;
      }

      if (tx.type === 'income') {
        incomeUSD += usd;
        const curr = incByCat.get(tx.categoryId) || { amountUSD: 0, count: 0 };
        curr.amountUSD += usd;
        curr.count += 1;
        incByCat.set(tx.categoryId, curr);
      } else {
        expenseUSD += usd;
        const curr = expByCat.get(tx.categoryId) || { amountUSD: 0, count: 0 };
        curr.amountUSD += usd;
        curr.count += 1;
        expByCat.set(tx.categoryId, curr);

        const day = Number(tx.date.slice(8, 10)) || 1;
        const weekIdx = Math.min(3, Math.floor((day - 1) / 7));
        weekly[weekIdx] += usd;
      }
    }

    const expenseBreakdown = Array.from(expByCat.entries())
      .map(([catId, data]) => ({
        cat: catMap[catId] || catSnapshots[catId] || { id: catId, name: 'ផ្សេងៗ', icon: 'Tag', color: '#64748B' },
        ...data,
        pct: expenseUSD > 0 ? (data.amountUSD / expenseUSD) * 100 : 0
      }))
      .sort((a, b) => b.amountUSD - a.amountUSD);

    const incomeBreakdown = Array.from(incByCat.entries())
      .map(([catId, data]) => ({
        cat: catMap[catId] || catSnapshots[catId] || { id: catId, name: 'ចំណូលផ្សេងៗ', icon: 'Wallet', color: '#059669' },
        ...data,
        pct: incomeUSD > 0 ? (data.amountUSD / incomeUSD) * 100 : 0
      }))
      .sort((a, b) => b.amountUSD - a.amountUSD);

    const balanceUSD = incomeUSD - expenseUSD;
    const savingsRate = incomeUSD > 0 ? Math.round((balanceUSD / incomeUSD) * 100) : 0;

    return {
      incomeUSD,
      expenseUSD,
      balanceUSD,
      savingsRate,
      expenseBreakdown,
      incomeBreakdown,
      weekly,
      maxWeek: Math.max(...weekly, 1),
      perUser
    };
  }, [monthTxs, settings.exchangeRate, catMap, activeUser.id, partnerUser]);

  const momDiff = stats.expenseUSD - prevMonthExpUSD;
  const momPct = prevMonthExpUSD > 0 ? Math.round((Math.abs(momDiff) / prevMonthExpUSD) * 100) : null;

  const handleExport = () => {
    exportTransactionsCSV(monthTxs, categories, users, settings.exchangeRate, monthKey);
    onNotify('បានទាញយកឯកសារ CSV រួចរាល់!');
  };

  return (
    <>
      <div className="top-controls">
        <div className="scope-switcher">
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

      {isLockedScope ? (
        <div className="card">
          <div className="empty-box">
            <div className="empty-icon">
              <HeartHandshake size={26} />
            </div>
            <h3 style={{ margin: '4px 0 0', color: 'var(--text)', fontSize: 17 }}>
              ភ្ជាប់គណនីដៃគូដើម្បីមើលរបាយការណ៍រួម
            </h3>
            <p style={{ margin: 0, maxWidth: 400, fontSize: 13.5 }}>
              ក្រោយពេលដៃគូយល់ព្រមភ្ជាប់ អ្នកនឹងឃើញរបាយការណ៍សរុបប្រចាំខែរបស់ទាំងពីរនាក់នៅទីនេះ។
            </p>
            <button type="button" className="btn btn-primary" onClick={onGoPartnerTab}>
              ទៅទំព័រដៃគូ
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Clean Header + Export */}
          <div className="section-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="section-title" style={{ fontSize: 19 }}>
                របាយការណ៍សរុប • {formatMonthKhmer(monthKey)}
              </h2>
              <div style={{ marginTop: 6 }}>
                {momPct !== null && (
                  <span className={`mom-badge ${momDiff <= 0 ? 'good' : 'warn'}`}>
                    {momDiff <= 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />}
                    {momDiff <= 0
                      ? `ចំណាយតិចជាង${formatMonthKhmer(prevMonthKey)} ${momPct}%`
                      : `ចំណាយច្រើនជាង${formatMonthKhmer(prevMonthKey)} ${momPct}%`}
                  </span>
                )}
              </div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExport}>
              <Download size={15} />
              Export CSV
            </button>
          </div>

          {/* 3 Clean KPI Cards */}
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">ចំណូលសរុប</div>
              <div className="kpi-value inc num">
                {formatByDisplayCurrency(
                  stats.incomeUSD,
                  settings.displayCurrency,
                  settings.exchangeRate
                )}
              </div>
              <div className="kpi-sub">{stats.incomeBreakdown.length} ប្រភពចំណូល</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">ចំណាយសរុប</div>
              <div className="kpi-value exp num">
                {formatByDisplayCurrency(
                  stats.expenseUSD,
                  settings.displayCurrency,
                  settings.exchangeRate
                )}
              </div>
              <div className="kpi-sub">{stats.expenseBreakdown.length} ប្រភេទចំណាយ</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">សល់សុទ្ធប្រចាំខែ</div>
              <div className="kpi-value num">
                {formatByDisplayCurrency(
                  stats.balanceUSD,
                  settings.displayCurrency,
                  settings.exchangeRate
                )}
              </div>
              <div className="kpi-sub">
                {stats.incomeUSD > 0 ? `អត្រាសន្សំបាន ${stats.savingsRate}%` : 'មិនទាន់មានចំណូល'}
              </div>
            </div>
          </div>

          {/* Combined Couple Comparison Card (Clean Numbers, No Donut Chart) */}
          {scope === 'combined' && partnerUser && (
            <section className="card">
              <div className="section-header">
                <h3 className="section-title">សង្ខេបតាមសមាជិកទាំងពីរ</h3>
                <span className="section-sub">បំបែកយ៉ាងច្បាស់ពីអ្នកចំណាយនីមួយៗ</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                {[activeUser, partnerUser].map((u) => {
                  const data = stats.perUser[u.id] || { income: 0, expense: 0 };
                  const pct = stats.expenseUSD > 0 ? Math.round((data.expense / stats.expenseUSD) * 100) : 0;
                  return (
                    <div
                      key={u.id}
                      style={{
                        padding: 16,
                        borderRadius: 16,
                        background: 'var(--surface-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div className="avatar-circle sm" style={{ background: u.color }}>
                            {u.initials}
                          </div>
                          <strong>{u.name}</strong>
                        </div>
                        <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                          {pct}% នៃចំណាយរួម
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                        <span style={{ color: 'var(--text-muted)' }}>ចំណូល</span>
                        <span className="num" style={{ color: 'var(--income)', fontWeight: 600 }}>
                          {formatByDisplayCurrency(data.income, settings.displayCurrency, settings.exchangeRate)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                        <span style={{ color: 'var(--text-muted)' }}>ចំណាយ</span>
                        <span className="num" style={{ fontWeight: 700 }}>
                          {formatByDisplayCurrency(data.expense, settings.displayCurrency, settings.exchangeRate)}
                        </span>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${pct}%`, background: u.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Ranked Category Expense Breakdown (Clean Horizontal Bars — NO Donut Chart) */}
          <section className="card">
            <div className="section-header">
              <div>
                <h3 className="section-title">ចំណាយតាមប្រភេទ (ច្រើនទៅតិច)</h3>
                <span className="section-sub">មើលច្បាស់ថាលុយចេញទៅលើអ្វីច្រើនជាងគេក្នុងខែនេះ</span>
              </div>
            </div>

            {stats.expenseBreakdown.length === 0 ? (
              <div className="empty-box" style={{ padding: '24px 12px' }}>
                <div>មិនទាន់មានចំណាយក្នុងខែនេះទេ</div>
              </div>
            ) : (
              <div className="breakdown-list">
                {stats.expenseBreakdown.map((item) => (
                  <div key={item.cat.id} className="breakdown-row">
                    <div className="breakdown-top">
                      <div className="breakdown-left">
                        <div
                          className="breakdown-icon"
                          style={{ background: `${item.cat.color}18`, color: item.cat.color }}
                        >
                          <CategoryIcon name={item.cat.icon} size={17} />
                        </div>
                        <div>
                          <div className="breakdown-name">{item.cat.name}</div>
                          <div className="breakdown-count">{item.count} ដង</div>
                        </div>
                      </div>
                      <div className="breakdown-right">
                        <span className="breakdown-amt num">
                          {formatByDisplayCurrency(
                            item.amountUSD,
                            settings.displayCurrency,
                            settings.exchangeRate
                          )}
                        </span>
                        <span className="breakdown-pct num">{Math.round(item.pct)}%</span>
                      </div>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${item.pct}%`, background: item.cat.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Clean Weekly Spend Overview */}
          <section className="card">
            <div className="section-header">
              <div>
                <h3 className="section-title">ចំណាយតាមសប្តាហ៍ក្នុងខែ</h3>
                <span className="section-sub">តាមដានសប្តាហ៍ណាចាយច្រើនជាងគេ</span>
              </div>
            </div>

            <div className="weekly-list">
              {['សប្តាហ៍ទី ១ (១–៧)', 'សប្តាហ៍ទី ២ (៨–១៤)', 'សប្តាហ៍ទី ៣ (១៥–២១)', 'សប្តាហ៍ទី ៤ (២២–ចុងខែ)'].map(
                (label, idx) => {
                  const val = stats.weekly[idx];
                  const width = stats.maxWeek > 0 ? (val / stats.maxWeek) * 100 : 0;
                  return (
                    <div key={label} className="week-row">
                      <span className="week-label">{label}</span>
                      <div className="progress-track" style={{ height: 9 }}>
                        <div
                          className="progress-fill"
                          style={{
                            width: `${width}%`,
                            background: scope === 'partner' ? 'var(--partner)' : 'var(--brand)'
                          }}
                        />
                      </div>
                      <span className="week-val num">
                        {formatByDisplayCurrency(val, settings.displayCurrency, settings.exchangeRate)}
                      </span>
                    </div>
                  );
                }
              )}
            </div>
          </section>

          {/* Income Sources (if any) */}
          {stats.incomeBreakdown.length > 0 && (
            <section className="card">
              <div className="section-header">
                <h3 className="section-title">ប្រភពចំណូលក្នុងខែ</h3>
              </div>
              <div className="breakdown-list">
                {stats.incomeBreakdown.map((item) => (
                  <div key={item.cat.id} className="breakdown-row">
                    <div className="breakdown-top">
                      <div className="breakdown-left">
                        <div
                          className="breakdown-icon"
                          style={{ background: `${item.cat.color}18`, color: item.cat.color }}
                        >
                          <CategoryIcon name={item.cat.icon} size={17} />
                        </div>
                        <div>
                          <div className="breakdown-name">{item.cat.name}</div>
                          <div className="breakdown-count">{item.count} ដង</div>
                        </div>
                      </div>
                      <div className="breakdown-right">
                        <span className="breakdown-amt num" style={{ color: 'var(--income)' }}>
                          +
                          {formatByDisplayCurrency(
                            item.amountUSD,
                            settings.displayCurrency,
                            settings.exchangeRate
                          )}
                        </span>
                        <span className="breakdown-pct num">{Math.round(item.pct)}%</span>
                      </div>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${item.pct}%`, background: 'var(--income)' }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
