/**
 * 库存列表
 *
 * 交互逻辑：
 * 1. 顶部仪表盘卡片展示库存总览（总数/在库/借出/检修/预警）
 * 2. 分类筛选栏（全部/局放测试类/断路器测试类/绝缘测试类…），点击切换
 * 3. 状态筛选（全部/在库/借出/检修），点击切换
 * 4. 设备列表，每条显示：
 *    - 设备名称、型号、编号
 *    - 状态标签（颜色区分）
 *    - 存放库位
 *    - 库存量（在库/总量）
 * 5. 如果从首页"库存盘点"入口进入（mode=check），列表顶部显示盘点模式提示条
 *    每条设备右侧显示"扫码确认"快捷按钮
 * 6. 点击某条 → 跳转设备详情页
 * 7. 下拉刷新
 * 8. 搜索框过滤设备
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    devices: [],
    filteredDevices: [],
    // 仪表盘
    stats: { total: 0, inStock: 0, lent: 0, maintenance: 0, lowStock: 0 },
    // 筛选
    activeCategory: '全部',
    activeStatus: '全部',
    categories: [],
    searchKeyword: '',
    swipedId: '',
    touchStartX: 0,
    touchStartY: 0,
  },

  onLoad() {},

  onShow() {
    this.loadDevices()
  },

  async loadDevices() {
    const devices = await api.getDevices()
    const categories = ['全部']
    devices.forEach(d => {
      if (!categories.includes(d.category)) categories.push(d.category)
    })

    const stats = {
      total: devices.reduce((s, d) => s + d.totalQty, 0),
      inStock: devices.reduce((s, d) => s + d.inStockQty, 0),
      lent: devices.reduce((s, d) => s + d.lentQty, 0),
      maintenance: devices.reduce((s, d) => s + d.maintenanceQty, 0),
      lowStock: devices.filter(d => d.inStockQty <= d.safetyStock).length
    }

    this.setData({ devices, filteredDevices: devices, categories, stats })
  },

  /** 分类筛选 */
  onTapCategory(e) {
    const cat = e.currentTarget.dataset.category
    this.setData({ activeCategory: cat }, () => this.applyFilters())
  },

  /** 状态筛选 */
  onTapStatus(e) {
    const status = e.currentTarget.dataset.status
    this.setData({ activeStatus: status }, () => this.applyFilters())
  },

  /** 搜索输入 */
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value }, () => this.applyFilters())
  },

  /** 应用所有筛选条件 */
  applyFilters() {
    let list = this.data.devices

    if (this.data.activeCategory !== '全部') {
      list = list.filter(d => d.category === this.data.activeCategory)
    }

    if (this.data.activeStatus !== '全部') {
      list = list.filter(d => d.status === this.data.activeStatus)
    }

    if (this.data.searchKeyword.trim()) {
      const kw = this.data.searchKeyword.toLowerCase()
      list = list.filter(d =>
        d.name.toLowerCase().includes(kw) ||
        d.model.toLowerCase().includes(kw) ||
        d.id.toLowerCase().includes(kw) ||
        d.location.toLowerCase().includes(kw)
      )
    }

    this.setData({ filteredDevices: list })
  },

  onTouchStart(e) {
    this.setData({
      touchStartX: e.touches[0].clientX,
      touchStartY: e.touches[0].clientY
    })
  },

  onTouchMove(e) {
    const deltaX = this.data.touchStartX - e.touches[0].clientX
    const deltaY = Math.abs(this.data.touchStartY - e.touches[0].clientY)
    const id = e.currentTarget.dataset.id
    if (deltaX > 40 && deltaX > deltaY) {
      if (this.data.swipedId !== id) {
        this.setData({ swipedId: id })
      }
    } else if (deltaX < -20) {
      if (this.data.swipedId === id) {
        this.setData({ swipedId: '' })
      }
    }
  },

  onTouchEnd() {},

  async onDeleteDevice(e) {
    const { id, name } = e.currentTarget.dataset
    const res = await util.showConfirm(`确定删除设备「${name}」吗？此操作不可恢复。`, '删除确认')
    if (!res) return
    try {
      await api.deleteDevice(id)
      util.showToast('已删除')
      this.setData({ swipedId: '' })
      await this.loadDevices()
    } catch (e) {
      util.showToast('删除失败')
    }
  },

  /** 跳转设备详情 */
  onTapDevice(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/device-detail/device-detail?id=${id}` })
  },

  /** 入库 */
  onGoStockIn() {
    wx.navigateTo({ url: '/pages/stock-in/stock-in' })
  },

  onPullDownRefresh() {
    this.loadDevices().then(() => wx.stopPullDownRefresh())
  }
})
