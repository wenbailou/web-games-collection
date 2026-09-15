import { useRef, useEffect, useCallback } from 'react'

const LANES = [0.28, 0.5, 0.72]
const OBSTACLE_COLORS = ['#c8452d', '#276b8f', '#f1b941', '#694c8c']

function getDifficulty(distance) {
  if (distance < 150) return { level: 'easy', label: '简单', color: '#4ade80', speedBonus: 0, obstacleIntervalBase: 3.5 }
  if (distance < 300) return { level: 'medium', label: '中等', color: '#facc15', speedBonus: 0.8, obstacleIntervalBase: 2.8 }
  return { level: 'hard', label: '困难', color: '#f87171', speedBonus: 1.8, obstacleIntervalBase: 2.0 }
}

function createInitialState() {
  return {
    phase: 'ready',
    lane: 1,
    targetLane: 1,
    distance: 0,
    score: 0,
    speed: 5.5,
    shield: 0,
    magnet: 0,
    obstacles: [],
    pickups: [],
    roadside: Array.from({ length: 15 }, (_, i) => i * 0.075),
    lastObstacle: 0,
    lastPickup: 0,
    currentDifficulty: 'easy',
    difficultyNotified: false,
  }
}

function drawLiLX6(ctx, x, y, w, h) {
  ctx.save()
  ctx.translate(x, y)

  const cw = w * 0.82
  const ch = h * 1.05

  ctx.fillStyle = '#d4b08a'
  ctx.beginPath()
  ctx.moveTo(-cw * 0.46, -ch * 0.48)
  ctx.quadraticCurveTo(-cw * 0.5, -ch * 0.35, -cw * 0.48, -ch * 0.15)
  ctx.lineTo(-cw * 0.48, ch * 0.15)
  ctx.quadraticCurveTo(-cw * 0.5, ch * 0.35, -cw * 0.46, ch * 0.48)
  ctx.quadraticCurveTo(-cw * 0.3, ch * 0.52, 0, ch * 0.52)
  ctx.quadraticCurveTo(cw * 0.3, ch * 0.52, cw * 0.46, ch * 0.48)
  ctx.quadraticCurveTo(cw * 0.5, ch * 0.35, cw * 0.48, ch * 0.15)
  ctx.lineTo(cw * 0.48, -ch * 0.15)
  ctx.quadraticCurveTo(cw * 0.5, -ch * 0.35, cw * 0.46, -ch * 0.48)
  ctx.quadraticCurveTo(cw * 0.3, -ch * 0.52, 0, -ch * 0.52)
  ctx.quadraticCurveTo(-cw * 0.3, -ch * 0.52, -cw * 0.46, -ch * 0.48)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#e6c79c'
  ctx.beginPath()
  ctx.moveTo(-cw * 0.38, -ch * 0.4)
  ctx.lineTo(cw * 0.38, -ch * 0.4)
  ctx.quadraticCurveTo(cw * 0.42, -ch * 0.3, cw * 0.42, -ch * 0.1)
  ctx.lineTo(cw * 0.42, ch * 0.1)
  ctx.quadraticCurveTo(cw * 0.42, ch * 0.3, cw * 0.38, ch * 0.4)
  ctx.lineTo(-cw * 0.38, ch * 0.4)
  ctx.quadraticCurveTo(-cw * 0.42, ch * 0.3, -cw * 0.42, ch * 0.1)
  ctx.lineTo(-cw * 0.42, -ch * 0.1)
  ctx.quadraticCurveTo(-cw * 0.42, -ch * 0.3, -cw * 0.38, -ch * 0.4)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#1e1e24'
  ctx.beginPath()
  ctx.moveTo(-cw * 0.32, -ch * 0.42)
  ctx.quadraticCurveTo(-cw * 0.36, -ch * 0.35, -cw * 0.36, -ch * 0.22)
  ctx.lineTo(-cw * 0.36, -ch * 0.08)
  ctx.lineTo(cw * 0.36, -ch * 0.08)
  ctx.lineTo(cw * 0.36, -ch * 0.22)
  ctx.quadraticCurveTo(cw * 0.36, -ch * 0.35, cw * 0.32, -ch * 0.42)
  ctx.quadraticCurveTo(cw * 0.18, -ch * 0.46, 0, -ch * 0.46)
  ctx.quadraticCurveTo(-cw * 0.18, -ch * 0.46, -cw * 0.32, -ch * 0.42)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#2a3642'
  ctx.globalAlpha = 0.8
  ctx.beginPath()
  ctx.moveTo(-cw * 0.28, -ch * 0.38)
  ctx.quadraticCurveTo(-cw * 0.32, -ch * 0.32, -cw * 0.32, -ch * 0.22)
  ctx.lineTo(-cw * 0.32, -ch * 0.1)
  ctx.lineTo(cw * 0.32, -ch * 0.1)
  ctx.lineTo(cw * 0.32, -ch * 0.22)
  ctx.quadraticCurveTo(cw * 0.32, -ch * 0.32, cw * 0.28, -ch * 0.38)
  ctx.quadraticCurveTo(cw * 0.16, -ch * 0.42, 0, -ch * 0.42)
  ctx.quadraticCurveTo(-cw * 0.16, -ch * 0.42, -cw * 0.28, -ch * 0.38)
  ctx.closePath()
  ctx.fill()
  ctx.globalAlpha = 1

  ctx.fillStyle = '#1e1e24'
  ctx.beginPath()
  ctx.moveTo(-cw * 0.32, ch * 0.42)
  ctx.quadraticCurveTo(-cw * 0.36, ch * 0.35, -cw * 0.36, ch * 0.22)
  ctx.lineTo(-cw * 0.36, ch * 0.08)
  ctx.lineTo(cw * 0.36, ch * 0.08)
  ctx.lineTo(cw * 0.36, ch * 0.22)
  ctx.quadraticCurveTo(cw * 0.36, ch * 0.35, cw * 0.32, ch * 0.42)
  ctx.quadraticCurveTo(cw * 0.18, ch * 0.46, 0, ch * 0.46)
  ctx.quadraticCurveTo(-cw * 0.18, ch * 0.46, -cw * 0.32, ch * 0.42)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#2a3642'
  ctx.globalAlpha = 0.75
  ctx.beginPath()
  ctx.moveTo(-cw * 0.28, ch * 0.38)
  ctx.quadraticCurveTo(-cw * 0.32, ch * 0.32, -cw * 0.32, ch * 0.22)
  ctx.lineTo(-cw * 0.32, ch * 0.1)
  ctx.lineTo(cw * 0.32, ch * 0.1)
  ctx.lineTo(cw * 0.32, ch * 0.22)
  ctx.quadraticCurveTo(cw * 0.32, ch * 0.32, cw * 0.28, ch * 0.38)
  ctx.quadraticCurveTo(cw * 0.16, ch * 0.42, 0, ch * 0.42)
  ctx.quadraticCurveTo(-cw * 0.16, ch * 0.42, -cw * 0.28, ch * 0.38)
  ctx.closePath()
  ctx.fill()
  ctx.globalAlpha = 1

  ctx.strokeStyle = '#2a2a2a'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, -ch * 0.42)
  ctx.lineTo(0, ch * 0.42)
  ctx.stroke()

  ctx.fillStyle = '#c49a70'
  ctx.fillRect(-cw * 0.48, -ch * 0.06, cw * 0.96, ch * 0.12)

  ctx.fillStyle = '#b89266'
  ctx.fillRect(-cw * 0.46, -ch * 0.03, cw * 0.92, ch * 0.06)

  ctx.fillStyle = '#181818'
  ctx.fillRect(-cw * 0.56, -ch * 0.38, cw * 0.12, ch * 0.2)
  ctx.fillRect(cw * 0.44, -ch * 0.38, cw * 0.12, ch * 0.2)
  ctx.fillRect(-cw * 0.56, ch * 0.18, cw * 0.12, ch * 0.2)
  ctx.fillRect(cw * 0.44, ch * 0.18, cw * 0.12, ch * 0.2)

  ctx.fillStyle = '#3a3a3a'
  ctx.beginPath()
  ctx.arc(-cw * 0.5, -ch * 0.28, cw * 0.04, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cw * 0.5, -ch * 0.28, cw * 0.04, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-cw * 0.5, ch * 0.28, cw * 0.04, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cw * 0.5, ch * 0.28, cw * 0.04, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#8b7355'
  ctx.beginPath()
  ctx.arc(-cw * 0.5, -ch * 0.28, cw * 0.018, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cw * 0.5, -ch * 0.28, cw * 0.018, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-cw * 0.5, ch * 0.28, cw * 0.018, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cw * 0.5, ch * 0.28, cw * 0.018, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#f5e6c8'
  ctx.fillRect(-cw * 0.3, -ch * 0.5, cw * 0.6, ch * 0.04)

  ctx.fillStyle = '#ffd700'
  ctx.fillRect(-cw * 0.25, -ch * 0.51, cw * 0.5, ch * 0.015)

  ctx.fillStyle = '#d43030'
  ctx.fillRect(-cw * 0.3, ch * 0.46, cw * 0.6, ch * 0.04)

  ctx.fillStyle = '#e82020'
  ctx.fillRect(-cw * 0.25, ch * 0.495, cw * 0.5, ch * 0.015)

  ctx.fillStyle = '#d0d0d0'
  ctx.fillRect(-cw * 0.02, -ch * 0.02, cw * 0.04, ch * 0.04)

  ctx.fillStyle = '#f5e6c8'
  ctx.font = `bold ${Math.max(8, h * 0.08)}px sans-serif`
  ctx.textAlign = 'center'
  ctx.fillText('L6', 0, ch * 0.03)

  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.beginPath()
  ctx.moveTo(-cw * 0.3, -ch * 0.35)
  ctx.lineTo(cw * 0.3, -ch * 0.35)
  ctx.lineTo(cw * 0.35, -ch * 0.12)
  ctx.lineTo(-cw * 0.32, -ch * 0.12)
  ctx.closePath()
  ctx.fill()

  ctx.restore()
}

function drawCar(ctx, x, y, w, h, color, isPlayer = false) {
  if (isPlayer) {
    drawLiLX6(ctx, x, y, w, h)
    return
  }

  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = color
  ctx.strokeStyle = '#201d18'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(-w / 2, -h / 2, w, h, 12)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#b7d5dc'
  ctx.beginPath()
  ctx.roundRect(-w * 0.26, -h * 0.28, w * 0.52, h * 0.25, 6)
  ctx.fill()

  ctx.fillStyle = '#23211d'
  ctx.fillRect(-w * 0.42, -h * 0.18, w * 0.12, h * 0.28)
  ctx.fillRect(w * 0.3, -h * 0.18, w * 0.12, h * 0.28)
  ctx.fillRect(-w * 0.42, h * 0.18, w * 0.12, h * 0.28)
  ctx.fillRect(w * 0.3, h * 0.18, w * 0.12, h * 0.28)

  ctx.fillStyle = '#ffe1a5'
  ctx.fillRect(-w * 0.3, -h * 0.48, w * 0.16, 5)
  ctx.fillRect(w * 0.14, -h * 0.48, w * 0.16, 5)
  ctx.restore()
}

export default function GameCanvas({ phase, onStart, onPause, onCrash, onReset, onStateUpdate }) {
  const canvasRef = useRef(null)
  const stateRef = useRef(createInitialState())
  const rafRef = useRef(null)
  const lastTimeRef = useRef(0)
  const touchStartRef = useRef(null)
  const notifiedDiffRef = useRef('')

  const resetState = useCallback(() => {
    stateRef.current = createInitialState()
    notifiedDiffRef.current = ''
  }, [])

  const changeLane = useCallback((dir) => {
    const s = stateRef.current
    if (s.phase === 'running') {
      s.targetLane = Math.max(0, Math.min(2, s.targetLane + dir))
    }
  }, [])

  const togglePause = useCallback(() => {
    const s = stateRef.current
    if (s.phase === 'running') {
      s.phase = 'paused'
      onPause()
    } else if (s.phase === 'paused') {
      s.phase = 'running'
      onPause()
    }
  }, [onPause])

  // Keyboard controls
  useEffect(() => {
    const handleKey = (e) => {
      const key = e.key.toLowerCase()
      if (key === 'arrowleft' || key === 'a') changeLane(-1)
      if (key === 'arrowright' || key === 'd') changeLane(1)
      if (key === ' ' || key === 'enter') {
        e.preventDefault()
        const s = stateRef.current
        if (s.phase === 'running' || s.phase === 'paused') {
          togglePause()
        } else if (s.phase === 'ready') {
          s.phase = 'running'
          onStart()
        }
      }
      if (key === 'r') {
        resetState()
        onReset()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [changeLane, togglePause, onStart, onReset, resetState])

  // Touch controls
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handleTouchStart = (e) => {
      e.preventDefault()
      const touch = e.touches[0]
      touchStartRef.current = { x: touch.clientX, y: touch.clientY }
    }

    const handleTouchEnd = (e) => {
      e.preventDefault()
      if (!touchStartRef.current) return
      const touch = e.changedTouches[0]
      const dx = touch.clientX - touchStartRef.current.x
      const dy = touch.clientY - touchStartRef.current.y
      touchStartRef.current = null

      const s = stateRef.current
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 40) {
        // Horizontal swipe
        if (s.phase === 'running') {
          changeLane(dx > 0 ? 1 : -1)
        }
      } else if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 40) {
        // Vertical swipe
        if (s.phase === 'running' || s.phase === 'paused') {
          togglePause()
        }
      }
    }

    canvas.addEventListener('touchstart', handleTouchStart, { passive: false })
    canvas.addEventListener('touchend', handleTouchEnd, { passive: false })
    return () => {
      canvas.removeEventListener('touchstart', handleTouchStart)
      canvas.removeEventListener('touchend', handleTouchEnd)
    }
  }, [changeLane, togglePause])

  // Sync external phase
  useEffect(() => {
    const s = stateRef.current
    if (phase === 'running' && s.phase !== 'running') {
      // 从 ready / crashed / game_over 进入 running 时重置状态
      if (s.phase === 'crashed' || s.phase === 'ready') {
        resetState()
      }
      s.phase = 'running'
      lastTimeRef.current = performance.now()
    } else if (phase === 'paused' && s.phase !== 'paused') {
      s.phase = 'paused'
    } else if (phase === 'ready' && s.phase !== 'ready') {
      resetState()
      s.phase = 'ready'
    }
  }, [phase, resetState])

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.floor(rect.width * dpr)
      canvas.height = Math.floor(rect.height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const loop = (now) => {
      const cw = canvas.clientWidth
      const ch = canvas.clientHeight
      const s = stateRef.current
      const dt = Math.min(0.033, (now - lastTimeRef.current) / 1000 || 0)
      lastTimeRef.current = now

      if (s.phase === 'running') {
        const diff = getDifficulty(s.distance)
        s.currentDifficulty = diff.level

        if (notifiedDiffRef.current !== diff.level) {
          notifiedDiffRef.current = diff.level
          s.difficultyNotified = true
          setTimeout(() => { s.difficultyNotified = false }, 1500)
        }

        const currentSpeed = s.speed + diff.speedBonus + s.distance * 0.015

        s.distance += currentSpeed * dt
        s.score += Math.round(currentSpeed * 9 * dt)
        s.magnet = Math.max(0, s.magnet - dt)
        s.shield = Math.max(0, s.shield - dt)
        s.lane += (s.targetLane - s.lane) * Math.min(1, dt * 12)
        s.roadside = s.roadside.map((t) => (t + dt * currentSpeed * 0.035) % 1)

        if (s.obstacles.length < 5 && s.distance - s.lastObstacle > diff.obstacleIntervalBase) {
          const r = Math.random()
          let count = 1
          if (diff.level === 'easy') {
            count = 1
          } else if (diff.level === 'medium') {
            count = r > 0.75 ? 2 : 1
          } else {
            count = r > 0.35 ? 2 : 1
          }
          const set = new Set()
          while (set.size < count) set.add(Math.floor(Math.random() * 3))
          const laneArray = Array.from(set)
          laneArray.forEach((lane, index) =>
            s.obstacles.push({
              lane,
              y: -0.18 - index * 0.22,
              color: OBSTACLE_COLORS[Math.floor(Math.random() * OBSTACLE_COLORS.length)],
            })
          )
          s.lastObstacle = s.distance
        }

        if (s.distance - s.lastPickup > 1.55) {
          const r = Math.random()
          s.pickups.push({
            lane: Math.floor(Math.random() * 3),
            y: -0.12,
            kind: r > 0.88 ? 'shield' : r > 0.74 ? 'magnet' : 'coin',
          })
          s.lastPickup = s.distance
        }

        const obstacleSpeed = (s.speed + s.distance * 0.015) * 0.09
        s.obstacles.forEach((o) => (o.y += dt * obstacleSpeed))

        // 磁吸动画：金币/护盾向玩家车道横向移动
        s.pickups.forEach((p) => {
          if (s.magnet > 0 && p.y > 0 && p.y < 1 && (p.kind === 'coin' || p.kind === 'shield')) {
            const laneDiff = s.lane - p.lane
            if (Math.abs(laneDiff) > 0.02) {
              p.lane += laneDiff * Math.min(1, dt * 10)
            }
          }
          p.y += dt * obstacleSpeed
        })

        s.obstacles = s.obstacles.filter((o) => o.y < 1.05)
        s.pickups = s.pickups.filter((p) => p.y < 1.02)

        const hit = s.obstacles.find(
          (o) => o.y > 0.75 && o.y < 0.93 && Math.abs(o.lane - s.lane) < 0.36
        )
        if (hit) {
          if (s.shield > 0) {
            s.obstacles = s.obstacles.filter((o) => o !== hit)
            s.shield = 0
            s.score += 120
          } else {
            s.phase = 'crashed'
            onCrash({ ...s })
          }
        }

        s.pickups = s.pickups.filter((p) => {
          // 磁吸收集 + 正常碰撞收集
          const inCollectRange = p.y > 0.72 && p.y < 0.98 && Math.abs(p.lane - s.lane) < 0.45
          if (inCollectRange) {
            if (p.kind === 'coin') s.score += 75
            if (p.kind === 'shield') s.shield = 8
            if (p.kind === 'magnet') s.magnet = 5
            return false
          }
          return true
        })
      }

      // Report state for HUD
      if (s.phase === 'running' || s.phase === 'paused') {
        onStateUpdate({ ...s })
      }

      // Render
      ctx.clearRect(0, 0, cw, ch)

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, ch)
      skyGrad.addColorStop(0, '#263f52')
      skyGrad.addColorStop(0.45, '#e0a35f')
      skyGrad.addColorStop(1, '#386844')
      ctx.fillStyle = skyGrad
      ctx.fillRect(0, 0, cw, ch)

      // Grass
      ctx.fillStyle = '#2d6a42'
      ctx.fillRect(0, ch * 0.48, cw, ch * 0.52)

      // Road
      const roadTop = ch * 0.16
      const roadLeft = cw * 0.12
      const roadRight = cw * 0.88
      const roadMidLeft = cw * 0.43
      const roadMidRight = cw * 0.57

      ctx.fillStyle = '#2b2e31'
      ctx.beginPath()
      ctx.moveTo(roadMidLeft, roadTop)
      ctx.lineTo(roadMidRight, roadTop)
      ctx.lineTo(roadRight, ch)
      ctx.lineTo(roadLeft, ch)
      ctx.closePath()
      ctx.fill()

      // Road edges
      ctx.strokeStyle = '#f2e7c7'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(roadLeft, ch)
      ctx.lineTo(roadMidLeft, roadTop)
      ctx.moveTo(roadRight, ch)
      ctx.lineTo(roadMidRight, roadTop)
      ctx.stroke()

      // Lane markers
      for (let lane = 1; lane < 3; lane += 1) {
        const x1 = roadLeft + (roadRight - roadLeft) * (lane / 3)
        const x2 = roadMidLeft + (roadMidRight - roadMidLeft) * (lane / 3)
        for (let seg = 0; seg < 9; seg += 1) {
          const t = (s.distance * 0.08 + seg / 9) % 1
          const y1 = roadTop + (ch - roadTop) * t
          const y2 = Math.min(ch, y1 + 36 + t * 52)
          const alpha = t * t
          ctx.strokeStyle = `rgba(255, 242, 185, ${0.82})`
          ctx.lineWidth = 2 + alpha * 5
          ctx.beginPath()
          ctx.moveTo(x2 + (x1 - x2) * t, y1)
          ctx.lineTo(x2 + (x1 - x2) * Math.min(1, t + 0.04), y2)
          ctx.stroke()
        }
      }

      // Roadside trees & lights
      s.roadside.forEach((pos, i) => {
        const y = roadTop + (ch - roadTop) * pos
        const side = i % 2 === 0 ? -1 : 1
        const xBase = side < 0 ? roadMidLeft + (roadLeft - roadMidLeft) * pos : roadMidRight + (roadRight - roadMidRight) * pos
        const scale = 0.35 + pos * 1.35
        const x = xBase + side * (28 + pos * 88)

        ctx.strokeStyle = '#2a241e'
        ctx.lineWidth = 3 * scale
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x, y - 34 * scale)
        ctx.stroke()

        ctx.fillStyle = i % 3 === 0 ? '#1f5b37' : '#2f7040'
        ctx.beginPath()
        ctx.arc(x, y - 42 * scale, 15 * scale, 0, Math.PI * 2)
        ctx.fill()

        if (i % 2 === 1) {
          ctx.strokeStyle = '#28251f'
          ctx.lineWidth = 2 * scale
          ctx.beginPath()
          ctx.moveTo(x - side * 14 * scale, y - 28 * scale)
          ctx.lineTo(x - side * 14 * scale, y - 62 * scale)
          ctx.stroke()

          ctx.fillStyle = 'rgba(255, 226, 128, 0.78)'
          ctx.beginPath()
          ctx.arc(x - side * 14 * scale, y - 66 * scale, 5 * scale, 0, Math.PI * 2)
          ctx.fill()
        }
      })

      // Perspective transform helper
      const getPos = (lane, y) => {
        const t = y
        const roadW = roadMidRight - roadMidLeft + (roadRight - roadLeft - (roadMidRight - roadMidLeft)) * t
        const laneT = Math.max(0, Math.min(2, lane)) / 2
        const laneX = 0.28 + laneT * 0.44
        return {
          x: roadMidLeft + (roadMidRight - roadMidLeft) / 2 + (cw / 2 - (roadMidLeft + (roadMidRight - roadMidLeft) / 2)) * t + (laneX - 0.5) * roadW,
          y: roadTop + (ch - roadTop) * t,
          scale: 0.24 + t * 1.05,
        }
      }

      // Pickups
      s.pickups.forEach((p) => {
        const pos = getPos(p.lane, p.y)
        ctx.fillStyle = p.kind === 'coin' ? '#f5c451' : p.kind === 'shield' ? '#75d2e8' : '#b46ef5'
        ctx.beginPath()
        ctx.arc(pos.x, pos.y, 13 * pos.scale, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#fff7d6'
        ctx.lineWidth = 2
        ctx.stroke()
      })

      // Obstacles
      s.obstacles.forEach((o) => {
        const pos = getPos(o.lane, o.y)
        drawCar(ctx, pos.x, pos.y, 52 * pos.scale, 92 * pos.scale, o.color)
      })

      // Player car
      const px = cw * LANES[Math.round(s.lane)] + (s.lane - Math.round(s.lane)) * cw * 0.2
      const py = ch * 0.84
      if (s.shield > 0) {
        ctx.strokeStyle = 'rgba(117, 210, 232, 0.78)'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.arc(px, py, 56, 0, Math.PI * 2)
        ctx.stroke()
      }
      if (s.magnet > 0) {
        ctx.strokeStyle = `rgba(180, 110, 245, ${0.3 + Math.sin(Date.now() / 200) * 0.15})`
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(px, py, 72, 0, Math.PI * 2)
        ctx.stroke()
      }
      drawCar(ctx, px, py, 58, 104, '#e55538', true)

      // Dim overlay when not running
      if (s.phase !== 'running') {
        ctx.fillStyle = 'rgba(25, 24, 20, 0.42)'
        ctx.fillRect(0, 0, cw, ch)
      }

      rafRef.current = requestAnimationFrame(loop)
    }

    resize()
    window.addEventListener('resize', resize)
    lastTimeRef.current = performance.now()
    rafRef.current = requestAnimationFrame(loop)

    return () => {
      window.removeEventListener('resize', resize)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [onCrash, onStateUpdate])

  return <canvas ref={canvasRef} className="road-canvas" />
}
