window.PayLogTransactions = (function () {
  function getFiltered() {
    const s = window.PayLogStorage;
    const q = (document.getElementById('tx-search')?.value || '').trim().toLowerCase();
    const type = (document.getElementById('tx-type')?.value || 'all').toLowerCase();
    const method = (document.getElementById('tx-method')?.value || 'all').toLowerCase();
    let status = (document.getElementById('tx-status')?.value || 'all').toLowerCase();
    if (status === 'partially paid') status = 'partial';

    return s.getEntries().filter((e) => {
      if (type !== 'all' && String(e.type || '').toLowerCase() !== type) return false;
      if (method !== 'all' && String(e.method || 'cash').toLowerCase() !== method) return false;
      if (status !== 'all' && String(e.status || 'paid').toLowerCase() !== status) return false;
      if (!q) return true;
      const hay = `${e.id || ''} ${e.item || ''} ${e.customer || ''} ${e.category || ''} ${e.reference || ''} ${e.amount || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function render() {
    const s = window.PayLogStorage;
    const tbody = document.getElementById('tx-table-body');
    const empty = document.getElementById('tx-empty');
    if (!tbody || !empty) return;

    const rows = getFiltered();
    tbody.innerHTML = '';
    empty.style.display = rows.length ? 'none' : 'block';

    rows.forEach((e) => {
      const isSale = e.type === 'sale';
      const isCancelled = e.status === 'Cancelled';
      const balance = Number(e.balance || 0);
      const canSettle = isSale && !isCancelled && balance > 0;
      const statusLabel = isCancelled ? 'Cancelled' : e.status === 'Partial' ? 'Partially Paid' : (e.status || 'Paid');
      const statusClass = isCancelled ? 'cancelled' : balance > 0 ? 'partial' : 'paid';

      const tr = document.createElement('tr');
      if (isCancelled) tr.style.opacity = '0.55';

      tr.innerHTML = `
        <td>
          <strong>${s.escapeHtml(e.item || '')}</strong>
          <div style="font-size:11px;color:#a1a1aa;">${s.escapeHtml(e.id || '')}${e.customer ? ` · ${s.escapeHtml(e.customer)}` : ''} · ${s.escapeHtml(s.formatDate(e.date))}</div>
        </td>
        <td><span class="pl-badge ${isSale ? 'sale' : 'expense'}">${isSale ? 'Sale' : 'Expense'}</span></td>
        <td>${s.escapeHtml(e.method || 'Cash')}</td>
        <td>
          <span class="pl-badge ${statusClass}">${s.escapeHtml(statusLabel)}</span>
          ${balance > 0 && !isCancelled ? `<div style="font-size:11px;color:#fbbf24;">Due ${s.formatMoney(balance)}</div>` : ''}
        </td>
        <td style="text-align:right;font-weight:700;white-space:nowrap;color:${isSale ? '#34d399' : '#fca5a5'};">
          ${isSale ? '+' : '-'}${s.formatMoney(e.amount)}
        </td>
        <td style="white-space:nowrap;">
          <div style="display:flex;gap:6px;justify-content:flex-end;">
            <button class="pl-btn-sm" type="button" onclick="window.PayLogReceipts?.open('${s.escapeHtml(e.id)}')">Receipt</button>
            ${canSettle ? `<button class="pl-btn-sm" type="button" onclick="window.PayLogTransactions.settle('${s.escapeHtml(e.id)}')">Settle</button>` : ''}
            ${!isCancelled ? `<button class="pl-btn-sm" type="button" onclick="window.PayLogTransactions.cancel('${s.escapeHtml(e.id)}')">Cancel</button>` : ''}
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  function settle(entryId) {
    const s = window.PayLogStorage;
    const entries = s.getEntries();
    const target = entries.find((e) => e.id === entryId);
    if (!target || target.status === 'Cancelled' || Number(target.balance || 0) <= 0) return;

    target.amountPaid = Number(target.amount || 0);
    target.balance = 0;
    target.status = 'Paid';
    s.saveEntries(entries);
    window.PayLogApp?.refreshAll();
  }

  function cancel(entryId) {
    const s = window.PayLogStorage;
    const entries = s.getEntries();
    const target = entries.find((e) => e.id === entryId);
    if (!target || target.status === 'Cancelled') return;

    if (target.type === 'sale' && target.productId && Number(target.quantity || 0) > 0) {
      window.PayLogInventory?.adjustStock(target.productId, Number(target.quantity), true);
    }

    target.status = 'Cancelled';
    target.balance = 0;
    s.saveEntries(entries);
    window.PayLogApp?.refreshAll();
  }

  function exportCsv() {
    const s = window.PayLogStorage;
    const rows = getFiltered();
    const headers = ['ID', 'Date', 'Type', 'Item', 'Quantity', 'Category', 'Method', 'Status', 'Customer', 'Amount', 'Paid', 'Balance'];
    const escapeCsv = (v) => {
      let str = String(v ?? '');
      if (/^[=+\-@]/.test(str) && !/^-?\d/.test(str)) str = `'${str}`;
      return `"${str.replace(/"/g, '""')}"`;
    };

    const lines = [
      headers.map(escapeCsv).join(','),
      ...rows.map((e) => [
        e.id, s.formatDate(e.date), e.type, e.item, e.quantity || 1, e.category || '',
        e.method || '', e.status || 'Paid', e.customer || '',
        e.amount || 0, e.amountPaid ?? e.amount ?? 0, e.balance || 0
      ].map(escapeCsv).join(','))
    ];

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caanx-paylog-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { render, settle, cancel, exportCsv };
})();
