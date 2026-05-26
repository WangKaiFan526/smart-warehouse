/**
 * 消息通知
 *
 * 交互逻辑：
 * 1. 顶部Tab：全部 / 未读
 * 2. 通知列表按时间倒序，未读消息左侧有蓝色圆点标识
 * 3. 每条通知显示：
 *    - 类型图标+标题
 *    - 内容摘要
 *    - 时间
 *    - 未读标识（蓝色圆点）
 * 4. 点击通知：
 *    - 标记为已读
 *    - 根据type跳转对应页面：
 *      approval → 跳转对应出库单详情
 *      return_remind → 跳转对应出库单详情
 *      calibration → 跳转对应设备详情
 *      low_stock → 跳转对应设备详情
 *      damage → 跳转对应设备详情
 * 5. 右上角"全部已读"按钮
 * 6. 左滑删除单条通知
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    notifications: [],
    filteredNotifications: [],
    activeTab: 'all' // all | unread
  },

  onShow() {
    this.loadNotifications()
  },

  async loadNotifications() {
    const notifications = await api.getNotifications()
    this.setData({ notifications }, () => this.applyFilter())
  },

  /** 切换Tab */
  onTapTab(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({ activeTab: tab }, () => this.applyFilter())
  },

  applyFilter() {
    let list = this.data.notifications
    if (this.data.activeTab === 'unread') {
      list = list.filter(n => !n.read)
    }
    this.setData({ filteredNotifications: list })
  },

  /** 点击通知 */
  async onTapNotification(e) {
    const id = e.currentTarget.dataset.id
    const item = this.data.notifications.find(n => n.id === id)
    if (!item) return

    // 标记已读
    await api.markNotificationRead(id)

    // 跳转
    switch (item.type) {
      case 'approval':
      case 'return_remind':
        if (item.relatedId) {
          wx.navigateTo({ url: `/pages/checkout-detail/checkout-detail?id=${item.relatedId}` })
        }
        break
      case 'calibration':
      case 'low_stock':
      case 'damage':
        if (item.relatedId) {
          wx.navigateTo({ url: `/pages/device-detail/device-detail?id=${item.relatedId}` })
        }
        break
    }

    this.loadNotifications()
  },

  /** 全部已读 */
  async onMarkAllRead() {
    const promises = this.data.notifications
      .filter(n => !n.read)
      .map(n => api.markNotificationRead(n.id))
    await Promise.all(promises)
    util.showToast('全部已标记为已读')
    this.loadNotifications()
  },

  /** 删除通知 */
  onDeleteNotification(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除通知',
      content: '确定删除这条通知？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.deleteNotification(id)
            util.showToast('已删除')
            this.loadNotifications()
          } catch (e) {
            util.showToast('删除失败')
          }
        }
      }
    })
  },

  /** 通知类型图标 */
  getTypeIcon(type) {
    const map = {
      'approval': '📋',
      'return_remind': '⏰',
      'calibration': '📅',
      'low_stock': '📉',
      'damage': '⚠️'
    }
    return map[type] || '📌'
  }
})
