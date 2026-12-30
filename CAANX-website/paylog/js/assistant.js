window.PayLogAssistant = (function () {
  let idleTimer = null;
  const typingTimers = new WeakMap();
  let stylesInjected = false;
  let shortcutBound = false;

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function injectStyles() {
    if (stylesInjected || document.getElementById('caanx-ai-styles')) return;
    stylesInjected = true;

    const style = document.createElement('style');
    style.id = 'caanx-ai-styles';
    style.textContent = `
      #caanx-ai-fab {
        position: fixed;
        right: 0;
        bottom: 22px;
        z-index: 999;
        display: grid;
        justify-items: end;
        gap: 10px;
        padding-right: 10px;
        transform: translateX(0);
        opacity: 1;
        transition:
          transform 0.55s cubic-bezier(0.22, 1, 0.36, 1),
          opacity 0.38s ease;
      }
      #caanx-ai-fab.ai-dormant {
        transform: translateX(calc(100% - 26px));
        opacity: 0.72;
      }
      #caanx-ai-fab.ai-dormant:hover,
      #caanx-ai-fab.ai-dormant:focus-within,
      #caanx-ai-fab.ai-open {
        transform: translateX(0);
        opacity: 1;
      }

      #ai-fab-btn {
        position: relative;
        width: 82px;
        height: 82px;
        padding: 0;
        border: none;
        background: transparent;
        cursor: pointer;
        display: grid;
        place-items: center;
        filter: drop-shadow(0 14px 24px rgba(0, 0, 0, 0.65)) drop-shadow(0 0 18px rgba(124, 58, 237, 0.35));
        transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), filter 0.25s ease;
      }
      #ai-fab-btn:hover {
        transform: translateX(-4px) scale(1.05);
        filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.72)) drop-shadow(0 0 26px rgba(16, 185, 129, 0.42));
      }
      #ai-fab-btn:active {
        transform: scale(0.98);
      }

      .caanx-bubble-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: visible;
        transform: scaleX(-1);
      }

      .caanx-bubble-content {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        transform: translateY(-2px);
        pointer-events: none;
      }
      .caanx-bubble-brand {
        font-family: 'Syne', 'Space Grotesk', system-ui, sans-serif;
        font-size: 13px;
        font-weight: 800;
        font-style: italic;
        letter-spacing: 0.04em;
        color: #f8fafc;
        line-height: 1;
        text-shadow: 0 2px 8px rgba(124, 58, 237, 0.75);
      }
      .caanx-bubble-divider {
        display: flex;
        align-items: center;
        gap: 3px;
        width: 44px;
      }
      .caanx-bubble-line {
        flex: 1;
        height: 1.5px;
        background: linear-gradient(90deg, transparent, #10b981, transparent);
        border-radius: 2px;
      }
      .caanx-bubble-ai {
        font-size: 10px;
        font-weight: 900;
        letter-spacing: 0.16em;
        color: #34d399;
        line-height: 1;
        text-shadow: 0 0 10px rgba(16, 185, 129, 0.85);
      }

      .ai-alert-chip {
        position: absolute;
        top: 2px;
        left: 2px;
        z-index: 4;
        min-width: 20px;
        height: 20px;
        padding: 0 5px;
        border-radius: 999px;
        background: linear-gradient(135deg, #f59e0b, #ef4444);
        color: #fff;
        font-size: 10px;
        font-weight: 800;
        border: 2px solid #0b0b10;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(239, 68, 68, 0.55);
      }

      #ai-fab-panel {
        display: none;
        width: min(364px, calc(100vw - 24px));
        background: linear-gradient(180deg, rgba(16, 16, 24, 0.98), rgba(10, 10, 15, 0.99));
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(167, 139, 250, 0.36);
        border-radius: 20px 20px 20px 6px;
        padding: 14px;
        box-shadow: 0 22px 52px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(16, 185, 129, 0.1);
        animation: caanxBubblePop 0.26s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes caanxBubblePop {
        from { opacity: 0; transform: translateY(14px) scale(0.94); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      .ai-status-dot {
        width: 8px;
        height: 8px;
        border-radius: 2px;
        transform: rotate(45deg);
        background: #10b981;
        box-shadow: 0 0 10px rgba(16, 185, 129, 0.85);
      }
      .ai-status-dot.has-alert {
        background: #f59e0b;
        box-shadow: 0 0 12px rgba(245, 158, 11, 0.95);
      }

      #ai-fab-input,
      #ai-input {
        background: #171722 !important;
        color: #f4f4f5 !important;
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
        border-radius: 10px;
        padding: 10px 12px;
        font-size: 13px;
        outline: none;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      #ai-fab-input::placeholder,
      #ai-input::placeholder {
        color: rgba(244, 244, 245, 0.45);
      }
      #ai-fab-input:focus,
      #ai-input:focus {
        border-color: rgba(167, 139, 250, 0.72) !important;
        box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.22);
      }

      .pl-ai-msg {
        padding: 10px 13px;
        font-size: 13px;
        line-height: 1.5;
        color: #f4f4f5;
        word-break: break-word;
      }
      .pl-ai-msg.user {
        background: rgba(124, 58, 237, 0.3);
        border: 1px solid rgba(167, 139, 250, 0.4);
        border-radius: 14px 14px 2px 14px;
        justify-self: end;
        max-width: 85%;
      }
      .pl-ai-msg.assistant {
        background: rgba(255, 255, 255, 0.055);
        border-left: 2px solid #10b981;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        border-right: 1px solid rgba(255, 255, 255, 0.08);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 2px 14px 14px 14px;
        justify-self: start;
        max-width: 92%;
      }
      .pl-ai-cursor {
        display: inline-block;
        width: 6px;
        height: 13px;
        margin-left: 3px;
        vertical-align: middle;
        background: #10b981;
        animation: caanxBlink 0.9s step-end infinite;
      }
      @keyframes caanxBlink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0; }
      }

      .pl-ai-alert {
        padding: 10px 12px;
        border-radius: 2px 10px 10px 2px;
        border-left: 2px solid #f59e0b;
        background: rgba(255, 255, 255, 0.045);
        border-top: 1px solid rgba(255, 255, 255, 0.09);
        border-right: 1px solid rgba(255, 255, 255, 0.09);
        border-bottom: 1px solid rgba(255, 255, 255, 0.09);
        font-size: 13px;
      }
      .ai-quick-row {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        margin-bottom: 10px;
      }
      .ai-quick-btn {
        background: rgba(255, 255, 255, 0.06);
        color: #e4e4e7;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 999px;
        padding: 5px 10px;
        font-size: 11px;
        cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      .ai-quick-btn:hover {
        background: rgba(124, 58, 237, 0.28);
        border-color: rgba(167, 139, 250, 0.45);
      }

      @media (prefers-reduced-motion: reduce) {
        #caanx-ai-fab,
        #ai-fab-panel,
        #ai-fab-btn,
        .pl-ai-cursor {
          transition: none !important;
          animation: none !important;
        }
      }

      @media print {
        #caanx-ai-fab { display: none !important; }
      }
    `;
    document.head.appendChild(style);
  }

  function getAlerts() {
    const s = window.PayLogStorage;
    const alerts = [];

    const inv = s.getInventory();
    const lowStock = inv.filter((p) => Number(p.stock || 0) <= Number(p.minStock ?? 5));
    if (lowStock.length) {
      const names = lowStock.slice(0, 3).map((p) => `${p.name} (${p.stock})`).join(', ');
      alerts.push(`Low stock (${lowStock.length}): ${names}.`);
    }

    const entries = s.getEntries().filter((e) => e.status !== 'Cancelled');
    const unpaid = entries.filter((e) => Number(e.balance || 0) > 0);
    if (unpaid.length) {
      const due = unpaid.reduce((sum, e) => sum + Number(e.balance || 0), 0);
      alerts.push(`Unpaid balances (${unpaid.length}): ${s.formatMoney(due)} outstanding.`);
    }

    const summary = window.PayLogReports?.getSummary('all');
    if (summary && summary.revenue > 0 && summary.netProfit < 0) {
      alerts.push(`Net profit is negative (${s.formatMoney(summary.netProfit)}). Check COGS and operating expenses.`);
    }

    return alerts;
  }

  function answer(question) {
    const s = window.PayLogStorage;
    const q = String(question || '').trim().toLowerCase();
    const summary = window.PayLogReports?.getSummary('all') || {
      revenue: 0, cogs: 0, expenses: 0, grossProfit: 0, netProfit: 0, marginPct: '0.0', topProducts: []
    };

    if (!q) return 'Ask about revenue, profit, COGS, low stock, debtors, or top products.';

    if (q.includes('profit') || q.includes('margin') || q.includes('p&l') || q.includes('summary')) {
      return `Revenue is ${s.formatMoney(summary.revenue)}, COGS is ${s.formatMoney(summary.cogs)}, gross profit is ${s.formatMoney(summary.grossProfit)}, expenses are ${s.formatMoney(summary.expenses)}, and net profit is ${s.formatMoney(summary.netProfit)} (${summary.marginPct}% margin).`;
    }

    if (q.includes('stock') || q.includes('inventory') || q.includes('restock') || q.includes('low')) {
      const low = s.getInventory().filter((p) => Number(p.stock || 0) <= Number(p.minStock ?? 5));
      if (!low.length) return 'All tracked inventory items are above their low-stock alert levels.';
      return `Restock needed: ${low.map((p) => `${p.name} (${p.stock} left, min ${p.minStock})`).join('; ')}.`;
    }

    if (q.includes('owe') || q.includes('debt') || q.includes('unpaid') || q.includes('balance') || q.includes('credit')) {
      const unpaid = s.getEntries().filter((e) => e.status !== 'Cancelled' && Number(e.balance || 0) > 0);
      if (!unpaid.length) return 'No unpaid or partially paid balances on active entries.';
      const totalDue = unpaid.reduce((sum, e) => sum + Number(e.balance || 0), 0);
      const breakdown = unpaid.slice(0, 4).map((e) => `${e.customer || 'Walk-in'}: ${s.formatMoney(e.balance)}`).join('; ');
      return `Total owed: ${s.formatMoney(totalDue)} across ${unpaid.length} entry/entries (${breakdown}).`;
    }

    if (q.includes('top') || q.includes('best') || q.includes('product') || q.includes('selling')) {
      if (!summary.topProducts.length) return 'No active sales recorded yet.';
      return `Top sellers: ${summary.topProducts.slice(0, 3).map((p) => `${p.name} (${p.qty} sold, ${s.formatMoney(p.revenue)})`).join('; ')}.`;
    }

    if (q.includes('expense') || q.includes('spend') || q.includes('cost')) {
      return `Active expenses total ${s.formatMoney(summary.expenses)} and COGS totals ${s.formatMoney(summary.cogs)}.`;
    }

    if (q.includes('contact') || q.includes('customer') || q.includes('supplier')) {
      const contacts = s.getContacts();
      const customers = contacts.filter((c) => c.type === 'customer').length;
      const suppliers = contacts.filter((c) => c.type === 'supplier').length;
      return `You have ${contacts.length} saved contacts (${customers} customers, ${suppliers} suppliers).`;
    }

    return `Quick snapshot: Revenue ${s.formatMoney(summary.revenue)}, Net Profit ${s.formatMoney(summary.netProfit)}. Try asking "who owes me money?", "low stock", or "top products".`;
  }

  function scheduleSleep(delayMs = 3200) {
    const wrap = document.getElementById('caanx-ai-fab');
    if (!wrap) return;
    if (idleTimer) clearTimeout(idleTimer);
    if (wrap.classList.contains('ai-open')) return;

    idleTimer = setTimeout(() => {
      if (!wrap.classList.contains('ai-open') && !wrap.matches(':hover')) {
        wrap.classList.add('ai-dormant');
      }
    }, delayMs);
  }

  function wakeFab(sleepAfterMs = 3800) {
    const wrap = document.getElementById('caanx-ai-fab');
    if (!wrap) return;
    wrap.classList.remove('ai-dormant');
    scheduleSleep(sleepAfterMs);
  }

  function stopTyping(container) {
    const timer = typingTimers.get(container);
    if (timer) {
      clearInterval(timer);
      typingTimers.delete(container);
    }
    container.querySelectorAll('.pl-ai-cursor').forEach((c) => c.remove());
  }

  function appendMessageTo(container, role, text, animate = false) {
    if (!container) return;

    stopTyping(container);

    const div = document.createElement('div');
    div.className = `pl-ai-msg ${role}`;
    container.appendChild(div);

    if (!animate || role === 'user' || prefersReducedMotion) {
      div.textContent = text;
      container.scrollTop = container.scrollHeight;
      return;
    }

    const words = text.split(' ');
    let idx = 0;
    const span = document.createElement('span');
    const cursor = document.createElement('span');
    cursor.className = 'pl-ai-cursor';
    div.appendChild(span);
    div.appendChild(cursor);

    const timer = setInterval(() => {
      if (idx < words.length) {
        span.textContent += (idx === 0 ? '' : ' ') + words[idx];
        idx += 1;
        container.scrollTop = container.scrollHeight;
      } else {
        clearInterval(timer);
        typingTimers.delete(container);
        cursor.remove();
      }
    }, 28);
    typingTimers.set(container, timer);
  }

  function appendMessage(role, text, animate = false) {
    appendMessageTo(document.getElementById('ai-chat-log'), role, text, animate);
    appendMessageTo(document.getElementById('ai-fab-log'), role, text, animate);
  }

  function bindGlobalShortcuts() {
    if (shortcutBound) return;
    shortcutBound = true;

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const wrap = document.getElementById('caanx-ai-fab');
        const panel = document.getElementById('ai-fab-panel');
        if (!wrap || !panel) return;
        const willOpen = panel.style.display !== 'grid';
        panel.style.display = willOpen ? 'grid' : 'none';
        wrap.classList.toggle('ai-open', willOpen);
        if (willOpen) {
          wrap.classList.remove('ai-dormant');
          document.getElementById('ai-fab-input')?.focus();
        } else {
          scheduleSleep(2400);
        }
      }
    });

    ['scroll', 'touchstart'].forEach((evt) => {
      window.addEventListener(evt, () => wakeFab(3800), { passive: true });
    });
  }

  function ensureFloatingWidget() {
    injectStyles();
    bindGlobalShortcuts();
    if (document.getElementById('caanx-ai-fab')) return;

    const wrap = document.createElement('div');
    wrap.id = 'caanx-ai-fab';
    wrap.className = 'no-print';

    wrap.innerHTML = `
      <div id="ai-fab-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="ai-status-dot" id="ai-panel-dot"></span>
            <strong style="font-size:13px;letter-spacing:0.06em;">CAANX AI</strong>
            <span style="font-size:10px;color:#a1a1aa;border:1px solid rgba(255,255,255,0.12);padding:2px 6px;border-radius:6px;">Ctrl+K</span>
          </div>
          <button type="button" id="ai-fab-close" class="pl-btn-sm">Close</button>
        </div>
        <div class="ai-quick-row">
          <button type="button" class="ai-quick-btn" data-fab-q="What is my profit and margin?">Profit</button>
          <button type="button" class="ai-quick-btn" data-fab-q="Which items are low stock?">Low Stock</button>
          <button type="button" class="ai-quick-btn" data-fab-q="Who owes me money?">Debtors</button>
          <button type="button" class="ai-quick-btn" data-fab-q="What are my top products?">Top Items</button>
        </div>
        <div id="ai-fab-log" style="display:grid;gap:8px;max-height:220px;overflow:auto;margin-bottom:10px;padding-right:2px;"></div>
        <form id="ai-fab-form" style="display:flex;gap:8px;align-items:center;">
          <input id="ai-fab-input" placeholder="Ask profit, stock, debtors..." required style="flex:1;min-width:0;" />
          <button class="button button-primary" type="submit" style="padding:10px 14px;">Ask</button>
        </form>
      </div>

      <button type="button" id="ai-fab-btn" aria-label="Open CAANX AI Copilot">
        <svg class="caanx-bubble-svg" viewBox="0 0 104 104" aria-hidden="true">
          <defs>
            <radialGradient id="caanx3dFill" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#3b1d7a" />
              <stop offset="52%" stop-color="#161426" />
              <stop offset="100%" stop-color="#0a0d12" />
            </radialGradient>
            <linearGradient id="caanx3dRim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f8fafc" stop-opacity="0.95" />
              <stop offset="45%" stop-color="#a78bfa" />
              <stop offset="100%" stop-color="#10b981" />
            </linearGradient>
            <radialGradient id="caanx3dGloss" cx="32%" cy="18%" r="48%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
            </radialGradient>
          </defs>
          <path
            d="M52 8 C76 8 94 25 94 47 C94 69 76 86 52 86 C43 86 35 83 28 79 L14 88 L19 71 C14 64 11 56 11 47 C11 25 28 8 52 8 Z"
            fill="url(#caanx3dFill)"
            stroke="url(#caanx3dRim)"
            stroke-width="2.6"
            stroke-linejoin="round"
          />
          <ellipse cx="46" cy="24" rx="28" ry="12" fill="url(#caanx3dGloss)" />
        </svg>
        <span class="caanx-bubble-content">
          <span class="caanx-bubble-brand">CAANX</span>
          <span class="caanx-bubble-divider">
            <span class="caanx-bubble-line"></span>
            <span class="caanx-bubble-ai">AI</span>
            <span class="caanx-bubble-line"></span>
          </span>
        </span>
        <span class="ai-alert-chip" id="ai-alert-count" style="display:none;">0</span>
      </button>
    `;

    document.body.appendChild(wrap);

    const panel = document.getElementById('ai-fab-panel');
    const toggle = () => {
      const open = panel.style.display === 'grid';
      panel.style.display = open ? 'none' : 'grid';
      wrap.classList.toggle('ai-open', !open);
      if (!open) {
        wrap.classList.remove('ai-dormant');
        render();
        document.getElementById('ai-fab-input')?.focus();
      } else {
        scheduleSleep(2400);
      }
    };

    wrap.addEventListener('mouseenter', () => {
      if (idleTimer) clearTimeout(idleTimer);
      wrap.classList.remove('ai-dormant');
    });
    wrap.addEventListener('mouseleave', () => {
      scheduleSleep(2400);
    });

    document.getElementById('ai-fab-btn')?.addEventListener('click', toggle);
    document.getElementById('ai-fab-close')?.addEventListener('click', () => {
      panel.style.display = 'none';
      wrap.classList.remove('ai-open');
      scheduleSleep(2000);
    });
    document.getElementById('ai-fab-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('ai-fab-input');
      if (!input) return;
      ask(input.value);
      input.value = '';
    });
    wrap.querySelectorAll('[data-fab-q]').forEach((btn) => {
      btn.addEventListener('click', () => ask(btn.dataset.fabQ));
    });

    scheduleSleep(2800);
  }

  function render() {
    ensureFloatingWidget();

    const s = window.PayLogStorage;
    const alerts = getAlerts();
    const displayAlerts = alerts.length
      ? alerts
      : ['Ledger looks healthy: no low-stock warnings, overdue balances, or negative net profit.'];

    const alertWrap = document.getElementById('ai-alerts');
    if (alertWrap) {
      alertWrap.innerHTML = displayAlerts
        .map((a) => `<div class="pl-ai-alert">${s.escapeHtml(a)}</div>`)
        .join('');
    }

    const panelDot = document.getElementById('ai-panel-dot');
    const chip = document.getElementById('ai-alert-count');
    const hasAlert = alerts.length > 0;
    panelDot?.classList.toggle('has-alert', hasAlert);
    if (chip) {
      chip.style.display = hasAlert ? 'inline-flex' : 'none';
      chip.textContent = String(alerts.length);
    }

    const welcome = 'CAANX AI ready. Ask about profit & margin, low stock, unpaid balances, or top products.';
    const tabLog = document.getElementById('ai-chat-log');
    if (tabLog && !tabLog.children.length) appendMessageTo(tabLog, 'assistant', welcome, false);

    const fabLog = document.getElementById('ai-fab-log');
    if (fabLog && !fabLog.children.length) appendMessageTo(fabLog, 'assistant', welcome, false);
  }

  function ask(question) {
    const clean = String(question || '').trim();
    if (!clean) return;
    wakeFab(8000);
    appendMessage('user', clean, false);
    appendMessage('assistant', answer(clean), true);
  }

  return { render, ask, answer, getAlerts };
})();