/**
 * 本地存储工具
 * 仅用于用户信息、token 等会话数据，业务数据统一走 api.js → 后端数据库
 */

function get(key, defaultValue) {
  try {
    const val = wx.getStorageSync(key)
    return val !== '' && val !== undefined ? val : defaultValue
  } catch (e) {
    return defaultValue
  }
}

function set(key, value) {
  try {
    wx.setStorageSync(key, value)
  } catch (e) {
    console.error('Storage set error:', e)
  }
}

function remove(key) {
  try {
    wx.removeStorageSync(key)
  } catch (e) {
    console.error('Storage remove error:', e)
  }
}

module.exports = {
  get,
  set,
  remove
}
