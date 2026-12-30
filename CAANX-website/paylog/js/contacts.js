window.PayLogContacts = (function () {
  function getContacts() {
    return window.PayLogStorage?.getContacts() || [];
  }

  function upsertContact({ name, type, phone, notes }) {
    const s = window.PayLogStorage;
    const cleanName = String(name || '').trim();
    if (!cleanName) return;

    const list = getContacts();
    const cleanType = type === 'supplier' ? 'supplier' : 'customer';
    const existing = list.find((c) => String(c.name || '').toLowerCase() === cleanName.toLowerCase());

    if (existing) {
      existing.type = cleanType;
      if (phone) existing.phone = String(phone).trim();
      if (notes) existing.notes = String(notes).trim();
    } else {
      list.unshift({
        id: s.generateId('CNT'),
        name: cleanName,
        type: cleanType,
        phone: String(phone || '').trim(),
        notes: String(notes || '').trim()
      });
    }

    s.saveContacts(list);
  }

  function removeContact(id) {
    const s = window.PayLogStorage;
    s.saveContacts(getContacts().filter((c) => c.id !== id));
    window.PayLogApp?.refreshAll();
  }

  function render() {
    const s = window.PayLogStorage;
    const contacts = getContacts();
    const entries = s.getEntries().filter((e) => e.status !== 'Cancelled');

    const dl = document.getElementById('sale-customer-list');
    if (dl) {
      dl.innerHTML = contacts
        .filter((c) => c.type === 'customer')
        .map((c) => `<option value="${s.escapeHtml(c.name)}"></option>`)
        .join('');
    }

    const tbody = document.getElementById('contacts-table-body');
    const empty = document.getElementById('contacts-empty');
    if (!tbody || !empty) return;

    tbody.innerHTML = '';
    empty.style.display = contacts.length ? 'none' : 'block';

    contacts.forEach((c) => {
      const matched = entries.filter(
        (e) => (e.customer || '').trim().toLowerCase() === String(c.name || '').toLowerCase()
      );
      const totalVolume = matched.reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const balanceDue = matched.reduce((sum, e) => sum + Number(e.balance || 0), 0);
      const subParts = [c.phone ? s.escapeHtml(c.phone) : '', c.notes ? s.escapeHtml(c.notes) : ''].filter(Boolean);

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <strong>${s.escapeHtml(c.name)}</strong>
          ${subParts.length ? `<div style="font-size:11px;color:#a1a1aa;">${subParts.join(' · ')}</div>` : ''}
        </td>
        <td><span class="pl-badge ${c.type === 'supplier' ? 'expense' : 'sale'}">${c.type === 'supplier' ? 'Supplier' : 'Customer'}</span></td>
        <td>${matched.length}</td>
        <td style="text-align:right;font-weight:700;white-space:nowrap;">${s.formatMoney(totalVolume)}</td>
        <td style="text-align:right;font-weight:700;white-space:nowrap;color:${balanceDue > 0 ? '#fbbf24' : '#a1a1aa'};">${s.formatMoney(balanceDue)}</td>
        <td style="text-align:right;">
          <button class="pl-btn-sm" type="button" onclick="window.PayLogContacts.removeContact('${s.escapeHtml(c.id)}')">Remove</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  return { getContacts, upsertContact, removeContact, render };
})();