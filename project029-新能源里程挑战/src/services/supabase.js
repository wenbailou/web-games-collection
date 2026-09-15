/**
 * Supabase 数据服务
 * 支持两种模式：
 * 1. 云端模式（配置 VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY）：数据持久化到 Supabase
 * 2. 本地模式（未配置环境变量）：数据仅存储在 localStorage，无需网络
 * 所有函数返回 {success, data, error} 格式
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const IS_CLOUD = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

if (!IS_CLOUD) {
  console.warn('[Supabase] 未配置环境变量，运行本地模式（数据仅存储在浏览器中）');
}

// ==================== 本地存储辅助函数 ====================
function getLocalPlayers() {
  try {
    const raw = localStorage.getItem('__local_players__');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function setLocalPlayers(list) {
  localStorage.setItem('__local_players__', JSON.stringify(list));
}

function getLocalSessions() {
  try {
    const raw = localStorage.getItem('__local_sessions__');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function setLocalSessions(list) {
  localStorage.setItem('__local_sessions__', JSON.stringify(list));
}

function getLocalReferrals() {
  try {
    const raw = localStorage.getItem('__local_referrals__');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function setLocalReferrals(list) {
  localStorage.setItem('__local_referrals__', JSON.stringify(list));
}

function getLocalLeads() {
  try {
    const raw = localStorage.getItem('__local_leads__');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function setLocalLeads(list) {
  localStorage.setItem('__local_leads__', JSON.stringify(list));
}

function getLocalEvents() {
  try {
    const raw = localStorage.getItem('__local_events__');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function setLocalEvents(list) {
  localStorage.setItem('__local_events__', JSON.stringify(list));
}

// ==================== REST 请求（云端模式） ====================
async function request(method, path, body = null, preferHeader = 'return=representation') {
  if (!IS_CLOUD) {
    return { success: false, data: null, error: '本地模式，无云端连接' };
  }
  try {
    const url = `${SUPABASE_URL}/rest/v1/${path}`;
    const headers = {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      'Prefer': preferHeader,
    };
    const options = { method, headers };
    if (body && (method === 'POST' || method === 'PATCH' || method === 'PUT')) {
      options.body = JSON.stringify(body);
    }
    const response = await fetch(url, options);
    const text = await response.text();
    if (!response.ok) {
      return {
        success: false,
        data: null,
        error: `HTTP ${response.status}: ${text || response.statusText}`,
      };
    }
    const data = text ? JSON.parse(text) : null;
    return { success: true, data, error: null };
  } catch (err) {
    return { success: false, data: null, error: err.message || '网络请求失败' };
  }
}

// ==================== 公共导出函数 ====================

/**
 * 创建玩家
 */
export async function createPlayer(nickname, deviceId, inviterId = null, city = null) {
  if (!IS_CLOUD) {
    const players = getLocalPlayers();
    const id = Date.now() + Math.floor(Math.random() * 10000);
    const player = {
      id,
      nickname,
      device_id: deviceId,
      inviter_id: inviterId ? parseInt(inviterId, 10) : null,
      city: city,
      total_games: 0,
      total_invites: 0,
      best_distance: 0,
      best_score: 0,
      best_difficulty: 'easy',
      created_at: new Date().toISOString(),
    };
    players.push(player);
    setLocalPlayers(players);
    return { success: true, data: [player], error: null };
  }
  const payload = {
    nickname,
    device_id: deviceId,
    inviter_id: inviterId || null,
    city: city || null,
    total_games: 0,
    total_invites: 0,
    best_distance: 0,
    best_score: 0,
    best_difficulty: 'easy',
  };
  return request('POST', 'players', payload);
}

/**
 * 根据昵称查询玩家
 */
export async function getPlayerByNickname(nickname) {
  if (!IS_CLOUD) {
    const players = getLocalPlayers();
    const found = players.find(p => p.nickname === nickname);
    return { success: true, data: found || null, error: null };
  }
  const result = await request(
    'GET',
    `players?nickname=eq.${encodeURIComponent(nickname)}&select=*`
  );
  if (result.success && result.data && result.data.length > 0) {
    return { success: true, data: result.data[0], error: null };
  }
  if (result.success && (!result.data || result.data.length === 0)) {
    return { success: true, data: null, error: null };
  }
  return result;
}

/**
 * 根据 ID 查询玩家
 */
export async function getPlayerById(playerId) {
  if (!IS_CLOUD) {
    const players = getLocalPlayers();
    const found = players.find(p => String(p.id) === String(playerId));
    return { success: true, data: found || null, error: null };
  }
  const result = await request(
    'GET',
    `players?id=eq.${encodeURIComponent(playerId)}&select=id,nickname,best_distance,best_score,best_difficulty,total_games,city`
  );
  if (result.success && result.data && result.data.length > 0) {
    return { success: true, data: result.data[0], error: null };
  }
  if (result.success && (!result.data || result.data.length === 0)) {
    return { success: true, data: null, error: null };
  }
  return result;
}

/**
 * 批量根据 ID 查询玩家（用于好友榜）
 */
export async function getPlayersByIds(playerIds) {
  if (!playerIds || playerIds.length === 0) {
    return { success: true, data: [], error: null };
  }
  if (!IS_CLOUD) {
    const players = getLocalPlayers().filter(p =>
      playerIds.some(id => String(id) === String(p.id))
    );
    return { success: true, data: players, error: null };
  }
  // PostgREST 的 in 过滤器：id=in.(id1,id2,...)
  const idsParam = playerIds.map(id => encodeURIComponent(id)).join(',');
  const result = await request(
    'GET',
    `players?id=in.(${idsParam})&select=id,nickname,best_distance,best_score,best_difficulty,total_games,city`
  );
  return result;
}

/**
 * 更新玩家统计数据
 */
export async function updatePlayerStats(playerId, distance, score, difficulty) {
  if (!IS_CLOUD) {
    const players = getLocalPlayers();
    const idx = players.findIndex(p => String(p.id) === String(playerId));
    if (idx === -1) return { success: false, data: null, error: '玩家不存在' };
    const p = players[idx];
    p.total_games = (p.total_games || 0) + 1;
    p.best_distance = Math.max(p.best_distance || 0, distance);
    p.best_score = Math.max(p.best_score || 0, score);
    const order = ['easy', 'medium', 'hard'];
    if (order.indexOf(difficulty) > order.indexOf(p.best_difficulty || 'easy')) {
      p.best_difficulty = difficulty;
    }
    setLocalPlayers(players);
    return { success: true, data: [p], error: null };
  }
  const current = await request(
    'GET',
    `players?id=eq.${encodeURIComponent(playerId)}&select=*`
  );
  if (!current.success || !current.data || current.data.length === 0) {
    return { success: false, data: null, error: '玩家不存在' };
  }
  const player = current.data[0];
  const updates = {
    total_games: (player.total_games || 0) + 1,
    best_distance: Math.max(player.best_distance || 0, distance),
    best_score: Math.max(player.best_score || 0, score),
  };
  const difficultyOrder = ['easy', 'medium', 'hard'];
  const currentDiffIndex = difficultyOrder.indexOf(player.best_difficulty || 'easy');
  const newDiffIndex = difficultyOrder.indexOf(difficulty);
  if (newDiffIndex > currentDiffIndex) {
    updates.best_difficulty = difficulty;
  }
  return request('PATCH', `players?id=eq.${encodeURIComponent(playerId)}`, updates);
}

/**
 * 获取玩家统计数据（最佳里程、最佳得分）
 */
export async function getPlayerStats(playerId) {
  if (!IS_CLOUD) {
    const players = getLocalPlayers();
    const p = players.find(p => String(p.id) === String(playerId));
    if (!p) return { success: false, data: null, error: '玩家不存在' };
    return { success: true, data: { best_distance: p.best_distance || 0, best_score: p.best_score || 0 }, error: null };
  }
  const result = await request(
    'GET',
    `players?id=eq.${encodeURIComponent(playerId)}&select=best_distance,best_score`
  );
  if (result.success && result.data && result.data.length > 0) {
    return { success: true, data: result.data[0], error: null };
  }
  return { success: false, data: null, error: '玩家不存在' };
}

/**
 * 保存游戏记录
 */
export async function saveGameSession(playerId, data) {
  if (!IS_CLOUD) {
    const sessions = getLocalSessions();
    const session = {
      id: Date.now() + Math.floor(Math.random() * 10000),
      player_id: parseInt(playerId, 10),
      distance: data.distance || 0,
      score: data.score || 0,
      difficulty: data.difficulty || 'easy',
      duration: data.duration || 0,
      obstacles_dodged: data.obstacles_dodged || 0,
      items_collected: data.items_collected || 0,
      used_revive: data.used_revive || false,
      created_at: new Date().toISOString(),
    };
    sessions.push(session);
    setLocalSessions(sessions);
    return { success: true, data: [session], error: null };
  }
  const payload = {
    player_id: playerId,
    distance: data.distance || 0,
    score: data.score || 0,
    difficulty: data.difficulty || 'easy',
    duration: data.duration || 0,
    obstacles_dodged: data.obstacles_dodged || 0,
    items_collected: data.items_collected || 0,
    used_revive: data.used_revive || false,
    created_at: new Date().toISOString(),
  };
  return request('POST', 'game_sessions', payload);
}

/**
 * 获取排行榜（全国）
 */
export async function getLeaderboard(limit = 200) {
  if (!IS_CLOUD) {
    const players = getLocalPlayers();
    const sorted = players
      .sort((a, b) => (b.best_distance || 0) - (a.best_distance || 0))
      .slice(0, limit);
    return { success: true, data: sorted, error: null };
  }
  return request(
    'GET',
    `players?order=best_distance.desc.nullslast&limit=${limit}&select=id,nickname,best_distance,best_score,best_difficulty,total_games,city`
  );
}

/**
 * 获取城市排行榜
 */
export async function getCityLeaderboard(city, limit = 99) {
  if (!IS_CLOUD) {
    const players = getLocalPlayers().filter(p => p.city === city);
    const sorted = players
      .sort((a, b) => (b.best_distance || 0) - (a.best_distance || 0))
      .slice(0, limit);
    return { success: true, data: sorted, error: null };
  }
  return request(
    'GET',
    `players?city=eq.${encodeURIComponent(city)}&order=best_distance.desc.nullslast&limit=${limit}&select=id,nickname,best_distance,best_score,best_difficulty,total_games,city`
  );
}

/**
 * 创建邀请记录
 */
export async function createReferral(inviterId, inviteeId) {
  if (!IS_CLOUD) {
    const referrals = getLocalReferrals();
    const ref = {
      id: Date.now(),
      inviter_id: parseInt(inviterId, 10),
      invitee_id: parseInt(inviteeId, 10),
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    referrals.push(ref);
    setLocalReferrals(referrals);
    return { success: true, data: [ref], error: null };
  }
  const payload = {
    inviter_id: inviterId,
    invitee_id: inviteeId,
    status: 'pending',
    created_at: new Date().toISOString(),
  };
  return request('POST', 'referrals', payload);
}

/**
 * 完成邀请（原子化：使用数据库 rpc 替代 4 次 HTTP 请求）
 */
export async function completeReferral(inviterId, inviteeId) {
  if (!IS_CLOUD) {
    const referrals = getLocalReferrals();
    const ref = referrals.find(r =>
      String(r.inviter_id) === String(inviterId) &&
      String(r.invitee_id) === String(inviteeId)
    );
    if (ref && ref.status !== 'completed') {
      ref.status = 'completed';
      setLocalReferrals(referrals);
      const players = getLocalPlayers();
      const inviter = players.find(p => String(p.id) === String(inviterId));
      if (inviter) {
        inviter.total_invites = (inviter.total_invites || 0) + 1;
        setLocalPlayers(players);
      }
    }
    return { success: true, data: [ref], error: null };
  }

  // 使用数据库 rpc 函数，在同一事务中完成：
  //   1. 检查状态  2. 更新 referrals  3. 更新 players.total_invites
  // 替代之前的 4 次 HTTP 往返（GET+GET+PATCH+PATCH）
  try {
    await request('POST', 'rpc/complete_referral_atomic', {
      p_inviter_id: inviterId,
      p_invitee_id: inviteeId
    }, 'params=single-object');
    return { success: true, data: null, error: null };
  } catch (err) {
    // 如果 rpc 函数不存在，回退到旧逻辑
    console.warn('[completeReferral] RPC not available, falling back to multi-request:', err.message);
    return completeReferralFallback(inviterId, inviteeId);
  }
}

// 回退方案：仅当数据库 rpc 未部署时使用
async function completeReferralFallback(inviterId, inviteeId) {
  const checkResult = await request(
    'GET',
    `referrals?inviter_id=eq.${encodeURIComponent(inviterId)}&invitee_id=eq.${encodeURIComponent(inviteeId)}&select=status`
  );
  if (checkResult.success && checkResult.data && checkResult.data.length > 0) {
    if (checkResult.data[0].status === 'completed') {
      return { success: true, data: null, error: null };
    }
  }

  const result = await request(
    'PATCH',
    `referrals?inviter_id=eq.${encodeURIComponent(inviterId)}&invitee_id=eq.${encodeURIComponent(inviteeId)}`,
    { status: 'completed' }
  );
  if (result.success) {
    const playerResult = await request(
      'GET',
      `players?id=eq.${encodeURIComponent(inviterId)}&select=total_invites`
    );
    if (playerResult.success && playerResult.data && playerResult.data.length > 0) {
      const currentInvites = playerResult.data[0].total_invites || 0;
      await request(
        'PATCH',
        `players?id=eq.${encodeURIComponent(inviterId)}`,
        { total_invites: currentInvites + 1 }
      );
    }
  }
  return result;
}

/**
 * 获取邀请数量
 */
export async function getInviteCount(playerId) {
  if (!IS_CLOUD) {
    const referrals = getLocalReferrals().filter(r =>
      String(r.inviter_id) === String(playerId)
    );
    const total = referrals.length;
    const completed = referrals.filter(r => r.status === 'completed').length;
    return { success: true, data: { total, completed }, error: null };
  }
  const result = await request(
    'GET',
    `referrals?inviter_id=eq.${encodeURIComponent(playerId)}&select=status`
  );
  if (result.success && result.data) {
    const total = result.data.length;
    const completed = result.data.filter((r) => r.status === 'completed').length;
    return { success: true, data: { total, completed }, error: null };
  }
  return result;
}

/**
 * 获取邀请记录列表（包含被邀请者昵称）
 */
export async function getInviteRecords(playerId) {
  if (!IS_CLOUD) {
    const referrals = getLocalReferrals().filter(r =>
      String(r.inviter_id) === String(playerId)
    );
    // 尝试匹配被邀请者昵称
    const players = getLocalPlayers();
    return { success: true, data: referrals.map(r => {
      const invitee = players.find(p => String(p.id) === String(r.invitee_id));
      return {
        ...r,
        nickname: invitee?.nickname || '好友',
      };
    }), error: null };
  }
  // 查询邀请记录，join 被邀请者信息（使用显式外键列名避免歧义）
  const result = await request(
    'GET',
    `referrals?inviter_id=eq.${encodeURIComponent(playerId)}&select=id,invitee_id,status,created_at,players!invitee_id(nickname)`
  );
  if (result.success && result.data) {
    const records = result.data.map(r => ({
      id: r.id,
      invitee_id: r.invitee_id,
      status: r.status,
      created_at: r.created_at,
      nickname: r.players?.nickname || '好友',
    }));
    return { success: true, data: records, error: null };
  }
  return result;
}

/**
 * 获取"邀请我的"记录列表（invitee_id = playerId）
 * 用于好友榜展示邀请我的人
 */
export async function getInviterRecords(playerId) {
  if (!IS_CLOUD) {
    const referrals = getLocalReferrals().filter(r =>
      String(r.invitee_id) === String(playerId)
    );
    const players = getLocalPlayers();
    return { success: true, data: referrals.map(r => {
      const inviter = players.find(p => String(p.id) === String(r.inviter_id));
      return {
        ...r,
        nickname: inviter?.nickname || '好友',
      };
    }), error: null };
  }
  const result = await request(
    'GET',
    `referrals?invitee_id=eq.${encodeURIComponent(playerId)}&select=id,inviter_id,status,created_at,players!inviter_id(nickname)`
  );
  if (result.success && result.data) {
    const records = result.data.map(r => ({
      id: r.id,
      inviter_id: r.inviter_id,
      status: r.status,
      created_at: r.created_at,
      nickname: r.players?.nickname || '好友',
    }));
    return { success: true, data: records, error: null };
  }
  return result;
}

/**
 * 提交试驾意向
 */
export async function submitTestDriveLead(playerId, data) {
  if (!IS_CLOUD) {
    const leads = getLocalLeads();
    const lead = {
      id: Date.now(),
      player_id: parseInt(playerId, 10),
      name: data.name,
      phone: data.phone,
      verification_code: data.verification_code || null,
      city: data.city,
      preferred_model: data.model,
      time_slot: data.time_slot,
      reward_tier: data.reward_tier || null,
      status: 'new',
      created_at: new Date().toISOString(),
    };
    leads.push(lead);
    setLocalLeads(leads);
    return { success: true, data: [lead], error: null };
  }
  const payload = {
    player_id: playerId,
    name: data.name,
    phone: data.phone,
    verification_code: data.verification_code || null,
    city: data.city,
    preferred_model: data.model,
    time_slot: data.time_slot,
    reward_tier: data.reward_tier || null,
    status: 'new',
    created_at: new Date().toISOString(),
  };
  return request('POST', 'test_drive_leads', payload);
}

/**
 * 追踪事件
 */
export async function trackEvent(data) {
  if (!IS_CLOUD) {
    const events = getLocalEvents();
    const evt = {
      id: Date.now(),
      player_id: data.player_id || null,
      session_id: data.session_id || null,
      event_name: data.event_name,
      event_data: data.event_data || {},
      source_channel: data.source_channel || null,
      created_at: new Date().toISOString(),
    };
    events.push(evt);
    setLocalEvents(events);
    return { success: true, data: [evt], error: null };
  }
  const payload = {
    player_id: data.player_id || null,
    event_name: data.event_name,
    event_data: data.event_data || {},
    session_id: data.session_id || null,
    source_channel: data.source_channel || null,
    created_at: new Date().toISOString(),
  };
  try {
    const result = await request('POST', 'tracking_events', payload, 'resolution=merge-duplicates');
    return result;
  } catch {
    return { success: false, data: null, error: 'trackEvent failed' };
  }
}

/**
 * 获取当前运行模式
 */
export function isCloudMode() {
  return IS_CLOUD;
}
