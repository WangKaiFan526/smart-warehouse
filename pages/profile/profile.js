/**
 * 个人中心
 *
 * 交互逻辑：
 * 1. 顶部用户信息卡片：
 *    - 头像（默认头像占位符）
 *    - 姓名、部门
 *    - 角色标签（管理员/普通员工/审批人）
 * 2. 我的操作记录：
 *    - 我的出库记录（跳转出库列表，按当前用户筛选）
 *    - 我的归还记录
 * 3. 消息中心入口：
 *    - "消息通知"行，右侧显示未读消息数红点
 * 4. 设置区域：
 *    - 切换角色（演示用：员工/审批人/管理员切换）
 *    - 清除缓存
 *    - 关于（版本号、功能介绍）
 * 5. 退出登录按钮（红色，底部）
 */

const api = require('../../utils/api')
const storage = require('../../utils/storage')
const util = require('../../utils/util')

Page({
  data: {
    userInfo: null,
    shareReady: false,
    shareFilePath: '',
    shareFileName: ''
  },

  async onShow() {
    const userInfo = storage.get('userInfo', null)
    this.setData({ userInfo })
  },

  /** 点击登录 */
  onLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  /** 人员管理（仅管理员） */
  onUserManage() {
    wx.navigateTo({ url: '/pages/user-manage/user-manage' })
  },

  /** 试验方案管理（仅管理员） */
  onPlanManage() {
    wx.navigateTo({ url: '/pages/plan-list/plan-list?admin=1' })
  },

  /** 我的出库记录 */
  onMyCheckouts() {
    if (!this.data.userInfo) {
      wx.navigateTo({ url: '/pages/login/login' })
      return
    }
    wx.switchTab({ url: '/pages/checkout-list/checkout-list' })
  },

  /** 清除缓存 */
  onClearCache() {
    wx.showModal({
      title: '清除缓存',
      content: '将清除本地登录信息，确定继续？',
      success: (res) => {
        if (res.confirm) {
          storage.remove('userInfo')
          wx.clearStorageSync()
          getApp().globalData.userInfo = null
          getApp().globalData.isLoggedIn = false
          util.showToast('缓存已清除')
          setTimeout(() => wx.reLaunch({ url: '/pages/login/login' }), 800)
        }
      }
    })
  },

  /** 关于 */
  onAbout() {
    wx.showModal({
      title: '关于智慧库房',
      content: '版本 1.0.0\n\n智慧库房管理系统，专为电力行业诊断试验仪器管理设计。\n\n核心功能：\n- 试验方案一键出库\n- 库位可视化导航\n- 库存实时监控\n- 数据统计分析',
      showCancel: false
    })
  },

  /** 导出仓库台账（客户端生成 CSV） */
  async onExportLedger() {
    wx.showLoading({ title: '生成中...' })
    try {
      const devices = await api.getDevices()
      const statusMap = { 'in_stock': '在库', 'lent': '借出', 'maintenance': '检修', 'scrapped': '报废' }

      const headers = ['序号', '设备类型', '设备名称', '设备厂家', '型号', '出厂编号',
        '配置时间（或出厂时间）', '设备自评价', '仪器状况', '存放地点', '仪器来源', '备注',
        '未找到标记', '已报废标记']

      let csv = '﻿' + headers.join(',') + '\n'
      devices.forEach((d, i) => {
        const row = [
          i + 1, d.category || '', d.name || '', d.manufacturer || '', d.model || '',
          d.serialNo || '', d.purchaseDate || '', '',
          statusMap[d.status] || '', d.location || '', d.source || '', d.note || '', '',
          d.status === 'scrapped' ? '报废' : ''
        ]
        csv += row.map(v => {
          const s = String(v)
          return s.includes(',') || s.includes('\n') || s.includes('"')
            ? '"' + s.replace(/"/g, '""') + '"'
            : s
        }).join(',') + '\n'
      })

      const fs = wx.getFileSystemManager()
      const now = new Date()
      const dateStr = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`
      const fileName = `仓库台账_${dateStr}.csv`
      const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`
      fs.writeFileSync(filePath, csv, 'utf8')

      wx.hideLoading()
      this.setData({ shareReady: true, shareFilePath: filePath, shareFileName: fileName })
    } catch (e) {
      wx.hideLoading()
      wx.showModal({
        title: '导出失败',
        content: (e.errMsg || e.message || '未知错误').substring(0, 200),
        showCancel: false
      })
    }
  },

  /** 点击分享文件（必须由用户直接点击触发） */
  onTapShareFile() {
    wx.shareFileMessage({
      filePath: this.data.shareFilePath,
      fileName: this.data.shareFileName
    })
  },

  /** 退出登录 */
  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          const app = getApp()
          if (app) app.logout()
        }
      }
    })
  }
})
