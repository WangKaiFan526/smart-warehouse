/**
 * 试验方案详情 + 一键出库
 *
 * 交互逻辑：
 * 1. 加载试验方案 → 逐项检查设备库存状态 → 标红异常项
 * 2. 勾选可出库设备 → "一键生成出库单" → 弹窗确认
 * 3. 确认后调用 api.createCheckoutOrder() → 跳转出库单详情
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    plan: null,
    equipmentChecklist: [],
    healthyCount: 0,
    abnormalCount: 0,
    showConfirmModal: false,
    taskName: '',
    expectedReturn: '',
    selectedDevices: [],
    allSelectable: [],
    loading: true
  },

  async onLoad(options) {
    const id = options.id
    const autoCheckout = options.autoCheckout === '1'

    try {
      const plan = await api.getTestPlanById(id)
      if (!plan) {
        util.showToast('方案不存在')
        wx.navigateBack()
        return
      }

      // 获取方案中每台设备的实时库存
      const devices = await api.getDevices()

      const checklist = plan.equipments.map(eq => {
        const device = devices.find(d => d.id === eq.deviceId)
        const isAvailable = device && device.status === 'in_stock' && device.inStockQty >= eq.qty
        const statusText = !device ? '设备不存在'
          : device.status === 'maintenance' ? '设备检修中'
          : device.inStockQty < eq.qty ? `库存不足(缺${eq.qty - device.inStockQty}台)`
          : '库存充足'
        return {
          ...eq,
          location: device ? device.location : '未知',
          status: device ? device.status : 'unknown',
          inStockQty: device ? device.inStockQty : 0,
          isAvailable,
          isSelected: isAvailable,
          statusText
        }
      })

      const healthyCount = checklist.filter(e => e.isAvailable).length
      const abnormalCount = checklist.length - healthyCount
      const allSelectable = checklist.filter(e => e.isAvailable).map(e => e.deviceId)

      const now = new Date()
      const returnDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

      this.setData({
        plan,
        equipmentChecklist: checklist,
        healthyCount,
        abnormalCount,
        selectedDevices: [...allSelectable],
        allSelectable,
        taskName: `${plan.name} - ${util.formatDate(now)}`,
        expectedReturn: util.formatDate(returnDate),
        autoCheckout,
        loading: false
      })
    } catch (e) {
      util.showToast('加载方案失败')
      this.setData({ loading: false })
    }
  },

  onReady() {
    if (this.data.autoCheckout) {
      setTimeout(() => {
        wx.pageScrollTo({ selector: '#checkoutSection', duration: 300 })
      }, 500)
    }
  },

  onToggleDevice(e) {
    const deviceId = e.currentTarget.dataset.id
    const checklist = this.data.equipmentChecklist
    const itemIdx = checklist.findIndex(eq => eq.deviceId === deviceId)
    if (itemIdx === -1 || !checklist[itemIdx].isAvailable) return

    const isSelected = !checklist[itemIdx].isSelected
    this.setData({ [`equipmentChecklist[${itemIdx}].isSelected`]: isSelected })

    const selected = [...this.data.selectedDevices]
    const selIdx = selected.indexOf(deviceId)
    if (!isSelected) {
      selected.splice(selIdx, 1)
    } else if (selIdx === -1) {
      selected.push(deviceId)
    }
    this.setData({ selectedDevices: selected })
  },

  onToggleAll() {
    const deselect = this.data.selectedDevices.length === this.data.allSelectable.length
    const checklist = this.data.equipmentChecklist.map(eq => {
      if (eq.isAvailable) eq.isSelected = !deselect
      return eq
    })
    this.setData({
      equipmentChecklist: checklist,
      selectedDevices: deselect ? [] : [...this.data.allSelectable]
    })
  },

  onOpenCheckoutModal() {
    if (this.data.selectedDevices.length === 0) {
      util.showToast('请至少选择一台可出库设备')
      return
    }
    this.setData({ showConfirmModal: true })
  },

  onCloseModal() {
    this.setData({ showConfirmModal: false })
  },

  onTaskNameInput(e) { this.setData({ taskName: e.detail.value }) },
  onReturnDateChange(e) { this.setData({ expectedReturn: e.detail.value }) },

  async onConfirmCheckout() {
    if (!this.data.taskName.trim()) return util.showToast('请输入任务名称')
    if (!this.data.expectedReturn) return util.showToast('请选择预计归还时间')

    util.showLoading('生成出库单...')

    const selectedItems = this.data.equipmentChecklist
      .filter(eq => this.data.selectedDevices.includes(eq.deviceId))
      .map(eq => ({
        deviceId: eq.deviceId,
        deviceName: eq.deviceName,
        model: eq.model,
        qty: eq.qty
      }))

    const userInfo = wx.getStorageSync('userInfo') || { name: '当前用户' }

    try {
      const order = await api.createCheckoutOrder({
        taskName: this.data.taskName,
        planId: this.data.plan.id,
        planName: this.data.plan.name,
        applicant: userInfo.name,
        expectedReturn: this.data.expectedReturn + ' 18:00:00',
        items: selectedItems
      })

      util.hideLoading()
      this.setData({ showConfirmModal: false })
      util.showToast('出库单已生成')

      setTimeout(() => {
        wx.redirectTo({ url: `/pages/checkout-detail/checkout-detail?id=${order.id}` })
      }, 800)
    } catch (e) {
      util.hideLoading()
      util.showToast('出库单生成失败')
    }
  }
})
