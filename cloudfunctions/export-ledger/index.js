const cloud = require('wx-server-sdk')
const ExcelJS = require('exceljs')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const COLUMNS = [
  { header: '序号', key: 'index', width: 8 },
  { header: '设备类型', key: 'category', width: 14 },
  { header: '设备名称', key: 'name', width: 32 },
  { header: '设备厂家', key: 'manufacturer', width: 30 },
  { header: '型号', key: 'model', width: 24 },
  { header: '出厂编号', key: 'serialNo', width: 18 },
  { header: '配置时间（或出厂时间）', key: 'purchaseDate', width: 22 },
  { header: '设备自评价', key: 'selfEval', width: 14 },
  { header: '仪器状况', key: 'statusText', width: 14 },
  { header: '存放地点', key: 'location', width: 24 },
  { header: '仪器来源', key: 'source', width: 26 },
  { header: '备注', key: 'note', width: 26 },
  { header: '未找到标记', key: 'notFound', width: 14 },
  { header: '已报废标记', key: 'scrapped', width: 14 }
]

const STATUS_MAP = {
  'in_stock': '在库',
  'lent': '借出',
  'maintenance': '检修',
  'scrapped': '报废'
}

exports.main = async (event, context) => {
  const db = cloud.database()

  const res = await db.collection('devices').limit(500).get()
  const devices = res.data

  const workbook = new ExcelJS.Workbook()
  const worksheet = workbook.addWorksheet('仓库台账')

  // 标题行
  const now = new Date()
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`
  const titleRow = worksheet.addRow([`变电检修中心试验专业仪器仪表装备台账（更新时间：${dateStr}）`])
  worksheet.mergeCells(1, 1, 1, COLUMNS.length)
  const titleCell = titleRow.getCell(1)
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' }
  titleCell.font = { size: 14, bold: true }
  titleRow.height = 32

  // 表头行
  const headerRow = worksheet.addRow(COLUMNS.map(c => c.header))
  const headerStyle = {
    font: { bold: true, size: 10 },
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } },
    border: { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }
  }
  headerRow.eachCell(cell => Object.assign(cell, headerStyle))
  headerRow.height = 30

  // 数据行
  const dataBorder = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }

  devices.forEach((d, i) => {
    const row = worksheet.addRow([
      i + 1,
      d.category || '',
      d.name || '',
      d.manufacturer || '',
      d.model || '',
      d.serialNo || '',
      d.purchaseDate || '',
      '',
      STATUS_MAP[d.status] || '',
      d.location || '',
      d.source || '',
      d.note || '',
      '',
      d.status === 'scrapped' ? '报废' : ''
    ])
    row.eachCell(cell => { cell.border = dataBorder })
  })

  // 列宽
  COLUMNS.forEach((col, i) => {
    worksheet.getColumn(i + 1).width = col.width
  })

  // 写出 buffer 并上传云存储
  const buffer = await workbook.xlsx.writeBuffer()
  const uploadRes = await cloud.uploadFile({
    cloudPath: `exports/仓库台账_${dateStr.replace(/\./g, '-')}.xlsx`,
    fileContent: buffer
  })

  return {
    fileID: uploadRes.fileID,
    fileName: `仓库台账_${dateStr}.xlsx`
  }
}
