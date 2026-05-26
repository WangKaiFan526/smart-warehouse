/**
 * API 请求层 — 微信云开发
 * 通过 wx.cloud.database() 直接操作云数据库
 *
 * === 开通云开发后才会读写数据库，否则返回空数据不影响界面 ===
 */

// 模块级标志，由 app.js 在 cloud.init 成功后设为 true
let _cloudReady = false

function setCloudReady(ready) {
  _cloudReady = ready
}

// 安全调用云数据库：未就绪返回 fallback，8s 超时，失败仅记录不关闭标志
async function safeCall(fn, fallback) {
  if (!_cloudReady) return fallback
  try {
    return await Promise.race([
      fn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('cloud_timeout')), 8000))
    ])
  } catch (e) {
    console.warn('云开发调用失败:', (e.errMsg || e.message || '').substring(0, 80))
    return fallback
  }
}

// 写操作安全调用：超时保护，但错误仍向上抛出
async function safeWriteCall(fn) {
  if (!_cloudReady) throw new Error('云开发未初始化')
  return Promise.race([
    fn(),
    new Promise((_, reject) => setTimeout(() => reject(new Error('cloud_timeout')), 8000))
  ])
}

// 懒加载 db 实例
function getDb() {
  return wx.cloud.database()
}
function getCmd() {
  return getDb().command
}

// ==================== 设备相关 ====================

async function getDevices(params = {}) {
  return safeCall(async () => {
    const db = getDb()
    let query = db.collection('devices')
    if (params.category) query = query.where({ category: params.category })
    if (params.status) query = query.where({ status: params.status })
    if (params.keyword) {
      const kw = db.RegExp({ regexp: params.keyword, options: 'i' })
      query = query.where(getCmd().or([{ name: kw }, { model: kw }, { id: kw }]))
    }
    const res = await query.limit(100).get()
    return res.data
  }, [])
}

async function getDeviceById(id) {
  return safeCall(async () => {
    const res = await getDb().collection('devices').where({ id }).get()
    return res.data[0] || null
  }, null)
}

async function searchDevices(keyword) {
  if (!keyword) return getDevices()
  return safeCall(async () => {
    const db = getDb()
    const kw = db.RegExp({ regexp: keyword, options: 'i' })
    const res = await db.collection('devices')
      .where(getCmd().or([{ name: kw }, { model: kw }, { id: kw }, { location: kw }]))
      .limit(50).get()
    return res.data
  }, [])
}

async function createDevice(data) {
  return safeWriteCall(async () => {
    const db = getDb()
    const res = await db.collection('devices').orderBy('id', 'desc').limit(1).get()
    const maxNum = res.data.length > 0 ? parseInt(res.data[0].id.replace('D', '')) : 0
    const newId = 'D' + String(maxNum + 1).padStart(3, '0')
    const record = {
      _id: newId, id: newId,
      name: data.name, model: data.model, category: data.category,
      manufacturer: data.manufacturer, serialNo: data.serialNo || '', source: data.source || '', location: data.location,
      purchaseDate: data.purchaseDate, calibrationDue: data.calibrationDue || null,
      safetyStock: data.safetyStock != null ? data.safetyStock : 1, totalQty: data.totalQty || 1,
      inStockQty: data.totalQty || 1, lentQty: 0, maintenanceQty: 0,
      status: 'in_stock', qrCode: 'QR-' + newId, note: data.note || '',
      createTime: new Date(), updateTime: new Date()
    }
    await db.collection('devices').add({ data: record })
    return record
  })
}

async function updateDevice(id, updates) {
  return safeCall(async () => {
    await getDb().collection('devices').doc(id).update({
      data: { ...updates, updateTime: new Date() }
    })
    const res = await getDb().collection('devices').doc(id).get()
    return res.data
  }, null)
}

// ==================== 试验方案 ====================

async function getTestPlans() {
  return safeCall(async () => {
    const res = await getDb().collection('test_plans').limit(50).get()
    return res.data
  }, [])
}

async function getTestPlanById(id) {
  return safeCall(async () => {
    const res = await getDb().collection('test_plans').where({ id }).get()
    return res.data[0] || null
  }, null)
}

async function createTestPlan(data) {
  const run = async () => {
    const db = getDb()
    const allRes = await db.collection('test_plans').limit(100).get()
    let maxNum = 0
    allRes.data.forEach(p => {
      const n = parseInt((p.id || '').replace('P', ''))
      if (n > maxNum) maxNum = n
    })
    const newId = 'P' + String(maxNum + 1).padStart(3, '0')
    const record = {
      _id: newId, id: newId,
      name: data.name, category: data.category || '',
      applicableCondition: data.applicableCondition || '常规工况',
      notes: data.notes || '',
      equipments: (data.equipments || []).map(eq => ({
        deviceId: eq.deviceId, deviceName: eq.deviceName, model: eq.model,
        qty: eq.qty, note: eq.note || ''
      })),
      createTime: new Date()
    }
    await db.collection('test_plans').add({ data: record })
    return record
  }
  return safeCall(run, null)
}

async function deleteDevice(id) {
  return safeCall(async () => {
    await getDb().collection('devices').where({ id }).remove()
    return true
  }, false)
}

async function deleteTestPlan(id) {
  return safeCall(async () => {
    await getDb().collection('test_plans').where({ id }).remove()
    return true
  }, false)
}

// ==================== 出库单 ====================

async function getCheckoutOrders(params = {}) {
  return safeCall(async () => {
    const db = getDb()
    let query = db.collection('checkout_orders')
    if (params.status) query = query.where({ status: params.status })
    if (params.keyword) {
      const kw = db.RegExp({ regexp: params.keyword, options: 'i' })
      query = query.where(getCmd().or([{ taskName: kw }, { id: kw }]))
    }
    const res = await query.orderBy('applyTime', 'desc').limit(100).get()
    return res.data
  }, [])
}

async function getCheckoutOrderById(id) {
  return safeCall(async () => {
    const res = await getDb().collection('checkout_orders').where({ id }).get()
    return res.data[0] || null
  }, null)
}

async function createCheckoutOrder(data) {
  return safeWriteCall(async () => {
    const db = getDb()
    const countRes = await db.collection('checkout_orders').count()
    const newId = 'CO' + String(countRes.total + 1).padStart(3, '0')
    const record = {
      _id: newId, id: newId,
      taskName: data.taskName, planId: data.planId || '', planName: data.planName || '',
      status: 'pending', applicant: data.applicant || '', approver: null,
      applyTime: formatDateTime(new Date()), approveTime: null, checkoutTime: null,
      expectedReturn: data.expectedReturn || '', returnTime: null,
      items: (data.items || []).map(item => ({
        deviceId: item.deviceId, deviceName: item.deviceName,
        model: item.model, qty: item.qty,
        scanned: false, returned: false, hasDamage: false, damageNote: ''
      })),
      createTime: new Date(), updateTime: new Date()
    }
    await db.collection('checkout_orders').add({ data: record })
    // 异步创建通知，不阻塞返回
    createNotification({
      type: 'approval',
      title: '新的出库申请',
      content: `${record.applicant} 提交了「${record.planName || record.taskName}」出库申请，请审批`,
      relatedId: record.id
    })
    return record
  })
}

async function approveCheckoutOrder(id, approver) {
  return safeCall(async () => {
    await getDb().collection('checkout_orders').doc(id).update({
      data: { approver, approveTime: formatDateTime(new Date()), updateTime: new Date() }
    })
    const order = await getCheckoutOrderById(id)
    if (order) {
      createNotification({
        type: 'approval',
        title: '出库申请已审批',
        content: `${approver} 审批通过了「${order.planName || order.taskName}」出库申请，请确认出库`,
        relatedId: order.id
      })
    }
    return order
  }, null)
}

async function confirmCheckoutItem(orderId, deviceId) {
  return safeCall(async () => {
    const order = await getCheckoutOrderById(orderId)
    if (!order) return null
    const items = order.items.map(i => i.deviceId === deviceId ? { ...i, scanned: true } : i)
    const allScanned = items.every(i => i.scanned)
    await getDb().collection('checkout_orders').doc(orderId).update({
      data: { items, status: allScanned ? 'lent' : 'pending',
        checkoutTime: allScanned ? formatDateTime(new Date()) : order.checkoutTime, updateTime: new Date() }
    })
    if (allScanned) {
      for (const item of items) {
        const dev = await getDeviceById(item.deviceId)
        if (dev && dev._id) {
          await getDb().collection('devices').doc(dev._id).update({
            data: { inStockQty: Math.max(0, (dev.inStockQty||0) - item.qty),
              lentQty: (dev.lentQty||0) + item.qty,
              status: (dev.inStockQty||0) - item.qty <= 0 ? 'lent' : 'in_stock', updateTime: new Date() }
          })
        }
      }
      createNotification({
        type: 'return_remind',
        title: '设备已出库',
        content: `「${order.planName || order.taskName}」设备已确认出库，预计 ${order.expectedReturn || ''} 前归还`,
        relatedId: order.id
      })
    }
    return getCheckoutOrderById(orderId)
  }, null)
}

async function returnDevice(orderId, deviceId, hasDamage = false, damageNote = '') {
  return safeCall(async () => {
    const order = await getCheckoutOrderById(orderId)
    if (!order) return null
    const items = order.items.map(i =>
      i.deviceId === deviceId ? { ...i, returned: true, hasDamage, damageNote } : i
    )
    const allReturned = items.every(i => i.returned)
    await getDb().collection('checkout_orders').doc(orderId).update({
      data: { items, status: allReturned ? 'returned' : 'partial_return',
        returnTime: allReturned ? formatDateTime(new Date()) : order.returnTime, updateTime: new Date() }
    })
    const dev = await getDeviceById(deviceId)
    if (dev && dev._id) {
      const item = items.find(i => i.deviceId === deviceId)
      const updates = { updateTime: new Date() }
      if (hasDamage) {
        updates.maintenanceQty = (dev.maintenanceQty||0) + (item?.qty||0)
        updates.lentQty = Math.max(0, (dev.lentQty||0) - (item?.qty||0))
      } else {
        updates.inStockQty = (dev.inStockQty||0) + (item?.qty||0)
        updates.lentQty = Math.max(0, (dev.lentQty||0) - (item?.qty||0))
        updates.status = 'in_stock'
      }
      await getDb().collection('devices').doc(dev._id).update({ data: updates })
    }
    const updatedOrder = await getCheckoutOrderById(orderId)
    if (updatedOrder) {
      const item = updatedOrder.items.find(i => i.deviceId === deviceId)
      if (hasDamage) {
        createNotification({
          type: 'damage',
          title: '设备归还异常',
          content: `${item?.deviceName || deviceId}(${deviceId}) 归还时标记为损坏：${damageNote || '未填写原因'}`,
          relatedId: deviceId
        })
      }
      if (allReturned) {
        createNotification({
          type: 'return_remind',
          title: '出库单已全部归还',
          content: `「${updatedOrder.planName || updatedOrder.taskName}」所有设备已归还完毕`,
          relatedId: updatedOrder.id
        })
      }
    }
    return updatedOrder
  }, null)
}

// ==================== 通知 ====================

async function getNotifications() {
  return safeCall(async () => {
    const res = await getDb().collection('notifications').orderBy('createTime', 'desc').limit(100).get()
    return res.data
  }, [])
}

async function markNotificationRead(id) {
  return safeCall(async () => {
    await getDb().collection('notifications').doc(id).update({ data: { read: true, updateTime: new Date() } })
  })
}

async function deleteNotification(id) {
  return safeCall(async () => {
    await getDb().collection('notifications').doc(id).remove()
  })
}

async function markAllNotificationsRead() {
  return safeCall(async () => {
    const res = await getDb().collection('notifications').where({ read: false }).get()
    for (const n of res.data) {
      await getDb().collection('notifications').doc(n._id).update({ data: { read: true } })
    }
  })
}

async function createNotification(data) {
  try {
    if (!_cloudReady) return
    const db = getDb()
    const allRes = await db.collection('notifications').limit(200).get()
    let maxNum = 0
    allRes.data.forEach(n => {
      const match = (n.id || n._id || '').match(/N(\d+)/)
      if (match) { const num = parseInt(match[1]); if (num > maxNum) maxNum = num }
    })
    const newId = 'N' + String(maxNum + 1).padStart(3, '0')
    const record = {
      _id: newId, id: newId,
      type: data.type, title: data.title, content: data.content,
      read: false, relatedId: data.relatedId || '',
      time: formatDateTime(new Date()),
      createTime: new Date()
    }
    await db.collection('notifications').add({ data: record })
  } catch (e) {
    // 通知创建失败不阻塞主流程
    console.warn('创建通知失败:', (e.errMsg || e.message || '').substring(0, 80))
  }
}

// ==================== 统计 ====================

async function getDashboardStats() {
  return safeCall(async () => {
    const [devRes, ordRes] = await Promise.all([
      getDb().collection('devices').limit(200).get(),
      getDb().collection('checkout_orders').limit(200).get()
    ])
    const devs = devRes.data
    const orders = ordRes.data
    // 出库准确率
    const completedOrders = orders.filter(o => o.status === 'returned')
    const accurateOrders = completedOrders.filter(o => !(o.items || []).some(i => i.hasDamage))
    const accuracyRate = completedOrders.length > 0
      ? Math.round((accurateOrders.length / completedOrders.length) * 100)
      : 100

    // 设备使用频率：统计每个设备在所有出库单中出现的次数
    const usageMap = {}
    orders.forEach(o => {
      (o.items || []).forEach(item => {
        if (!usageMap[item.deviceName]) usageMap[item.deviceName] = 0
        usageMap[item.deviceName] += item.qty || 1
      })
    })
    const deviceUsage = Object.entries(usageMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)

    // 校准到期预警：已过期或30天内到期
    const now = Date.now()
    const MS30 = 30 * 24 * 60 * 60 * 1000
    const calibrationDue = devs
      .filter(d => d.calibrationDue && d.status !== 'scrapped')
      .map(d => {
        const due = new Date(d.calibrationDue.replace(/-/g, '/')).getTime()
        if (due < now) return { ...d, dueDate: '已过期 ' + d.calibrationDue, days: -1 }
        if (due - now <= MS30) return { ...d, dueDate: d.calibrationDue, days: Math.ceil((due - now) / 86400000) }
        return null
      })
      .filter(Boolean)
      .sort((a, b) => a.days - b.days)

    return {
      totalDevices: devs.reduce((s, d) => s + (d.totalQty || 0), 0),
      inStock: devs.reduce((s, d) => s + (d.inStockQty || 0), 0),
      lent: devs.reduce((s, d) => s + (d.lentQty || 0), 0),
      maintenance: devs.reduce((s, d) => s + (d.maintenanceQty || 0), 0),
      lowStock: devs.filter(d => (d.inStockQty||0) <= (d.safetyStock != null ? d.safetyStock : 1)).length,
      lowStockDevices: devs.filter(d => (d.inStockQty||0) <= (d.safetyStock != null ? d.safetyStock : 1)).map(d => ({
        id: d.id, name: d.name, model: d.model, location: d.location,
        inStockQty: d.inStockQty || 0, totalQty: d.totalQty || 0
      })),
      totalOrders: orders.length,
      accuracyRate,
      deviceUsage, calibrationDue
    }
  }, { totalDevices:0, inStock:0, lent:0, maintenance:0, lowStock:0, lowStockDevices:[], totalOrders:0, accuracyRate:0, deviceUsage:[], calibrationDue:[] })
}

// ==================== 用户管理 ====================

async function getUsers(params = {}) {
  return safeCall(async () => {
    let query = getDb().collection('users')
    if (params.role) query = query.where({ role: params.role })
    const res = await query.limit(100).get()
    return res.data
  }, [])
}

async function getUserById(id) {
  return safeCall(async () => {
    const res = await getDb().collection('users').doc(id).get()
    return res.data
  }, null)
}

async function createUser(data) {
  return safeWriteCall(async () => {
    const db = getDb()
    const existing = await db.collection('users').where({ name: data.name, dept: data.dept }).get()
    if (existing.data.length > 0) return existing.data[0]
    const allRes = await db.collection('users').limit(200).get()
    let maxNum = 0
    allRes.data.forEach(u => {
      const n = parseInt((u.id || '').replace('U', ''))
      if (n > maxNum) maxNum = n
    })
    const newId = 'U' + String(maxNum + 1).padStart(3, '0')
    const record = {
      _id: newId, id: newId,
      openid: data.openid || '',
      name: data.name, dept: data.dept, role: data.role || 'employee',
      createTime: new Date()
    }
    await db.collection('users').add({ data: record })
    return record
  })
}

async function updateUser(id, updates) {
  return safeCall(async () => {
    await getDb().collection('users').doc(id).update({ data: updates })
    const res = await getDb().collection('users').doc(id).get()
    return res.data
  }, null)
}

// ==================== 认证 ====================

async function login(code) {
  try {
    const res = await wx.cloud.callFunction({ name: 'login', data: { code } })
    return res.result
  } catch (e) {
    return { openid: 'dev_openid' }
  }
}

// ==================== 工具 ====================

function formatDateTime(date) {
  if (!date) return ''
  const d = typeof date === 'object' ? date : new Date(date)
  if (isNaN(d.getTime())) return ''
  const y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2,'0')
  const day = String(d.getDate()).padStart(2,'0')
  const h = String(d.getHours()).padStart(2,'0'), min = String(d.getMinutes()).padStart(2,'0')
  const s = String(d.getSeconds()).padStart(2,'0')
  return `${y}-${m}-${day} ${h}:${min}:${s}`
}

function formatDate(date) {
  if (!date) return ''
  const d = typeof date === 'object' ? date : new Date(date)
  if (isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}

function statusLabel(status) {
  const map = { 'in_stock':'在库', 'lent':'借出', 'maintenance':'检修', 'scrapped':'报废', 'pending':'待出库', 'partial_return':'部分归还', 'returned':'已归还' }
  return map[status] || status
}

module.exports = {
  setCloudReady,
  getDevices, getDeviceById, searchDevices, createDevice, updateDevice, deleteDevice,
  getTestPlans, getTestPlanById, createTestPlan, deleteTestPlan,
  getCheckoutOrders, getCheckoutOrderById, createCheckoutOrder,
  approveCheckoutOrder, confirmCheckoutItem, returnDevice,
  getNotifications, markNotificationRead, deleteNotification, markAllNotificationsRead, createNotification,
  getUsers, getUserById, createUser, updateUser,
  getDashboardStats, login,
  formatDateTime, formatDate, statusLabel
}
