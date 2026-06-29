// ============ 全局状态 ============
let adminPin = localStorage.getItem('adminPin') || '';
let orders = [];
let currentDetailOrder = null;

// ============ 初始化 ============
function initApp() {
  document.getElementById('headerLogo').textContent = SHOP_CONFIG.shopLogo || '🔧';
  document.getElementById('headerShopName').textContent = SHOP_CONFIG.shopName + ' 管理';
  document.title = SHOP_CONFIG.shopName + ' - 管理后台';
  loadOrders();
}

// ============ 登录 ============
function showLogin() {
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('dashboard').style.display = 'none';
}

function doLogin() {
  const pin = document.getElementById('pinInput').value.trim();
  if (!pin) return;
  if (pin === SHOP_CONFIG.adminPin) {
    adminPin = pin;
    localStorage.setItem('adminPin', pin);
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('dashboard').style.display = 'block';
    document.getElementById('pinInput').value = '';
    document.getElementById('loginError').style.display = 'none';
    initApp();
  } else {
    document.getElementById('loginError').style.display = 'block';
    document.getElementById('pinInput').value = '';
  }
}

// 回车登录
document.addEventListener('keydown', function(e) {
  if (e.key === 'Enter' && document.getElementById('loginScreen').style.display !== 'none') {
    doLogin();
  }
});

// ============ 订单数据操作 ============
function loadOrders() {
  orders = getOrders();
  renderOrders();
  renderStats();
}

function saveAll() {
  saveOrders(orders);
}

// ============ 统计 ============
function renderStats() {
  document.getElementById('statTotal').textContent = orders.length;
  document.getElementById('statActive').textContent =
    orders.filter(o => ['received','diagnosing','repairing','testing'].includes(o.status)).length;
  document.getElementById('statCompleted').textContent =
    orders.filter(o => o.status === 'completed').length;
  document.getElementById('statDelivered').textContent =
    orders.filter(o => o.status === 'delivered').length;
}

// ============ 渲染订单列表 ============
function renderOrders() {
  const search = (document.getElementById('searchInput').value || '').toLowerCase();
  const filter = document.getElementById('statusFilter').value;

  let filtered = orders.filter(o => {
    if (filter && o.status !== filter) return false;
    if (search) {
      const text = `${o.customerName} ${o.deviceModel} ${o.displayNumber} ${o.issueDescription}`.toLowerCase();
      if (!text.includes(search)) return false;
    }
    return true;
  });

  // 按创建时间倒序
  filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const list = document.getElementById('orderList');
  if (filtered.length === 0) {
    list.innerHTML = `<div class="empty-state"><div class="icon">📭</div><p>暂无维修单</p></div>`;
    return;
  }

  list.innerHTML = filtered.map(o => {
    const sc = STATUS_CONFIG[o.status] || STATUS_CONFIG.received;
    return `
      <div class="order-card status-${o.status}" onclick="openDetail('${o.id}')">
        <div class="order-card-top">
          <div>
            <div class="order-number">${o.displayNumber}</div>
            <div class="order-device">${o.deviceModel}</div>
            <div class="order-issue">${escHtml(o.issueDescription)}</div>
          </div>
          <span class="status-badge ${o.status}">${sc.icon} ${sc.label}</span>
        </div>
        <div class="order-card-bottom">
          <div class="order-meta">
            <span>👤 ${escHtml(o.customerName)}</span>
            <span>📅 ${formatTime(o.createdAt)}</span>
            ${o.technician ? `<span>🔧 ${escHtml(o.technician)}</span>` : ''}
          </div>
          <div class="order-actions" onclick="event.stopPropagation()">
            <button class="btn btn-ghost btn-sm" onclick="openDetail('${o.id}')">详情</button>
            <button class="btn btn-primary btn-sm" onclick="openShare('${o.id}')">分享</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

function escHtml(s) {
  if (!s) return '';
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ============ 新建维修单 ============
function openNewOrderModal() {
  document.getElementById('newCustomerName').value = '';
  document.getElementById('newCustomerPhone').value = '';
  document.getElementById('newDeviceCategory').value = 'phone';
  document.getElementById('newDeviceModel').value = '';
  document.getElementById('newIssue').value = '';
  document.getElementById('newEstimatedCompletion').value = '';
  document.getElementById('newEstimatedCost').value = '';
  document.getElementById('newTechnician').value = '';
  document.getElementById('newNote').value = '';
  openModal('newOrderModal');
}

function createOrder() {
  const name = document.getElementById('newCustomerName').value.trim();
  const phone = document.getElementById('newCustomerPhone').value.trim();
  const model = document.getElementById('newDeviceModel').value.trim();
  const issue = document.getElementById('newIssue').value.trim();

  if (!name || !phone || !model || !issue) {
    showToast('请填写必填项（客户姓名、电话、设备型号、故障描述）', 'error');
    return;
  }

  const now = new Date().toISOString();
  const order = {
    id: generateCode(),
    displayNumber: getNextDisplayNumber(),
    customerName: name,
    customerPhone: phone,
    deviceCategory: document.getElementById('newDeviceCategory').value,
    deviceModel: model,
    issueDescription: issue,
    status: 'received',
    statusHistory: [{ status: 'received', timestamp: now, note: document.getElementById('newNote').value.trim() || '设备已接收，等待检测' }],
    estimatedCompletion: document.getElementById('newEstimatedCompletion').value || '',
    estimatedCost: document.getElementById('newEstimatedCost').value || null,
    actualCost: null,
    technician: document.getElementById('newTechnician').value.trim(),
    warranty: '',
    notes: '',
    createdAt: now,
    updatedAt: now
  };

  orders.push(order);
  saveAll();
  closeModal('newOrderModal');
  showToast('维修单 ' + order.displayNumber + ' 创建成功');
  renderOrders();
  renderStats();
}

// ============ 订单详情 ============
function openDetail(id) {
  const order = orders.find(o => o.id === id);
  if (!order) return;
  currentDetailOrder = order;
  document.getElementById('detailTitle').textContent = '维修单 ' + order.displayNumber;
  renderDetail(order);
  openModal('detailModal');
}

function renderDetail(order) {
  const sc = STATUS_CONFIG[order.status];
  const body = document.getElementById('detailBody');

  body.innerHTML = `
    <div class="status-update-area">
      <div class="current-status">
        <span class="status-badge ${order.status}" style="font-size:14px;padding:6px 16px;">${sc.icon} ${sc.label}</span>
      </div>
      <div class="status-buttons">
        ${STATUS_ORDER.map(s => {
          const c = STATUS_CONFIG[s];
          return `<button class="status-btn ${order.status===s?'active':''}" onclick="updateStatus('${order.id}','${s}')">${c.icon} ${c.label}</button>`;
        }).join('')}
      </div>
      <div class="form-group" style="margin-bottom:0">
        <input type="text" id="statusNote" placeholder="状态备注（可选）" style="font-size:13px">
      </div>
    </div>

    <div class="detail-section">
      <h3>📋 基本信息</h3>
      <div class="detail-grid">
        <div class="detail-item"><div class="label">客户姓名</div><div class="value">${escHtml(order.customerName)}</div></div>
        <div class="detail-item"><div class="label">联系电话</div><div class="value">${escHtml(order.customerPhone)}</div></div>
        <div class="detail-item"><div class="label">设备类型</div><div class="value">${DEVICE_LABELS[order.deviceCategory]||'-'}</div></div>
        <div class="detail-item"><div class="label">设备型号</div><div class="value">${escHtml(order.deviceModel)}</div></div>
        <div class="detail-item"><div class="label">维修技师</div><div class="value">${escHtml(order.technician)||'-'}</div></div>
        <div class="detail-item"><div class="label">预计费用</div><div class="value">${order.estimatedCost ? '¥'+order.estimatedCost : '-'}</div></div>
        <div class="detail-item"><div class="label">预计完成</div><div class="value">${formatDateTime(order.estimatedCompletion)}</div></div>
        <div class="detail-item"><div class="label">接单时间</div><div class="value">${formatDateTime(order.createdAt)}</div></div>
      </div>
    </div>

    <div class="detail-section">
      <h3>🔍 故障描述</h3>
      <div class="detail-item" style="background:var(--slate-light);padding:14px;border-radius:var(--radius-xs)">
        <div class="value">${escHtml(order.issueDescription)}</div>
      </div>
    </div>

    <div class="detail-section">
      <h3>📝 维修记录</h3>
      <div class="timeline">
        ${order.statusHistory.slice().reverse().map(h => {
          const hc = STATUS_CONFIG[h.status];
          const isCurrent = h.status === order.status && order.statusHistory.indexOf(h) === order.statusHistory.length-1;
          return `<div class="timeline-item ${isCurrent?'active':'done'}">
            <div class="timeline-dot"></div>
            <div class="timeline-content">
              <div class="status-name">${hc.icon} ${hc.label}</div>
              <div class="timestamp">${formatTime(h.timestamp)}</div>
              ${h.note ? `<div class="note">${escHtml(h.note)}</div>` : ''}
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>

    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:20px">
      <button class="btn btn-primary" onclick="openShare('${order.id}')">📤 分享给客户</button>
      <button class="btn btn-secondary" onclick="copyShareLink('${order.id}')">📋 复制链接</button>
      <button class="btn btn-danger btn-sm" onclick="deleteOrder('${order.id}')">删除</button>
    </div>`;
}

function updateStatus(id, status) {
  const order = orders.find(o => o.id === id);
  if (!order) return;
  const note = (document.getElementById('statusNote')||{}).value || '';
  const now = new Date().toISOString();
  order.status = status;
  order.statusHistory.push({ status, timestamp: now, note });
  order.updatedAt = now;
  saveAll();
  showToast('状态已更新为：' + STATUS_CONFIG[status].label);
  renderOrders();
  renderDetail(order);
}

function deleteOrder(id) {
  if (!confirm('确定删除此维修单？')) return;
  orders = orders.filter(o => o.id !== id);
  saveAll();
  closeModal('detailModal');
  showToast('已删除');
  renderOrders();
  renderStats();
}

// ============ 分享 ============
function openShare(id) {
  const order = orders.find(o => o.id === id);
  if (!order) return;

  // 构建分享数据
  const shareData = {
    order: {
      id: order.id,
      displayNumber: order.displayNumber,
      customerName: order.customerName,
      customerPhone: maskPhone(order.customerPhone),
      deviceCategory: order.deviceCategory,
      deviceModel: order.deviceModel,
      issueDescription: order.issueDescription,
      status: order.status,
      statusHistory: order.statusHistory,
      estimatedCompletion: order.estimatedCompletion,
      estimatedCost: order.estimatedCost,
      technician: order.technician,
      createdAt: order.createdAt
    },
    shop: {
      shopName: SHOP_CONFIG.shopName,
      shopPhone: SHOP_CONFIG.shopPhone,
      shopWechat: SHOP_CONFIG.shopWechat,
      shopAddress: SHOP_CONFIG.shopAddress,
      shopHours: SHOP_CONFIG.shopHours,
      shopLogo: SHOP_CONFIG.shopLogo
    }
  };

  const encoded = encodeData(shareData);
  const baseUrl = window.location.origin + window.location.pathname.replace('index.html','');
  const shareUrl = baseUrl + 'customer.html#d=' + encoded;

  // 生成二维码
  document.getElementById('shareUrl').textContent = shareUrl;
  document.getElementById('shareModal').dataset.url = shareUrl;

  // 使用在线二维码API（避免引入额外依赖）
  const qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(shareUrl);
  document.getElementById('qrImage').src = qrUrl;

  openModal('shareModal');
}

function copyShareUrl() {
  const url = document.getElementById('shareModal').dataset.url;
  if (!url) return;
  navigator.clipboard.writeText(url).then(() => {
    showToast('链接已复制，可粘贴发送给客户');
  }).catch(() => {
    const ta = document.createElement('textarea');
    ta.value = url; document.body.appendChild(ta);
    ta.select(); document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('链接已复制');
  });
}

function copyShareLink(id) {
  openShare(id);
}

// ============ 数据导入导出 ============
function exportData() {
  const data = JSON.stringify({ orders, exportTime: new Date().toISOString() }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = '维修数据备份_' + new Date().toISOString().slice(0,10) + '.json';
  a.click(); URL.revokeObjectURL(url);
  showToast('数据已导出');
}

function importData() {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json';
  input.onchange = function() {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
      try {
        const data = JSON.parse(e.target.result);
        if (data.orders && Array.isArray(data.orders)) {
          if (confirm(`将导入 ${data.orders.length} 条维修单，是否覆盖当前数据？\n(取消则合并)`)) {
            orders = data.orders;
          } else {
            const existingIds = new Set(orders.map(o=>o.id));
            data.orders.forEach(o => { if (!existingIds.has(o.id)) orders.push(o); });
          }
          saveAll();
          renderOrders(); renderStats();
          showToast('数据导入成功');
        } else {
          showToast('文件格式不正确', 'error');
        }
      } catch (err) {
        showToast('文件解析失败', 'error');
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

// ============ 启动 ============
if (adminPin && adminPin === SHOP_CONFIG.adminPin) {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('dashboard').style.display = 'block';
  initApp();
} else {
  showLogin();
}

// 点击遮罩关闭
document.querySelectorAll('.modal-overlay').forEach(el => {
  el.addEventListener('click', e => { if (e.target === el) el.classList.remove('active'); });
});
