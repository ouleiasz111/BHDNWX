// ============ 公共工具函数 ============

// UTF-8 安全的 Base64 编码
function encodeData(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach(b => binary += String.fromCharCode(b));
  return btoa(binary);
}

// UTF-8 安全的 Base64 解码
function decodeData(str) {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json);
}

// 生成随机订单码
function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
  return result;
}

// 格式化时间
function formatTime(ts) {
  if (!ts) return '-';
  const d = new Date(ts);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getMonth()+1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 手机号脱敏
function maskPhone(phone) {
  if (!phone || phone.length < 7) return phone;
  return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
}

// 获取订单数据存储列表
function getOrders() {
  try {
    return JSON.parse(localStorage.getItem('repairOrders') || '[]');
  } catch (e) { return []; }
}

function saveOrders(orders) {
  localStorage.setItem('repairOrders', JSON.stringify(orders));
}

// 获取下一个编号
function getNextDisplayNumber() {
  const orders = getOrders();
  const maxNum = orders.reduce((max, o) => {
    const n = parseInt((o.displayNumber || '').replace('RP', '')) || 0;
    return Math.max(max, n);
  }, 0);
  return 'RP' + String(maxNum + 1).padStart(3, '0');
}

// Toast 提示
function showToast(msg, type = 'info') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = 'toast' + (type === 'error' ? ' toast-error' : '');
  el.textContent = msg;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 2500);
}

// 状态配置
const STATUS_CONFIG = {
  received:   { label: '已接单',   icon: '📋', desc: '设备已接收，等待检测' },
  diagnosing: { label: '检测中',   icon: '🔍', desc: '正在检测故障原因' },
  repairing:  { label: '维修中',   icon: '🔧', desc: '维修师傅正在维修' },
  testing:    { label: '测试中',   icon: '⚡', desc: '维修完成，正在测试' },
  completed:  { label: '已完成',   icon: '✅', desc: '维修完成！请到店取件' },
  delivered:  { label: '已取件',   icon: '📦', desc: '设备已交付，感谢您的信任' }
};

const STATUS_ORDER = ['received', 'diagnosing', 'repairing', 'testing', 'completed', 'delivered'];
const DEVICE_LABELS = { phone: '手机', laptop: '电脑', tablet: '平板', other: '其他设备' };

// 开启/关闭模态框
function openModal(id) {
  document.getElementById(id).classList.add('active');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('active');
}

// HTML 转义
function escHtml(s) {
  if (!s) return '';
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
