export const DEFAULT_USERS = {
  husband: {
    id: 'husband',
    name: 'គីមហ៊ុន',
    roleLabel: 'ស្វាមី',
    email: 'kimhun@gmail.com',
    inviteCode: 'KH-8492',
    color: '#0F766E',
    initials: 'គហ'
  },
  wife: {
    id: 'wife',
    name: 'ភរិយា',
    roleLabel: 'ភរិយា',
    email: 'wife@gmail.com',
    inviteCode: 'WF-3107',
    color: '#6366F1',
    initials: 'ភយ'
  }
};

export const DEFAULT_CATEGORIES = [
  // Expense categories
  { id: 'food', name: 'ម្ហូបអាហារ', type: 'expense', icon: 'Utensils', color: '#EA580C' },
  { id: 'coffee', name: 'កាហ្វេ & ភេសជ្ជៈ', type: 'expense', icon: 'Coffee', color: '#92400E' },
  { id: 'transport', name: 'សាំង & ដំណើរ', type: 'expense', icon: 'Fuel', color: '#0284C7' },
  { id: 'shopping', name: 'ទិញឥវ៉ាន់', type: 'expense', icon: 'ShoppingBag', color: '#DB2777' },
  { id: 'bills', name: 'ទឹក ភ្លើង & ផ្ទះ', type: 'expense', icon: 'Home', color: '#7C3AED' },
  { id: 'family', name: 'ផ្សារ & ផ្ទះបាយ', type: 'expense', icon: 'ShoppingCart', color: '#0D9488' },
  { id: 'health', name: 'សុខភាព', type: 'expense', icon: 'HeartPulse', color: '#DC2626' },
  { id: 'fun', name: 'កម្សាន្ត', type: 'expense', icon: 'Sparkles', color: '#CA8A04' },
  { id: 'other_exp', name: 'ចំណាយផ្សេងៗ', type: 'expense', icon: 'MoreHorizontal', color: '#64748B' },

  // Income categories
  { id: 'salary', name: 'ប្រាក់ខែ', type: 'income', icon: 'Briefcase', color: '#059669' },
  { id: 'business', name: 'ចំណូលបន្ថែម', type: 'income', icon: 'TrendingUp', color: '#0F766E' },
  { id: 'bonus', name: 'ប្រាក់រង្វាន់', type: 'income', icon: 'Gift', color: '#0284C7' },
  { id: 'other_inc', name: 'ចំណូលផ្សេងៗ', type: 'income', icon: 'Wallet', color: '#6366F1' }
];

export const INITIAL_TRANSACTIONS = [
  // === December 2026 (Current Month — local date 2026-12-13) ===
  // Husband transactions
  {
    id: 'tx-101',
    userId: 'husband',
    type: 'income',
    amount: 1450,
    currency: 'USD',
    categoryId: 'salary',
    note: 'ប្រាក់ខែខែធ្នូ',
    date: '2026-12-01'
  },
  {
    id: 'tx-102',
    userId: 'husband',
    type: 'expense',
    amount: 28,
    currency: 'USD',
    categoryId: 'bills',
    note: 'ថ្លៃអ៊ីនធឺណិតផ្ទះ',
    date: '2026-12-02'
  },
  {
    id: 'tx-103',
    userId: 'husband',
    type: 'expense',
    amount: 185000,
    currency: 'KHR',
    categoryId: 'bills',
    note: 'ថ្លៃភ្លើងប្រចាំខែ',
    date: '2026-12-04'
  },
  {
    id: 'tx-104',
    userId: 'husband',
    type: 'expense',
    amount: 35,
    currency: 'USD',
    categoryId: 'transport',
    note: 'ចាក់សាំងពេញធុង',
    date: '2026-12-06'
  },
  {
    id: 'tx-105',
    userId: 'husband',
    type: 'income',
    amount: 260,
    currency: 'USD',
    categoryId: 'business',
    note: 'ចំណូលការងារសរសេរ',
    date: '2026-12-08'
  },
  {
    id: 'tx-106',
    userId: 'husband',
    type: 'expense',
    amount: 42.5,
    currency: 'USD',
    categoryId: 'food',
    note: 'ញ៉ាំអាហារពេលល្ងាចជាមួយគ្នា',
    date: '2026-12-10'
  },
  {
    id: 'tx-107',
    userId: 'husband',
    type: 'expense',
    amount: 12000,
    currency: 'KHR',
    categoryId: 'coffee',
    note: 'កាហ្វេទឹកដោះគោពេលព្រឹក',
    date: '2026-12-12'
  },
  {
    id: 'tx-108',
    userId: 'husband',
    type: 'expense',
    amount: 18.5,
    currency: 'USD',
    categoryId: 'food',
    note: 'អាហារថ្ងៃត្រង់',
    date: '2026-12-12'
  },
  {
    id: 'tx-109',
    userId: 'husband',
    type: 'expense',
    amount: 10000,
    currency: 'KHR',
    categoryId: 'coffee',
    note: 'កាហ្វេ Brown',
    date: '2026-12-13'
  },
  {
    id: 'tx-110',
    userId: 'husband',
    type: 'expense',
    amount: 24,
    currency: 'USD',
    categoryId: 'transport',
    note: 'ចាក់សាំង & លាងឡាន',
    date: '2026-12-13'
  },

  // Wife transactions — December 2026
  {
    id: 'tx-201',
    userId: 'wife',
    type: 'income',
    amount: 980,
    currency: 'USD',
    categoryId: 'salary',
    note: 'ប្រាក់ខែខែធ្នូ',
    date: '2026-12-01'
  },
  {
    id: 'tx-202',
    userId: 'wife',
    type: 'expense',
    amount: 145000,
    currency: 'KHR',
    categoryId: 'family',
    note: 'ទិញម្ហូបផ្សារ និងបន្លែផ្លែឈើ',
    date: '2026-12-03'
  },
  {
    id: 'tx-203',
    userId: 'wife',
    type: 'expense',
    amount: 54,
    currency: 'USD',
    categoryId: 'shopping',
    note: 'ទិញរបស់ប្រើប្រាស់ក្នុងផ្ទះ Aeon',
    date: '2026-12-07'
  },
  {
    id: 'tx-204',
    userId: 'wife',
    type: 'expense',
    amount: 32,
    currency: 'USD',
    categoryId: 'health',
    note: 'វីតាមីន និងថ្នាំពេទ្យ',
    date: '2026-12-09'
  },
  {
    id: 'tx-205',
    userId: 'wife',
    type: 'expense',
    amount: 88000,
    currency: 'KHR',
    categoryId: 'family',
    note: 'ទិញអង្ករ និងគ្រឿងទេស',
    date: '2026-12-11'
  },
  {
    id: 'tx-206',
    userId: 'wife',
    type: 'expense',
    amount: 16000,
    currency: 'KHR',
    categoryId: 'coffee',
    note: 'តែបៃតង និងនំ',
    date: '2026-12-12'
  },
  {
    id: 'tx-207',
    userId: 'wife',
    type: 'expense',
    amount: 26.5,
    currency: 'USD',
    categoryId: 'food',
    note: 'ទិញបង្អែម និងអាហារពេលល្ងាច',
    date: '2026-12-13'
  },

  // === November 2026 (Previous month for comparison & switching) ===
  {
    id: 'tx-301',
    userId: 'husband',
    type: 'income',
    amount: 1450,
    currency: 'USD',
    categoryId: 'salary',
    note: 'ប្រាក់ខែខែវិច្ឆិកា',
    date: '2026-11-01'
  },
  {
    id: 'tx-302',
    userId: 'husband',
    type: 'expense',
    amount: 195000,
    currency: 'KHR',
    categoryId: 'bills',
    note: 'ថ្លៃភ្លើង និងទឹក',
    date: '2026-11-05'
  },
  {
    id: 'tx-303',
    userId: 'husband',
    type: 'expense',
    amount: 82,
    currency: 'USD',
    categoryId: 'food',
    note: 'អាហារប្រចាំសប្តាហ៍',
    date: '2026-11-12'
  },
  {
    id: 'tx-304',
    userId: 'husband',
    type: 'expense',
    amount: 65,
    currency: 'USD',
    categoryId: 'transport',
    note: 'ចាក់សាំងពេញខែ',
    date: '2026-11-18'
  },
  {
    id: 'tx-305',
    userId: 'husband',
    type: 'expense',
    amount: 45,
    currency: 'USD',
    categoryId: 'fun',
    note: 'មើលកុន និងដើរលេងចុងសប្តាហ៍',
    date: '2026-11-24'
  },
  {
    id: 'tx-306',
    userId: 'wife',
    type: 'income',
    amount: 980,
    currency: 'USD',
    categoryId: 'salary',
    note: 'ប្រាក់ខែខែវិច្ឆិកា',
    date: '2026-11-01'
  },
  {
    id: 'tx-307',
    userId: 'wife',
    type: 'expense',
    amount: 112,
    currency: 'USD',
    categoryId: 'family',
    note: 'ចំណាយផ្សារប្រចាំខែ',
    date: '2026-11-10'
  },
  {
    id: 'tx-308',
    userId: 'wife',
    type: 'expense',
    amount: 74,
    currency: 'USD',
    categoryId: 'shopping',
    note: 'សម្លៀកបំពាក់ និងស្បែកជើង',
    date: '2026-11-20'
  }
];

export const INITIAL_SETTINGS = {
  displayCurrency: 'USD',
  exchangeRate: 4000, // 1 USD = 4,000 KHR
  monthlyBudgetUSD: 600,
  combinedBudgetUSD: 1000,
  theme: 'light' // 'light' | 'dark'
};

export const INITIAL_REMINDER = {
  enabled: false,
  startTime: '20:00',
  stopTime: '23:00',
  intervalMinutes: 10,
  timezoneOffset: 420, // UTC+7 Phnom Penh
  lastNotifiedAt: 0,
  pushSubscriptions: []
};

export const INITIAL_PARTNER_STATE = {
  status: 'linked', // 'unlinked' | 'pending' | 'linked'
  requesterId: 'husband',
  targetEmail: 'wife@gmail.com',
  linkedAt: '2026-11-01'
};
