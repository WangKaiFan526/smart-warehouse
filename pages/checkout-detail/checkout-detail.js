/**
 * 出库单详情
 *
 * 交互逻辑：
 * 1. 顶部展示出库单状态进度条（待出库 → 已出库 → 已归还）
 *    当前所处阶段高亮，已完成阶段打勾
 * 2. 出库单基本信息：
 *    - 任务名称、方案名称
 *    - 申请人、审批人
 *    - 申请时间、审批时间、出库时间、预计归还时间、实际归还时间
 * 3. 设备清单（核心区域）：
 *    - 每条设备显示：名称、型号、数量
 *    - 出库扫码状态（已扫码 ✓ / 未扫码 ○）
 *    - 归还状态（已归还 ✓ / 未归还 ○）
 *    - 如果设备异常（归还时标记损坏），显示红色"已报修"
 * 4. 如果是"待出库"状态，底部显示：
 *    - "开始扫码出库"按钮 → 跳转扫码页（模式=出库确认，传入出库单ID）
 *    - 逐台扫码确认取出设备，所有设备扫码后状态变为"已出库"
 * 5. 如果是"已出库"或"部分归还"状态，底部显示：
 *    - "扫码归还"按钮 → 跳转归还页
 * 6. 如果是"已归还"状态，底部无操作按钮
 * 7. 如果是"待出库"状态且当前用户是审批人，显示"审批通过"按钮
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    order: null,
    userInfo: null,
    progressSteps: []
  },

  onLoad(options) {
    const id = options.id
    const userInfo = wx.getStorageSync('userInfo') || null
    this.setData({ userInfo, orderId: id })
    this.loadOrder(id)
  },

  onShow() {
    if (this.data.orderId) this.loadOrder(this.data.orderId)
  },

  async loadOrder(id) {
    const order = await api.getCheckoutOrderById(id)
    if (!order) {
      util.showToast('出库单不存在')
      wx.navigateBack()
      return
    }

    const progressSteps = [
      { label: '待审批', key: 'submit', done: false },
      { label: '已审批', key: 'approved', done: false },
      { label: '已出库', key: 'lent', done: false },
      { label: '已归还', key: 'returned', done: false }
    ]

    const approved = !!order.approver
    const isOut = order.status === 'lent' || order.status === 'partial_return'

    // 已归还：全部完成
    if (order.status === 'returned') {
      progressSteps[0].done = true
      progressSteps[1].done = true
      progressSteps[2].done = true
      progressSteps[3].done = true
    }
    // 已出库/部分归还：前三步完成
    else if (isOut) {
      progressSteps[0].done = true
      progressSteps[1].done = true
      progressSteps[2].done = true
    }
    // 已审批待出库：前两步完成
    else if (approved) {
      progressSteps[0].done = true
      progressSteps[1].done = true
    }
    // 待审批：仅第一步完成（当前步骤高亮）
    else {
      progressSteps[0].done = true
    }

    this.setData({ order, progressSteps })
  },

  /** 审批通过 */
  async onApprove() {
    const res = await util.showConfirm('确认审批通过该出库单？', '审批确认')
    if (!res) return

    util.showLoading('审批中...')
    const userInfo = this.data.userInfo || { name: '审批人' }
    const updated = await api.approveCheckoutOrder(this.data.order.id, userInfo.name)

    // 通知由后端在审批接口中自动生成
    util.hideLoading()
    util.showToast('审批通过')
    this.loadOrder(this.data.order.id)
  },

  /** 确认出库（全部设备），仅在审批通过后可用 */
  async onConfirmCheckoutAll() {
    const order = this.data.order
    if (!order) return
    if (!order.approver) {
      util.showToast('请先审批通过后再确认出库')
      return
    }
    util.showLoading('确认出库...')
    const failed = []
    for (const item of order.items) {
      if (item.scanned) continue
      try {
        const result = await api.confirmCheckoutItem(order.id, item.deviceId)
        if (!result) failed.push(item.deviceName)
      } catch (e) {
        failed.push(item.deviceName)
      }
    }
    util.hideLoading()
    if (failed.length === 0) {
      util.showToast('出库已确认')
    } else if (failed.length < order.items.length) {
      util.showToast(`${failed.length} 项确认失败：${failed.join('、')}`)
    } else {
      util.showToast('确认失败，请重试')
    }
    this.loadOrder(order.id)
  },

  /** 查看设备在库位中的位置 */
  onNavToWarehouseMap() {
    const ids = this.data.order.items.map(it => it.deviceId)
    const planName = encodeURIComponent(this.data.order.taskName)
    wx.navigateTo({
      url: `/pages/warehouse-map/warehouse-map?deviceIds=${ids.join(',')}&planName=${planName}`
    })
  },

  /** 去归还 */
  onGoReturn() {
    wx.navigateTo({ url: `/pages/return/return?orderId=${this.data.order.id}` })
  }
})
