/**
 * 登录页
 *
 * 登录方式：
 * 1. 自定义登录：填写姓名 + 单位/部门，角色默认为普通员工
 * 2. 演示用户快捷登录：预置3个演示用户供选择
 */

const api = require('../../utils/api')
const storage = require('../../utils/storage')
const util = require('../../utils/util')

Page({
  data: {
    name: '',
    dept: ''
  },

  async onLoad() {
    const userInfo = storage.get('userInfo', null)
    if (!userInfo) return

    // 验证用户是否仍存在于数据库
    try {
      const users = await api.getUsers()
      const found = users.find(u => u.name === userInfo.name)
      if (found) {
        getApp().globalData.userInfo = userInfo
        getApp().globalData.isLoggedIn = true
        wx.reLaunch({ url: '/pages/index/index' })
      } else {
        storage.remove('userInfo')
      }
    } catch (e) {
      // 云未就绪时降级：有本地缓存就放行
      getApp().globalData.userInfo = userInfo
      getApp().globalData.isLoggedIn = true
      wx.reLaunch({ url: '/pages/index/index' })
    }
  },

  onNameInput(e) { this.setData({ name: e.detail.value }) },
  onDeptInput(e) { this.setData({ dept: e.detail.value }) },

  /** 自定义登录 */
  async onCustomLogin() {
    const name = this.data.name.trim()
    const dept = this.data.dept.trim()
    if (!name) return util.showToast('请输入姓名')

    util.showLoading('验证身份...')
    try {
      const users = await api.getUsers()
      const found = users.find(u => u.name === name && (!dept || u.dept === dept))
      util.hideLoading()
      if (!found) {
        util.showToast('用户不存在，请联系管理员')
        return
      }
      this.doLogin(found)
    } catch (e) {
      util.hideLoading()
      util.showToast('验证失败，请重试')
    }
  },

  /** 执行登录 */
  async doLogin(user) {
    // 写入云数据库（如果已存在则跳过）
    try {
      await api.createUser({
        openid: user.openid || '',
        name: user.name,
        dept: user.dept,
        role: user.role
      })
    } catch (e) { /* 云未就绪时降级，不影响登录 */ }

    storage.set('userInfo', user)

    const app = getApp()
    if (app) {
      app.globalData.userInfo = user
      app.globalData.isLoggedIn = true
      app.globalData.currentRole = user.role
    }

    wx.showToast({ title: `已登录：${user.name}`, icon: 'success' })
    setTimeout(() => {
      wx.reLaunch({ url: '/pages/index/index' })
    }, 500)
  }
})
