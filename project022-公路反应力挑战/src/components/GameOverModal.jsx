import { useRef, useState, useCallback } from 'react'
import html2canvas from 'html2canvas'
import { RotateCcw, Home, Trophy, Download, CopyCheck } from 'lucide-react'
import { saveScore, getDeviceId } from '../services/supabase.js'

export default function GameOverModal({ nickname, gameState, onRestart, onMenu, onLeaderboard }) {
  const cardRef = useRef(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [screenshotUrl, setScreenshotUrl] = useState(null)

  const diffLabels = { easy: '简单', medium: '中等', hard: '困难' }

  const handleSaveScore = useCallback(async () => {
    if (saved) return
    setSaving(true)
    try {
      await saveScore({
        nickname,
        score: gameState.score,
        distance: parseFloat(gameState.distance.toFixed(1)),
        difficulty: gameState.currentDifficulty,
        deviceId: getDeviceId(),
      })
      setSaved(true)
    } catch (e) {
      console.error('Save failed', e)
    }
    setSaving(false)
  }, [nickname, gameState, saved])

  const handleScreenshot = useCallback(async () => {
    if (!cardRef.current) return
    try {
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: null,
        scale: 2,
      })
      const url = canvas.toDataURL('image/png')
      setScreenshotUrl(url)
    } catch (e) {
      console.error('Screenshot failed', e)
    }
  }, [])

  const handleDownload = useCallback(() => {
    if (!screenshotUrl) return
    const a = document.createElement('a')
    a.href = screenshotUrl
    a.download = `公路反应力挑战_${nickname}_${gameState.score}.png`
    a.click()
  }, [screenshotUrl, nickname, gameState.score])

  return (
    <div className="modal-overlay">
      <div className="modal-panel" style={{ maxWidth: 420, gap: 14 }}>
        <h2 style={{ color: '#f87171' }}>游戏结束</h2>

        <div ref={cardRef} className="share-card">
          <h3>公路反应力挑战</h3>
          <p style={{ color: 'rgba(248,241,220,0.7)', fontSize: '0.85rem' }}>玩家：{nickname}</p>
          <div className="share-score">{gameState.score}</div>
          <p style={{ color: 'var(--gold)', fontWeight: 700 }}>分</p>
          <div className="gameover-stats" style={{ marginTop: 12 }}>
            <div className="stat-box">
              <div className="label">里程</div>
              <div className="value">{gameState.distance.toFixed(1)} km</div>
            </div>
            <div className="stat-box">
              <div className="label">难度</div>
              <div className="value">{diffLabels[gameState.currentDifficulty]}</div>
            </div>
          </div>
        </div>

        <div className="button-group">
          {!saved && (
            <button className="secondary-action" onClick={handleSaveScore} disabled={saving}>
              {saving ? '保存中...' : '保存成绩'}
            </button>
          )}
          {saved && <span className="saved-badge">已保存到排行榜</span>}
          {!screenshotUrl && (
            <button className="secondary-action" onClick={handleScreenshot}>
              生成截图
            </button>
          )}
          {screenshotUrl && (
            <>
              <button className="secondary-action" onClick={handleDownload}>
                <Download size={16} /> 下载
              </button>
              <button
                className="secondary-action"
                onClick={() => {
                  fetch(screenshotUrl)
                    .then((r) => r.blob())
                    .then((b) => navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]))
                    .catch(() => alert('复制失败，请使用下载'))
                }}
              >
                <CopyCheck size={16} /> 复制
              </button>
            </>
          )}
        </div>

        <div className="button-group">
          <button className="primary-action" onClick={onRestart}>
            <RotateCcw size={16} /> 再来一局
          </button>
          <button className="secondary-action" onClick={onLeaderboard}>
            <Trophy size={16} /> 排行榜
          </button>
          <button className="secondary-action" onClick={onMenu}>
            <Home size={16} /> 主菜单
          </button>
        </div>
      </div>
    </div>
  )
}
