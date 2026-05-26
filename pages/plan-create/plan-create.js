/**
 * 添加试验方案（仅管理员）
 *
 * 交互逻辑：
 * 1. 填写方案基本信息（名称/适用工况/注意事项）
 * 2. 选择设备（从库中）或手动添加自定义设备，调整数量和操作备注
 * 3. 提交校验 → api.createTestPlan() → 跳转方案详情
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    form: { name: '', applicableCondition: '', notes: '' },
    equipments: [],
    conditionTypes: ['特殊工况', '常规工况'],
    conditionIndex: -1,

    // 设备选择弹窗（从库中选）
    showDevicePicker: false,
    searchKeyword: '',
    availableDevices: [],
    filteredAvailable: [],

    // 自定义设备弹窗
    showCustomModal: false,
    customDevice: { deviceName: '', model: '', qty: 1, note: '' },

    keyboardHeight: 0
  },

  onLoad() {
    wx.onKeyboardHeightChange(res => {
      this.setData({ keyboardHeight: res.height })
    })
  },

  onNameInput(e) { this.setData({ 'form.name': e.detail.value }) },

  onConditionChange(e) {
    const idx = parseInt(e.detail.value)
    this.setData({ conditionIndex: idx, 'form.applicableCondition': this.data.conditionTypes[idx] })
  },

  onNotesInput(e) { this.setData({ 'form.notes': e.detail.value }) },

  // ========== 从库中选择设备 ==========

  async onOpenDevicePicker() {
    try {
      const devices = await api.getDevices()
      const filtered = this.buildFiltered(devices, '')
      this.setData({
        showDevicePicker: true,
        availableDevices: devices,
        filteredAvailable: filtered,
        searchKeyword: ''
      })
    } catch (e) {
      util.showToast('加载设备列表失败')
    }
  },

  preventClose() {},

  onCloseDevicePicker() {
    this.setData({ showDevicePicker: false })
  },

  onDeviceSearch(e) {
    const kw = e.detail.value.toLowerCase()
    this.setData({
      searchKeyword: kw,
      filteredAvailable: this.buildFiltered(this.data.availableDevices, kw)
    })
  },

  buildFiltered(devices, kw, equipments) {
    const eqs = equipments || this.data.equipments
    const selectedIds = new Set(eqs.map(eq => eq.deviceId))
    return devices
      .filter(d => !kw || d.name.toLowerCase().includes(kw) || d.model.toLowerCase().includes(kw))
      .map(d => ({ ...d, added: selectedIds.has(d.id) }))
  },

  onSelectDevice(e) {
    const id = e.currentTarget.dataset.id
    const device = this.data.availableDevices.find(d => d.id === id)
    if (!device) return

    const equipments = [...this.data.equipments]
    const existIdx = equipments.findIndex(eq => eq.deviceId === device.id)
    if (existIdx >= 0) {
      equipments[existIdx].qty += 1
    } else {
      equipments.push({
        deviceId: device.id,
        deviceName: device.name,
        model: device.model,
        qty: 1,
        note: '',
        isCustom: false
      })
    }
    const kw = this.data.searchKeyword.toLowerCase()
    this.setData({
      equipments,
      filteredAvailable: this.buildFiltered(this.data.availableDevices, kw, equipments)
    })
  },

  onCompleteDevicePicker() {
    this.setData({ showDevicePicker: false })
  },

  // ========== 自定义设备 ==========

  onOpenCustomModal() {
    this.setData({
      showCustomModal: true,
      customDevice: { deviceName: '', model: '', qty: 1, note: '' }
    })
  },

  onCloseCustomModal() {
    this.setData({ showCustomModal: false })
  },

  onCustomNameInput(e) { this.setData({ 'customDevice.deviceName': e.detail.value }) },
  onCustomModelInput(e) { this.setData({ 'customDevice.model': e.detail.value }) },
  onCustomNoteInput(e) { this.setData({ 'customDevice.note': e.detail.value }) },

  onCustomQtyIncrease() {
    this.setData({ 'customDevice.qty': this.data.customDevice.qty + 1 })
  },

  onCustomQtyDecrease() {
    if (this.data.customDevice.qty > 1) {
      this.setData({ 'customDevice.qty': this.data.customDevice.qty - 1 })
    }
  },

  onConfirmCustomDevice() {
    const { customDevice, equipments } = this.data
    if (!customDevice.deviceName.trim()) return util.showToast('请输入设备名称')

    const newId = 'C' + String(Date.now()).slice(-6)
    const newEquipments = [...equipments, {
      deviceId: newId,
      deviceName: customDevice.deviceName.trim(),
      model: customDevice.model.trim() || '—',
      qty: customDevice.qty,
      note: customDevice.note.trim(),
      isCustom: true
    }]
    this.setData({ equipments: newEquipments, showCustomModal: false })
  },

  // ========== 设备列表操作 ==========

  onRemoveDevice(e) {
    const idx = e.currentTarget.dataset.index
    const equipments = [...this.data.equipments]
    equipments.splice(idx, 1)
    this.setData({ equipments })
  },

  onIncreaseQty(e) {
    const idx = e.currentTarget.dataset.index
    const equipments = [...this.data.equipments]
    equipments[idx].qty += 1
    this.setData({ equipments })
  },

  onDecreaseQty(e) {
    const idx = e.currentTarget.dataset.index
    const equipments = [...this.data.equipments]
    if (equipments[idx].qty > 1) {
      equipments[idx].qty -= 1
    } else {
      equipments.splice(idx, 1)
    }
    this.setData({ equipments })
  },

  onDeviceNoteInput(e) {
    const idx = e.currentTarget.dataset.index
    this.setData({ [`equipments[${idx}].note`]: e.detail.value })
  },

  // ========== 提交 ==========

  async onSubmit() {
    const { form, equipments } = this.data
    if (!form.name.trim()) return util.showToast('请输入方案名称')
    if (!form.applicableCondition) return util.showToast('请选择适用工况')
    if (equipments.length === 0) return util.showToast('请至少添加一台设备')

    util.showLoading('创建中...')
    try {
      const plan = await api.createTestPlan({
        name: form.name.trim(),
        applicableCondition: form.applicableCondition,
        notes: form.notes.trim(),
        equipments: equipments.map(eq => ({
          deviceId: eq.deviceId, deviceName: eq.deviceName, model: eq.model,
          qty: eq.qty, note: eq.note.trim()
        }))
      })

      util.hideLoading()
      util.showToast('方案已创建')
      setTimeout(() => {
        wx.navigateBack()
      }, 800)
    } catch (e) {
      util.hideLoading()
      util.showToast('创建失败')
    }
  }
})
