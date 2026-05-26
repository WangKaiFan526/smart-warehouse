/**
 * 设备详情页
 *
 * 交互逻辑：
 * 1. 加载设备信息 + 校准状态检查 + 借还历史
 * 2. 根据设备状态动态显示底部操作按钮
 * 3. 查看库位 → 跳转货架地图高亮
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    device: null,
    calibrationWarning: '',
    borrowHistory: [],
    loading: true
  },

  async onLoad(options) {
    const id = options.id
    try {
      const device = await api.getDeviceById(id)
      if (!device) {
        util.showToast('设备不存在')
        wx.navigateBack()
        return
      }

      // 校准状态
      let calibrationWarning = ''
      if (device.calibrationDue) {
        const dueDate = util.parseDate(device.calibrationDue)
        const now = new Date()
        const daysLeft = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24))
        if (daysLeft < 0) {
          calibrationWarning = `校准已过期 ${Math.abs(daysLeft)} 天，请尽快送检`
        } else if (daysLeft <= 30) {
          calibrationWarning = `校准将于 ${daysLeft} 天后到期`
        }
      }

      // 借还历史（查询该设备的出库记录）
      let borrowHistory = []
      try {
        const orders = await api.getCheckoutOrders()
        orders.forEach(order => {
          const item = (order.items || []).find(i => i.deviceId === device.id)
          if (item) {
            if (order.checkoutTime) {
              borrowHistory.push({
                type: 'checkout',
                text: `${order.applicant} 借出 ×${item.qty} 台`,
                task: order.taskName,
                time: order.checkoutTime
              })
            }
            if (item.returned && order.returnTime) {
              borrowHistory.push({
                type: 'return',
                text: `${order.applicant} 归还 ×${item.qty} 台`,
                task: order.taskName,
                time: order.returnTime
              })
            }
          }
        })
        borrowHistory.sort((a, b) => util.parseDate(b.time) - util.parseDate(a.time))
      } catch (e) {
        // 借还历史加载失败不阻断页面
      }

      this.setData({ device, calibrationWarning, borrowHistory, loading: false })
    } catch (e) {
      util.showToast('加载设备信息失败')
      this.setData({ loading: false })
    }
  },

  onViewLocation() {
    const d = this.data.device
    wx.navigateTo({
      url: `/pages/warehouse-map/warehouse-map?location=${d.location}&deviceName=${d.name}`
    })
  },

  onApplyCheckout() {
    wx.navigateTo({ url: `/pages/checkout-create/checkout-create?deviceId=${this.data.device.id}` })
  },

  onReturn() {
    wx.navigateTo({ url: '/pages/return/return' })
  },

  onEdit() {
    wx.navigateTo({ url: `/pages/device-edit/device-edit?id=${this.data.device.id}` })
  },

  onCopyId() {
    wx.setClipboardData({
      data: this.data.device.id,
      success: () => util.showToast('设备编号已复制')
    })
  }
})
