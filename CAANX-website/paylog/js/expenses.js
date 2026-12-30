window.PayLogExpenses = (function () {
  const DEFAULT_CATEGORIES = [
    'Rent',
    'Utilities',
    'Transport',
    'Salaries',
    'Supplies',
    'Marketing',
    'General'
  ];

  function recordExpense({ item, category, amount, method, reference }) {
    const s = window.PayLogStorage;
    const cleanItem = String(item || '').trim();
    const total = Math.max(0, Number(amount || 0) || 0);
    if (!cleanItem || total <= 0) return null;

    const cleanCategory = String(category || 'General').trim() || 'General';
    if (!DEFAULT_CATEGORIES.includes(cleanCategory)) {
      s.addCustomCategory(cleanCategory);
    }

    const entry = {
      id: s.generateId('EXP'),
      type: 'expense',
      date: new Date().toISOString(),
      productId: '',
      item: cleanItem,
      category: cleanCategory,
      quantity: 1,
      unitPrice: total,
      discount: 0,
      amount: total,
      amountPaid: total,
      balance: 0,
      cogs: 0,
      method: String(method || 'Cash').trim() || 'Cash',
      reference: String(reference || '').trim(),
      customer: cleanCategory,
      status: 'Paid'
    };

    const entries = s.getEntries();
    entries.unshift(entry);
    s.saveEntries(entries);
    return entry;
  }

  function render() {
    const s = window.PayLogStorage;
    const select = document.getElementById('exp-category');
    if (select) {
      const all = Array.from(new Set([...DEFAULT_CATEGORIES, ...s.getCustomCategories()]));
      const prev = select.value;
      select.innerHTML = all
        .map((cat) => `<option value="${s.escapeHtml(cat)}">${s.escapeHtml(cat)}</option>`)
        .join('');
      if (prev && all.includes(prev)) select.value = prev;
    }

    const tbody = document.getElementById('expenses-table-body');
    const empty = document.getElementById('expenses-empty');
    if (!tbody || !empty) return;

    const rows = s.getEntries().filter((e) => e.type === 'expense');
    tbody.innerHTML = '';
    empty.style.display = rows.length ? 'none' : 'block';

    rows.forEach((e) => {
      const isCancelled = e.status === 'Cancelled';
      const tr = document.createElement('tr');
      if (isCancelled) tr.style.opacity = '0.55';
      tr.innerHTML = `
        <td>
          <strong>${s.escapeHtml(e.item)}</strong>
          <div style="font-size:11px;color:#a1a1aa;">${s.escapeHtml(e.id)} · ${s.escapeHtml(s.formatDate(e.date))}${e.reference ? ` · Ref: ${s.escapeHtml(e.reference)}` : ''}</div>
        </td>
        <td>${s.escapeHtml(e.category || 'General')}</td>
        <td>${s.escapeHtml(e.method || 'Cash')}</td>
        <td style="text-align:right;font-weight:700;white-space:nowrap;color:${isCancelled ? '#a1a1aa' : '#fca5a5'};">${isCancelled ? 'Cancelled' : `-${s.formatMoney(e.amount)}`}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  return { recordExpense, render };
})();
