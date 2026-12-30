window.PayLogSales = (function () {
  function recordSale({ productId, item, quantity, unitPrice, discount, amountPaid, method, customer }) {
    const s = window.PayLogStorage;
    const products = window.PayLogInventory?.getProducts() || [];
    const product = products.find((p) => p.id === productId);

    const qty = Math.max(1, Number(quantity) || 1);
    const price = Math.max(0, Number(unitPrice ?? product?.sellPrice ?? 0) || 0);
    const disc = Math.max(0, Number(discount || 0) || 0);
    const gross = qty * price;
    const total = Math.max(0, gross - disc);

    const paidNumber = Number(amountPaid);
    const paidInput = amountPaid === '' || amountPaid === undefined || amountPaid === null || !Number.isFinite(paidNumber)
      ? total
      : Math.max(0, paidNumber);
    const balance = Math.max(0, total - paidInput);
    const status = balance > 0 ? (paidInput > 0 ? 'Partial' : 'Unpaid') : 'Paid';

    const cleanItem = String(item || '').trim() || product?.name || 'Sale Item';
    const cleanCustomer = String(customer || '').trim() || 'Walk-in';
    const cleanMethod = String(method || 'Cash').trim() || 'Cash';
    const cogs = product ? Number(product.costPrice || 0) * qty : 0;

    if (product) {
      window.PayLogInventory?.adjustStock(product.id, -qty, true);
    }

    if (cleanCustomer !== 'Walk-in') {
      window.PayLogContacts?.upsertContact({
        name: cleanCustomer,
        type: 'customer',
        phone: '',
        notes: ''
      });
    }

    const entry = {
      id: s.generateId('SAL'),
      type: 'sale',
      date: new Date().toISOString(),
      productId: product?.id || '',
      item: cleanItem,
      quantity: qty,
      unitPrice: price,
      discount: disc,
      amount: total,
      amountPaid: paidInput,
      balance,
      cogs,
      method: cleanMethod,
      customer: cleanCustomer,
      status
    };

    const entries = s.getEntries();
    entries.unshift(entry);
    s.saveEntries(entries);

    window.PayLogApp?.refreshAll();
    window.PayLogReceipts?.open(entry.id);
    return entry;
  }

  function render() {
    const s = window.PayLogStorage;
    const tbody = document.getElementById('sales-table-body');
    const empty = document.getElementById('sales-empty');
    if (!tbody || !empty) return;

    const rows = s.getEntries().filter((e) => e.type === 'sale');
    tbody.innerHTML = '';
    empty.style.display = rows.length ? 'none' : 'block';

    rows.forEach((e) => {
      const isCancelled = e.status === 'Cancelled';
      const statusLabel = isCancelled ? 'Cancelled' : e.status === 'Partial' ? 'Partially Paid' : (e.status || 'Paid');
      const badgeClass = isCancelled ? 'cancelled' : e.status === 'Paid' ? 'paid' : 'partial';
      const tr = document.createElement('tr');
      if (isCancelled) tr.style.opacity = '0.55';
      tr.innerHTML = `
        <td>
          <strong>${s.escapeHtml(e.item)}</strong>
          <div style="font-size:11px;color:#a1a1aa;">${s.escapeHtml(e.id)} · ${s.escapeHtml(s.formatDate(e.date))} · ${Number(e.quantity || 1)} × ${s.formatMoney(e.unitPrice)}</div>
        </td>
        <td>${s.escapeHtml(e.customer || 'Walk-in')}</td>
        <td><span class="pl-badge ${badgeClass}">${s.escapeHtml(statusLabel)}</span></td>
        <td style="text-align:right;font-weight:700;white-space:nowrap;color:${isCancelled ? '#a1a1aa' : '#34d399'};">${isCancelled ? '—' : s.formatMoney(e.amount)}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  return { recordSale, render };
})();
