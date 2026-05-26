/**
 * 试验方案列表
 *
 * 交互逻辑：
 * 1. 分类标签筛选（全部/变压器类/断路器类/避雷器类…）
 * 2. 每个方案卡片：名称/适用工况/所需设备数
 *    "查看清单"→详情 / "一键出库"→详情+弹出库弹窗
 * 3. 应急模式（mode=emergency）只显示"特殊工况"方案
 * 4. 最近使用方案（本地存储）
 * 5. 下拉刷新
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    plans: [],
    filteredPlans: [],
    recentPlans: [],
    mode: '',
    isAdmin: false
  },

  async onLoad(options) {
    const mode = options.mode || 'normal'
    const isAdmin = options.admin === '1'
    this.setData({ mode, isAdmin })
    await this.loadPlans()
  },

  onShow() {
    this.loadPlans()
  },

  onPullDownRefresh() {
    this.loadPlans().then(() => wx.stopPullDownRefresh())
  },

  async loadPlans() {
    try {
      const plans = await api.getTestPlans()
      let filtered = plans
      if (this.data.mode === 'emergency') {
        filtered = plans.filter(p => p.applicableCondition === '特殊工况')
      }

      // 最近使用
      const recentIds = wx.getStorageSync('recentPlans') || []
      const recentPlans = recentIds
        .map(id => plans.find(p => p.id === id))
        .filter(Boolean)

      this.setData({ plans, filteredPlans: filtered, recentPlans })
    } catch (e) {
      util.showToast('加载方案失败')
    }
  },

  onTapPlan(e) {
    const id = e.currentTarget.dataset.id
    const recent = wx.getStorageSync('recentPlans') || []
    const updated = [id, ...recent.filter(rid => rid !== id)].slice(0, 3)
    wx.setStorageSync('recentPlans', updated)
    wx.navigateTo({ url: `/pages/plan-detail/plan-detail?id=${id}` })
  },

  onQuickCheckout(e) {
    const id = e.currentTarget.dataset.id
    const recent = wx.getStorageSync('recentPlans') || []
    const updated = [id, ...recent.filter(rid => rid !== id)].slice(0, 3)
    wx.setStorageSync('recentPlans', updated)
    wx.navigateTo({ url: `/pages/plan-detail/plan-detail?id=${id}&autoCheckout=1` })
  },

  onAddPlan() {
    wx.navigateTo({ url: '/pages/plan-create/plan-create' })
  },

  async onDeletePlan(e) {
    const id = e.currentTarget.dataset.id
    const plan = this.data.plans.find(p => p.id === id)
    if (!plan) return

    const confirmed = await util.showConfirm(`确定删除方案「${plan.name}」？删除后不可恢复。`, '删除确认')
    if (!confirmed) return

    const ok = await api.deleteTestPlan(id)
    if (ok) {
      util.showToast('方案已删除')
      this.loadPlans()
    } else {
      util.showToast('删除失败')
    }
  }
})
