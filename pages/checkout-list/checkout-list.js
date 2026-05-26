/**
 * 出库单列表
 *
 * 交互逻辑：
 * 1. 顶部状态Tab切换：全部 / 待出库 / 已出库 / 部分归还 / 已归还
 *    选中Tab高亮，列表自动筛选
 * 2. 每个出库单卡片展示：
 *    - 任务名称（加粗）
 *    - 试验方案名称
 *    - 状态标签（颜色区分）
 *    - 申请人、申请时间
 *    - 设备总数 / 已确认数
 * 3. 如果状态是"已出库"或"部分归还"，显示"归还"快捷按钮
 * 4. 点击卡片 → 跳转出库单详情页
 * 5. 右上角"新建出库"按钮 → 跳转创建出库单页
 * 6. 搜索框支持按任务名称搜索
 * 7. 下拉刷新
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    orders: [],
    filteredOrders: [],
    activeStatus: '全部',
    statusTabs: [
      { key: '全部', label: '全部' },
      { key: 'pending', label: '待出库' },
      { key: 'lent', label: '已出库' },
      { key: 'partial_return', label: '部分归还' },
      { key: 'returned', label: '已归还' }
    ],
    searchKeyword: ''
  },

  onShow() {
    this.loadOrders()
  },

  async loadOrders() {
    const orders = await api.getCheckoutOrders()
    this.setData({ orders }, () => this.applyFilter())
  },

  /** 切换状态Tab */
  onTapTab(e) {
    const status = e.currentTarget.dataset.status
    this.setData({ activeStatus: status }, () => this.applyFilter())
  },

  /** 搜索 */
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value }, () => this.applyFilter())
  },

  /** 筛选 */
  applyFilter() {
    let list = this.data.orders
    if (this.data.activeStatus !== '全部') {
      list = list.filter(o => o.status === this.data.activeStatus)
    }
    if (this.data.searchKeyword.trim()) {
      const kw = this.data.searchKeyword.toLowerCase()
      list = list.filter(o => o.taskName.toLowerCase().includes(kw) || o.id.toLowerCase().includes(kw))
    }
    // 预计算 WXML 中无法直接调用的 .filter() 结果
    list = list.map(order => ({
      ...order,
      scannedCount: order.items.filter(i => i.scanned).length,
      totalCount: order.items.length
    }))
    this.setData({ filteredOrders: list })
  },

  /** 点击出库单 */
  onTapOrder(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/checkout-detail/checkout-detail?id=${id}` })
  },

  /** 快速归还 */
  onQuickReturn(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/return/return?orderId=${id}` })
  },

  /** 新建出库 */
  onCreateCheckout() {
    wx.navigateTo({ url: '/pages/checkout-create/checkout-create' })
  },

  onPullDownRefresh() {
    this.loadOrders().then(() => wx.stopPullDownRefresh())
  }
})
