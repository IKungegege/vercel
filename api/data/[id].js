// GET /api/data/:id  - 拿 JSON 数据
// DELETE /api/data/:id - 删除记录
import { kv } from '@vercel/kv'

export const config = { runtime: 'edge' }

export default async function handler(req, ctx) {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  }

  // 从 URL 里取 id（Vercel 路由格式是 /api/data/xxx）
  const url = new URL(req.url)
  const id = url.pathname.split('/').pop()

  if (req.method === 'OPTIONS') return new Response(null, { headers })

  if (req.method === 'DELETE') {
    try {
      await kv.del('data:' + id)
      await kv.del('list:' + id)
      // 从 list:all 里移除
      const all = await kv.lrange('list:all', 0, -1) || []
      const removed = all.filter(s => { try { return JSON.parse(s).id === id } catch { return false } })
      for (const r of removed) await kv.lrem('list:all', 1, r)
      return new Response(JSON.stringify({ ok: true }), { headers })
    } catch (err) {
      return new Response(JSON.stringify({ error: '删除失败: ' + err.message }), { status: 500, headers })
    }
  }

  // 默认 GET
  try {
    const raw = await kv.get('data:' + id)
    if (!raw) return new Response(JSON.stringify({ error: '数据不存在' }), { status: 404, headers })
    const str = typeof raw === 'string' ? raw : JSON.stringify(raw)
    return new Response(str, { headers })
  } catch (err) {
    return new Response(JSON.stringify({ error: '读取失败: ' + err.message }), { status: 500, headers })
  }
}
