import { createClient } from '@supabase/supabase-js'

// 使用环境变量替代硬编码 Key
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://pgdytckhcgrvgdztxyut.supabase.co'
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Zn-t4rOkEZ1qQ6cDCHljrA__w4Ewh4f'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

const DEVICE_ID_KEY = 'road_reflex_device_id'
const DEVICE_NICKNAME_KEY = 'road_reflex_device_nickname'

/* ========== Device ID ========== */
export function getDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY)
  if (!id) {
    id = 'dev_' + Math.random().toString(36).slice(2) + Date.now().toString(36)
    localStorage.setItem(DEVICE_ID_KEY, id)
  }
  return id
}

export function getBoundNickname() {
  return localStorage.getItem(DEVICE_NICKNAME_KEY) || ''
}

export function bindNickname(nickname) {
  localStorage.setItem(DEVICE_NICKNAME_KEY, nickname)
}

/* ========== Nickname Uniqueness ========== */
export async function checkNicknameExists(nickname) {
  const { data, error } = await supabase
    .from('leaderboard')
    .select('id')
    .eq('nickname', nickname)
    .limit(1)

  if (error) throw error
  return data && data.length > 0
}

export async function checkNicknameBoundToOtherDevice(nickname, deviceId) {
  const { data, error } = await supabase
    .from('device_bindings')
    .select('device_id')
    .eq('nickname', nickname)
    .limit(1)

  if (error) throw error
  if (!data || data.length === 0) return false
  return data[0].device_id !== deviceId
}

/* ========== Score (原子化，消除竞态条件) ========== */
export async function saveScore({ nickname, score, distance, difficulty, deviceId }) {
  // 使用数据库 rpc 函数，在同一事务内完成「插入/更新最高分 + 设备绑定」
  // 替代之前的"先查后更新"模式以避免竞态条件
  const { error } = await supabase.rpc('save_score_atomic', {
    p_nickname: nickname,
    p_score: score,
    p_distance: distance,
    p_difficulty: difficulty,
    p_device_id: deviceId
  })

  if (error) {
    // 如果 rpc 函数不存在（数据库迁移尚未执行），回退到旧逻辑
    console.warn('[saveScore] RPC not available, falling back to manual upsert:', error.message)
    return saveScoreFallback({ nickname, score, distance, difficulty, deviceId })
  }
}

// 回退方案：仅在数据库 rpc 函数未部署时使用
async function saveScoreFallback({ nickname, score, distance, difficulty, deviceId }) {
  const { data: existing } = await supabase
    .from('leaderboard')
    .select('id, score')
    .eq('nickname', nickname)
    .limit(1)

  if (existing && existing.length > 0) {
    if (score > existing[0].score) {
      const { error } = await supabase
        .from('leaderboard')
        .update({ score, distance, difficulty, created_at: new Date().toISOString() })
        .eq('id', existing[0].id)
      if (error) throw error
    }
  } else {
    const { error } = await supabase
      .from('leaderboard')
      .insert([{ nickname, score, distance, difficulty, device_id: deviceId }])
    if (error) throw error
  }

  await supabase
    .from('device_bindings')
    .upsert([{ device_id: deviceId, nickname, updated_at: new Date().toISOString() }], { onConflict: 'device_id' })
}

/* ========== Leaderboard (服务端去重，DISTINCT ON) ========== */
export async function getLeaderboard(limit = 99) {
  // 优先使用数据库 rpc 函数（DISTINCT ON 去重），失败时回退到客户端去重
  try {
    const { data, error } = await supabase.rpc('get_leaderboard_dedup', {
      limit_count: limit
    })
    if (!error && data) return data
    // rpc 不存在时回退
    console.warn('[getLeaderboard] RPC not available, falling back to client-side dedup')
  } catch (e) {
    console.warn('[getLeaderboard] RPC failed, falling back:', e.message)
  }

  // 回退方案：客户端去重
  return getLeaderboardFallback(limit)
}

async function getLeaderboardFallback(limit) {
  const { data, error } = await supabase
    .from('leaderboard')
    .select('*')
    .order('score', { ascending: false })
    .limit(200)

  if (error) throw error
  if (!data) return []

  const map = new Map()
  for (const row of data) {
    const current = map.get(row.nickname)
    if (!current || row.score > current.score) {
      map.set(row.nickname, row)
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}
