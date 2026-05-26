App({
  globalData: {
    userInfo: null,
    isLoggedIn: false,
    currentRole: 'employee',
    cloudReady: false  // 云开发是否就绪
  },

  onLaunch() {
    // 初始化云开发
    if (wx.cloud) {
      try {
        wx.cloud.init({
          env: 'cloud1-d6g835q1r6562782f',
          traceUser: true
        })
        const api = require('./utils/api')
        api.setCloudReady(true)
      } catch (e) {
        console.warn('云开发初始化失败:', e.message)
      }
    }

    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo) {
      this.globalData.userInfo = userInfo
      this.globalData.isLoggedIn = true
    }
    this.checkVersion()
  },

  checkVersion() {
    if (wx.getUpdateManager) {
      const updateManager = wx.getUpdateManager()
      updateManager.onUpdateReady(() => {
        wx.showModal({
          title: '更新提示',
          content: '新版本已就绪，是否重启应用？',
          success: (res) => { if (res.confirm) updateManager.applyUpdate() }
        })
      })
    }
  },

  /** 云开发登录 */
  async login(callback) {
    try {
      // 获取微信用户信息（需授权 button open-type="getUserInfo"）
      const db = wx.cloud.database()
      const wxRes = await wx.cloud.callFunction({ name: 'login' })
      const openid = wxRes.result.openid

      // 查用户表
      const userRes = await db.collection('users').where({ openid }).get()
      let user
      if (userRes.data.length > 0) {
        user = userRes.data[0]
      } else {
        // 新用户，创建默认记录
        const newUser = { openid, name: '新用户', dept: '', role: 'employee', createTime: new Date() }
        const addRes = await db.collection('users').add({ data: newUser })
        user = { _id: addRes._id, ...newUser }
      }

      this.globalData.userInfo = user
      this.globalData.isLoggedIn = true
      this.globalData.currentRole = user.role
      wx.setStorageSync('userInfo', user)
      wx.setStorageSync('openid', openid)
      callback && callback(user)
    } catch (e) {
      // 云开发未开通时降级
      const fallbackUser = { _id: 'U001', name: '左璇', dept: '变电检修中心', role: 'employee' }
      this.globalData.userInfo = fallbackUser
      this.globalData.isLoggedIn = true
      wx.setStorageSync('userInfo', fallbackUser)
      callback && callback(fallbackUser)
    }
  },

  logout() {
    this.globalData.userInfo = null
    this.globalData.isLoggedIn = false
    wx.removeStorageSync('userInfo')
    wx.removeStorageSync('openid')
    wx.reLaunch({ url: '/pages/login/login' })
  }
})
