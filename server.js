import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import QRCode from 'qrcode'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3000
const DATA_DIR = path.join(__dirname, 'dist', 'data')

// 确保目录存在
fs.mkdirSync(DATA_DIR, { recursive: true })

app.use(cors())
app.use(express.json({ limit: '10mb' }))

// 生产模式：托管 dist 静态文件（包括 data 里的 JSON 和二维码图）
const DIST_DIR = path.join(__dirname, 'dist')
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR))
}

/**
 * 从请求里拼出完整的 base URL
 */
function getBaseUrl(req) {
  // 优先用 Origin（前端 CORS 请求会带）
  if (req.headers.origin) return req.headers.origin
  // 否则用 host + protocol
  const proto = req.headers['x-forwarded-proto'] || 'http'
  return proto + '://' + req.headers.host
}

/**
 * 生成二维码完整 URL
 */
function buildQrUrl(baseUrl, id) {
  return baseUrl + '/#/detail?id=' + id
}

/**
 * POST /api/save
 * body: { data: {...} }
 * response: { id }
 * 存 JSON 同时存二维码图片
 */
app.post('/api/save', async (req, res) => {
  try {
    const id = String(Date.now())
    // 确保 data 目录存在（build 可能清空 dist）
    fs.mkdirSync(DATA_DIR, { recursive: true })
    // 1. 存 JSON
    const jsonPath = path.join(DATA_DIR, `${id}.json`)
    fs.writeFileSync(jsonPath, JSON.stringify(req.body.data || {}, null, 2), 'utf-8')

    // 2. 生成并存二维码图片（完整 URL，微信才能识别）
    try {
      const pngPath = path.join(DATA_DIR, `${id}.png`)
      const baseUrl = getBaseUrl(req)
      const url = buildQrUrl(baseUrl, id)
      console.log('[save] qr url:', url)
      await QRCode.toFile(pngPath, url, {
        width: 500,
        margin: 1,
        errorCorrectionLevel: 'H'
      })
    } catch (qrErr) {
      console.error('[save] 二维码生成失败:', qrErr.message)
      // 二维码生成失败不影响主流程
    }

    res.json({ id })
  } catch (err) {
    console.error('[save] 写入失败:', err)
    res.status(500).json({ error: '写入失败' })
  }
})

/**
 * GET /api/data/:id
 * response: { ...数据 }
 */
app.get('/api/data/:id', (req, res) => {
  try {
    const filePath = path.join(DATA_DIR, `${req.params.id}.json`)
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: '数据不存在' })
    }
    const content = fs.readFileSync(filePath, 'utf-8')
    res.json(JSON.parse(content))
  } catch (err) {
    console.error('[data] 读取失败:', err)
    res.status(500).json({ error: '读取失败' })
  }
})

/**
 * GET /api/list
 * response: [{ id, title, createdAt, hasImage }, ...]
 * 列出所有历史记录
 */
app.get('/api/list', (req, res) => {
  try {
    const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.json'))
    const list = files.map((f) => {
      const id = f.replace('.json', '')
      const stat = fs.statSync(path.join(DATA_DIR, f))
      let title = '(无标题)'
      try {
        const data = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8'))
        title = data.t || data.title || '(无标题)'
      } catch {}
      const hasImage = fs.existsSync(path.join(DATA_DIR, `${id}.png`))
      return {
        id,
        title,
        createdAt: stat.mtime.toISOString(),
        hasImage
      }
    })
    // 按时间倒序，最新的排前面
    list.sort((a, b) => b.id.localeCompare(a.id))
    res.json(list)
  } catch (err) {
    console.error('[list] 读取失败:', err)
    res.status(500).json({ error: '读取失败' })
  }
})

/**
 * DELETE /api/data/:id
 * 清理用（JSON + 二维码一起删）
 */
app.delete('/api/data/:id', (req, res) => {
  try {
    const id = req.params.id
    const jsonPath = path.join(DATA_DIR, `${id}.json`)
    const pngPath = path.join(DATA_DIR, `${id}.png`)
    let deleted = false
    if (fs.existsSync(jsonPath)) { fs.unlinkSync(jsonPath); deleted = true }
    if (fs.existsSync(pngPath)) { fs.unlinkSync(pngPath); deleted = true }
    if (!deleted) return res.status(404).json({ error: '数据不存在' })
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '删除失败' })
  }
})

app.listen(PORT, () => {
  console.log(`\n  后端服务已启动: http://localhost:${PORT}\n`)
})
