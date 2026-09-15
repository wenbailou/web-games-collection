import { useState, useCallback, useEffect, useRef } from 'react';
import GameCanvas from './components/GameCanvas';
import GameOverModal from './components/GameOverModal';
import NicknameModal from './components/NicknameModal';
import LeaderboardModal from './components/LeaderboardModal';
import InviteModal from './components/InviteModal';
import RewardCenter from './components/RewardCenter';
import TestDriveModal from './components/TestDriveModal';
import TutorialModal from './components/TutorialModal';
import { analytics } from './services/analytics';
import { updatePlayerStats, saveGameSession, createReferral, completeReferral, getPlayerStats, getInviteCount } from './services/supabase';

const STORAGE_KEY = 'player_info';
const PLAYS_KEY = 'game_plays_left';
const MAX_PLAYS = 10;
const INITIAL_PLAYS = 3;
const INVITE_PLAY_BONUS = 1;
const DAILY_PLAY_BONUS = 1;
const DAILY_BONUS_KEY = 'daily_play_bonus_date';
const CLAIMED_INVITES_KEY = 'claimed_invite_count';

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

function getDeviceId() {
  let deviceId = localStorage.getItem('game_device_id');
  if (!deviceId) {
    deviceId = 'dev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    localStorage.setItem('game_device_id', deviceId);
  }
  return deviceId;
}

function getInviterId() {
  const params = new URLSearchParams(window.location.search);
  return params.get('inviter') || null;
}

function getStoredPlayer() {
  // 开发调试：URL 参数 ?reset=1 强制清除本地数据
  if (window.location.search.includes('reset=1')) {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('game_analytics_queue');
    localStorage.removeItem('local_players');
    localStorage.removeItem('local_referrals');
    window.history.replaceState({}, '', window.location.pathname);
    return null;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getPlaysLeft() {
  try {
    const raw = localStorage.getItem(PLAYS_KEY);
    return raw ? parseInt(raw, 10) : INITIAL_PLAYS;
  } catch {
    return INITIAL_PLAYS;
  }
}

function setPlaysLeft(n) {
  localStorage.setItem(PLAYS_KEY, String(Math.max(0, Math.min(MAX_PLAYS, n))));
}

function applyDailyBonus() {
  const today = new Date().toDateString();
  const lastBonus = localStorage.getItem(DAILY_BONUS_KEY);
  if (lastBonus !== today) {
    const current = getPlaysLeft();
    setPlaysLeft(current + DAILY_PLAY_BONUS);
    localStorage.setItem(DAILY_BONUS_KEY, today);
  }
}

// ============================================================
// APP COMPONENT
// ============================================================
export default function App() {
  const deviceId = useRef(getDeviceId());
  const inviterId = useRef(getInviterId());
  const sessionId = useRef('session_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8));

  // Player state
  const [player, setPlayer] = useState(getStoredPlayer);
  const [phase, setPhase] = useState(() => getStoredPlayer() ? 'playing' : 'nickname_input');

  // Game state
  const [finalState, setFinalState] = useState(null);
  const [playsLeft, setPlaysLeftState] = useState(getPlaysLeft);
  const [gameStarted, setGameStarted] = useState(false);

  // Modal visibility
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const [showTestDrive, setShowTestDrive] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);

  const [gameKey, setGameKey] = useState(0);

  // Check daily bonus on mount
  useEffect(() => {
    applyDailyBonus();
    setPlaysLeftState(getPlaysLeft());
  }, []);

  // 检查并领取邀请好友奖励（同步云端已完成邀请数到本地游戏次数）
  const checkAndClaimInviteBonus = useCallback(async () => {
    if (!player) return;
    try {
      const result = await getInviteCount(player.id);
      if (!result.success || !result.data) return;

      const cloudCompleted = result.data.completed || 0;
      const localClaimed = getClaimedInvites();

      if (cloudCompleted > localClaimed) {
        const newClaims = cloudCompleted - localClaimed;
        const currentPlays = getPlaysLeft();
        const newPlays = Math.min(MAX_PLAYS, currentPlays + newClaims * INVITE_PLAY_BONUS);
        setPlaysLeft(newPlays);
        setPlaysLeftState(newPlays);
        setClaimedInvites(cloudCompleted);
      }
    } catch {
      // ignore
    }
  }, [player]);

  // 玩家登录后检查邀请奖励
  useEffect(() => {
    if (player) {
      checkAndClaimInviteBonus();
    }
  }, [player, checkAndClaimInviteBonus]);

  // 自愈逻辑：如果当前玩家是被邀请者但 referrals 状态还是 pending，
  // 每次进入 App 时主动完成（保证邀请计数 100% 准确）
  useEffect(() => {
    if (!player) return;
    const inviterIdValue = player.inviter_id || inviterId.current;
    if (!inviterIdValue) return;
    // 静默完成，不阻塞 UI
    completeReferral(inviterIdValue, player.id).catch((err) => {
      console.warn('[App] 自愈完成邀请失败:', err);
    });
  }, [player]);

  // Initialize analytics
  useEffect(() => {
    if (player) {
      analytics.init(String(player.id), sessionId.current);
      analytics.track('activity_view', { source_channel: inviterId.current ? 'invite' : 'direct' });
    }
  }, [player]);

  // 加载玩家云端统计数据（补充 localStorage 中缺失的 best_distance）
  useEffect(() => {
    if (player && player.best_distance === undefined) {
      getPlayerStats(player.id).then((result) => {
        if (result.success && result.data) {
          const updatedPlayer = {
            ...player,
            best_distance: result.data.best_distance || 0,
            best_score: result.data.best_score || 0,
          };
          setPlayer(updatedPlayer);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedPlayer));
        }
      }).catch(() => {});
    }
  }, [player]);

  // Handle nickname confirmation
  const handleNicknameConfirm = useCallback(async (playerId, nickname, playerCity, inviterId) => {
    const newPlayer = { 
      id: playerId, 
      nickname, 
      deviceId: deviceId.current, 
      city: playerCity || null,
      inviter_id: inviterId || null,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newPlayer));

    // 如果是通过邀请链接进来的，记录邀请关系
    if (inviterId && playerId) {
      try {
        await createReferral(inviterId, playerId);
        // 埋点：被邀请者注册成功
        analytics.track('invite_register', {
          inviter_id: inviterId,
          player_id: playerId,
        });
      } catch (err) {
        console.warn('[App] 记录邀请关系失败:', err);
      }
    }

    setPlayer(newPlayer);
    setPhase('tutorial');
  }, []);

  // Handle tutorial close
  const handleTutorialClose = useCallback(() => {
    setPhase('playing');
  }, []);

  // Handle game end
  const handleGameEnd = useCallback(async (state) => {
    setFinalState(state);
    setPhase('gameover');

    if (!player) return;

    // Track game end event
    analytics.track('game_end', {
      distance: state.distance,
      score: state.score,
      difficulty: state.difficulty,
      duration: state.duration,
      obstacles_dodged: state.obstaclesDodged,
      items_collected: state.itemsCollected,
      used_revive: state.usedRevive,
    });

    // Save to Supabase (async, non-blocking)
    try {
      await updatePlayerStats(player.id, state.distance, state.score, state.difficulty);
      await saveGameSession(player.id, {
        distance: state.distance,
        score: state.score,
        difficulty: state.difficulty,
        duration: state.duration,
        obstacles_dodged: state.obstaclesDodged,
        items_collected: state.itemsCollected,
        used_revive: state.usedRevive,
      });

      // 如果当前玩家是被邀请者（通过邀请链接注册），完成游戏后标记邀请关系为已完成
      // 这会让邀请者的 total_invites 计数 +1，邀请排行榜才会显示好友
      // 从 player 对象获取 inviter_id（已持久化到 localStorage）
      const inviterId = player.inviter_id || inviterId.current;
      if (inviterId) {
        try {
          await completeReferral(inviterId, player.id);
        } catch (err) {
          console.warn('[App] 完成邀请记录失败:', err);
        }
      }

      // 更新本地 player 缓存中的最佳里程
      const updatedPlayer = {
        ...player,
        best_distance: Math.max(player.best_distance || 0, state.distance),
        best_score: Math.max(player.best_score || 0, state.score),
      };
      setPlayer(updatedPlayer);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedPlayer));
    } catch (err) {
      console.warn('[App] Failed to save game data:', err);
    }
  }, [player]);

  // Handle restart
  const handleRestart = useCallback(() => {
    const current = getPlaysLeft();
    if (current <= 0) {
      alert('游戏次数已用完，邀请好友可获取额外次数！');
      setShowInvite(true);
      return;
    }
    setPlaysLeft(current - 1);
    setPlaysLeftState(current - 1);
    setFinalState(null);
    setGameStarted(true);
    setGameKey(k => k + 1);
    setPhase('playing');
    // 通过 key 变化强制重新挂载 GameCanvas，新实例会自动创建初始状态

    analytics.track('game_start', { is_first: false, remaining_plays: current - 1 });
  }, []);

  // Handle first game start
  const handleFirstStart = useCallback(() => {
    const current = getPlaysLeft();
    if (current <= 0) {
      alert('游戏次数已用完，邀请好友可获取额外次数！');
      setShowInvite(true);
      return;
    }
    setPlaysLeft(current - 1);
    setPlaysLeftState(current - 1);
    setGameStarted(true);
    setPhase('playing');

    analytics.track('game_start', { is_first: true, remaining_plays: current - 1 });
  }, []);

  // Open modals
  const openLeaderboard = useCallback(() => setShowLeaderboard(true), []);
  const openInvite = useCallback(() => setShowInvite(true), []);
  const openReward = useCallback(() => setShowReward(true), []);
  const openTestDrive = useCallback(() => {
    analytics.track('test_drive_apply', { player_id: player?.id });
    setShowTestDrive(true);
  }, [player]);
  const openTutorial = useCallback(() => setShowTutorial(true), []);

  // Close modals
  const closeLeaderboard = useCallback(() => setShowLeaderboard(false), []);
  const closeInvite = useCallback(() => setShowInvite(false), []);
  const closeReward = useCallback(() => setShowReward(false), []);
  const closeTestDrive = useCallback(() => setShowTestDrive(false), []);
  const closeTutorial = useCallback(() => setShowTutorial(false), []);

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="app">
      {/* Landscape Orientation Warning */}
      <div className="rotate-overlay">
        <div className="rotate-icon"></div>
        <p className="rotate-text">请竖屏游玩</p>
      </div>

      {/* Nickname Registration */}
      {phase === 'nickname_input' && (
        <NicknameModal
          onConfirm={handleNicknameConfirm}
          deviceId={deviceId.current}
          inviterId={inviterId.current}
        />
      )}

      {/* Tutorial (shown after first nickname registration) */}
      {phase === 'tutorial' && (
        <TutorialModal onClose={handleTutorialClose} />
      )}

      {/* Game Area */}
      {(phase === 'playing' || phase === 'gameover') && (
        <div className="game-stage">
          {/* Game Canvas */}
          <div className="game-canvas-wrapper" key={gameKey}>
            <GameCanvas
              nickname={player?.nickname || '玩家'}
              onGameEnd={handleGameEnd}
              playsLeft={playsLeft}
              gameStarted={gameStarted}
            />
          </div>

          {/* Ready overlay (before first game start) */}
          {phase === 'playing' && !finalState && !gameStarted && (
            <div className="ready-overlay">
              <div className="ready-content">
                <h2>新能源里程挑战赛</h2>
                <p className="ready-subtitle">左右滑动躲避障碍，积累里程解锁奖励！</p>
                <button className="btn btn-primary btn-large" onClick={handleFirstStart}>
                  开始挑战
                </button>
                <div className="ready-info">
                  <span>剩余次数：{playsLeft}</span>
                  <span className="ready-info-link" onClick={openInvite}>邀请好友+1次</span>
                </div>
              </div>
            </div>
          )}

          {/* Game Over Modal */}
          {phase === 'gameover' && finalState && (
            <GameOverModal
              finalState={finalState}
              nickname={player?.nickname || '玩家'}
              onRestart={handleRestart}
              onShowLeaderboard={openLeaderboard}
              onInvite={openInvite}
              onTestDrive={openTestDrive}
            />
          )}
        </div>
      )}

      {/* Bottom Action Bar (visible when no game over modal) */}
      {phase === 'playing' && !finalState && !gameStarted && (
        <div className="bottom-bar">
          <button className="btn btn-secondary btn-sm" onClick={openLeaderboard}>
            排行榜
          </button>
          <button className="btn btn-secondary btn-sm" onClick={openInvite}>
            邀请好友
          </button>
          <button className="btn btn-secondary btn-sm" onClick={openReward}>
            权益中心
          </button>
          <button className="btn btn-secondary btn-sm" onClick={openTutorial}>
            玩法
          </button>
        </div>
      )}

      {/* Modals */}
      {showLeaderboard && (
        <LeaderboardModal onClose={closeLeaderboard} playerId={player?.id} playerCity={player?.city} />
      )}
      {showInvite && (
        <InviteModal
          onClose={closeInvite}
          playerId={player?.id}
          playerNickname={player?.nickname}
          onBonusClaimed={() => setPlaysLeftState(getPlaysLeft())}
        />
      )}
      {showReward && (
        <RewardCenter
          onClose={closeReward}
          playerDistance={player?.best_distance ?? finalState?.distance ?? 0}
          playerId={player?.id}
        />
      )}
      {showTestDrive && (
        <TestDriveModal onClose={closeTestDrive} playerId={player?.id} />
      )}
      {showTutorial && (
        <TutorialModal onClose={closeTutorial} />
      )}
    </div>
  );
}
