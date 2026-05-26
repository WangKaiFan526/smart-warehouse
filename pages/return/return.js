/**
 * 归还设备
 *
 * 交互逻辑：
 * 1. 从出库单详情进入（带orderId参数），或从首页待归还进入
 * 2. 如果带orderId，展示该出库单中所有"未归还"的设备清单
 *    每台设备显示：名称、型号、借出数量、归还状态
 * 3. 逐台扫码归还：
 *    - 每台设备旁有"扫码归还"按钮 → 跳转扫码页（模式=return，传入设备ID和出库单ID）
 *    - 扫码成功后设备状态变为"已归还"，库存自动恢复
 *    - 也可以直接点击"确认归还"按钮（模拟扫码成功）
 * 4. 异常标记功能：
 *    - 归还时如果设备有损坏，可点击"标记异常"
 *    - 弹出文本框输入异常描述 + 拍照上传（wx.chooseImage）
 *    - 标记异常的设备自动变为"已报修"状态，不会回到库存
 * 5. 全部归还后显示"归还完成"提示，自动返回出库单详情
 * 6. 如果没有orderId（从首页待归还进入），显示所有待归还设备的列表
 *    按出库单分组展示
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    orderId: '',
    order: null,
    unreturnedItems: [],
    allReturned: false
  },

  onLoad(options) {
    const orderId = options.orderId
    if (orderId) {
      this.setData({ orderId })
      this.loadOrder(orderId)
    } else {
      // 没有具体出库单，从首页待归还进入 - 加载所有待归还
      this.loadAllPendingReturns()
    }
  },

  async loadOrder(orderId) {
    const order = await api.getCheckoutOrderById(orderId)
    if (!order) {
      util.showToast('出库单不存在')
      wx.navigateBack()
      return
    }

    const unreturnedItems = order.items.filter(i => !i.returned)
    this.setData({ order, unreturnedItems })
  },

  async loadAllPendingReturns() {
    const orders = await api.getCheckoutOrders()
    const pendingOrders = orders
      .filter(o => o.status === 'lent' || o.status === 'partial_return')
      .map(o => ({
        ...o,
        unreturnedCount: o.items.filter(i => !i.returned).length
      }))
    this.setData({ pendingOrders })
  },

  /** 点击待归还出库单 → 进入该单归还 */
  onTapPendingOrder(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/return/return?orderId=${id}` })
  },

  /** 确认归还 */
  async onConfirmReturn(e) {
    const deviceId = e.currentTarget.dataset.id
    const res = await util.showConfirm('确认归还该设备？请确保设备已放回原位', '归还确认')
    if (!res) return

    util.showLoading('处理中...')
    const updated = await api.returnDevice(this.data.orderId, deviceId, false, '')
    util.hideLoading()

    if (updated) {
      util.showToast('归还成功')
      await this.loadOrder(this.data.orderId)

      // 检查是否全部归还
      const unreturned = this.data.unreturnedItems
      if (unreturned.length === 0) {
        setTimeout(() => {
          wx.showModal({
            title: '归还完成',
            content: '所有设备已归还完毕',
            showCancel: false,
            success: () => wx.navigateBack()
          })
        }, 500)
      }
    }
  },

  /** 标记异常 */
  onMarkDamage(e) {
    const deviceId = e.currentTarget.dataset.id
    wx.showModal({
      title: '标记异常',
      content: '请描述设备异常情况',
      editable: true,
      placeholderText: '如：显示屏碎裂、无法开机...',
      success: async (res) => {
        if (res.confirm) {
          const note = res.content || '未描述'
          // 可选拍照
          wx.showActionSheet({
            itemList: ['直接提交', '拍照并提交'],
            success: async (actionRes) => {
              if (actionRes.tapIndex === 1) {
                wx.chooseImage({
                  count: 1,
                  sourceType: ['camera'],
                  success: () => {
                    // 模拟拍照上传
                    this.doMarkDamage(deviceId, note + ' [已拍照]')
                  }
                })
              } else {
                this.doMarkDamage(deviceId, note)
              }
            }
          })
        }
      }
    })
  },

  async doMarkDamage(deviceId, note) {
    util.showLoading('提交异常报告...')
    // 通知由后端在归还接口中自动生成
    await api.returnDevice(this.data.orderId, deviceId, true, note)
    util.hideLoading()
    util.showToast('异常报告已提交，设备已标记为检修')
    this.loadOrder(this.data.orderId)
  }
})
