import { useState, useCallback, useEffect } from 'react'
import GameCanvas from './components/GameCanvas.jsx'
import InGameHUD from './components/InGameHUD.jsx'
import NicknameModal from './components/NicknameModal.jsx'
import TutorialModal from './components/TutorialModal.jsx'
import GameOverModal from './components/GameOverModal.jsx'
import LeaderboardModal from './components/LeaderboardModal.jsx'
import { getBoundNickname, bindNickname } from './services/supabase.js'

export default function App() {
  const [phase, setPhase] = useState('nickname_input')
  const [nickname, setNickname] = useState('')
  const [liveState, setLiveState] = useState({
    score: 0,
    distance: 0,
    shield: 0,
    magnet: 0,
    currentDifficulty: 'easy',
    difficultyNotified: false,
  })
  const [finalState, setFinalState] = useState(null)
  const [showLeaderboard, setShowLeaderboard] = useState(false)

  useEffect(() => {
    const saved = getBoundNickname()
    if (saved) {
      setNickname(saved)
      setPhase('tutorial')
    }
  }, [])

  const handleNicknameConfirm = useCallback((name) => {
    setNickname(name)
    bindNickname(name)
    setPhase('tutorial')
  }, [])

  const handleTutorialClose = useCallback(() => {
    setPhase('ready')
  }, [])

  const handleGameStart = useCallback(() => {
    setPhase('running')
  }, [])

  const handleGamePause = useCallback(() => {
    setPhase(prev => prev === 'running' ? 'paused' : prev === 'paused' ? 'running' : prev)
  }, [])

  const handleStateUpdate = useCallback((state) => {
    setLiveState(state)
  }, [])

  const handleGameCrash = useCallback((state) => {
    setFinalState(state)
    setPhase('game_over')
  }, [])

  const handleGameReset = useCallback(() => {
    setPhase('ready')
    setLiveState(null)
    setFinalState(null)
  }, [])

  const handleRestart = useCallback(() => {
    setPhase('running')
    setLiveState({
      score: 0,
      distance: 0,
      shield: 0,
      magnet: 0,
      currentDifficulty: 'easy',
      difficultyNotified: false,
    })
    setFinalState(null)
  }, [])

  return (
    <main className="game-shell">
      <section className="game-stage" aria-label="公路反应力挑战">
        <GameCanvas
          phase={phase}
          onStart={handleGameStart}
          onPause={handleGamePause}
          onCrash={handleGameCrash}
          onReset={handleGameReset}
          onStateUpdate={handleStateUpdate}
        />
        {(phase === 'running' || phase === 'paused') && liveState && (
          <InGameHUD state={liveState} />
        )}
        {phase === 'nickname_input' && (
          <NicknameModal onConfirm={handleNicknameConfirm} />
        )}
        {phase === 'tutorial' && (
          <TutorialModal onClose={handleTutorialClose} />
        )}
        {phase === 'ready' && (
          <div className="game-overlay">
            <p className="eyebrow">Road Sprint</p>
            <h1>公路反应力挑战</h1>
            {nickname && (
              <div className="player-badge">
                <span className="player-avatar">{nickname.charAt(0)}</span>
                <span>{nickname}</span>
              </div>
            )}
            <button className="primary-action" onClick={handleGameStart}>
              开始游戏
            </button>
            <button className="secondary-action" onClick={() => setShowLeaderboard(true)}>
              排行榜
            </button>
          </div>
        )}
        {phase === 'paused' && (
          <div className="game-overlay">
            <p className="eyebrow">已暂停</p>
            <h1>公路反应力挑战</h1>
            <div className="button-group">
              <button className="primary-action" onClick={handleGamePause}>
                继续游戏
              </button>
              <button className="secondary-action" onClick={handleGameReset}>
                返回主菜单
              </button>
            </div>
          </div>
        )}
        {phase === 'game_over' && finalState && (
          <GameOverModal
            nickname={nickname}
            gameState={finalState}
            onRestart={handleRestart}
            onMenu={handleGameReset}
            onLeaderboard={() => setShowLeaderboard(true)}
          />
        )}
        {showLeaderboard && (
          <LeaderboardModal onClose={() => setShowLeaderboard(false)} />
        )}
      </section>
    </main>
  )
}
