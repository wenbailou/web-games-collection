/**
 * 事件追踪服务
 * 维护本地队列，每 5 秒或页面卸载时通过 sendBeacon 刷新
 * 使用 localStorage 作为备份存储
 */

const STORAGE_KEY = 'game_analytics_queue';
const FLUSH_INTERVAL = 5000;
const DEDUP_WINDOW = 1000; // 1 秒内重复事件去重

// 预定义事件列表
const EVENTS = [
  'activity_view',
  'game_start',
  'game_end',
  'invite_share',
  'invite_register',
  'invite_complete',
  'reward_unlock',
  'test_drive_apply',
  'test_drive_confirm',
];

export class Analytics {
  constructor() {
    this.queue = [];
    this.playerId = null;
    this.sessionId = null;
    this.flushTimer = null;
    this._dedupMap = new Map();
    this._initialized = false;
    this._flushLock = false;
  }

  /**
   * 初始化 Analytics 实例
   * @param {string} playerId
   * @param {string} sessionId
   */
  init(playerId, sessionId) {
    this.playerId = playerId;
    this.sessionId = sessionId;
    this._initialized = true;

    // 从 localStorage 恢复未发送的队列
    this._loadFromStorage();

    // 启动定时刷新
    this._startFlushTimer();

    // 页面卸载时刷新
    window.addEventListener('beforeunload', () => this.flush(true));
  }

  /**
   * 追踪事件
   * @param {string} eventName - 事件名称
   * @param {object} eventData - 事件数据
   */
  track(eventName, eventData = {}) {
    if (!this._initialized) {
      console.warn('[Analytics] 未初始化，请先调用 init()');
      return;
    }

    if (!EVENTS.includes(eventName)) {
      console.warn(`[Analytics] 未知事件类型: ${eventName}`);
      return;
    }

    // 去重：同一 session 内相同事件 1 秒内只记录一次
    const dedupKey = `${this.sessionId}:${eventName}`;
    const now = Date.now();
    const lastTime = this._dedupMap.get(dedupKey);
    if (lastTime && now - lastTime < DEDUP_WINDOW) {
      return; // 重复事件，忽略
    }
    this._dedupMap.set(dedupKey, now);

    // 从 event_data 中提取 source_channel 到顶层（如果存在）
    const sourceChannel = eventData.source_channel || null;
    // 提取后从 event_data 中删除，避免重复存储
    const cleanedEventData = { ...eventData };
    delete cleanedEventData.source_channel;

    const event = {
      event_name: eventName,
      event_data: cleanedEventData,
      source_channel: sourceChannel,
      player_id: this.playerId,
      session_id: this.sessionId,
      timestamp: new Date().toISOString(),
      ts: now,
    };

    this.queue.push(event);
    this._saveToStorage();

    // 队列过长时提前刷新
    if (this.queue.length >= 20) {
      this.flush();
    }
  }

  /**
   * 刷新队列 - 发送所有事件
   * @param {boolean} isBeacon - 是否使用 sendBeacon（页面卸载时）
   */
  async flush(isBeacon = false) {
    if (this._flushLock || this.queue.length === 0) return;

    // 未配置 Supabase 环境变量时，仅保留本地存储，不发送网络请求
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) {
      // 本地模式：事件已保存到 localStorage，直接清空内存队列
      this.queue = [];
      this._saveToStorage();
      return;
    }

    this._flushLock = true;
    const events = [...this.queue];
    this.queue = [];
    this._saveToStorage();

    // Supabase REST API 批量插入：直接发送数组
    const payload = JSON.stringify(events);

    try {
      if (isBeacon) {
        // 页面卸载时使用 sendBeacon，更可靠
        const blob = new Blob([payload], { type: 'application/json' });
        const sent = navigator.sendBeacon(
          `${supabaseUrl}/rest/v1/tracking_events`,
          blob
        );
        if (!sent) {
          // sendBeacon 失败，重新入队
          this.queue.unshift(...events);
          this._saveToStorage();
        }
      } else {
        // 正常发送使用 fetch
        const response = await fetch(
          `${supabaseUrl}/rest/v1/tracking_events`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': supabaseKey,
              'Authorization': `Bearer ${supabaseKey}`,
              'Prefer': 'resolution=merge-duplicates',
            },
            body: payload,
          }
        );

        if (!response.ok) {
          // 发送失败，重新入队
          this.queue.unshift(...events);
          this._saveToStorage();
          console.warn('[Analytics] 刷新失败，事件已重新入队');
        }
      }
    } catch (err) {
      // 网络错误，重新入队
      this.queue.unshift(...events);
      this._saveToStorage();
      console.warn('[Analytics] 刷新异常:', err.message);
    } finally {
      this._flushLock = false;
    }
  }

  /**
   * 从 localStorage 加载队列
   */
  _loadFromStorage() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          this.queue = parsed;
        }
      }
    } catch {
      // ignore
    }
  }

  /**
   * 将队列保存到 localStorage
   */
  _saveToStorage() {
    try {
      if (this.queue.length > 0) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.queue));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // localStorage 可能满
    }
  }

  /**
   * 启动定时刷新
   */
  _startFlushTimer() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }
    this.flushTimer = setInterval(() => this.flush(), FLUSH_INTERVAL);
  }

  /**
   * 销毁实例
   */
  destroy() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    this.flush(true);
    this._initialized = false;
  }
}

// 导出单例
export const analytics = new Analytics();
