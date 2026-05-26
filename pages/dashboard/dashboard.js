/**
 * 数据看板
 *
 * 交互逻辑：
 * 1. 顶部仪表盘行：设备总数、出库准确率、在库率、校准到期数
 * 2. 仪器准备时间趋势图（核心KPI）：
 *    - 展示最近8次出库的准备时间（从创建出库单到出库确认的时间差）
 *    - 柱状图或折线图样式，目标线标在30min（0.5小时）处
 *    - 每个数据点可点击查看对应出库单详情
 * 3. 月度出库统计：展示各月出库次数柱状图
 * 4. 设备使用频率排名：条形图展示最常借出的Top8设备
 * 5. 校准到期预警列表：未来30天内即将到期的设备
 *    每条显示设备名、到期日期、剩余天数
 *    - 已过期：红色标签
 *    - 30天内：黄色标签
 * 6. 库存周转概览：各类别设备的周转次数
 * 7. 下拉刷新更新数据
 *
 * 注意：图表使用Canvas绘制简化版（不依赖第三方库）
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    stats: null,
    deviceUsage: [],
    calibrationDue: [],
    lowStockDevices: [],
    accuracyRate: 0
  },

  onShow() {
    this.loadStats()
  },

  async loadStats() {
    util.showLoading('加载数据...')
    const stats = await api.getDashboardStats()
    util.hideLoading()

    this.setData({
      stats,
      deviceUsage: stats.deviceUsage,
      calibrationDue: stats.calibrationDue,
      lowStockDevices: stats.lowStockDevices,
      accuracyRate: stats.accuracyRate
    })
  },

  /** 点击校准到期项 */
  onTapCalibrationItem(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/device-detail/device-detail?id=${id}` })
  },

  onPullDownRefresh() {
    this.loadStats().then(() => wx.stopPullDownRefresh())
  }
})
