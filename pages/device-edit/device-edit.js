/**
 * 编辑设备信息
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    deviceId: '',
    form: {
      name: '', model: '', category: '', manufacturer: '', serialNo: '', source: '',
      purchaseDate: '', calibrationDue: '', location: '', totalQty: 0, safetyStock: 0, note: ''
    },
    categories: [
      '避雷器', '相对介损', '测温', '局放', 'SF6综合', 'SF6检漏',
      '介损', '损耗', '直阻', '电容电感', '开关特性', '回阻',
      '绝缘电阻', '有载', '计数器', '直高发', 'CT参数',
      '无人机', '万用表', '声纹', '电源', '数智仪器',
      '消磁', '绕组变形', 'FDS', '耐压'
    ],
    categoryIndex: -1,
    shelfList: ['1号货架', '2号货架', '3号货架', '4号货架'],
    shelfIndex: -1,
    layerList: ['1层', '2层', '3层', '4层'],
    layerIndex: -1,
    slotList: ['1位', '2位', '3位', '4位', '5位', '6位', '7位', '8位', '9位', '10位'],
    slotIndex: -1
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

      // 解析现有库位
      let shelfIndex = -1, layerIndex = -1, slotIndex = -1
      if (device.location) {
        const m = device.location.match(/(\d+)号货架-(\d+)层-(\d+)位/)
        if (m) {
          shelfIndex = parseInt(m[1]) - 1
          layerIndex = parseInt(m[2]) - 1
          slotIndex = parseInt(m[3]) - 1
        }
      }

      // 匹配分类索引
      const catIdx = this.data.categories.indexOf(device.category)

      this.setData({
        deviceId: id,
        form: {
          name: device.name || '',
          model: device.model || '',
          category: device.category || '',
          manufacturer: device.manufacturer || '',
          serialNo: device.serialNo || '',
          source: device.source || '',
          purchaseDate: device.purchaseDate || '',
          calibrationDue: device.calibrationDue || '',
          location: device.location || '',
          totalQty: device.totalQty != null ? device.totalQty : 0,
          safetyStock: device.safetyStock != null ? device.safetyStock : 0,
          note: device.note || ''
        },
        categoryIndex: catIdx >= 0 ? catIdx : -1,
        shelfIndex,
        layerIndex,
        slotIndex
      })
    } catch (e) {
      util.showToast('加载设备信息失败')
      wx.navigateBack()
    }
  },

  // ========== 表单输入 ==========
  onNameInput(e) { this.setData({ 'form.name': e.detail.value }) },
  onModelInput(e) { this.setData({ 'form.model': e.detail.value }) },
  onCategoryChange(e) {
    const idx = parseInt(e.detail.value)
    this.setData({ categoryIndex: idx, 'form.category': this.data.categories[idx] })
  },
  onManufacturerInput(e) { this.setData({ 'form.manufacturer': e.detail.value }) },
  onSerialNoInput(e) { this.setData({ 'form.serialNo': e.detail.value }) },
  onSourceInput(e) { this.setData({ 'form.source': e.detail.value }) },

  // 库位
  buildLocation() {
    const { shelfIndex, layerIndex, slotIndex, shelfList } = this.data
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
  onTotalMinus() { if (this.data.form.totalQty > 0) this.setData({ 'form.totalQty': this.data.form.totalQty - 1 }) },
  onTotalPlus() { this.setData({ 'form.totalQty': this.data.form.totalQty + 1 }) },
  onSafetyMinus() { if (this.data.form.safetyStock > 0) this.setData({ 'form.safetyStock': this.data.form.safetyStock - 1 }) },
  onSafetyPlus() { this.setData({ 'form.safetyStock': this.data.form.safetyStock + 1 }) },
  onNoteInput(e) { this.setData({ 'form.note': e.detail.value }) },

  async onSubmit() {
    const f = this.data.form
    if (!f.name.trim()) return util.showToast('请输入设备名称')
    if (!f.model.trim()) return util.showToast('请输入型号规格')
    if (!f.category) return util.showToast('请选择设备分类')
    if (!f.manufacturer.trim()) return util.showToast('请输入生产厂家')
    if (!f.serialNo.trim()) return util.showToast('请输入出厂编号')
    if (!f.location) return util.showToast('请选择存放库位')

    util.showLoading('保存中...')
    try {
      await api.updateDevice(this.data.deviceId, {
        name: f.name.trim(),
        model: f.model.trim(),
        category: f.category,
        manufacturer: f.manufacturer.trim(),
        serialNo: f.serialNo.trim(),
        source: f.source.trim(),
        purchaseDate: f.purchaseDate,
        calibrationDue: f.calibrationDue || null,
        location: f.location,
        totalQty: f.totalQty,
        safetyStock: f.safetyStock,
        note: f.note.trim()
      })
      util.hideLoading()
      util.showToast('保存成功')
      setTimeout(() => wx.navigateBack(), 1000)
    } catch (e) {
      util.hideLoading()
      util.showToast('保存失败')
    }
  }
})
