import { useState } from 'react';
import { Lock, Unlock, Gift, Car, Headphones, Award, Star } from 'lucide-react';

/**
 * 里程奖励中心
 * 展示基于里程的奖励等级，进度条，解锁/领取状态
 */
const REWARD_TIERS = [
  {
    distance: 500,
    label: '试驾 8 折优惠券',
    description: '到店试驾享受 8 折优惠',
    icon: Car,
    color: '#CEA472',
  },
  {
    distance: 1000,
    label: '1 对 1 专属顾问',
    description: '资深顾问全程陪同选车',
    icon: Headphones,
    color: '#00726D',
  },
  {
    distance: 2000,
    label: '优先试驾 + 上门取送',
    description: '专人上门取送，优先安排试驾',
    icon: Star,
    color: '#CEA472',
  },
  {
    distance: 5000,
    label: '限量版优先预订权',
    description: '新品限量版车型优先预订资格',
    icon: Award,
    color: '#FFD700',
  },
];

export default function RewardCenter({ onClose, playerDistance = 0, playerId }) {
  const [claimedRewards, setClaimedRewards] = useState(() => {
    try {
      const raw = localStorage.getItem('claimed_rewards');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  /**
   * 计算当前里程所在的里程碑
   */
  const getCurrentMilestone = () => {
    let milestone = 0;
    for (const tier of REWARD_TIERS) {
      if (playerDistance >= tier.distance) {
        milestone = tier.distance;
      } else {
        break;
      }
    }
    return milestone;
  };

  /**
   * 获取下一个里程碑
   */
  const getNextMilestone = () => {
    for (const tier of REWARD_TIERS) {
      if (playerDistance < tier.distance) {
        return tier.distance;
      }
    }
    return REWARD_TIERS[REWARD_TIERS.length - 1].distance;
  };

  /**
   * 计算进度百分比
   */
  const getProgressPercent = () => {
    const current = getCurrentMilestone();
    const next = getNextMilestone();

    if (playerDistance >= REWARD_TIERS[REWARD_TIERS.length - 1].distance) {
      return 100;
    }

    // 找到当前所在的区间
    let prevThreshold = 0;
    for (const tier of REWARD_TIERS) {
      if (playerDistance >= tier.distance) {
        prevThreshold = tier.distance;
      } else {
        const range = tier.distance - prevThreshold;
        const progress = playerDistance - prevThreshold;
        return Math.min(100, Math.round((progress / range) * 100));
      }
    }
    return 0;
  };

  /**
   * 领取奖励
   */
  const handleClaim = (distance) => {
    const newClaimed = [...claimedRewards, distance];
    setClaimedRewards(newClaimed);
    try {
      localStorage.setItem('claimed_rewards', JSON.stringify(newClaimed));
    } catch {
      // ignore
    }
  };

  const progressPercent = getProgressPercent();
  const currentMilestone = getCurrentMilestone();

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <button className="close-btn" onClick={onClose} aria-label="关闭">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        <h2 className="title">
          <Gift size={22} style={{ marginRight: 8, verticalAlign: 'middle' }} />
          奖励中心
        </h2>

        {/* 里程统计 */}
        <div className="text-center mb-16">
          <p className="text-secondary" style={{ fontSize: 14 }}>当前累计里程</p>
          <p className="text-accent" style={{ fontSize: 36, fontWeight: 700, lineHeight: 1.2 }}>
            {playerDistance.toLocaleString()}
            <span style={{ fontSize: 16, fontWeight: 400, color: '#999' }}> km</span>
          </p>
        </div>

        {/* 进度条 */}
        <div className="mb-16">
          <div className="progress-bar mb-8">
            <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
          </div>
          <div className="flex-between text-small">
            <span style={{ color: '#999' }}>0 km</span>
            <span style={{ color: '#CEA472' }}>
              {playerDistance >= REWARD_TIERS[REWARD_TIERS.length - 1].distance
                ? '全部解锁！'
                : `下一个目标: ${getNextMilestone().toLocaleString()} km`}
            </span>
            <span style={{ color: '#999' }}>5,000 km</span>
          </div>
        </div>

        {/* 奖励列表 */}
        <div className="flex-col gap-8">
          {REWARD_TIERS.map((tier) => {
            const TierIcon = tier.icon;
            const isUnlocked = playerDistance >= tier.distance;
            const isClaimed = claimedRewards.includes(tier.distance);

            return (
              <div
                key={tier.distance}
                className={`reward-card ${
                  isClaimed ? 'claimed' : isUnlocked ? 'unlocked' : 'locked'
                }`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '14px 16px',
                }}
              >
                {/* 图标 */}
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isUnlocked
                      ? 'rgba(206,164,114,0.15)'
                      : 'rgba(255,255,255,0.05)',
                    flexShrink: 0,
                  }}
                >
                  {isUnlocked ? (
                    <TierIcon size={22} color={tier.color} />
                  ) : (
                    <Lock size={20} color="#666" />
                  )}
                </div>

                {/* 内容 */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="flex-between" style={{ marginBottom: 2 }}>
                    <span
                      style={{
                        fontSize: 15,
                        fontWeight: 600,
                        color: isUnlocked ? tier.color : '#999',
                      }}
                    >
                      {tier.label}
                    </span>
                    <span className="text-small" style={{ color: '#666' }}>
                      {tier.distance.toLocaleString()} km
                    </span>
                  </div>
                  <p className="text-small" style={{ color: '#666' }}>
                    {tier.description}
                  </p>
                </div>

                {/* 操作按钮 */}
                <div style={{ flexShrink: 0 }}>
                  {isClaimed ? (
                    <span className="text-small" style={{ color: '#00726D', fontWeight: 600 }}>
                      已领取
                    </span>
                  ) : isUnlocked ? (
                    <button
                      className="btn btn-primary btn-small"
                      onClick={() => handleClaim(tier.distance)}
                      style={{ padding: '6px 14px', fontSize: 13, minHeight: 34 }}
                    >
                      领取
                    </button>
                  ) : (
                    <span className="text-small" style={{ color: '#666' }}>
                      未解锁
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 底部提示 */}
        <p className="text-small text-center mt-16" style={{ color: '#666' }}>
          继续行驶解锁更多奖励
        </p>
      </div>
    </div>
  );
}