// POST /api/save  - 存 JSON 到 Vercel KV
import { kv } from '@vercel/kv'

export const config = { runtime: 'edge' }

export default async function handler(req) {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  }

  if (req.method === 'OPTIONS') return new Response(null, { headers })
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers })

  let body
  try { body = await req.json() }
  catch { return new Response(JSON.stringify({ error: '请求格式错误' }), { status: 400, headers }) }

  const data = body.data || {}
  const id = String(Date.now())

  try {
    // 存完整数据
    await kv.set('data:' + id, JSON.stringify(data))
    // 存 list entry（meta 信息）
    const listEntry = JSON.stringify({
      id,
      title: data.t || data.title || '(无标题)',
      createdAt: new Date().toISOString()
    })
    await kv.set('list:' + id, listEntry)
    // 同时 push 到 list:all（方便直接拿排序好的列表）
    await kv.lpush('list:all', listEntry)
    return new Response(JSON.stringify({ id }), { headers })
  } catch (err) {
    return new Response(JSON.stringify({ error: '写入失败: ' + err.message }), { status: 500, headers })
  }
}
