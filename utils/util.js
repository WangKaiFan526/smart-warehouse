/**
 * 通用工具函数
 */

/**
 * 日期解析 - 兼容 iOS
 * iOS new Date() 不支持 "yyyy-MM-dd HH:mm:ss" 格式，需将 "-" 替换为 "/"
 */
function parseDate(dateStr) {
  if (!dateStr) return new Date()
  if (typeof dateStr === 'object') return dateStr
  // 将 "2026-05-19 16:20:00" 转为 "2026/05/19 16:20:00"（iOS 兼容）
  return new Date(dateStr.replace(/-/g, '/'))
}

/** 防抖 */
function debounce(fn, delay = 300) {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn.apply(this, args), delay)
  }
}

/** 格式化日期 */
function formatDate(date) {
  if (!date) return ''
  const d = parseDate(date)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 格式化日期时间 */
function formatDateTime(date) {
  if (!date) return ''
  const d = parseDate(date)
  return `${formatDate(d)} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
}

/** 设备状态文字 */
function deviceStatusText(status) {
  const map = {
    'in_stock': '在库',
    'lent': '借出',
    'maintenance': '检修',
    'scrapped': '报废'
  }
  return map[status] || '未知'
}

/** 设备状态样式类 */
function deviceStatusClass(status) {
  const map = {
    'in_stock': 'badge-success',
    'lent': 'badge-warning',
    'maintenance': 'badge-danger',
    'scrapped': 'badge-default'
  }
  return map[status] || 'badge-default'
}

/** 出库单状态文字 */
function orderStatusText(status) {
  const map = {
    'pending': '待出库',
    'lent': '已出库',
    'partial_return': '部分归还',
    'returned': '已归还'
  }
  return map[status] || '未知'
}

/** 出库单状态样式 */
function orderStatusClass(status) {
  const map = {
    'pending': 'badge-info',
    'lent': 'badge-warning',
    'partial_return': 'badge-info',
    'returned': 'badge-success'
  }
  return map[status] || 'badge-default'
}

/** 通知类型文字 */
function notificationTypeText(type) {
  const map = {
    'approval': '审批',
    'return_remind': '归还提醒',
    'calibration': '校准提醒',
    'low_stock': '库存预警',
    'damage': '设备异常'
  }
  return map[type] || '消息'
}

/** Toast 封装 */
function showToast(title, icon = 'none') {
  wx.showToast({ title, icon, duration: 2000 })
}

/** Loading 封装 */
function showLoading(title = '加载中...') {
  wx.showLoading({ title, mask: true })
}

function hideLoading() {
  wx.hideLoading()
}

/** 确认弹窗 */
function showConfirm(content, title = '提示') {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      success: (res) => resolve(res.confirm)
    })
  })
}

module.exports = {
  parseDate,
  debounce,
  formatDate,
  formatDateTime,
  deviceStatusText,
  deviceStatusClass,
  orderStatusText,
  orderStatusClass,
  notificationTypeText,
  showToast,
  showLoading,
  hideLoading,
  showConfirm
}
