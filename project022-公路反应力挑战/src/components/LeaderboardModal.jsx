import { useState, useEffect } from 'react'
import { X, Trophy, Medal, Award } from 'lucide-react'
import { getLeaderboard } from '../services/supabase.js'

export default function LeaderboardModal({ onClose }) {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    getLeaderboard(99)
      .then((rows) => {
        if (mounted) setData(rows || [])
      })
      .catch((e) => {
        if (mounted) setError('加载失败，请检查网络')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [])

  const getRankIcon = (i) => {
    if (i === 0) return <Medal size={18} className="rank-icon gold" />
    if (i === 1) return <Medal size={18} className="rank-icon silver" />
    if (i === 2) return <Medal size={18} className="rank-icon bronze" />
    return <Award size={14} className="rank-icon normal" />
  }

  const getRankClass = (i) => {
    if (i === 0) return 'rank-gold'
    if (i === 1) return 'rank-silver'
    if (i === 2) return 'rank-bronze'
    return 'rank-normal'
  }

  return (
    <div className="modal-overlay">
      <div className="modal-panel leaderboard-panel">
        <div className="leaderboard-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Trophy size={22} className="trophy-icon" /> 排行榜
          </h2>
          <button className="secondary-action close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="rank-source">
          <span className="dot cloud"></span>
          <span>云端排行 · 前99名</span>
        </div>

        {loading && (
          <div className="rank-loading">
            <div className="spinner"></div>
            <div>正在加载排行榜...</div>
          </div>
        )}
        {error && <p className="rank-error">{error}</p>}

        {!loading && !error && (
          <div className="leaderboard-list">
            {data.length === 0 && (
              <p className="empty-text">还没有记录，快来挑战吧！</p>
            )}
            {data.map((row, i) => (
              <div key={row.id || i} className={`leaderboard-item ${getRankClass(i)}`}>
                <div className="leaderboard-rank">
                  {getRankIcon(i)}
                  <span>{i + 1}</span>
                </div>
                <div className="leaderboard-name">{row.nickname}</div>
                <div className="leaderboard-score">{row.score} 分</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
