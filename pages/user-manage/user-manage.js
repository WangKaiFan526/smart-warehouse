/**
 * 人员管理（仅管理员可访问）
 */

const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    form: { name: '', dept: '', role: '' },
    roleList: ['普通员工', '审批人', '管理员'],
    roleMap: ['employee', 'approver', 'admin'],
    roleIndex: -1,
    users: [],
    swipedId: '',
    touchStartX: 0,
    touchStartY: 0
  },

  async onShow() {
    await this.loadUsers()
  },

  async loadUsers() {
    try {
      const users = await api.getUsers()
      this.setData({ users })
    } catch (e) {
      util.showToast('加载人员列表失败')
    }
  },

  onNameInput(e) { this.setData({ 'form.name': e.detail.value }) },
  onDeptInput(e) { this.setData({ 'form.dept': e.detail.value }) },
  onRoleChange(e) {
    const idx = parseInt(e.detail.value)
    this.setData({ roleIndex: idx, 'form.role': this.data.roleMap[idx] })
  },

  onTouchStart(e) {
    this.setData({
      touchStartX: e.touches[0].clientX,
      touchStartY: e.touches[0].clientY
    })
  },

  onTouchMove(e) {
    const deltaX = this.data.touchStartX - e.touches[0].clientX
    const deltaY = Math.abs(this.data.touchStartY - e.touches[0].clientY)
    const id = e.currentTarget.dataset.id
    if (deltaX > 40 && deltaX > deltaY) {
      if (this.data.swipedId !== id) {
        this.setData({ swipedId: id })
      }
    } else if (deltaX < -20) {
      if (this.data.swipedId === id) {
        this.setData({ swipedId: '' })
      }
    }
  },

  onTouchEnd() {
    // 延迟清除，允许点击删除按钮
  },

  async onDeleteUser(e) {
    const { id, name } = e.currentTarget.dataset
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo && userInfo.role === 'admin' && userInfo.name === name) {
      util.showToast('不能删除自己')
      this.setData({ swipedId: '' })
      return
    }
    const res = await util.showConfirm(`确定删除人员「${name}」吗？此操作不可恢复。`, '删除确认')
    if (!res) return
    try {
      const db = wx.cloud.database()
      await db.collection('users').doc(id).remove()
      util.showToast('已删除')
      this.setData({ swipedId: '' })
      await this.loadUsers()
    } catch (e) {
      util.showToast('删除失败')
    }
  },

  async onSubmit() {
    const f = this.data.form
    if (!f.name.trim()) return util.showToast('请输入姓名')
    if (!f.dept.trim()) return util.showToast('请输入单位/部门')
    if (!f.role) return util.showToast('请选择权限角色')

    util.showLoading('添加中...')
    try {
      await api.createUser({
        name: f.name.trim(),
        dept: f.dept.trim(),
        role: f.role
      })
      util.hideLoading()
      util.showToast(`已添加：${f.name}`)
      this.setData({
        form: { name: '', dept: '', role: '' },
        roleIndex: -1
      })
      await this.loadUsers()
    } catch (e) {
      util.hideLoading()
      util.showToast('添加失败')
    }
  }
})
