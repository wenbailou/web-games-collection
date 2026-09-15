import { useState, useEffect, useCallback } from 'react';
import { getInviteCount, getInviteRecords } from '../services/supabase';
import { analytics } from '../services/analytics';
import { Share2, Copy, Users, Gift, Trophy, Zap, Award } from 'lucide-react';

/**
 * 邀请好友弹窗
 * 生成邀请链接/海报，展示邀请记录和进度奖励
 */
const INVITE_REWARDS = [
  { count: 1, label: '额外游玩机会 + 500km', icon: Zap, color: '#CEA472' },
  { count: 3, label: '解锁专属称号 "绿色先锋"', icon: Award, color: '#00726D' },
  { count: 5, label: '获得抽奖机会', icon: Gift, color: '#CEA472' },
  { count: 10, label: '进入终极大奖池', icon: Trophy, color: '#FFD700' },
];

const CLAIMED_INVITES_KEY = 'claimed_invite_count';
const PLAYS_KEY = 'game_plays_left';
const MAX_PLAYS = 10;
const INVITE_PLAY_BONUS = 1;

function getClaimedInvites() {
  try {
    const raw = localStorage.getItem(CLAIMED_INVITES_KEY);
    return raw ? parseInt(raw, 10) : 0;
  } catch {
    return 0;
  }
}

function setClaimedInvites(n) {
  localStorage.setItem(CLAIMED_INVITES_KEY, String(n));
}

function getPlaysLeft() {
  try {
    const raw = localStorage.getItem(PLAYS_KEY);
    return raw ? parseInt(raw, 10) : 3;
  } catch {
    return 3;
  }
}

function setPlaysLeft(n) {
  localStorage.setItem(PLAYS_KEY, String(Math.max(0, Math.min(MAX_PLAYS, n))));
}

export default function InviteModal({ onClose, playerId, playerNickname, onBonusClaimed }) {
  const [inviteRecords, setInviteRecords] = useState([]);
  const [inviteStats, setInviteStats] = useState({ total: 0, completed: 0 });
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const [bonusAdded, setBonusAdded] = useState(0);

  useEffect(() => {
    // 生成邀请链接
    // 优先使用环境变量配置的部署地址，否则使用当前页面地址
    const configuredUrl = import.meta.env.VITE_APP_URL;
    const baseUrl = configuredUrl || (window.location.origin + window.location.pathname);
    const link = `${baseUrl}?inviter=${playerId}`;
    setShareLink(link);

    // 加载邀请数据
    loadInviteData();
  }, [playerId]);

  // 判断是否正在使用本地开发地址（链接只能本机访问）
  const isLocalLink = shareLink.includes('localhost') || shareLink.includes('127.0.0.1');

  /**
   * 加载邀请数据 + 检查并发放邀请奖励
   */
  const loadInviteData = useCallback(async () => {
    setLoading(true);
    try {
      // 并行加载邀请统计和邀请记录
      const [statsResult, recordsResult] = await Promise.all([
        getInviteCount(playerId),
        getInviteRecords(playerId),
      ]);

      if (statsResult.success) {
        const { total = 0, completed = 0 } = statsResult.data;
        setInviteStats(statsResult.data);

        // 检查是否有新的邀请奖励可领取
        const localClaimed = getClaimedInvites();
        if (completed > localClaimed) {
          const newClaims = completed - localClaimed;
          const currentPlays = getPlaysLeft();
          const newPlays = Math.min(MAX_PLAYS, currentPlays + newClaims * INVITE_PLAY_BONUS);
          const actualAdded = newPlays - currentPlays;
          setPlaysLeft(newPlays);
          setClaimedInvites(completed);
          setBonusAdded(actualAdded);
          if (onBonusClaimed) {
            onBonusClaimed();
          }
          // 3 秒后隐藏提示
          if (actualAdded > 0) {
            setTimeout(() => setBonusAdded(0), 3000);
          }
        }
      }

      if (recordsResult.success && recordsResult.data) {
        setInviteRecords(recordsResult.data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [playerId, onBonusClaimed]);

  /**
   * 复制邀请链接到剪贴板
   */
  const handleCopyLink = useCallback(async () => {
    // 埋点：邀请分享
    analytics.track('invite_share', { method: 'copy_link' });

    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 降级方案
      const textArea = document.createElement('textarea');
      textArea.value = shareLink;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [shareLink]);

  /**
   * 分享功能
   */
  const handleShare = useCallback(async () => {
    // 埋点：邀请分享
    analytics.track('invite_share', { method: 'native_share' });

    const shareData = {
      title: '新能源里程挑战',
      text: `我正在参加新能源里程挑战！当前行驶 ${inviteStats.completed * 500} km，快来和我一起挑战吧！`,
      url: shareLink,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await handleCopyLink();
      }
    } catch {
      // 用户取消分享
    }
  }, [shareLink, inviteStats, handleCopyLink]);

  /**
   * 获取当前进度对应的奖励
   */
  const getCurrentRewardIndex = () => {
    let idx = -1;
    for (let i = INVITE_REWARDS.length - 1; i >= 0; i--) {
      if (inviteStats.completed >= INVITE_REWARDS[i].count) {
        idx = i;
        break;
      }
    }
    return idx;
  };

  const currentRewardIndex = getCurrentRewardIndex();

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <button className="close-btn" onClick={onClose} aria-label="关闭">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        <h2 className="title">邀请好友</h2>

        {/* 邀请统计 */}
        <div className="text-center mb-16">
          <p className="text-secondary">
            已邀请 <span className="text-accent" style={{ fontSize: 24, fontWeight: 700 }}>{inviteStats.total}</span> 人
            · 完成 <span className="text-accent" style={{ fontSize: 24, fontWeight: 700 }}>{inviteStats.completed}</span> 人
          </p>
          {/* 邀请奖励到账提示 */}
          {bonusAdded > 0 && (
            <p style={{
              marginTop: 8,
              fontSize: 14,
              color: '#00726D',
              fontWeight: 600,
              animation: 'pulse 1s ease-in-out infinite',
            }}>
              🎉 邀请成功！已获得 +{bonusAdded} 次游戏机会
            </p>
          )}
        </div>

        {/* 分享区域 */}
        <div className="flex-col gap-12 mb-16" style={{ padding: '16px', border: '1px solid rgba(206,164,114,0.3)', borderRadius: 8 }}>
          <p className="text-secondary text-center">分享邀请链接给好友</p>

          {/* 本地开发提示 */}
          {isLocalLink && (
            <p className="text-small" style={{ color: '#e8a84c', textAlign: 'center', padding: '4px 8px', background: 'rgba(232,168,76,0.1)', borderRadius: 4 }}>
              当前为本地开发地址，好友无法直接访问。部署到线上后会自动使用正确链接。
            </p>
          )}

          {/* 邀请链接 */}
          <div className="flex-center gap-8" style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 8, padding: '8px 12px' }}>
            <span className="text-small" style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#999' }}>
              {shareLink}
            </span>
            <button className="btn btn-ghost btn-small" onClick={handleCopyLink} style={{ minWidth: 'auto', padding: '6px 12px' }}>
              {copied ? '已复制' : <Copy size={16} />}
            </button>
          </div>

          {/* 分享按钮 */}
          <button className="btn btn-primary w-full" onClick={handleShare}>
            <Share2 size={18} />
            {navigator.share ? '分享给好友' : '复制链接'}
          </button>
        </div>

        {/* 邀请进度奖励 */}
        <div className="mb-16">
          <h3 className="subtitle" style={{ fontSize: 16 }}>
            <Gift size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            邀请进度奖励
          </h3>
          <div className="flex-col gap-8">
            {INVITE_REWARDS.map((reward, idx) => {
              const RewardIcon = reward.icon;
              const isUnlocked = inviteStats.completed >= reward.count;
              const isNext = !isUnlocked && (idx === 0 || inviteStats.completed >= INVITE_REWARDS[idx - 1].count);

              return (
                <div
                  key={reward.count}
                  className={`reward-card ${isUnlocked ? 'unlocked' : 'locked'}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 16px',
                    borderColor: isNext ? reward.color : undefined,
                    opacity: isUnlocked ? 1 : isNext ? 0.85 : 0.5,
                  }}
                >
                  <RewardIcon size={24} color={isUnlocked ? reward.color : '#666'} />
                  <div style={{ flex: 1 }}>
                    <div className="flex-between">
                      <span style={{ fontSize: 14, fontWeight: 600, color: isUnlocked ? reward.color : '#999' }}>
                        {reward.count} 人
                      </span>
                      {isUnlocked && (
                        <span className="text-small" style={{ color: '#00726D' }}>已解锁</span>
                      )}
                      {isNext && (
                        <span className="text-small" style={{ color: '#CEA472' }}>进行中</span>
                      )}
                    </div>
                    <p className="text-small" style={{ color: '#999', marginTop: 2 }}>
                      {reward.label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 邀请记录列表 */}
        <div>
          <h3 className="subtitle" style={{ fontSize: 16 }}>
            <Users size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            邀请记录
          </h3>
          {loading ? (
            <div className="loading-overlay">
              <span className="loading-spinner" />
              <span>加载中...</span>
            </div>
          ) : inviteRecords.length === 0 ? (
            <p className="text-secondary text-center mt-12">暂无邀请记录</p>
          ) : (
            <div style={{ maxHeight: 200, overflowY: 'auto' }}>
              {inviteRecords.map((record, idx) => (
                <div key={idx} className="invite-record">
                  <span className="text-secondary">{record.nickname || '好友'}</span>
                  <span
                    className="text-small"
                    style={{
                      color: record.status === 'completed' ? '#00726D' : '#CEA472',
                    }}
                  >
                    {record.status === 'completed' ? '已完成' : '待完成'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}