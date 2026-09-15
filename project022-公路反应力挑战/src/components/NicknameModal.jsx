import { useState } from 'react'
import { checkNicknameExists, checkNicknameBoundToOtherDevice, getDeviceId } from '../services/supabase.js'
import { Car, AlertCircle } from 'lucide-react'

export default function NicknameModal({ onConfirm }) {
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)

  const validate = (val) => {
    if (!val.trim()) return '请输入昵称'
    const len = Array.from(val.trim()).length
    if (len < 1 || len > 8) return '昵称需为 1-8 个字符'
    const re = /^[\u4e00-\u9fa5a-zA-Z0-9_]+$/
    if (!re.test(val.trim())) return '仅支持中文、字母、数字、下划线'
    return ''
  }

  const handleSubmit = async () => {
    const err = validate(nickname)
    if (err) {
      setError(err)
      return
    }
    setChecking(true)
    setError('')
    try {
      const trimmed = nickname.trim()
      const exists = await checkNicknameExists(trimmed)
      if (exists) {
        const deviceId = getDeviceId()
        const boundToOther = await checkNicknameBoundToOtherDevice(trimmed, deviceId)
        if (boundToOther) {
          setError('该昵称已被其他玩家使用，请更换')
          setChecking(false)
          return
        }
        // Nickname exists but belongs to this device - allow reuse
      }
      onConfirm(trimmed)
    } catch (e) {
      // 网络错误降级：允许本地游玩
      console.warn('Supabase 连接失败，降级为本地模式', e)
      onConfirm(nickname.trim())
    }
    setChecking(false)
  }

  return (
    <div className="modal-overlay">
      <div className="modal-panel welcome-panel">
        <div className="welcome-hero">
          <Car size={56} className="hero-icon" />
        </div>
        <h2 className="welcome-title">公路反应力挑战</h2>
        <p className="welcome-subtitle">极速狂飙，挑战你的反应极限</p>

        <div className="nickname-section">
          <label>输入你的昵称</label>
          <div className="nickname-wrap">
            <input
              className="nickname-input"
              type="text"
              placeholder="起个响亮的名字..."
              value={nickname}
              maxLength={8}
              onChange={(e) => { setNickname(e.target.value); setError('') }}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit() }}
              autoFocus
            />
          </div>
          <div className="nickname-hint">
            {error ? (
              <span className="error-text"><AlertCircle size={12} /> {error}</span>
            ) : (
              '1-8 个字符，仅支持中文、字母、数字、下划线'
            )}
          </div>
        </div>

        <div className="bind-notice">
          <AlertCircle size={14} />
          <span>昵称将与当前设备绑定，绑定后不可更换</span>
        </div>

        <button
          className="primary-action welcome-btn"
          onClick={handleSubmit}
          disabled={checking}
          style={{ width: '100%', justifyContent: 'center' }}
        >
          {checking ? '检查中...' : '进入游戏'}
        </button>
      </div>
    </div>
  )
}
