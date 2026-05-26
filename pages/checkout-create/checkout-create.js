/**
 * 新建出库单（手动模式）
 *
 * 交互逻辑：
 * 1. 填写任务名/预计归还日 → 搜索添加设备 → 调整数量 → 提交
 * 2. URL 传入 deviceId 时自动预填该设备
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    taskName: '',
    expectedReturn: '',
    note: '',
    selectedDevices: [],
    showDevicePicker: false,
    searchKeyword: '',
    availableDevices: [],
    filteredAvailable: []
  },

  async onLoad(options) {
    const returnDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    this.setData({ expectedReturn: util.formatDate(returnDate) })

    if (options.deviceId) {
      try {
        const device = await api.getDeviceById(options.deviceId)
        if (device && device.status === 'in_stock') {
          this.setData({
            selectedDevices: [{
              deviceId: device.id,
              deviceName: device.name,
              model: device.model,
              qty: 1,
              maxQty: device.inStockQty
            }]
          })
        }
      } catch (e) { /* 预填失败不影响手动添加 */ }
    }
  },

  onTaskNameInput(e) { this.setData({ taskName: e.detail.value }) },
  onNoteInput(e) { this.setData({ note: e.detail.value }) },
  onReturnDateChange(e) { this.setData({ expectedReturn: e.detail.value }) },

  async onOpenDevicePicker() {
    try {
      const devices = await api.getDevices()
      const available = devices.filter(d => d.status === 'in_stock' && d.inStockQty > 0)
      this.setData({
        showDevicePicker: true,
        availableDevices: available,
        filteredAvailable: available,
        searchKeyword: ''
      })
    } catch (e) {
      util.showToast('加载设备列表失败')
    }
  },

  onCloseDevicePicker() {
    this.setData({ showDevicePicker: false })
  },

  onDeviceSearch(e) {
    const kw = e.detail.value.toLowerCase()
    const filtered = this.data.availableDevices.filter(d =>
      d.name.toLowerCase().includes(kw) || d.model.toLowerCase().includes(kw)
    )
    this.setData({ searchKeyword: kw, filteredAvailable: filtered })
  },

  onAddDevice(e) {
    const device = e.currentTarget.dataset.device
    const devices = [...this.data.selectedDevices]
    const existIdx = devices.findIndex(d => d.deviceId === device.id)

    if (existIdx >= 0) {
      if (devices[existIdx].qty < device.inStockQty) {
        devices[existIdx].qty += 1
      } else {
        util.showToast('已达最大库存量')
      }
    } else {
      devices.push({
        deviceId: device.id,
        deviceName: device.name,
        model: device.model,
        qty: 1,
        maxQty: device.inStockQty
      })
    }

    this.setData({ selectedDevices: devices, showDevicePicker: false })
  },

  onIncreaseQty(e) {
    const idx = e.currentTarget.dataset.index
    const devices = [...this.data.selectedDevices]
    if (devices[idx].qty < devices[idx].maxQty) {
      devices[idx].qty += 1
      this.setData({ selectedDevices: devices })
    } else {
      util.showToast('已达最大库存量')
    }
  },

  onDecreaseQty(e) {
    const idx = e.currentTarget.dataset.index
    const devices = [...this.data.selectedDevices]
    if (devices[idx].qty > 1) {
      devices[idx].qty -= 1
      this.setData({ selectedDevices: devices })
    } else {
      devices.splice(idx, 1)
      this.setData({ selectedDevices: devices })
    }
  },

  onRemoveDevice(e) {
    const idx = e.currentTarget.dataset.index
    const devices = [...this.data.selectedDevices]
    devices.splice(idx, 1)
    this.setData({ selectedDevices: devices })
  },

  onGoToPlans() {
    wx.navigateTo({ url: '/pages/plan-list/plan-list' })
  },

  async onSubmit() {
    if (!this.data.taskName.trim()) return util.showToast('请输入任务名称')
    if (!this.data.expectedReturn) return util.showToast('请选择预计归还时间')
    if (this.data.selectedDevices.length === 0) return util.showToast('请至少添加一台设备')

    util.showLoading('提交中...')

    const userInfo = wx.getStorageSync('userInfo') || { name: '当前用户' }

    try {
      const order = await api.createCheckoutOrder({
        taskName: this.data.taskName,
        planId: '',
        planName: '手动创建',
        applicant: userInfo.name,
        expectedReturn: this.data.expectedReturn + ' 18:00:00',
        items: this.data.selectedDevices.map(d => ({
          deviceId: d.deviceId,
          deviceName: d.deviceName,
          model: d.model,
          qty: d.qty
        }))
      })

      util.hideLoading()
      util.showToast('出库单已创建')

      setTimeout(() => {
        wx.redirectTo({ url: `/pages/checkout-detail/checkout-detail?id=${order.id}` })
      }, 800)
    } catch (e) {
      util.hideLoading()
      util.showToast('提交失败')
    }
  }
})
