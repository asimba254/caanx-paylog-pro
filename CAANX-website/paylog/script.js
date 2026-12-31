document.addEventListener('DOMContentLoaded', () => {
  const storage = window.PayLogStorage;
  const sidebar = document.getElementById('pl-sidebar');
  const drawerBtn =
    document.getElementById('pl-drawer-toggle') ||
    document.querySelector('[data-drawer-toggle], [data-modules-toggle]') ||
    Array.from(document.querySelectorAll('button, a')).find((el) =>
      /modules/i.test((el.textContent || '').trim())
    );
  const titleEl = document.getElementById('pl-view-title');

  const titles = {
    dashboard: 'PayLog <span>Dashboard.</span>',
    sales: 'PayLog <span>Sales.</span>',
    expenses: 'PayLog <span>Expenses.</span>',
    transactions: 'PayLog <span>Transactions.</span>',
    inventory: 'PayLog <span>Inventory.</span>',
    contacts: 'PayLog <span>Contacts.</span>',
    reports: 'PayLog <span>Reports.</span>',
    ai: 'PayLog <span>CAANX AI.</span>',
    workspace: 'PayLog <span>Workspace &amp; Team.</span>',
    settings: 'PayLog <span>Settings.</span>'
  };

  function closeSidebar() {
    sidebar?.classList.remove('open', 'is-open');
  }

  function go(view) {
    const targetView = titles[view] ? view : 'dashboard';
    document.querySelectorAll('.pl-view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${targetView}`);
    });
    document.querySelectorAll('.pl-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === targetView);
    });
    if (titleEl) titleEl.innerHTML = titles[targetView];
    closeSidebar();
  }

  function safeRender(label, fn) {
    try {
      fn?.();
    } catch (err) {
      console.error(`[PayLog] ${label} render failed:`, err);
    }
  }

  function updateStorageMeter() {
    const el = document.getElementById('storage-usage');
    if (!el || !storage) return;
    const totalBytes = Object.values(storage.KEYS).reduce((sum, key) => {
      const val = localStorage.getItem(key) || '';
      return sum + val.length * 2;
    }, 0);
    el.textContent = `Local storage used: ${(totalBytes / 1024).toFixed(1)} KB`;
  }

  drawerBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!sidebar) return;
    const cls = window.innerWidth > 960 ? 'is-open' : 'open';
    const other = cls === 'is-open' ? 'open' : 'is-open';
    sidebar.classList.remove(other);
    sidebar.classList.toggle(cls);
  });

  document.addEventListener('click', (e) => {
    if (!sidebar) return;
    if (!sidebar.classList.contains('open') && !sidebar.classList.contains('is-open')) return;
    if (sidebar.contains(e.target) || drawerBtn?.contains(e.target)) return;
    closeSidebar();
  });

  document.querySelectorAll('.pl-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => go(btn.dataset.view));
  });

  document.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => go(btn.dataset.jump));
  });

  function syncGlobalBarValues() {
    if (!storage) return;
    const biz = storage.getBiz();
    const curSel = document.getElementById('global-currency');
    if (curSel && curSel.value !== biz.currency) curSel.value = biz.currency;
  }

  function refreshAll() {
    if (!storage) return;
    const biz = storage.getBiz();
    // Lock UI language to English
    if (biz.language && biz.language !== 'en') {
      storage.saveBiz({ ...biz, language: 'en' });
      biz.language = 'en';
    }
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';

    const pill = document.getElementById('biz-pill');
    if (pill) pill.textContent = biz.name;

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };
    setVal('set-name', biz.name || '');
    setVal('set-phone', biz.phone || '');
    setVal('set-currency', biz.currency || 'KES');
    setVal('set-tz', biz.timezone || 'Africa/Nairobi');

    window.PayLogSettingsGlobal?.populate?.(biz);

    safeRender('Dashboard', () => window.PayLogDashboard?.render());
    safeRender('Inventory', () => window.PayLogInventory?.render());
    safeRender('Contacts', () => window.PayLogContacts?.render());
    safeRender('Sales', () => window.PayLogSales?.render());
    safeRender('Expenses', () => window.PayLogExpenses?.render());
    safeRender('Transactions', () => window.PayLogTransactions?.render());
    safeRender('Reports', () => window.PayLogReports?.render());
    safeRender('Assistant', () => window.PayLogAssistant?.render());
    updateStorageMeter();
    syncGlobalBarValues();
    window.PayLogCurrencySync?.syncKpis?.();
  }
  window.PayLogApp = { refreshAll, go };

  const productSelect = document.getElementById('sale-product');
  productSelect?.addEventListener('change', () => {
    const opt = productSelect.selectedOptions?.[0];
    const price = opt?.dataset?.price;
    const priceInput = document.getElementById('sale-price');
    const itemInput = document.getElementById('sale-item');
    if (price && priceInput) priceInput.value = price;
    if (productSelect.value && itemInput && !itemInput.value.trim()) {
      itemInput.value = opt.textContent.replace(/\s*\(.*\)$/, '').trim();
    }
  });

  document.getElementById('sale-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    window.PayLogSales?.recordSale({
      productId: document.getElementById('sale-product')?.value || '',
      item: document.getElementById('sale-item')?.value,
      quantity: document.getElementById('sale-qty')?.value,
      unitPrice: document.getElementById('sale-price')?.value,
      discount: document.getElementById('sale-discount')?.value,
      amountPaid: document.getElementById('sale-paid')?.value,
      method: document.getElementById('sale-method')?.value,
      customer: document.getElementById('sale-customer')?.value
    });
    e.target.reset();
    refreshAll();
    go('dashboard');
  });

  document.getElementById('expense-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    window.PayLogExpenses?.recordExpense({
      item: document.getElementById('exp-item')?.value,
      category: document.getElementById('exp-category')?.value,
      amount: document.getElementById('exp-amount')?.value,
      method: document.getElementById('exp-method')?.value,
      reference: document.getElementById('exp-ref')?.value
    });
    e.target.reset();
    refreshAll();
    go('dashboard');
  });

  document.getElementById('inventory-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    window.PayLogInventory?.upsertProduct({
      name: document.getElementById('inv-name')?.value,
      sku: document.getElementById('inv-sku')?.value,
      costPrice: document.getElementById('inv-cost')?.value,
      sellPrice: document.getElementById('inv-price')?.value,
      stock: document.getElementById('inv-stock')?.value,
      minStock: document.getElementById('inv-min')?.value
    });
    e.target.reset();
    refreshAll();
  });

  document.getElementById('contact-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    window.PayLogContacts?.upsertContact({
      name: document.getElementById('ct-name')?.value,
      type: document.getElementById('ct-type')?.value,
      phone: document.getElementById('ct-phone')?.value,
      notes: document.getElementById('ct-notes')?.value
    });
    e.target.reset();
    refreshAll();
  });

  ['tx-search', 'tx-type', 'tx-method', 'tx-status'].forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => window.PayLogTransactions?.render());
    el?.addEventListener('change', () => window.PayLogTransactions?.render());
  });
  document.getElementById('tx-export-csv')?.addEventListener('click', () => window.PayLogTransactions?.exportCsv());

  document.getElementById('rep-range')?.addEventListener('change', (e) => {
    window.PayLogReports?.setRange(e.target.value);
  });
  document.getElementById('rep-print-btn')?.addEventListener('click', () => window.PayLogReports?.printSummary());

  document.getElementById('ai-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('ai-input');
    if (!input) return;
    window.PayLogAssistant?.ask(input.value);
    input.value = '';
  });

  document.querySelectorAll('[data-ai-prompt]').forEach((btn) => {
    btn.addEventListener('click', () => window.PayLogAssistant?.ask(btn.dataset.aiPrompt));
  });

  document.getElementById('settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const prev = storage.getBiz();
    storage.saveBiz({
      ...prev,
      name: document.getElementById('set-name')?.value.trim(),
      phone: document.getElementById('set-phone')?.value.trim(),
      currency: document.getElementById('set-currency')?.value,
      language: 'en',
      timezone: document.getElementById('set-tz')?.value
    });
    const msg = document.getElementById('settings-msg');
    if (msg) msg.textContent = 'Saved.';
    setTimeout(() => { if (msg) msg.textContent = ''; }, 2500);
    refreshAll();
  });

  document.getElementById('backup-btn')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(storage.exportBackup(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `caanx-paylog-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  });

  const restoreBtn = document.getElementById('restore-btn');
  const restoreInput = document.getElementById('restore-file');
  restoreBtn?.addEventListener('click', () => restoreInput?.click());
  restoreInput?.addEventListener('change', async () => {
    const file = restoreInput.files?.[0];
    if (!file) return;
    const msg = document.getElementById('settings-msg');
    try {
      const parsed = JSON.parse(await file.text());
      const res = storage.importBackup(parsed);
      if (msg) msg.textContent = res.message;
      refreshAll();
    } catch {
      if (msg) msg.textContent = 'Could not read JSON file.';
    }
    setTimeout(() => { if (msg) msg.textContent = ''; }, 3000);
    restoreInput.value = '';
  });

  document.getElementById('reset-all-btn')?.addEventListener('click', () => {
    const confirmText = window.prompt('Type RESET to permanently clear all local PayLog data (export a Backup JSON first).');
    if (confirmText !== 'RESET') return;
    Object.values(storage.KEYS).forEach((key) => localStorage.removeItem(key));
    refreshAll();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      window.PayLogReceipts?.close();
      closeSidebar();
    }
  });

  go('dashboard');
  refreshAll();
});

(function initGlobalCurrencyControls() {
  const CURRENCY_LABELS = {
    KES: 'KES — Kenyan Shilling',
    USD: 'USD — US Dollar',
    EUR: 'EUR — Euro',
    GBP: 'GBP — British Pound',
    UGX: 'UGX — Ugandan Shilling',
    TZS: 'TZS — Tanzanian Shilling',
    NGN: 'NGN — Nigerian Naira',
    ZAR: 'ZAR — South African Rand',
    CAD: 'CAD — Canadian Dollar',
    AUD: 'AUD — Australian Dollar',
    JPY: 'JPY — Japanese Yen',
    INR: 'INR — Indian Rupee',
    AED: 'AED — UAE Dirham',
    CHF: 'CHF — Swiss Franc',
    CNY: 'CNY — Chinese Yuan'
  };

  function syncKpis() {
    const s = window.PayLogStorage;
    if (!s) return;

    const summary = window.PayLogReports?.getSummary('all') || { revenue: 0, cogs: 0, expenses: 0, netProfit: 0 };
    const entries = s.getEntries();
    const activeCount = entries.filter((e) => e.status !== 'Cancelled').length;
    const gross = summary.revenue - (summary.cogs || 0);

    document.querySelectorAll('.pl-kpi, .paylog-stat-card').forEach((card) => {
      const labelEl = card.querySelector('.pl-kpi-label, .paylog-stat-label, span');
      const valEl = card.querySelector('.pl-kpi-val, .paylog-stat-value, strong');
      if (!labelEl || !valEl) return;

      const rawLabel = labelEl.textContent.trim().toLowerCase();
      if (rawLabel.includes('sales') || rawLabel.includes('revenue')) {
        valEl.textContent = s.formatMoney(summary.revenue);
      } else if (rawLabel.includes('expense')) {
        valEl.textContent = s.formatMoney(summary.expenses);
      } else if (rawLabel.includes('gross')) {
        valEl.textContent = s.formatMoney(gross);
      } else if (rawLabel.includes('net')) {
        valEl.textContent = s.formatMoney(summary.netProfit);
      } else if (rawLabel.includes('record')) {
        valEl.textContent = String(activeCount);
      }
    });
  }

  function populateSettingsCurrency(biz) {
    const s = window.PayLogStorage;
    if (!s) return;
    const currentBiz = biz || s.getBiz();

    const curSelect = document.getElementById('set-currency');
    if (curSelect) {
      const codes = s.SUPPORTED_CURRENCIES || Object.keys(CURRENCY_LABELS);
      curSelect.innerHTML = codes
        .map((code) => {
          const label = CURRENCY_LABELS[code] || code;
          const selected = code === currentBiz.currency ? ' selected' : '';
          return `<option value="${code}"${selected}>${label}</option>`;
        })
        .join('');
    }
  }

  function ensureGlobalBar() {
    if (document.getElementById('caanx-global-bar')) return;
    const s = window.PayLogStorage;
    if (!s) return;

    const actions = document.querySelector('.pl-actions') || document.querySelector('.pl-head');
    if (!actions) return;

    const bar = document.createElement('div');
    bar.id = 'caanx-global-bar';
    bar.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;';

    const biz = s.getBiz();

    const curSel = document.createElement('select');
    curSel.id = 'global-currency';
    curSel.className = 'pl-btn-sm';
    (s.SUPPORTED_CURRENCIES || Object.keys(CURRENCY_LABELS)).forEach((code) => {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = code;
      if (code === biz.currency) opt.selected = true;
      curSel.appendChild(opt);
    });
    curSel.addEventListener('change', () => {
      s.saveBiz({ ...s.getBiz(), currency: curSel.value, language: 'en' });
      window.PayLogApp?.refreshAll();
    });

    const syncBtn = document.createElement('button');
    syncBtn.type = 'button';
    syncBtn.id = 'caanx-sync-fx';
    syncBtn.className = 'pl-btn-sm';
    syncBtn.textContent = 'Sync FX';
    syncBtn.addEventListener('click', async () => {
      syncBtn.textContent = 'Syncing...';
      const res = await s.refreshLiveRates();
      syncBtn.textContent = res.ok ? 'FX Updated' : 'Offline FX';
      window.PayLogApp?.refreshAll();
      setTimeout(() => { syncBtn.textContent = 'Sync FX'; }, 2200);
    });

    bar.appendChild(curSel);
    bar.appendChild(syncBtn);
    actions.appendChild(bar);
  }

  window.PayLogSettingsGlobal = { populate: populateSettingsCurrency };
  window.PayLogCurrencySync = { syncKpis };

  function boot() {
    ensureGlobalBar();
    populateSettingsCurrency();
    syncKpis();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();