/**
 * 库位导航 / 货架地图
 *
 * 交互逻辑：
 * 1. 图形化展示4货架×4层×10位=160个库位，颜色区分状态
 * 2. 搜索定位 + 高亮闪烁
 * 3. 点击格子查看详情
 * 4. 从设备详情跳入时自动高亮目标库位
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

function parseLocation(loc) {
  if (!loc) return null
  const m = loc.match(/(\d+)号货架-(\d+)层-(\d+)位/)
  if (!m) return null
  return { zone: m[1], layer: parseInt(m[2]), slot: parseInt(m[3]) }
}

const WAREHOUSE_CONFIG = {
  zones: [
    { id: '1', name: '1号货架' },
    { id: '2', name: '2号货架' },
    { id: '3', name: '3号货架' },
    { id: '4', name: '4号货架' }
  ],
  layersPerShelf: 4,
  slotsPerLayer: 10
}

Page({
  data: {
    zones: [],
    searchKeyword: '',
    targetLocation: null,
    targetParsed: null,
    targetDeviceName: '',
    // 方案设备批量高亮
    planDeviceIds: [],
    planDeviceLocations: [],
    planName: '',
    showSlotModal: false,
    slotDevices: [],
    slotLocation: '',
    showLayoutModal: false,
    loading: true
  },

  async onLoad(options) {
    const loc = this.safeDecode(options.location)
    const deviceName = this.safeDecode(options.deviceName)
    if (loc) {
      this.setData({
        targetLocation: loc,
        targetParsed: parseLocation(loc),
        targetDeviceName: deviceName
      })
    }

    // 从试验方案跳入：批量高亮方案设备所在库位
    const deviceIds = options.deviceIds
    const planName = this.safeDecode(options.planName)
    if (deviceIds) {
      this.setData({
        planDeviceIds: deviceIds.split(','),
        planName
      })
    }

    await this.buildWarehouseView()
    this.setData({ loading: false })
  },

  safeDecode(str) {
    if (!str) return ''
    try { return decodeURIComponent(str) } catch (e) { return str }
  },

  async buildWarehouseView() {
    try {
      const devices = await api.getDevices()

      // 收集方案设备所在的库位位置
      const planDeviceIds = this.data.planDeviceIds || []
      const planLocations = new Set()
      if (planDeviceIds.length > 0) {
        devices.forEach(d => {
          if (planDeviceIds.includes(d.id)) {
            planLocations.add(d.location)
          }
        })
      }

      const locationMap = {}
      devices.forEach(d => {
        const key = d.location
        if (!locationMap[key]) locationMap[key] = []
        locationMap[key].push(d)
      })

      const zones = []
      const zoneNumbers = ['1', '2', '3', '4']
      zoneNumbers.forEach(zoneId => {
        const layers = []
        for (let layer = 1; layer <= WAREHOUSE_CONFIG.layersPerShelf; layer++) {
          const slots = []
          for (let slot = 1; slot <= WAREHOUSE_CONFIG.slotsPerLayer; slot++) {
            const locKey = `${zoneId}号货架-${layer}层-${slot}位`
            const devs = locationMap[locKey] || []
            let slotStatus = 'empty'
            if (devs.length > 0) {
              const hasStatus = (s) => devs.some(d => d.status === s)
              if (hasStatus('maintenance')) slotStatus = 'maintenance'
              else if (hasStatus('lent')) slotStatus = 'lent'
              else slotStatus = 'in_stock'
            }
            slots.push({
              slotNum: slot, location: locKey, status: slotStatus,
              devices: devs, deviceCount: devs.length,
              isPlanTarget: planLocations.has(locKey)
            })
          }
          layers.push({ layerNum: layer, slots })
        }
        zones.push({ id: zoneId, name: `${zoneId}号货架`, layers })
      })

      this.setData({ zones, planDeviceLocations: [...planLocations] })
    } catch (e) {
      util.showToast('加载库房数据失败')
    }
  },

  // ========== 搜索 ==========
  onSearchInput(e) { this.setData({ searchKeyword: e.detail.value }) },

  async onSearch() {
    const kw = this.data.searchKeyword.trim()
    if (!kw) return
    try {
      const devices = await api.searchDevices(kw)
      const found = devices.length > 0 ? devices[0] : null
      if (found) {
        const parsed = parseLocation(found.location)
        this.setData({
          targetLocation: found.location,
          targetParsed: parsed,
          targetDeviceName: found.name
        })
        util.showToast(`已定位：${found.name} → ${found.location}`)
      } else {
        util.showToast('未找到匹配设备')
      }
    } catch (e) {
      util.showToast('搜索失败')
    }
  },

  // ========== 格子交互 ==========
  async onTapSlot(e) {
    const { zone, layer, slot } = e.currentTarget.dataset
    const locKey = `${zone}号货架-${layer}层-${slot}位`
    try {
      const devices = await api.getDevices()
      const slotDevices = devices.filter(d => d.location === locKey)
      if (slotDevices.length === 0) {
        util.showToast(`${locKey} — 空位`)
        return
      }
      this.setData({ showSlotModal: true, slotDevices, slotLocation: locKey })
    } catch (e) {
      util.showToast('加载失败')
    }
  },

  onCloseSlotModal() { this.setData({ showSlotModal: false }) },

  onTapDeviceInSlot(e) {
    const id = e.currentTarget.dataset.id
    this.setData({ showSlotModal: false })
    wx.navigateTo({ url: `/pages/device-detail/device-detail?id=${id}` })
  },

  onTapLayout() {
    this.setData({ showLayoutModal: true })
  },

  onCloseLayoutModal() {
    this.setData({ showLayoutModal: false })
  },

  onClearTarget() {
    this.setData({ targetLocation: null, targetParsed: null, targetDeviceName: '' })
  },

  getDistanceText(zoneId) {
    const distMap = { '1': '3', '2': '8', '3': '13', '4': '18' }
    return `约 ${distMap[zoneId] || '?'} 米`
  }
})
