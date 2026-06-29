// ============ 初始化 ============
function init() {
  const hash = window.location.hash;
  const match = hash.match(/#d=([A-Za-z0-9+/\=]+)/);
  if (!match) {
    showError('无效链接', '请通过店铺提供的分享链接访问');
    return;
  }

  try {
    const data = decodeData(match[1]);
    const order = data.order;
    const shop = data.shop || {};

    // 渲染店铺信息
    document.getElementById('shopLogo').textContent = shop.shopLogo || '🔧';
    document.getElementById('shopName').textContent = shop.shopName || '维修店';
    document.getElementById('welcomeMsg').textContent =
      (shop.shopName ? shop.shopName + ' · 维修进度' : '维修进度查询');
    document.title = (shop.shopName || '维修店') + ' - 维修进度';

    renderOrder(order, shop);
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('customerFooter').style.display = 'block';
    document.getElementById('footerText').textContent =
      (shop.shopName || '') + ' · 技术支持';

    // 60秒自动刷新（提示用户手动刷新，因为数据在URL中）
    startRefreshTimer();

  } catch (e) {
    console.error(e);
    showError('链接已损坏', '请向店铺索取最新的分享链接');
  }
}

// ============ 渲染订单 ============
function renderOrder(data, shop) {
  const sc = STATUS_CONFIG[data.status] || STATUS_CONFIG.received;
  const currentStepIndex = STATUS_ORDER.indexOf(data.status);

  const content = document.getElementById('customerContent');

  // 进度条步骤（只显示前5个）
  const progressSteps = STATUS_ORDER.slice(0, 5).map((s, i) => {
    const c = STATUS_CONFIG[s];
    let cls = '';
    if (i < currentStepIndex) cls = 'done';
    else if (i === currentStepIndex) cls = 'active';
    return `
      <div class="progress-step ${cls}">
        <div class="dot">${i < currentStepIndex ? '✓' : c.icon}</div>
        <div class="name">${c.label}</div>
      </div>`;
  }).join('');

  const progressWidth = currentStepIndex >= 0 && currentStepIndex < 5
    ? (currentStepIndex / 4) * 100 : 100;

  // 维修记录（倒序）
  const history = (data.statusHistory || []).map(h => {
    const hc = STATUS_CONFIG[h.status] || STATUS_CONFIG.received;
    return `
      <div class="timeline-item done">
        <div class="timeline-dot"></div>
        <div class="timeline-content">
          <div class="status-name">${hc.icon} ${hc.label}</div>
          <div class="timestamp">${formatTime(h.timestamp)}</div>
          ${h.note ? `<div class="note">${escHtml(h.note)}</div>` : ''}
        </div>
      </div>`;
  }).reverse().join('');

  // 预计完成
  let estimatedHtml = '';
  if (data.estimatedCompletion && data.status !== 'delivered') {
    estimatedHtml = `<div class="estimated">⏰ 预计完成：${formatDateTime(data.estimatedCompletion)}</div>`;
  }

  // 费用
  let costHtml = '';
  if (data.estimatedCost) {
    costHtml = `<div class="detail-item">
      <div class="label">维修费用</div>
      <div class="value" style="color:var(--primary)">¥${data.estimatedCost}</div>
    </div>`;
  }

  content.innerHTML = `
    <div class="device-card">
      <div class="label">${DEVICE_LABELS[data.deviceCategory] || '设备'}维修单</div>
      <div class="device-name">${escHtml(data.deviceModel || '未知设备')}</div>
      <div class="issue">${escHtml(data.issueDescription || '')}</div>
      <div class="order-info">
        <span>单号：${data.displayNumber || data.id}</span>
        <span>接单：${formatTime(data.createdAt)}</span>
      </div>
    </div>

    <div class="current-status-card">
      <div class="status-icon-wrapper" style="background:${sc.bg}">
        <span style="font-size:32px">${sc.icon}</span>
      </div>
      <div class="status-text" style="color:${sc.color}">${sc.label}</div>
      <div class="status-desc">${sc.desc}</div>
      ${estimatedHtml}
    </div>

    <div class="progress-bar-container">
      <div class="progress-steps">
        ${progressSteps}
      </div>
    </div>

    <div class="history-card">
      <h3>📝 维修记录</h3>
      <div class="timeline">
        ${history}
      </div>
    </div>

    ${(costHtml || data.technician) ? `
    <div class="history-card">
      <h3>ℹ️ 维修信息</h3>
      <div class="detail-grid">
        ${data.technician ? `<div class="detail-item">
          <div class="label">维修技师</div>
          <div class="value">${escHtml(data.technician)}</div>
        </div>` : ''}
        ${costHtml}
      </div>
    </div>` : ''}

    <div class="contact-card">
      <h3>📞 联系我们</h3>
      ${shop.shopPhone ? `
      <a href="tel:${shop.shopPhone}" style="text-decoration:none;color:inherit">
        <div class="contact-item">
          <div class="icon">📞</div>
          <div class="info"><div class="label">电话</div><div class="value">${shop.shopPhone}</div></div>
        </div>
      </a>` : ''}
      ${shop.shopWechat ? `
      <div class="contact-item">
        <div class="icon">💬</div>
        <div class="info"><div class="label">微信</div><div class="value">${escHtml(shop.shopWechat)}</div></div>
      </div>` : ''}
      ${shop.shopAddress ? `
      <div class="contact-item">
        <div class="icon">📍</div>
        <div class="info"><div class="label">地址</div><div class="value">${escHtml(shop.shopAddress)}</div></div>
      </div>` : ''}
      ${shop.shopHours ? `
      <div class="contact-item">
        <div class="icon">🕐</div>
        <div class="info"><div class="label">营业时间</div><div class="value">${escHtml(shop.shopHours)}</div></div>
      </div>` : ''}
    </div>

    <div class="refresh-bar">
      <span class="dot"></span>
      <span>维修进度更新后，请向店铺索取最新链接</span>
    </div>
  `;

  // 进度条动画
  let styleEl = document.getElementById('progressStyle');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'progressStyle';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `.progress-steps::after { width: calc(${progressWidth}% - 14px); }`;
}

// ============ 错误提示 ============
function showError(title, msg) {
  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('customerContent').innerHTML = `
    <div class="error-state" style="margin-top:40px;background:#fff;border-radius:var(--radius);box-shadow:var(--shadow-md)">
      <div class="icon">😕</div>
      <h2 style="font-size:20px;margin-bottom:8px">${escHtml(title)}</h2>
      <p style="color:var(--text-muted);font-size:14px">${escHtml(msg)}</p>
    </div>`;
}

// ============ 刷新提示 ============
function startRefreshTimer() {
  // 由于数据在URL中，无法自动刷新最新状态
  // 但我们可以提示用户刷新页面（如果他们有最新链接的话）
  // 这里只是显示一个提示
}

// 启动
init();
