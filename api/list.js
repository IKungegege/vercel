// GET /api/list - 列出所有历史记录
import { kv } from '@vercel/kv'

export const config = { runtime: 'edge' }

export default async function handler(req) {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  }
  if (req.method === 'OPTIONS') return new Response(null, { headers })
  if (req.method !== 'GET') return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers })

  try {
    // 用 list:all Redis list 拿所有记录元信息（save 时 rpush 进去）
    let rawList = await kv.lrange('list:all', 0, -1)
    let items = []
    if (rawList && rawList.length) {
      items = rawList.map(s => JSON.parse(s)).filter(Boolean)
    } else {
      // 回退：扫描所有 list:* key
      const keys = await kv.keys('list:*')
      for (const k of keys) {
        const v = await kv.get(k)
        if (v) items.push(typeof v === 'string' ? JSON.parse(v) : v)
      }
    }
    items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    return new Response(JSON.stringify(items), { headers })
  } catch (err) {
    return new Response(JSON.stringify({ error: '读取失败: ' + err.message }), { status: 500, headers })
  }
}
