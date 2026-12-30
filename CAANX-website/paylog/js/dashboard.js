window.PayLogDashboard = (function () {
  const BASE_CHANNELS = ['M-Pesa', 'Cash', 'Bank Transfer', 'Card'];

  function normalizeChannel(method) {
    const raw = String(method || 'Cash').trim();
    const key = raw.toLowerCase().replace(/[\s_-]+/g, '');
    if (key === 'mpesa' || key === 'mpeesa') return 'M-Pesa';
    if (key === 'cash') return 'Cash';
    if (
      key === 'banktransfer' ||
      key === 'bank' ||
      key === 'pesalink' ||
      key === 'eft' ||
      key === 'rtgs'
    ) {
      return 'Bank Transfer';
    }
    if (key === 'card' || key === 'pos' || key === 'visa' || key === 'mastercard') {
      return 'Card';
    }
    return raw || 'Other';
  }

  function buildMixRows(entries, typeFilter) {
    const s = window.PayLogStorage;
    const filtered = entries.filter((e) => e.type === typeFilter);
    const totals = new Map(BASE_CHANNELS.map((ch) => [ch, 0]));

    for (const entry of filtered) {
      const channel = normalizeChannel(
        entry.method || entry.channel || entry.paymentMethod || 'Cash'
      );
      const amount = Number(entry.amount ?? entry.total ?? 0) || 0;
      totals.set(channel, (totals.get(channel) || 0) + amount);
    }

    const grandTotal = Array.from(totals.values()).reduce((sum, v) => sum + v, 0);
    return Array.from(totals.entries()).map(([channel, amount]) => ({
      channel: s?.escapeHtml ? s.escapeHtml(channel) : channel,
      amount,
      pct: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0
    }));
  }

  function renderMixList(container, rows, emptyLabel) {
    const s = window.PayLogStorage;
    if (!container) return;

    const hasAny = rows.some((r) => r.amount > 0);
    if (!hasAny && emptyLabel) {
      container.innerHTML =
        rows
          .map(
            (r) => `
              <div class="pl-mix-item">
                <div class="pl-mix-meta">
                  <span>${r.channel}</span>
                  <strong>0% · ${s.formatMoney(0)}</strong>
                </div>
                <div class="pl-mix-track">
                  <div class="pl-mix-fill" style="width:0%"></div>
                </div>
              </div>
            `
          )
          .join('') +
        `<div class="paylog-empty" style="padding:10px 0 0;">${s.escapeHtml(emptyLabel)}</div>`;
      return;
    }

    container.innerHTML = rows
      .map(
        (r) => `
          <div class="pl-mix-item">
            <div class="pl-mix-meta">
              <span>${r.channel}</span>
              <strong>${r.pct}% · ${s.formatMoney(r.amount)}</strong>
            </div>
            <div class="pl-mix-track">
              <div class="pl-mix-fill" style="width:${r.pct}%"></div>
            </div>
          </div>
        `
      )
      .join('');
  }

  function ensureExpenseMixContainer(salesMixEl) {
    if (!salesMixEl) return null;
    const existing = document.getElementById('expense-channel-mix');
    if (existing) return existing;

    const parentPanel = salesMixEl.closest('.pl-panel, .paylog-panel');
    if (!parentPanel || !parentPanel.parentElement) return null;

    const card = document.createElement('div');
    card.className = parentPanel.className;
    card.style.marginTop = '16px';
    card.innerHTML = `
      <h3>Expenses Mix by Channel</h3>
      <div id="expense-channel-mix" class="pl-mix"></div>
    `;
    parentPanel.parentElement.appendChild(card);
    return card.querySelector('#expense-channel-mix');
  }

  function render() {
    const s = window.PayLogStorage;
    if (!s) return;

    const allEntries = s.getEntries();
    const activeEntries = allEntries.filter((e) => e.status !== 'Cancelled');
    const summary = window.PayLogReports?.getSummary('all') || {
      revenue: 0,
      expenses: 0,
      netProfit: 0
    };

    const inv = s.getInventory();
    const lowStockCount = inv.filter(
      (p) => Number(p.stock || 0) <= Number(p.minStock ?? 5)
    ).length;
    const receivables = activeEntries
      .filter((e) => e.type === 'sale' && Number(e.balance || 0) > 0)
      .reduce((sum, e) => sum + Number(e.balance || 0), 0);

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText('kpi-revenue', s.formatMoney(summary.revenue));
    setText('kpi-expenses', s.formatMoney(summary.expenses));
    setText('kpi-profit', s.formatMoney(summary.netProfit));
    setText('kpi-receivables', s.formatMoney(receivables));
    setText('kpi-low-stock', String(lowStockCount));

    const mixWrap =
      document.getElementById('sales-channel-mix') ||
      document.getElementById('dash-mix') ||
      document.querySelector('[data-sales-mix]') ||
      document.querySelector('.pl-mix');

    const salesRows = buildMixRows(activeEntries, 'sale');
    renderMixList(mixWrap, salesRows, 'No sales logged yet.');

    const expRows = buildMixRows(activeEntries, 'expense');
    const expMixEl = ensureExpenseMixContainer(mixWrap);
    renderMixList(expMixEl, expRows, 'No expenses logged yet.');

    const recentBody = document.getElementById('dash-recent-body');
    const recentEmpty = document.getElementById('dash-recent-empty');
    if (recentBody && recentEmpty) {
      const recent = allEntries.slice(0, 6);
      recentBody.innerHTML = '';
      recentEmpty.style.display = recent.length ? 'none' : 'block';

      recent.forEach((e) => {
        const isSale = e.type === 'sale';
        const isCancelled = e.status === 'Cancelled';
        const channel = normalizeChannel(e.method || 'Cash');
        const tr = document.createElement('tr');
        if (isCancelled) tr.style.opacity = '0.55';
        tr.innerHTML = `
          <td>
            <strong>${s.escapeHtml(e.item || '')}</strong>
            <div style="font-size:11px;color:#a1a1aa;">${s.escapeHtml(e.id || '')} · ${s.escapeHtml(e.date || '')}</div>
          </td>
          <td><span class="pl-badge ${isCancelled ? 'cancelled' : isSale ? 'sale' : 'expense'}">${isCancelled ? 'Cancelled' : isSale ? 'Sale' : 'Expense'}</span></td>
          <td>${s.escapeHtml(channel)}</td>
          <td style="text-align:right;font-weight:700;color:${isSale ? '#34d399' : '#fca5a5'};">
            ${isSale ? '+' : '-'}${s.formatMoney(e.amount)}
          </td>
        `;
        recentBody.appendChild(tr);
      });
    }
  }

  return { render, normalizeChannel };
})();