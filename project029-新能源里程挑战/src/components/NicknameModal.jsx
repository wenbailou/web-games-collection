import { useState, useCallback, useRef, useEffect } from 'react';
import { getPlayerByNickname, createPlayer } from '../services/supabase';

const NICKNAME_REGEX = /^[\u4e00-\u9fa5a-zA-Z0-9]{1,8}$/;

/**
 * 昵称注册弹窗
 * 1-8 位中文字符/字母/数字，设备绑定，品牌风格
 */
const CITIES = [
  { value: '', label: '不显示' },
  { value: '北京', label: '北京' },
  { value: '上海', label: '上海' },
  { value: '广州', label: '广州' },
  { value: '深圳', label: '深圳' },
  { value: '杭州', label: '杭州' },
  { value: '成都', label: '成都' },
  { value: '武汉', label: '武汉' },
  { value: '南京', label: '南京' },
  { value: '重庆', label: '重庆' },
  { value: '西安', label: '西安' },
  { value: '苏州', label: '苏州' },
  { value: '天津', label: '天津' },
  { value: '长沙', label: '长沙' },
  { value: '郑州', label: '郑州' },
  { value: '东莞', label: '东莞' },
  { value: '青岛', label: '青岛' },
  { value: '合肥', label: '合肥' },
  { value: '佛山', label: '佛山' },
  { value: '宁波', label: '宁波' },
  { value: '昆明', label: '昆明' },
  { value: '沈阳', label: '沈阳' },
  { value: '厦门', label: '厦门' },
  { value: '济南', label: '济南' },
  { value: '福州', label: '福州' },
  { value: '温州', label: '温州' },
  { value: '大连', label: '大连' },
  { value: '其他', label: '其他城市' },
];

export default function NicknameModal({ onConfirm, deviceId, inviterId }) {
  const [nickname, setNickname] = useState('');
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    // 自动聚焦输入框
    if (inputRef.current) {
      setTimeout(() => inputRef.current.focus(), 300);
    }
  }, []);

  /**
   * 输入校验：只允许中文、字母、数字，长度 1-8
   */
  const handleInputChange = useCallback((e) => {
    const value = e.target.value;
    // 只保留合法字符
    const filtered = value.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '');
    if (filtered.length <= 8) {
      setNickname(filtered);
      setError('');
    }
  }, []);

  /**
   * 提交昵称
   */
  const handleSubmit = useCallback(async () => {
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError('请输入昵称');
      return;
    }

    if (!NICKNAME_REGEX.test(trimmed)) {
      setError('昵称仅支持1-8位中文、字母或数字');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 检查昵称是否已存在
      setChecking(true);
      const checkResult = await getPlayerByNickname(trimmed);

      if (!checkResult.success) {
        // 网络错误，重试机制
        setError('网络连接失败，请稍后重试');
        setLoading(false);
        setChecking(false);
        return;
      }

      if (checkResult.data) {
        setError('该昵称已被使用，请换一个');
        setLoading(false);
        setChecking(false);
        return;
      }

      setChecking(false);

      // 创建玩家
      const result = await createPlayer(trimmed, deviceId, inviterId, city || null);

      if (!result.success) {
        // 重试逻辑
        let retryResult = null;
        for (let i = 0; i < 2; i++) {
          await new Promise((r) => setTimeout(r, 1000));
          retryResult = await createPlayer(trimmed, deviceId, inviterId, city || null);
          if (retryResult.success) break;
        }

        const finalResult = retryResult?.success ? retryResult : result;

        if (!finalResult.success) {
          setError('注册失败，请检查网络后重试');
          setLoading(false);
          return;
        }

        // 保存到 localStorage
        try {
          localStorage.setItem(
            'player_info',
            JSON.stringify({
              id: finalResult.data[0].id,
              nickname: trimmed,
              deviceId: deviceId,
              city: city || null,
              inviter_id: inviterId || null,
            })
          );
        } catch {
          // ignore
        }

        setLoading(false);
        onConfirm(finalResult.data[0].id, trimmed, city, inviterId);
        return;
      }

      // 保存到 localStorage
      try {
        localStorage.setItem(
          'player_info',
          JSON.stringify({
            id: result.data[0].id,
            nickname: trimmed,
            deviceId: deviceId,
            city: city || null,
            inviter_id: inviterId || null,
          })
        );
      } catch {
        // ignore
      }

      setLoading(false);
      onConfirm(result.data[0].id, trimmed, city, inviterId);
    } catch (err) {
      setError('操作异常，请稍后重试');
      setLoading(false);
      setChecking(false);
    }
  }, [nickname, deviceId, inviterId, onConfirm, city]);

  /**
   * 键盘支持
   */
  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter' && !loading) {
        handleSubmit();
      }
    },
    [handleSubmit, loading]
  );

  return (
    <div className="modal-overlay">
      <div className="modal-card" style={{ maxWidth: 400 }}>
        {/* 关闭按钮 */}
        <button className="close-btn" onClick={() => alert('请先设置昵称开始游戏')} aria-label="关闭">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        {/* 标题区域 */}
        <div className="text-center mb-16">
          <div className="mb-12">
            <svg
              width="64"
              height="64"
              viewBox="0 0 64 64"
              fill="none"
              style={{ margin: '0 auto' }}
            >
              <circle cx="32" cy="32" r="30" stroke="#CEA472" strokeWidth="2" fill="none" />
              <path
                d="M32 20v16l10 6"
                stroke="#CEA472"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="32" cy="32" r="4" fill="#CEA472" />
            </svg>
          </div>
          <h1 className="title" style={{ marginBottom: 8 }}>
            新能源里程挑战
          </h1>
          <p className="text-secondary">设置你的昵称，开始绿色出行之旅</p>
        </div>

        {/* 输入框 */}
        <div className="flex-col gap-8 mb-16">
          <input
            ref={inputRef}
            className="input-field"
            type="text"
            placeholder="输入昵称（1-8位中文/字母/数字）"
            value={nickname}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            maxLength={8}
            disabled={loading}
            autoComplete="off"
            autoFocus
          />
          <p className="text-small" style={{ paddingLeft: 4 }}>
            {nickname.length}/8 字符
          </p>
        </div>

        {/* 城市选择（用于城市排行榜） */}
        <div className="flex-col gap-8 mb-16">
          <label className="text-small" style={{ color: '#888', paddingLeft: 4 }}>
            选择城市（可选，用于城市排行榜）
          </label>
          <select
            className="input-field"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            disabled={loading}
            style={{ appearance: 'auto', cursor: 'pointer' }}
          >
            {CITIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {/* 错误提示 */}
        {error && <div className="error-message">{error}</div>}

        {/* 提交按钮 */}
        <button
          className="btn btn-primary w-full"
          onClick={handleSubmit}
          disabled={loading || !nickname.trim()}
        >
          {loading ? (
            <span className="flex-center gap-8">
              <span className="loading-spinner" />
              {checking ? '检查昵称...' : '注册中...'}
            </span>
          ) : (
            '开始挑战'
          )}
        </button>

        {/* 底部提示 */}
        <p className="text-small text-center mt-16" style={{ color: '#666' }}>
          点击上方按钮即表示同意服务条款和隐私政策
        </p>
      </div>
    </div>
  );
}