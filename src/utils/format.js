export const KHMER_MONTHS = [
  'មករា',
  'កុម្ភៈ',
  'មីនា',
  'មេសា',
  'ឧសភា',
  'មិថុនា',
  'កក្កដា',
  'សីហា',
  'កញ្ញា',
  'តុលា',
  'វិច្ឆិកា',
  'ធ្នូ'
];

export function getMonthKey(dateStr) {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftMonth(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthKhmer(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return `ខែ${KHMER_MONTHS[m - 1]} ${y}`;
}

export function formatDateGroupKhmer(dateStr) {
  const today = getTodayStr();
  if (dateStr === today) return 'ថ្ងៃនេះ';

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yStr = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;
  if (dateStr === yStr) return 'ម្សិលមិញ';

  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${KHMER_MONTHS[m - 1]} ${y}`;
}

export function toUSD(amount, currency, exchangeRate = 4000) {
  if (currency === 'KHR') return amount / exchangeRate;
  return amount;
}

export function formatUSD(val, showSign = false) {
  const abs = Math.abs(val);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });
  if (val < 0) return `-$${formatted}`;
  if (showSign && val > 0) return `+$${formatted}`;
  return `$${formatted}`;
}

export function formatKHR(val, showSign = false) {
  const rounded = Math.round(Math.abs(val));
  const formatted = rounded.toLocaleString('en-US');
  if (val < 0) return `-${formatted} ៛`;
  if (showSign && val > 0) return `+${formatted} ៛`;
  return `${formatted} ៛`;
}

export function formatByDisplayCurrency(amountUSD, displayCurrency, exchangeRate = 4000, showSign = false) {
  if (displayCurrency === 'KHR') {
    return formatKHR(amountUSD * exchangeRate, showSign);
  }
  return formatUSD(amountUSD, showSign);
}

export function formatOriginalAmount(tx) {
  const sign = tx.type === 'income' ? '+' : '-';
  if (tx.currency === 'KHR') {
    return `${sign}${Math.round(tx.amount).toLocaleString('en-US')} ៛`;
  }
  const formatted = tx.amount.toLocaleString('en-US', {
    minimumFractionDigits: tx.amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });
  return `${sign}$${formatted}`;
}

export function exportTransactionsCSV(transactions, categories, users, exchangeRate, monthKey) {
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const headers = ['កាលបរិច្ឆេទ', 'អ្នកកត់', 'ប្រភេទ', 'ផ្នែក', 'ចំនួនដើម', 'រូបិយប័ណ្ណ', 'គិតជាដុល្លារ (USD)', 'ចំណាំ'];

  const rows = transactions.map((tx) => {
    const usd = toUSD(tx.amount, tx.currency, exchangeRate).toFixed(2);
    const person = users[tx.userId]?.name || tx.userId;
    const typeLabel = tx.type === 'income' ? 'ចំណូល' : 'ចំណាយ';
    const catName = catMap[tx.categoryId] || tx.categorySnapshot?.name || tx.categoryId;
    const safeNote = `"${(tx.note || '').replace(/"/g, '""')}"`;
    return [tx.date, person, typeLabel, catName, tx.amount, tx.currency, usd, safeNote].join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `បញ្ជីចំណូលចំណាយ-${monthKey}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
