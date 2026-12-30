window.PayLogReceipts = (function () {
  function ensureModal() {
    let modal = document.getElementById('receipt-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'receipt-modal';
    modal.className = 'paylog-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Receipt preview');
    modal.innerHTML = '<div class="paylog-receipt" id="receipt-print"></div>';
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });
    document.body.appendChild(modal);
    return modal;
  }

  function open(entryId) {
    const s = window.PayLogStorage;
    const entry = s?.getEntries().find((e) => e.id === entryId);
    if (!entry) return;

    const biz = s.getBiz();
    const modal = ensureModal();
    const body = document.getElementById('receipt-print');
    if (!body) return;

    const isSale = entry.type === 'sale';
    const qty = Number(entry.quantity || 1);
    const unitPrice = Number(entry.unitPrice || entry.amount || 0);
    const discount = Number(entry.discount || 0);
    const total = Number(entry.amount || 0);
    const paid = Number(entry.amountPaid ?? total);
    const balance = Number(entry.balance || 0);
    const change = isSale ? Math.max(0, paid - total) : 0;

    body.innerHTML = `
      <div class="paylog-receipt-head">
        <div style="font-family:var(--display);font-size:20px;font-weight:800;letter-spacing:0.08em;">${s.escapeHtml(biz.name)}</div>
        ${biz.location ? `<div style="font-size:12px;color:#52525b;">${s.escapeHtml(biz.location)}</div>` : ''}
        ${biz.phone ? `<div style="font-size:12px;color:#52525b;">Tel / Till: ${s.escapeHtml(biz.phone)}</div>` : ''}
        <div style="font-size:11px;color:#71717a;margin-top:6px;">${isSale ? 'OFFICIAL RECEIPT' : 'EXPENSE VOUCHER'} · ${s.escapeHtml(entry.id || '')}</div>
      </div>

      <div class="paylog-receipt-row"><span>Date</span><strong>${s.escapeHtml(s.formatDate(entry.date))}</strong></div>
      <div class="paylog-receipt-row"><span>${isSale ? 'Customer' : 'Recipient'}</span><strong>${s.escapeHtml(entry.customer || 'Walk-in')}</strong></div>
      <div class="paylog-receipt-row"><span>Method</span><strong>${s.escapeHtml(entry.method || 'Cash')}</strong></div>
      <div class="paylog-receipt-row"><span>Status</span><strong>${s.escapeHtml(entry.status || 'Paid')}</strong></div>

      <div style="border-top:1px dashed #d4d4d8;margin:10px 0;padding-top:10px;">
        <div class="paylog-receipt-row">
          <span>${s.escapeHtml(entry.item)} ${qty > 1 ? `× ${qty}` : ''}</span>
          <strong>${s.formatMoney(qty * unitPrice)}</strong>
        </div>
        ${discount > 0 ? `<div class="paylog-receipt-row"><span>Discount</span><strong>-${s.formatMoney(discount)}</strong></div>` : ''}
      </div>

      <div class="paylog-receipt-total">
        <span>TOTAL</span>
        <span>${s.formatMoney(total)}</span>
      </div>

      ${isSale ? `
        <div class="paylog-receipt-row" style="margin-top:6px;"><span>Paid</span><strong>${s.formatMoney(paid)}</strong></div>
        ${change > 0 ? `<div class="paylog-receipt-row"><span>Change</span><strong>${s.formatMoney(change)}</strong></div>` : ''}
        ${balance > 0 ? `<div class="paylog-receipt-row" style="color:#dc2626;"><span>Balance Due</span><strong>${s.formatMoney(balance)}</strong></div>` : ''}
      ` : ''}

      <div class="paylog-receipt-foot">
        Thank you for your business.<br />
        Powered by CAANX PayLog Pro
      </div>

      <div class="paylog-modal-actions no-print">
        <button class="button button-primary" type="button" id="receipt-print-btn">Print / PDF</button>
        <button class="button button-quiet" style="color:#121212;border-color:#d4d4d8;" type="button" id="receipt-close-btn">Close</button>
      </div>
    `;

    modal.classList.add('open');
    document.body.classList.add('receipt-open');
    const printBtn = document.getElementById('receipt-print-btn');
    const closeBtn = document.getElementById('receipt-close-btn');
    if (printBtn) printBtn.onclick = () => window.print();
    if (closeBtn) closeBtn.onclick = close;
  }

  function close() {
    document.getElementById('receipt-modal')?.classList.remove('open');
    document.body.classList.remove('receipt-open');
  }

  return { open, close };
})();