window.PayLogInventory = (function () {
  function getProducts() {
    return window.PayLogStorage?.getInventory() || [];
  }

  function saveProducts(list) {
    window.PayLogStorage?.saveInventory(list);
  }

  function upsertProduct({ name, sku, costPrice, sellPrice, stock, minStock }) {
    const s = window.PayLogStorage;
    const cleanName = String(name || '').trim();
    if (!cleanName) return;

    const cleanSku = String(sku || '').trim().toUpperCase();
    const list = getProducts();
    const existing = list.find(
      (p) => (cleanSku && p.sku === cleanSku) || String(p.name || '').toLowerCase() === cleanName.toLowerCase()
    );

    const cost = Math.max(0, Number(costPrice || 0) || 0);
    const price = Math.max(0, Number(sellPrice || 0) || 0);
    const qty = Math.max(0, Number(stock || 0) || 0);
    const min = Math.max(0, Number(minStock ?? 5) || 0);

    if (existing) {
      existing.name = cleanName;
      if (cleanSku) existing.sku = cleanSku;
      existing.costPrice = cost;
      existing.sellPrice = price;
      existing.stock = qty;
      existing.minStock = min;
    } else {
      list.unshift({
        id: s.generateId('PRD'),
        name: cleanName,
        sku: cleanSku || `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
        costPrice: cost,
        sellPrice: price,
        stock: qty,
        minStock: min
      });
    }

    saveProducts(list);
  }

  function adjustStock(productId, delta, skipRefresh = false) {
    const list = getProducts();
    const item = list.find((p) => p.id === productId);
    if (!item) return;
    item.stock = Math.max(0, Number(item.stock || 0) + Number(delta || 0));
    saveProducts(list);
    if (!skipRefresh) window.PayLogApp?.refreshAll();
  }

  function render() {
    const s = window.PayLogStorage;
    const list = getProducts();

    const select = document.getElementById('sale-product');
    if (select) {
      const prev = select.value;
      select.innerHTML = '<option value="">— Manual / Custom Item —</option>';
      list.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.dataset.name = p.name;
        opt.dataset.price = String(p.sellPrice || 0);
        opt.dataset.stock = String(p.stock || 0);
        opt.textContent = `${p.name} (${p.stock} in stock)`;
        select.appendChild(opt);
      });
      if (prev && Array.from(select.options).some((o) => o.value === prev)) {
        select.value = prev;
      }
    }

    const tbody = document.getElementById('inventory-table-body');
    const empty = document.getElementById('inventory-empty');
    if (!tbody || !empty) return;

    tbody.innerHTML = '';
    empty.style.display = list.length ? 'none' : 'block';

    list.forEach((p) => {
      const low = Number(p.stock || 0) <= Number(p.minStock ?? 5);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <strong>${s.escapeHtml(p.name)}</strong>
          <div style="font-size:11px;color:#a1a1aa;">${s.escapeHtml(p.sku || '')}</div>
        </td>
        <td>${s.formatMoney(p.costPrice)}</td>
        <td>${s.formatMoney(p.sellPrice)}</td>
        <td>
          <span class="pl-badge ${low ? 'low' : 'ok'}">${Number(p.stock || 0)}</span>
          <span style="font-size:11px;color:#a1a1aa;margin-left:4px;">min ${Number(p.minStock ?? 5)}</span>
        </td>
        <td style="white-space:nowrap;">
          <div style="display:flex;gap:6px;justify-content:flex-end;">
            <button class="pl-btn-sm" type="button" onclick="window.PayLogInventory.adjustStock('${s.escapeHtml(p.id)}', 5)">+5</button>
            <button class="pl-btn-sm" type="button" onclick="window.PayLogInventory.adjustStock('${s.escapeHtml(p.id)}', -1)">-1</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  return { getProducts, upsertProduct, adjustStock, render };
})();