window.PayLogStorage = (function () {
  const KEYS = {
    entries: 'caanx_paylog_entries_v1',
    biz: 'caanx_paylog_biz_v1',
    categories: 'caanx_paylog_categories_v1',
    inventory: 'caanx_paylog_inventory_v1',
    contacts: 'caanx_paylog_contacts_v1',
    rates: 'caanx_paylog_fx_rates_v1'
  };

  // Offline fallback FX rates relative to 1 USD
  const DEFAULT_RATES = {
    USD: 1,
    KES: 129.5,
    EUR: 0.92,
    GBP: 0.79,
    UGX: 3700,
    TZS: 2650,
    NGN: 1550,
    ZAR: 18.2,
    CAD: 1.38,
    AUD: 1.52,
    JPY: 154.0,
    INR: 84.5,
    AED: 3.67,
    CHF: 0.88,
    CNY: 7.25
  };

  const SUPPORTED_CURRENCIES = Object.keys(DEFAULT_RATES);
  const SUPPORTED_LANGUAGES = [
    { code: 'en', label: 'English' },
    { code: 'sw', label: 'Kiswahili' },
    { code: 'fr', label: 'Français' },
    { code: 'es', label: 'Español' },
    { code: 'pt', label: 'Português' },
    { code: 'de', label: 'Deutsch' },
    { code: 'ar', label: 'العربية' },
    { code: 'zh', label: '中文' }
  ];

  const ZERO_DECIMAL = new Set(['KES', 'UGX', 'TZS', 'NGN', 'JPY', 'INR']);

  let lastStorageError = '';

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      lastStorageError = '';
      window.dispatchEvent(new CustomEvent('paylog:storage-change', { detail: { key } }));
      return true;
    } catch {
      lastStorageError = 'Storage full or blocked. Export a JSON backup and clear old entries.';
      return false;
    }
  }

  function getStorageError() {
    return lastStorageError;
  }

  function generateId(prefix) {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m]));
  }

  function getRates() {
    const saved = read(KEYS.rates, null);
    if (saved && typeof saved === 'object' && saved.USD) {
      return { ...DEFAULT_RATES, ...saved, USD: 1 };
    }
    return { ...DEFAULT_RATES };
  }

  function saveRates(rates) {
    if (!rates || typeof rates !== 'object') return;
    write(KEYS.rates, { ...DEFAULT_RATES, ...rates, USD: 1 });
  }

  function convert(amount, fromCurrency, toCurrency) {
    const n = Number(amount || 0);
    if (!n) return 0;
    const rates = getRates();
    const from = String(fromCurrency || 'KES').toUpperCase();
    const to = String(toCurrency || 'KES').toUpperCase();
    if (from === to) return n;

    const fromRate = Number(rates[from] || 1);
    const toRate = Number(rates[to] || 1);
    return (n / fromRate) * toRate;
  }

  async function refreshLiveRates() {
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD');
      if (!res.ok) return { ok: false, message: 'Using saved offline rates.' };
      const data = await res.json();
      if (data?.rates) {
        const next = {};
        SUPPORTED_CURRENCIES.forEach((code) => {
          if (data.rates[code]) next[code] = Number(data.rates[code]);
        });
        saveRates(next);
        return { ok: true, message: 'Live FX rates updated.' };
      }
      return { ok: false, message: 'Invalid rate response.' };
    } catch {
      return { ok: false, message: 'Offline — using saved FX rates.' };
    }
  }

  function normalizeEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const type = String(raw.type || 'sale').toLowerCase() === 'expense' ? 'expense' : 'sale';
    const amount = Math.max(0, Number(raw.amount ?? raw.total ?? 0));
    const quantity = Math.max(1, Number(raw.quantity ?? 1));
    const unitPrice = Math.max(0, Number(raw.unitPrice ?? (amount / quantity) ?? 0));
    const discount = Math.max(0, Number(raw.discount ?? 0));
    const amountPaid = raw.amountPaid === undefined || raw.amountPaid === null
      ? amount
      : Math.max(0, Number(raw.amountPaid));
    const rawStatus = String(raw.status || '').trim();
    const isCancelled = rawStatus.toLowerCase() === 'cancelled';
    const balance = isCancelled ? 0 : Math.max(0, Number(raw.balance ?? (amount - amountPaid)));
    const status = isCancelled
      ? 'Cancelled'
      : balance > 0
        ? (amountPaid > 0 ? 'Partial' : 'Unpaid')
        : 'Paid';

    return {
      id: String(raw.id || generateId(type === 'sale' ? 'SAL' : 'EXP')),
      type,
      date: String(raw.date || new Date().toLocaleString('en-KE')),
      productId: String(raw.productId || ''),
      item: String(raw.item || raw.description || 'Record').trim(),
      quantity,
      unitPrice,
      discount,
      amount,
      amountPaid,
      balance,
      cogs: Math.max(0, Number(raw.cogs || 0)),
      method: String(raw.method || 'Cash').trim() || 'Cash',
      reference: String(raw.reference || '').trim(),
      category: String(raw.category || (type === 'expense' ? 'General' : '')).trim(),
      customer: String(raw.customer || (type === 'sale' ? 'Walk-in' : '')).trim(),
      status
    };
  }

  function getBiz() {
    return {
      name: 'CAANX PayLog Pro',
      phone: '',
      email: '',
      location: 'Kenya',
      baseCurrency: 'KES',
      currency: 'KES',
      language: 'en',
      timezone: 'Africa/Nairobi',
      ...read(KEYS.biz, {})
    };
  }

  function saveBiz(biz) {
    const prev = getBiz();
    const clean = {
      name: String(biz?.name ?? prev.name).trim() || 'CAANX PayLog Pro',
      phone: String(biz?.phone ?? prev.phone).trim(),
      email: String(biz?.email ?? prev.email).trim(),
      location: String(biz?.location ?? prev.location).trim(),
      baseCurrency: String(biz?.baseCurrency ?? prev.baseCurrency ?? 'KES').toUpperCase(),
      currency: String(biz?.currency ?? prev.currency ?? 'KES').toUpperCase(),
      language: String(biz?.language ?? prev.language ?? 'en').toLowerCase(),
      timezone: String(biz?.timezone ?? prev.timezone ?? 'Africa/Nairobi').trim()
    };
    write(KEYS.biz, clean);
    return clean;
  }

  function getEntries() {
    const list = read(KEYS.entries, []);
    if (!Array.isArray(list)) return [];
    return list.map(normalizeEntry).filter(Boolean);
  }

  function saveEntries(entries) {
    const normalized = (Array.isArray(entries) ? entries : [])
      .map(normalizeEntry)
      .filter(Boolean);
    write(KEYS.entries, normalized);
  }

  function getCustomCategories() {
    const list = read(KEYS.categories, []);
    return Array.isArray(list) ? list : [];
  }

  function addCustomCategory(name) {
    const clean = String(name || '').trim();
    if (!clean) return getCustomCategories();
    const next = Array.from(new Set([...getCustomCategories(), clean]));
    write(KEYS.categories, next);
    return next;
  }

  function getInventory() {
    const list = read(KEYS.inventory, []);
    return Array.isArray(list) ? list : [];
  }

  function saveInventory(items) {
    write(KEYS.inventory, Array.isArray(items) ? items : []);
  }

  function getContacts() {
    const list = read(KEYS.contacts, []);
    return Array.isArray(list) ? list : [];
  }

  function saveContacts(items) {
    write(KEYS.contacts, Array.isArray(items) ? items : []);
  }

  function localeForLang(lang) {
    const map = {
      en: 'en-US',
      sw: 'sw-KE',
      fr: 'fr-FR',
      es: 'es-ES',
      pt: 'pt-PT',
      de: 'de-DE',
      ar: 'ar-SA',
      zh: 'zh-CN'
    };
    return map[lang] || 'en-US';
  }

  function formatMoney(amount, sourceCurrency) {
    const biz = getBiz();
    const from = sourceCurrency || biz.baseCurrency || 'KES';
    const to = biz.currency || 'KES';
    const converted = convert(amount, from, to);
    const decimals = ZERO_DECIMAL.has(to) ? 0 : 2;

    return `${to} ${Number(converted || 0).toLocaleString(localeForLang(biz.language), {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    })}`;
  }

  function exportBackup() {
    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      business: getBiz(),
      rates: getRates(),
      entries: getEntries(),
      customCategories: getCustomCategories(),
      inventory: getInventory(),
      contacts: getContacts()
    };
  }

  function importBackup(data) {
    if (!data || typeof data !== 'object') {
      return { ok: false, message: 'Invalid backup file.' };
    }
    const hasAny =
      Array.isArray(data.entries) ||
      Array.isArray(data.inventory) ||
      Array.isArray(data.contacts) ||
      (data.business && typeof data.business === 'object');

    if (!hasAny) {
      return { ok: false, message: 'Backup missing PayLog collections.' };
    }

    if (data.rates) saveRates(data.rates);
    if (data.business) saveBiz(data.business);
    if (Array.isArray(data.entries)) saveEntries(data.entries);
    if (Array.isArray(data.customCategories)) write(KEYS.categories, data.customCategories);
    if (Array.isArray(data.inventory)) saveInventory(data.inventory);
    if (Array.isArray(data.contacts)) saveContacts(data.contacts);

    return { ok: true, message: 'Backup restored.' };
  }

  return {
    KEYS,
    DEFAULT_RATES,
    SUPPORTED_CURRENCIES,
    SUPPORTED_LANGUAGES,
    getStorageError,
    generateId,
    escapeHtml,
    getRates,
    saveRates,
    convert,
    refreshLiveRates,
    getBiz,
    saveBiz,
    getEntries,
    saveEntries,
    getCustomCategories,
    addCustomCategory,
    getInventory,
    saveInventory,
    getContacts,
    saveContacts,
    formatMoney,
    exportBackup,
    importBackup
  };
})();