/**
 * 首页 / 工作台
 *
 * 交互逻辑：
 * 1. 顶部搜索栏 → 输入关键词实时搜索设备，点击结果跳转设备详情
 * 2. 快捷入口区 → 3个图标按钮直达核心功能
 *    - 常用试验：跳转试验方案列表，或点击下方标签直接进入方案详情
 *    - 库存盘点：跳转库存列表（盘点模式），逐台扫码确认
 *    - 试验方案：跳转试验方案列表，查看各试验所需设备清单
 * 3. 今日待办卡片 → 展示待归还设备数/待审核出库数/库存预警数
 *    - 点击待归还 → 跳转出库列表（筛选"已出库"状态）
 *    - 点击待审核 → 跳转出库列表（筛选"待出库"状态）
 *    - 点击库存预警 → 跳转库存列表（筛选"低于安全库存"）
 * 4. 最近操作记录 → 按时间倒序展示最近的出库/归还/盘点动态
 *    - 点击某条记录 → 跳转对应的出库单详情或设备详情
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    searchKeyword: '',
    searchResults: [],
    showSearchResults: false,
    quickPlans: [],
    todos: {
      pendingReturn: 0,
      pendingApproval: 0,
      pendingCheckout: 0
    },
    approvalLabel: '待审核',
    recentActivities: []
  },

  onShow() {
    if (!wx.getStorageSync('userInfo')) {
      wx.reLaunch({ url: '/pages/login/login' })
      return
    }
    this.loadQuickPlans()
    this.loadTodos()
    this.loadRecentActivities()
  },

  /** 加载常用试验方案标签 */
  async loadQuickPlans() {
    const plans = await api.getTestPlans()
    const sorted = [
      ...plans.filter(p => p.applicableCondition === '特殊工况'),
      ...plans.filter(p => p.applicableCondition !== '特殊工况')
    ]
    this.setData({ quickPlans: sorted })
  },

  /** 加载待办统计 */
  async loadTodos() {
    const orders = await api.getCheckoutOrders()
    const userInfo = wx.getStorageSync('userInfo') || {}

    const pendingReturn = orders.filter(o => o.status === 'lent' || o.status === 'partial_return').length

    // 待审核 = pending 且尚未审批（无 approver）的单子
    // 审批人/管理员看全部，普通员工只看自己提交的
    const isApprover = userInfo.role === 'approver' || userInfo.role === 'admin'
    const userName = (userInfo.name || '').trim()
    const pendingOrders = orders.filter(o => o.status === 'pending' && !o.approver)
    const pendingApproval = isApprover
      ? pendingOrders.length
      : pendingOrders.filter(o => (o.applicant || '').trim() === userName).length

    // 待出库 = 已审批通过，等待确认取货
    const pendingCheckoutOrders = orders.filter(o => o.status === 'pending' && o.approver)
    const pendingCheckout = isApprover
      ? pendingCheckoutOrders.length
      : pendingCheckoutOrders.filter(o => (o.applicant || '').trim() === userName).length

    this.setData({
      todos: { pendingReturn, pendingApproval, pendingCheckout },
      approvalLabel: isApprover ? '待审核' : '待被审核'
    })
  },

  /** 加载最近操作记录 */
  async loadRecentActivities() {
    const orders = await api.getCheckoutOrders()
    const activities = []

    orders.slice(0, 5).forEach(order => {
      if (order.status === 'returned') {
        activities.push({
          type: 'return',
          text: `${order.applicant} 归还了「${order.planName}」设备`,
          time: order.returnTime,
          id: order.id
        })
      } else if (order.status === 'lent' || order.status === 'partial_return') {
        activities.push({
          type: 'checkout',
          text: `${order.applicant} 借出了「${order.planName}」设备`,
          time: order.checkoutTime,
          id: order.id
        })
      } else if (order.status === 'pending') {
        activities.push({
          type: 'apply',
          text: `${order.applicant} 提交了「${order.planName}」出库申请`,
          time: order.applyTime,
          id: order.id
        })
      }
    })

    activities.sort((a, b) => util.parseDate(b.time) - util.parseDate(a.time))
    this.setData({ recentActivities: activities.slice(0, 10) })
  },

  /** 搜索输入 */
  onSearchInput(e) {
    const keyword = e.detail.value
    this.setData({ searchKeyword: keyword })
    util.debounce(() => this.doSearch(keyword), 300)()
  },

  onSearchFocus() {
    if (this.data.searchResults.length > 0) {
      this.setData({ showSearchResults: true })
    }
  },

  onSearchBlur() {
    setTimeout(() => this.setData({ showSearchResults: false }), 200)
  },

  async doSearch(keyword) {
    if (!keyword.trim()) {
      this.setData({ searchResults: [], showSearchResults: false })
      return
    }
    const results = await api.searchDevices(keyword)
    this.setData({
      searchResults: results,
      showSearchResults: results.length > 0
    })
  },

  /** 点击搜索结果 */
  onTapSearchResult(e) {
    const id = e.currentTarget.dataset.id
    this.setData({ showSearchResults: false, searchKeyword: '' })
    wx.navigateTo({ url: `/pages/device-detail/device-detail?id=${id}` })
  },

  /** 快捷入口 */
  onTapQuickAction(e) {
    const action = e.currentTarget.dataset.action
    switch (action) {
      case 'plans':
        wx.navigateTo({ url: '/pages/plan-list/plan-list' })
        break
      case 'return':
        wx.navigateTo({ url: '/pages/return/return' })
        break
      case 'warehouse':
        wx.navigateTo({ url: '/pages/warehouse-map/warehouse-map' })
        break
      case 'stockin':
        wx.navigateTo({ url: '/pages/stock-in/stock-in' })
        break
    }
  },

  /** 点击常用方案标签 */
  onTapQuickPlan(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/plan-detail/plan-detail?id=${id}` })
  },

  /** 点击待办项 */
  onTapTodo(e) {
    const type = e.currentTarget.dataset.type
    switch (type) {
      case 'pendingReturn':
        wx.switchTab({ url: '/pages/checkout-list/checkout-list' })
        break
      case 'pendingApproval':
        wx.switchTab({ url: '/pages/checkout-list/checkout-list' })
        break
      case 'pendingCheckout':
        wx.switchTab({ url: '/pages/checkout-list/checkout-list' })
        break
    }
  },

  /** 点击活动记录 */
  onTapActivity(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/checkout-detail/checkout-detail?id=${id}` })
  },

})
