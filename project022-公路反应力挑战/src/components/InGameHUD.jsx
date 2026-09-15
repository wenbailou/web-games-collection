import { Trophy, Gauge, Shield, Magnet } from 'lucide-react'

export default function InGameHUD({ state }) {
  const diffColors = { easy: '#4ade80', medium: '#facc15', hard: '#f87171' }
  const diffLabels = { easy: '简单', medium: '中等', hard: '困难' }
  const diffColor = diffColors[state?.currentDifficulty] || '#4ade80'

  return (
    <>
      <div className="ingame-hud">
        <div className="hud-item">
          <Trophy size={16} />
          <span className="hud-label">分数</span>
          <span className="hud-value">{state?.score || 0}</span>
        </div>
        <div className="hud-item">
          <Gauge size={16} />
          <span className="hud-label">里程</span>
          <span className="hud-value">{(state?.distance || 0).toFixed(1)} km</span>
        </div>
        <div className={`hud-item hud-shield ${state?.shield > 0 ? 'active' : ''}`}>
          <Shield size={16} />
          <span className="hud-label">护盾</span>
          <span className="hud-value">{state?.shield > 0 ? `${Math.ceil(state.shield)}s` : '无'}</span>
        </div>
        <div className={`hud-item hud-magnet ${state?.magnet > 0 ? 'active' : ''}`}>
          <Magnet size={16} />
          <span className="hud-label">磁吸</span>
          <span className="hud-value">{state?.magnet > 0 ? `${Math.ceil(state.magnet)}s` : '待机'}</span>
        </div>
      </div>
      {state?.difficultyNotified && (
        <div className="hud-difficulty show" style={{ color: diffColor }}>
          {diffLabels[state.currentDifficulty]}
        </div>
      )}
    </>
  )
}
