/**
 * 入库管理
 *
 * Tab1: 新设备入库 — 填写表单 → api.createDevice() → 写入数据库
 * Tab2: 检修恢复入库 — 展示检修中设备 → api.updateDevice() 恢复状态
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    activeTab: 'new',
    form: {
      name: '', model: '', category: '', manufacturer: '', serialNo: '', source: '',
      purchaseDate: '', calibrationDue: '', location: '',
      qty: 1, safetyStock: 0, note: ''
    },
    categories: [
      '避雷器', '相对介损', '测温', '局放', 'SF6综合', 'SF6检漏',
      '介损', '损耗', '直阻', '电容电感', '开关特性', '回阻',
      '绝缘电阻', '有载', '计数器', '直高发', 'CT参数',
      '无人机', '万用表', '声纹', '电源', '数智仪器',
      '消磁', '绕组变形', 'FDS', '耐压'
    ],
    categoryIndex: -1,
    // 库位选择器
    shelfList: ['1号货架', '2号货架', '3号货架', '4号货架'],
    shelfIndex: -1,
    layerList: ['1层', '2层', '3层', '4层'],
    layerIndex: -1,
    slotList: ['1位', '2位', '3位', '4位', '5位', '6位', '7位', '8位', '9位', '10位'],
    slotIndex: -1,
    generatedId: 'D---',
    maintenanceDevices: [],
    showRepairModal: false,
    repairDevice: null,
    repairNote: ''
  },

  async onShow() {
    this.generateDeviceId()
    await this.loadMaintenanceDevices()
  },

  async generateDeviceId() {
    try {
      const devices = await api.getDevices()
      const maxNum = devices.reduce((max, d) => {
        const num = parseInt((d.id || '').replace('D', ''))
        return num > max ? num : max
      }, 0)
      this.setData({ generatedId: 'D' + String(maxNum + 1).padStart(3, '0') })
    } catch (e) {
      this.setData({ generatedId: 'D---' })
    }
  },

  async loadMaintenanceDevices() {
    try {
      const devices = await api.getDevices()
      this.setData({ maintenanceDevices: devices.filter(d => d.status === 'maintenance') })
    } catch (e) { /* ignore */ }
  },

  onTapTab(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({ activeTab: tab })
    if (tab === 'repair') this.loadMaintenanceDevices()
  },

  // ========== 新设备入库表单 ==========
  onNameInput(e) { this.setData({ 'form.name': e.detail.value }) },
  onModelInput(e) { this.setData({ 'form.model': e.detail.value }) },
  onCategoryChange(e) {
    const idx = parseInt(e.detail.value)
    this.setData({ categoryIndex: idx, 'form.category': this.data.categories[idx] })
  },
  onManufacturerInput(e) { this.setData({ 'form.manufacturer': e.detail.value }) },
  onSerialNoInput(e) { this.setData({ 'form.serialNo': e.detail.value }) },
  onSourceInput(e) { this.setData({ 'form.source': e.detail.value }) },

  // 库位三选一 → 自动组合
  buildLocation() {
    const { shelfIndex, layerIndex, slotIndex, shelfList, layerList, slotList } = this.data
    if (shelfIndex < 0 || layerIndex < 0 || slotIndex < 0) {
      this.setData({ 'form.location': '' })
      return
    }
    const shelf = shelfList[shelfIndex].replace('号货架', '')
    const layer = String(layerIndex + 1)
    const slot = String(slotIndex + 1)
    this.setData({ 'form.location': `${shelf}号货架-${layer}层-${slot}位` })
  },
  onShelfChange(e) {
    this.setData({ shelfIndex: parseInt(e.detail.value) }, () => this.buildLocation())
  },
  onLayerChange(e) {
    this.setData({ layerIndex: parseInt(e.detail.value) }, () => this.buildLocation())
  },
  onSlotChange(e) {
    this.setData({ slotIndex: parseInt(e.detail.value) }, () => this.buildLocation())
  },

  onPurchaseDateChange(e) { this.setData({ 'form.purchaseDate': e.detail.value }) },
  onCalibrationDueChange(e) { this.setData({ 'form.calibrationDue': e.detail.value }) },
  onNoteInput(e) { this.setData({ 'form.note': e.detail.value }) },
  onQtyMinus() { if (this.data.form.qty > 1) this.setData({ 'form.qty': this.data.form.qty - 1 }) },
  onQtyPlus() { this.setData({ 'form.qty': this.data.form.qty + 1 }) },
  onSafetyMinus() { if (this.data.form.safetyStock > 0) this.setData({ 'form.safetyStock': this.data.form.safetyStock - 1 }) },
  onSafetyPlus() { this.setData({ 'form.safetyStock': this.data.form.safetyStock + 1 }) },

  async onSubmitNewDevice() {
    const f = this.data.form
    if (!f.name.trim()) return util.showToast('请输入设备名称')
    if (!f.model.trim()) return util.showToast('请输入型号规格')
    if (!f.category) return util.showToast('请选择设备分类')
    if (!f.manufacturer.trim()) return util.showToast('请输入生产厂家')
    if (!f.serialNo.trim()) return util.showToast('请输入出厂编号')
    if (!f.location) return util.showToast('请选择存放库位')
    if (f.qty < 1) return util.showToast('入库数量至少为1')

    util.showLoading('入库中...')
    try {
      const newDevice = await api.createDevice({
        name: f.name.trim(),
        model: f.model.trim(),
        category: f.category,
        manufacturer: f.manufacturer.trim(),
        location: f.location.trim(),
        purchaseDate: f.purchaseDate || util.formatDate(new Date()),
        calibrationDue: f.calibrationDue || null,
        safetyStock: f.safetyStock,
        totalQty: f.qty,
        note: f.note.trim()
      })

      util.hideLoading()
      util.showToast('入库成功')

      wx.showModal({
        title: '入库成功',
        content: `设备 ${newDevice.name} 已入库。\n编号：${newDevice.id}\n是否查看设备详情？`,
        confirmText: '查看详情',
        cancelText: '继续入库',
        success: (res) => {
          if (res.confirm) {
            wx.navigateTo({ url: `/pages/device-detail/device-detail?id=${newDevice.id}` })
          } else {
            this.setData({
              form: { name: '', model: '', category: '', manufacturer: '', serialNo: '', source: '', purchaseDate: '', calibrationDue: '', location: '', qty: 1, safetyStock: 0, note: '' },
              categoryIndex: -1, shelfIndex: -1, layerIndex: -1, slotIndex: -1
            })
            this.generateDeviceId()
          }
        }
      })
    } catch (e) {
      util.hideLoading()
      util.showToast('入库失败')
    }
  },

  // ========== 检修恢复入库 ==========
  onTapRepairDevice(e) {
    const device = e.currentTarget.dataset.device
    this.setData({ showRepairModal: true, repairDevice: device, repairNote: '' })
  },
  onRepairNoteInput(e) { this.setData({ repairNote: e.detail.value }) },
  onCloseRepairModal() { this.setData({ showRepairModal: false, repairDevice: null }) },

  async onConfirmRepair() {
    const device = this.data.repairDevice
    if (!device) return

    util.showLoading('处理中...')
    try {
      await api.updateDevice(device.id, {
        status: 'in_stock',
        maintenanceQty: 0,
        repairNote: this.data.repairNote || ''
      })
      util.hideLoading()
      util.showToast('设备已恢复入库')
      this.setData({ showRepairModal: false, repairDevice: null })
      this.loadMaintenanceDevices()
    } catch (e) {
      util.hideLoading()
      util.showToast('操作失败')
    }
  },

})
