window.PayLogReports = (function () {
  let currentRange = 'all';

  function inRange(dateStr, range) {
    if (range === 'all' || !dateStr) return true;
    const s = window.PayLogStorage;
    const d = s?.parseDate ? s.parseDate(dateStr) : new Date(dateStr);
    if (!d || Number.isNaN(d.getTime())) return true;
    const now = new Date();
    if (range === 'today') return d.toDateString() === now.toDateString();
    if (range === '7d') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      return d >= start && d <= now;
    }
    if (range === '30d') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
      return d >= start && d <= now;
    }
    return true;
  }

  function setRange(range) {
    currentRange = range || 'all';
    const sel = document.getElementById('rep-range');
    if (sel && sel.value !== currentRange) sel.value = currentRange;
    render();
  }

  function getSummary(range = currentRange) {
    const s = window.PayLogStorage;
    const active = s.getEntries().filter((e) => e.status !== 'Cancelled' && inRange(e.date, range));

    const salesRows = active.filter((e) => e.type === 'sale');
    const expenseRows = active.filter((e) => e.type === 'expense');

    const revenue = salesRows.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const cogs = salesRows.reduce((sum, e) => sum + Number(e.cogs || 0), 0);
    const expenses = expenseRows.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const grossProfit = revenue - cogs;
    const netProfit = grossProfit - expenses;
    const marginPct = revenue > 0 ? ((netProfit / revenue) * 100).toFixed(1) : '0.0';

    const byCategory = {};
    expenseRows.forEach((e) => {
      const cat = e.category || 'Other';
      byCategory[cat] = (byCategory[cat] || 0) + Number(e.amount || 0);
    });

    const byProduct = {};
    salesRows.forEach((e) => {
      const key = e.item || 'Item';
      if (!byProduct[key]) byProduct[key] = { name: key, qty: 0, revenue: 0 };
      byProduct[key].qty += Number(e.quantity || 1);
      byProduct[key].revenue += Number(e.amount || 0);
    });

    const topProducts = Object.values(byProduct)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    const categoryList = Object.entries(byCategory)
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    return {
      revenue, cogs, expenses, grossProfit, netProfit, marginPct,
      salesCount: salesRows.length,
      expenseCount: expenseRows.length,
      categoryList,
      topProducts
    };
  }

  function render() {
    const s = window.PayLogStorage;
    const sum = getSummary(currentRange);
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText('rep-revenue', s.formatMoney(sum.revenue));
    setText('rep-cogs', s.formatMoney(sum.cogs));
    setText('rep-gross', s.formatMoney(sum.grossProfit));
    setText('rep-expenses', s.formatMoney(sum.expenses));
    setText('rep-net', s.formatMoney(sum.netProfit));
    setText('rep-margin', `${sum.marginPct}%`);

    const catBody = document.getElementById('rep-categories-body');
    const catEmpty = document.getElementById('rep-categories-empty');
    if (catBody && catEmpty) {
      catBody.innerHTML = '';
      catEmpty.style.display = sum.categoryList.length ? 'none' : 'block';
      sum.categoryList.forEach((row) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong>${s.escapeHtml(row.category)}</strong></td>
          <td style="text-align:right;font-weight:700;color:#fca5a5;">${s.formatMoney(row.total)}</td>
        `;
        catBody.appendChild(tr);
      });
    }

    const prodBody = document.getElementById('rep-products-body');
    const prodEmpty = document.getElementById('rep-products-empty');
    if (prodBody && prodEmpty) {
      prodBody.innerHTML = '';
      prodEmpty.style.display = sum.topProducts.length ? 'none' : 'block';
      sum.topProducts.forEach((row) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong>${s.escapeHtml(row.name)}</strong></td>
          <td>${row.qty}</td>
          <td style="text-align:right;font-weight:700;color:#34d399;">${s.formatMoney(row.revenue)}</td>
        `;
        prodBody.appendChild(tr);
      });
    }
  }

  function printSummary() {
    render();
    window.print();
  }

  return { getSummary, setRange, render, printSummary };
})();