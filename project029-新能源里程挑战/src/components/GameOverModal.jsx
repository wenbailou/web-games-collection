import { useRef, useState, useCallback, useEffect } from 'react';
import { analytics } from '../services/analytics';

// Brand colors
const BRAND = {
  deepGreen: '#002D28',
  sand: '#CEA472',
  uiGreen: '#00726D',
  white: '#FFF',
  lightBg: '#f0ebe3',
};

const DIFFICULTY_LABELS = {
  easy: '简单模式',
  medium: '中等难度',
  hard: '困难挑战',
};

// Milestone definitions
const MILESTONES = [
  { distance: 50, label: '初出茅庐', reward: '新手掌柜' },
  { distance: 100, label: '百里挑一', reward: '百公里勋章' },
  { distance: 150, label: '突破极限', reward: '绿色先锋' },
  { distance: 300, label: '千里之行', reward: '千里马勋章' },
  { distance: 500, label: '远征者', reward: '远征者称号' },
];

function getMilestones(distance) {
  return MILESTONES.filter((m) => distance >= m.distance);
}

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}分${s}秒`;
}

// ============================================================
// Share Card Component (rendered in DOM, captured by html2canvas)
// ============================================================
function ShareCard({ finalState, nickname }) {
  return (
    <div
      style={{
        width: '400px',
        padding: '32px',
        backgroundColor: BRAND.lightBg,
        borderRadius: '16px',
        fontFamily: 'sans-serif',
      }}
    >
      {/* Header */}
      <div
        style={{
          textAlign: 'center',
          marginBottom: '20px',
        }}
      >
        <div
          style={{
            fontSize: '14px',
            color: BRAND.uiGreen,
            fontWeight: 'bold',
            letterSpacing: '2px',
            marginBottom: '4px',
          }}
        >
          新能源里程挑战
        </div>
        <div
          style={{
            width: '60px',
            height: '3px',
            backgroundColor: BRAND.sand,
            margin: '0 auto',
          }}
        />
      </div>

      {/* Player Name */}
      <div
        style={{
          textAlign: 'center',
          fontSize: '20px',
          fontWeight: 'bold',
          color: BRAND.deepGreen,
          marginBottom: '16px',
        }}
      >
        {nickname || '玩家'}
      </div>

      {/* Mileage - Big Number */}
      <div
        style={{
          textAlign: 'center',
          marginBottom: '16px',
        }}
      >
        <div
          style={{
            fontSize: '48px',
            fontWeight: 'bold',
            color: BRAND.uiGreen,
            lineHeight: 1,
          }}
        >
          {finalState.distance.toFixed(1)}
        </div>
        <div
          style={{
            fontSize: '16px',
            color: BRAND.deepGreen,
            opacity: 0.7,
          }}
        >
          公里
        </div>
      </div>

      {/* Stats Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div
          style={{
            backgroundColor: BRAND.white,
            padding: '12px',
            borderRadius: '8px',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '11px', color: '#999' }}>最终得分</div>
          <div
            style={{
              fontSize: '18px',
              fontWeight: 'bold',
              color: BRAND.deepGreen,
            }}
          >
            {finalState.score}
          </div>
        </div>
        <div
          style={{
            backgroundColor: BRAND.white,
            padding: '12px',
            borderRadius: '8px',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '11px', color: '#999' }}>最高难度</div>
          <div
            style={{
              fontSize: '18px',
              fontWeight: 'bold',
              color: BRAND.deepGreen,
            }}
          >
            {DIFFICULTY_LABELS[finalState.difficulty]}
          </div>
        </div>
        <div
          style={{
            backgroundColor: BRAND.white,
            padding: '12px',
            borderRadius: '8px',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '11px', color: '#999' }}>行驶时间</div>
          <div
            style={{
              fontSize: '18px',
              fontWeight: 'bold',
              color: BRAND.deepGreen,
            }}
          >
            {formatDuration(finalState.duration)}
          </div>
        </div>
        <div
          style={{
            backgroundColor: BRAND.white,
            padding: '12px',
            borderRadius: '8px',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '11px', color: '#999' }}>躲避障碍</div>
          <div
            style={{
              fontSize: '18px',
              fontWeight: 'bold',
              color: BRAND.deepGreen,
            }}
          >
            {finalState.obstaclesDodged} 个
          </div>
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          textAlign: 'center',
          fontSize: '11px',
          color: '#aaa',
        }}
      >
        新能源里程挑战 - 绿色出行，从我做起
      </div>
    </div>
  );
}

// ============================================================
// Main GameOverModal Component
// ============================================================
export default function GameOverModal({
  finalState,
  nickname,
  onRestart,
  onShowLeaderboard,
  onInvite,
  onTestDrive,
}) {
  const shareCardRef = useRef(null);
  const [capturing, setCapturing] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);

  const unlockedMilestones = getMilestones(finalState.distance);

  // Check if test drive is eligible (reached certain distance)
  const testDriveEligible = finalState.distance >= 500;

  // 埋点：解锁里程碑奖励
  useEffect(() => {
    if (unlockedMilestones.length > 0) {
      analytics.track('reward_unlock', {
        milestone_count: unlockedMilestones.length,
        milestones: unlockedMilestones.map((m) => m.label),
        distance: finalState.distance,
      });
    }
  }, []); // 只在组件挂载时触发一次

  // Capture share card using html2canvas
  const handleCapture = useCallback(async () => {
    if (!shareCardRef.current) return;

    setCapturing(true);
    try {
      // Dynamically import html2canvas
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(shareCardRef.current, {
        backgroundColor: BRAND.lightBg,
        scale: 2,
        useCORS: true,
        logging: false,
      });
      const dataUrl = canvas.toDataURL('image/png');
      setCapturedUrl(dataUrl);
    } catch (err) {
      console.error('html2canvas capture failed:', err);
    } finally {
      setCapturing(false);
    }
  }, []);

  // Download PNG
  const handleDownload = useCallback(() => {
    if (!capturedUrl) return;
    const link = document.createElement('a');
    link.download = `新能源挑战_${finalState.distance.toFixed(0)}km.png`;
    link.href = capturedUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [capturedUrl, finalState.distance]);

  // Copy to clipboard
  const handleCopyToClipboard = useCallback(async () => {
    if (!capturedUrl) return;
    try {
      const blob = await (await fetch(capturedUrl)).blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error('Clipboard copy failed:', err);
    }
  }, [capturedUrl]);

  // Capture on mount
  useEffect(() => {
    // Small delay to ensure DOM is rendered
    const timer = setTimeout(() => {
      handleCapture();
    }, 300);
    return () => clearTimeout(timer);
  }, [handleCapture]);

  // Trigger restart
  const handleRestart = () => {
    onRestart && onRestart();
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        {/* Close decorative top bar */}
        <div style={styles.topBar} />

        {/* Title */}
        <div style={styles.title}>挑战结束</div>

        {/* Main Mileage Display */}
        <div style={styles.mileageSection}>
          <div style={styles.mileageNumber}>
            {finalState.distance.toFixed(1)}
          </div>
          <div style={styles.mileageUnit}>公里</div>
        </div>

        {/* Stats Grid */}
        <div style={styles.statsGrid}>
          <div style={styles.statItem}>
            <div style={styles.statLabel}>最终得分</div>
            <div style={styles.statValue}>{finalState.score}</div>
          </div>
          <div style={styles.statItem}>
            <div style={styles.statLabel}>最高难度</div>
            <div style={styles.statValue}>
              {DIFFICULTY_LABELS[finalState.difficulty]}
            </div>
          </div>
          <div style={styles.statItem}>
            <div style={styles.statLabel}>行驶时间</div>
            <div style={styles.statValue}>
              {formatDuration(finalState.duration)}
            </div>
          </div>
          <div style={styles.statItem}>
            <div style={styles.statLabel}>躲避障碍</div>
            <div style={styles.statValue}>
              {finalState.obstaclesDodged}
            </div>
          </div>
          <div style={styles.statItem}>
            <div style={styles.statLabel}>收集道具</div>
            <div style={styles.statValue}>
              {finalState.itemsCollected}
            </div>
          </div>
        </div>

        {/* Unlocked Rewards */}
        {unlockedMilestones.length > 0 && (
          <div style={styles.rewardsSection}>
            <div style={styles.rewardsTitle}>解锁奖励</div>
            <div style={styles.rewardsList}>
              {unlockedMilestones.map((m, idx) => (
                <div key={idx} style={styles.rewardBadge}>
                  <span style={styles.rewardIcon}>🏆</span>
                  <span style={styles.rewardLabel}>{m.label}</span>
                  <span style={styles.rewardDetail}>{m.reward}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Share Card (hidden, used for capture) */}
        <div
          ref={shareCardRef}
          style={{
            position: 'absolute',
            left: '-9999px',
            top: '0',
          }}
        >
          <ShareCard finalState={finalState} nickname={nickname} />
        </div>

        {/* Share Section */}
        {capturedUrl && (
          <div style={styles.shareSection}>
            <div style={styles.shareTitle}>分享成绩</div>
            {capturedUrl && (
              <img
                src={capturedUrl}
                alt="分享卡片预览"
                style={styles.sharePreview}
              />
            )}
            <div style={styles.shareButtons}>
              <button
                style={styles.shareButton}
                onClick={handleDownload}
                disabled={capturing}
              >
                {capturing ? '生成中...' : '下载图片'}
              </button>
              <button
                style={{
                  ...styles.shareButton,
                  backgroundColor: copySuccess ? '#4CAF50' : BRAND.sand,
                }}
                onClick={handleCopyToClipboard}
                disabled={capturing}
              >
                {copySuccess ? '已复制!' : '复制到剪贴板'}
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div style={styles.actionsSection}>
          <button style={styles.primaryButton} onClick={handleRestart}>
            再来一次
          </button>

          <div style={styles.secondaryActions}>
            <button
              style={styles.secondaryButton}
              onClick={onShowLeaderboard}
            >
              排行榜
            </button>
            <button
              style={styles.secondaryButton}
              onClick={onInvite}
            >
              邀请好友
            </button>
            {testDriveEligible && (
              <button
                style={{
                  ...styles.secondaryButton,
                  borderColor: BRAND.sand,
                  color: BRAND.sand,
                }}
                onClick={onTestDrive}
              >
                试驾体验
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Styles
// ============================================================
const styles = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
    padding: '20px',
    overflowY: 'auto',
  },
  modal: {
    backgroundColor: BRAND.white,
    borderRadius: '20px',
    maxWidth: '420px',
    width: '100%',
    overflow: 'hidden',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
    position: 'relative',
  },
  topBar: {
    height: '6px',
    backgroundColor: BRAND.uiGreen,
  },
  title: {
    textAlign: 'center',
    fontSize: '24px',
    fontWeight: 'bold',
    color: BRAND.deepGreen,
    padding: '20px 20px 0',
  },
  mileageSection: {
    textAlign: 'center',
    padding: '16px 20px',
    backgroundColor: BRAND.lightBg,
    margin: '16px 20px',
    borderRadius: '12px',
  },
  mileageNumber: {
    fontSize: '56px',
    fontWeight: 'bold',
    color: BRAND.uiGreen,
    lineHeight: 1,
  },
  mileageUnit: {
    fontSize: '16px',
    color: BRAND.deepGreen,
    opacity: 0.6,
    marginTop: '4px',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '8px',
    padding: '0 20px',
    marginBottom: '16px',
  },
  statItem: {
    backgroundColor: BRAND.lightBg,
    padding: '10px 8px',
    borderRadius: '8px',
    textAlign: 'center',
  },
  statLabel: {
    fontSize: '11px',
    color: '#999',
    marginBottom: '4px',
  },
  statValue: {
    fontSize: '16px',
    fontWeight: 'bold',
    color: BRAND.deepGreen,
  },
  rewardsSection: {
    padding: '0 20px',
    marginBottom: '16px',
  },
  rewardsTitle: {
    fontSize: '14px',
    fontWeight: 'bold',
    color: BRAND.deepGreen,
    marginBottom: '8px',
  },
  rewardsList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
  },
  rewardBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: '#fff8e1',
    padding: '6px 12px',
    borderRadius: '20px',
    border: '1px solid #ffe082',
  },
  rewardIcon: {
    fontSize: '16px',
  },
  rewardLabel: {
    fontSize: '12px',
    fontWeight: 'bold',
    color: BRAND.deepGreen,
  },
  rewardDetail: {
    fontSize: '11px',
    color: '#999',
  },
  shareSection: {
    padding: '0 20px',
    marginBottom: '16px',
  },
  shareTitle: {
    fontSize: '14px',
    fontWeight: 'bold',
    color: BRAND.deepGreen,
    marginBottom: '8px',
  },
  sharePreview: {
    width: '100%',
    maxHeight: '200px',
    objectFit: 'contain',
    borderRadius: '8px',
    marginBottom: '8px',
    border: '1px solid #eee',
  },
  shareButtons: {
    display: 'flex',
    gap: '8px',
  },
  shareButton: {
    flex: '1',
    padding: '10px 16px',
    backgroundColor: BRAND.sand,
    color: BRAND.white,
    border: 'none',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'opacity 0.2s',
  },
  actionsSection: {
    padding: '0 20px 20px',
  },
  primaryButton: {
    width: '100%',
    padding: '14px',
    backgroundColor: BRAND.uiGreen,
    color: BRAND.white,
    border: 'none',
    borderRadius: '12px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    marginBottom: '10px',
    transition: 'background-color 0.2s',
  },
  secondaryActions: {
    display: 'flex',
    gap: '8px',
  },
  secondaryButton: {
    flex: '1',
    padding: '10px',
    backgroundColor: 'transparent',
    color: BRAND.deepGreen,
    border: `2px solid ${BRAND.deepGreen}`,
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
};