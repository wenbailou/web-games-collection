import { useState, useEffect, useCallback } from 'react';
import { getLeaderboard, getCityLeaderboard, getInviteRecords, getInviterRecords, getPlayersByIds, getPlayerById } from '../services/supabase';
import { Trophy, Medal, Star, Users, MapPin, Globe } from 'lucide-react';

/**
 * 排行榜弹窗
 * 3 个 Tab：好友 / 城市 / 全国
 * 前三名金银铜牌，可滚动列表，品牌风格
 */
const TABS = [
  { key: 'friend', label: '好友', icon: Users },
  { key: 'city', label: '同城', icon: MapPin },
  { key: 'national', label: '全国', icon: Globe },
];

const MEDAL_MAP = {
  0: { icon: Trophy, className: 'medal-gold', label: '金牌' },
  1: { icon: Medal, className: 'medal-silver', label: '银牌' },
  2: { icon: Star, className: 'medal-bronze', label: '铜牌' },
};

export default function LeaderboardModal({ onClose, playerId, playerCity }) {
  const [activeTab, setActiveTab] = useState('national');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState(playerCity || '');
  const [cityInput, setCityInput] = useState(playerCity || '');
  const [friendList, setFriendList] = useState([]);
  const [error, setError] = useState('');

  /**
   * 加载数据
   */
  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      let result;

      switch (activeTab) {
        case 'national': {
          // 全国榜：取前 200 名 + 确保自己一定在列表里
          const allResult = await getLeaderboard(200);
          const topList = allResult.success && allResult.data ? allResult.data : [];

          // 检查自己是否在 top 200 中
          const selfInTop = topList.some(p => String(p.id) === String(playerId));
          if (!selfInTop && playerId) {
            // 自己没进前 200，单独查自己并追加到末尾
            const selfResult = await getPlayerById(playerId);
            if (selfResult.success && selfResult.data) {
              topList.push(selfResult.data);
            }
          }
          result = { success: true, data: topList, error: null };
          break;
        }
        case 'city': {
          if (!city) {
            setData([]);
            setLoading(false);
            return;
          }
          // 城市榜：取同城市前 99 + 确保自己在列
          const cityResult = await getCityLeaderboard(city, 99);
          const cityList = cityResult.success && cityResult.data ? cityResult.data : [];

          const selfInCity = cityList.some(p => String(p.id) === String(playerId));
          if (!selfInCity && playerId) {
            const selfResult = await getPlayerById(playerId);
            if (selfResult.success && selfResult.data && selfResult.data.city === city) {
              cityList.push(selfResult.data);
            }
          }
          result = { success: true, data: cityList, error: null };
          break;
        }
        case 'friend': {
          // 好友榜：自己 + 我邀请过的好友 + 邀请我的好友（双向关系）
          const friendIds = new Set();
          friendIds.add(String(playerId));

          // 1. 我邀请过的人
          const outResult = await getInviteRecords(playerId);
          if (outResult.success && outResult.data) {
            outResult.data.forEach(r => friendIds.add(String(r.invitee_id)));
          }

          // 2. 邀请我的人
          const inResult = await getInviterRecords(playerId);
          if (inResult.success && inResult.data) {
            inResult.data.forEach(r => friendIds.add(String(r.inviter_id)));
          }

          // 批量查询所有好友 + 自己的完整数据
          const idsArray = Array.from(friendIds);
          const playersResult = await getPlayersByIds(idsArray);

          let friendData = [];
          if (playersResult.success && playersResult.data) {
            // 按 best_distance 降序
            friendData = [...playersResult.data].sort(
              (a, b) => (b.best_distance || 0) - (a.best_distance || 0)
            );
          }
          result = { success: true, data: friendData, error: null };
          setFriendList(friendData);
          break;
        }
        default:
          result = { success: true, data: [], error: null };
      }

      if (result.success) {
        setData(result.data || []);
      } else {
        setError(result.error || '加载失败');
      }
    } catch (err) {
      setError('加载排行榜失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, [activeTab, city, playerId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /**
   * 城市搜索
   */
  const handleCitySearch = useCallback(() => {
    const trimmed = cityInput.trim();
    if (trimmed) {
      setCity(trimmed);
    }
  }, [cityInput]);

  const handleCityKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter') {
        handleCitySearch();
      }
    },
    [handleCitySearch]
  );

  /**
   * 获取排名信息
   */
  const getRankDisplay = (index) => {
    if (index < 3) {
      const medal = MEDAL_MAP[index];
      const MedalIcon = medal.icon;
      return (
        <MedalIcon
          size={22}
          className={medal.className}
          aria-label={medal.label}
        />
      );
    }
    return <span style={{ color: '#666', fontSize: 14, width: 22, textAlign: 'center' }}>{index + 1}</span>;
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <button className="close-btn" onClick={onClose} aria-label="关闭">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        <h2 className="title">排行榜</h2>

        {/* Tab 栏 */}
        <div className="tab-bar">
          {TABS.map((tab) => {
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.key}
                className={`tab-item ${activeTab === tab.key ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
              >
                <TabIcon size={16} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 城市输入 */}
        {activeTab === 'city' && (
          <div className="flex-center gap-8 mb-12">
            <input
              className="input-field"
              type="text"
              placeholder="输入城市名称，如：北京"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              onKeyDown={handleCityKeyDown}
              maxLength={20}
              style={{ flex: 1 }}
            />
            <button
              className="btn btn-primary btn-small"
              onClick={handleCitySearch}
              disabled={!cityInput.trim()}
            >
              搜索
            </button>
          </div>
        )}

        {/* 好友提示 */}
        {activeTab === 'friend' && friendList.length === 0 && !loading && (
          <div className="text-center mt-16 mb-16">
            <p className="text-secondary">暂无好友数据，快去邀请朋友一起挑战吧！</p>
          </div>
        )}

        {/* 加载状态 */}
        {loading && (
          <div className="loading-overlay">
            <span className="loading-spinner" />
            <span>加载中...</span>
          </div>
        )}

        {/* 错误提示 */}
        {error && <div className="error-message">{error}</div>}

        {/* 排行榜列表 */}
        {!loading && !error && data.length > 0 && (
          <div
            className="flex-col"
            style={{
              maxHeight: 400,
              overflowY: 'auto',
              scrollbarWidth: 'thin',
            }}
          >
            {/* 表头 */}
            <div
              className="flex-between text-small mb-8"
              style={{ padding: '0 4px', color: '#666' }}
            >
              <span style={{ width: 30 }}>#</span>
              <span style={{ flex: 1 }}>昵称</span>
              <span style={{ width: 80, textAlign: 'right' }}>里程</span>
              <span style={{ width: 60, textAlign: 'right' }}>得分</span>
            </div>

            {/* 列表项 */}
            {data.map((player, index) => (
              <div
                key={player.id}
                className={`flex-between ${player.id === playerId ? 'text-accent' : ''}`}
                style={{
                  padding: '10px 4px',
                  borderBottom: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: 4,
                }}
              >
                <div style={{ width: 30, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {getRankDisplay(index)}
                </div>
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 15, fontWeight: player.id === playerId ? 700 : 400 }}>
                    {player.nickname}
                  </span>
                  {player.id === playerId && (
                    <span className="text-small" style={{ color: '#CEA472', fontSize: 11 }}>
                      我
                    </span>
                  )}
                  {player.city && (
                    <span className="text-small" style={{ color: '#666', fontSize: 11 }}>
                      {player.city}
                    </span>
                  )}
                </div>
                <div style={{ width: 80, textAlign: 'right', fontSize: 15, fontWeight: 600, color: '#CEA472' }}>
                  {player.best_distance?.toLocaleString() || 0}
                </div>
                <div style={{ width: 60, textAlign: 'right', fontSize: 14, color: '#999' }}>
                  {player.best_score || 0}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 空状态 */}
        {!loading && !error && data.length === 0 && activeTab !== 'friend' && (
          <div className="text-center mt-16">
            <p className="text-secondary">
              {activeTab === 'city' ? '暂无该城市数据' : '暂无排行榜数据'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}