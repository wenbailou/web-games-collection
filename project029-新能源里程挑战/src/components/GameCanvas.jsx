import { useRef, useEffect, useCallback } from 'react';

// ============================================================
// CONSTANTS
// ============================================================
const LANE_COUNT = 3;
const PLAYER_Y = 0.88;
const PLAYER_WIDTH = 0.09;
const PLAYER_HEIGHT = 0.07;
const ROAD_TOP_Y = 0.35;
const ROAD_BOTTOM_Y = 1.0;
const ROAD_TOP_LEFT = 0.35;
const ROAD_TOP_RIGHT = 0.65;
const ROAD_BOTTOM_LEFT = 0.15;
const ROAD_BOTTOM_RIGHT = 0.85;
const MAX_OBSTACLES = 5;
const LANE_CHANGE_DURATION = 0.08;
const SWIPE_THRESHOLD = 40;
// const PARTICLE_POOL_SIZE = 20; // reserved for future object pool optimization
const SCREEN_SHAKE_START = 12;
const SCREEN_SHAKE_DECAY = 0.85;
const COMBO_TIMEOUT = 2.0;
const ITEM_SPAWN_INTERVAL = 4.0;
const ITEM_SPAWN_VARIANCE = 2.0;
const MAGNET_RADIUS = 0.15;
const COLLISION_Y_MIN = 0.72;
const COLLISION_Y_MAX = 0.92;
const COLLISION_LANE_DIFF = 0.36;
const PICKUP_Y_MIN = 0.70;
const PICKUP_Y_MAX = 0.95;
const PICKUP_LANE_DIFF = 0.45;

const BRAND_DEEP_GREEN = '#002D28';
const BRAND_SAND = '#CEA472';
const BRAND_UI_GREEN = '#00726D';
const BRAND_WHITE = '#FFF';

const OBSTACLE_COLORS = ['#e74c3c', '#c0392b', '#e67e22', '#95a5a6'];

const ITEM_TYPES = [
  { type: 'coin', color: '#f5c451', score: 75, label: '金币', weight: 55 },
  { type: 'shield', color: '#3498db', score: 0, label: '护盾', weight: 12 },
  { type: 'magnet', color: '#e91e63', score: 0, label: '磁铁', weight: 12 },
  { type: 'fastCharge', color: '#75d2e8', score: 0, label: '快充', weight: 8, duration: 5 },
  { type: 'autoDrive', color: '#b46ef5', score: 0, label: '自动驾驶', weight: 5, duration: 0 },
  { type: 'energyPack', color: '#4CAF50', score: 0, label: '能量包', weight: 8, duration: 5 },
];

const DIFFICULTY_CONFIG = {
  easy: {
    maxDistance: 150,
    baseSpeed: 5.5,
    obstacleInterval: 3.5,
    singleChance: 1.0,
    doubleChance: 0,
    tripleChance: 0,
    stagger: 0,
  },
  medium: {
    maxDistance: 300,
    baseSpeed: 6.3,
    obstacleInterval: 2.8,
    singleChance: 0.75,
    doubleChance: 0.25,
    tripleChance: 0,
    stagger: 0.22,
  },
  hard: {
    maxDistance: Infinity,
    baseSpeed: 7.3,
    obstacleInterval: 2.0,
    singleChance: 0.20,
    doubleChance: 0.45,
    tripleChance: 0.35,
    stagger: 0.22,
  },
};

// ============================================================
// GEOMETRY HELPERS
// ============================================================
function getRoadAtY(y) {
  const t = Math.max(0, Math.min(1, (y - ROAD_TOP_Y) / (ROAD_BOTTOM_Y - ROAD_TOP_Y)));
  return {
    left: ROAD_TOP_LEFT + (ROAD_BOTTOM_LEFT - ROAD_TOP_LEFT) * t,
    right: ROAD_TOP_RIGHT + (ROAD_BOTTOM_RIGHT - ROAD_TOP_RIGHT) * t,
  };
}

function getLaneCenterX(lane, y) {
  const road = getRoadAtY(y);
  const laneW = (road.right - road.left) / LANE_COUNT;
  return road.left + laneW * (lane + 0.5);
}

function getLaneWidthAtY(y) {
  const road = getRoadAtY(y);
  return (road.right - road.left) / LANE_COUNT;
}

function getDifficulty(distance) {
  if (distance < 150) return 'easy';
  if (distance < 300) return 'medium';
  return 'hard';
}

function getDifficultyConfig(diff) {
  return DIFFICULTY_CONFIG[diff];
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function randomInt(min, max) {
  return Math.floor(randomRange(min, max + 1));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function weightedRandom(items) {
  const total = items.reduce((sum, i) => sum + i.weight, 0);
  let r = Math.random() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

// ============================================================
// GAME STATE FACTORY
// ============================================================
function createInitialGameState() {
  return {
    phase: 'ready',
    distance: 0,
    score: 0,
    difficulty: 'easy',
    duration: 0,
    obstaclesDodged: 0,
    itemsCollected: 0,
    playerLane: 1,
    targetLane: 1,
    laneChangeProgress: 1,
    shieldActive: false,
    magnetActive: false,
    magnetTimer: 0,
    speedBoostActive: false,
    speedBoostTimer: 0,
    autoDriveActive: false,
    energyPackActive: false,
    energyPackTimer: 0,
    slowActive: false,
    slowTimer: 0,
    stopActive: false,
    stopTimer: 0,
    roadOffset: 0,
    obstacles: [],
    items: [],
    particles: [],
    floatingTexts: [],
    comboTimer: 0,
    comboCount: 0,
    screenShake: 0,
    difficultyNotification: null,
    autoDodgeUsed: false,
    lastTime: 0,
    obstacleSpawnTimer: 0,
    itemSpawnTimer: 0,
    prevDifficulty: 'easy',
  };
}

// ============================================================
// PARTICLE SYSTEM
// ============================================================
function spawnParticles(state, x, y, color, count = 20) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = randomRange(0.3, 1.0);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.0,
      decay: randomRange(1.5, 3.0),
      size: randomRange(0.008, 0.015),
      color,
    });
  }
  // Pool limit
  if (state.particles.length > 100) {
    state.particles.splice(0, state.particles.length - 100);
  }
}

function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 0.5 * dt; // gravity
    p.life -= p.decay * dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
    }
  }
}

// ============================================================
// FLOATING TEXT
// ============================================================
function addFloatingText(state, text, x, y, color = BRAND_WHITE) {
  state.floatingTexts.push({
    text,
    x,
    y,
    life: 1.0,
    decay: 1.2,
    color,
    vy: -0.3,
  });
}

function updateFloatingTexts(state, dt) {
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y += ft.vy * dt;
    ft.life -= ft.decay * dt;
    if (ft.life <= 0) {
      state.floatingTexts.splice(i, 1);
    }
  }
}

// ============================================================
// OBSTACLE SPAWNING
// ============================================================
function spawnObstacleGroup(state, config) {
  if (state.obstacles.length >= MAX_OBSTACLES) return;

  const roll = Math.random();
  let count = 1;
  let stagger = 0;
  if (roll < config.tripleChance) {
    count = 3;
    stagger = config.stagger;
  } else if (roll < config.tripleChance + config.doubleChance) {
    count = 2;
    stagger = config.stagger;
  }

  const lanes = [];
  const available = [0, 1, 2];
  for (let i = 0; i < count && available.length > 0; i++) {
    const idx = randomInt(0, available.length - 1);
    lanes.push(available[idx]);
    available.splice(idx, 1);
  }

  // Determine if this is a special obstacle type
  const typeRoll = Math.random();
  let obstacleType;
  if (typeRoll < 0.4) {
    obstacleType = 'gas';
  } else if (typeRoll < 0.7) {
    obstacleType = 'charger';
  } else {
    obstacleType = 'traffic';
  }

  const typeConfig = {
    gas: { color: '#e74c3c', score: -20, effect: null },
    charger: { color: '#95a5a6', score: 0, effect: 'slow', duration: 3 },
    traffic: { color: '#e67e22', score: 0, effect: 'stop', duration: 1.5 },
  };

  const tc = typeConfig[obstacleType];

  lanes.forEach((lane, idx) => {
    const y = ROAD_TOP_Y + 0.02 + idx * stagger * 0.15;
    const x = getLaneCenterX(lane, y);
    const laneW = getLaneWidthAtY(y);
    const size = laneW * 0.8;
    const color = OBSTACLE_COLORS[randomInt(0, OBSTACLE_COLORS.length - 1)];

    state.obstacles.push({
      x,
      y,
      lane,
      width: size,
      height: size * 0.6,
      color,
      type: obstacleType,
      effect: tc.effect,
      effectDuration: tc.duration,
      score: tc.score,
      speed: 0,
    });
  });
}

// ============================================================
// ITEM SPAWNING
// ============================================================
function spawnItem(state) {
  const lane = randomInt(0, 2);
  const y = ROAD_TOP_Y + 0.02;
  const x = getLaneCenterX(lane, y);
  const laneW = getLaneWidthAtY(y);
  const size = laneW * 0.6;

  const itemDef = weightedRandom(ITEM_TYPES);
  state.items.push({
    x,
    y,
    lane,
    width: size,
    height: size,
    type: itemDef.type,
    color: itemDef.color,
    score: itemDef.score,
    speed: 0,
  });
}

// ============================================================
// COLLISION DETECTION
// ============================================================
function checkCollisions(state) {
  const playerX = getLaneCenterX(state.playerLane, PLAYER_Y);
  const playerY = PLAYER_Y;
  const playerHalfW = PLAYER_WIDTH * 0.4;
  const playerHalfH = PLAYER_HEIGHT * 0.4;

  // Check obstacles
  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    const obs = state.obstacles[i];

    // Update obstacle position to current frame
    const obsX = getLaneCenterX(obs.lane, obs.y);
    const obsHalfW = obs.width * 0.4;
    const obsHalfH = obs.height * 0.4;

    // AABB collision check
    const dx = Math.abs(playerX - obsX);
    const dy = Math.abs(playerY - obs.y);

    if (dx < (playerHalfW + obsHalfW) * 1.2 && dy < (playerHalfH + obsHalfH) * 1.2) {
      // Collision!
      if (state.shieldActive) {
        // Shield absorbs
        state.shieldActive = false;
        state.score += 120;
        addFloatingText(state, '+120 护盾!', obsX, obs.y, '#3498db');
        spawnParticles(state, obsX, obs.y, '#3498db', 20);
        state.obstacles.splice(i, 1);
        state.obstaclesDodged++;
        continue;
      }

      if (state.autoDriveActive && !state.autoDodgeUsed) {
        // Auto-dodge: find safe lane
        const safeLane = findSafeLane(state, obs.lane);
        if (safeLane >= 0) {
          state.targetLane = safeLane;
          state.laneChangeProgress = 0;
          state.autoDodgeUsed = true;
          addFloatingText(state, '自动闪避!', playerX, playerY - 0.05, '#b46ef5');
          continue;
        }
      }

      // Take damage
      state.screenShake = SCREEN_SHAKE_START;
      spawnParticles(state, playerX, playerY, '#ff4444', 25);
      addFloatingText(state, `-${Math.abs(obs.score)}`, obsX, obs.y, '#ff4444');
      state.score += obs.score;

      // Apply effect
      if (obs.effect === 'slow') {
        state.slowActive = true;
        state.slowTimer = obs.effectDuration;
      } else if (obs.effect === 'stop') {
        state.stopActive = true;
        state.stopTimer = obs.effectDuration;
      }

      state.obstacles.splice(i, 1);
      state.comboCount = 0;

      // Game over
      state.phase = 'gameover';
      return;
    }
  }

  // Check items
  for (let i = state.items.length - 1; i >= 0; i--) {
    const item = state.items[i];
    const itemX = getLaneCenterX(item.lane, item.y);
    const dx = Math.abs(playerX - itemX);

    // 道具的可拾取范围：水平在同车道内，垂直在玩家附近
    if (dx < PICKUP_LANE_DIFF && item.y > 0.75 && item.y < 0.95) {
      // Collect item
      state.itemsCollected++;
      state.comboCount++;
      state.comboTimer = COMBO_TIMEOUT;

      spawnParticles(state, itemX, item.y, item.color, 15);
      addFloatingText(state, `+${item.score}`, itemX, item.y, item.color);

      if (item.type === 'coin') {
        state.score += item.score;
      } else if (item.type === 'shield') {
        state.shieldActive = true;
        addFloatingText(state, '护盾!', itemX, item.y - 0.03, '#3498db');
      } else if (item.type === 'magnet') {
        state.magnetActive = true;
        state.magnetTimer = 5;
        addFloatingText(state, '磁铁!', itemX, item.y - 0.03, '#e91e63');
      } else if (item.type === 'fastCharge') {
        state.speedBoostActive = true;
        state.speedBoostTimer = 5;
        addFloatingText(state, '快充补给!', itemX, item.y - 0.03, '#75d2e8');
      } else if (item.type === 'autoDrive') {
        state.autoDriveActive = true;
        state.autoDodgeUsed = false;
        addFloatingText(state, '智能驾驶!', itemX, item.y - 0.03, '#b46ef5');
      } else if (item.type === 'energyPack') {
        state.energyPackActive = true;
        state.energyPackTimer = 5;
        addFloatingText(state, '能量包!', itemX, item.y - 0.03, '#4CAF50');
      }

      state.items.splice(i, 1);

      if (state.comboCount >= 3) {
        addFloatingText(state, `COMBO x${state.comboCount}!`, playerX, playerY - 0.08, '#f5c451');
      }
    }
  }
}

function findSafeLane(state, blockedLane) {
  const safe = [];
  for (let l = 0; l < LANE_COUNT; l++) {
    if (l === blockedLane) continue;
    // Check if any obstacle is close in this lane
    const laneX = getLaneCenterX(l, PLAYER_Y);
    let blocked = false;
    for (const obs of state.obstacles) {
      const obsX = getLaneCenterX(obs.lane, obs.y);
      const dx = Math.abs(laneX - obsX);
      const dy = Math.abs(PLAYER_Y - obs.y);
      if (dx < COLLISION_LANE_DIFF && dy < 0.25) {
        blocked = true;
        break;
      }
    }
    if (!blocked) safe.push(l);
  }
  return safe.length > 0 ? safe[randomInt(0, safe.length - 1)] : -1;
}

// ============================================================
// MAIN UPDATE
// ============================================================
function updateGame(state, dt) {
  if (state.phase !== 'playing') return;

  state.duration += dt;

  // Difficulty
  const newDiff = getDifficulty(state.distance);
  if (newDiff !== state.difficulty) {
    state.prevDifficulty = state.difficulty;
    state.difficulty = newDiff;
    const diffLabels = { easy: '简单', medium: '中等', hard: '困难' };
    state.difficultyNotification = {
      text: `难度提升: ${diffLabels[state.difficulty]}`,
      timer: 2.0,
      alpha: 1.0,
    };
  }

  // Difficulty notification
  if (state.difficultyNotification) {
    state.difficultyNotification.timer -= dt;
    if (state.difficultyNotification.timer < 1.0) {
      state.difficultyNotification.alpha = Math.max(0, state.difficultyNotification.timer);
    }
    if (state.difficultyNotification.timer <= 0) {
      state.difficultyNotification = null;
    }
  }

  const config = getDifficultyConfig(state.difficulty);

  // Speed calculation
  let speed = config.baseSpeed;
  if (state.speedBoostActive) speed *= 1.8;
  if (state.slowActive) speed *= 0.4;
  if (state.stopActive) speed = 0;

  // Distance
  const distIncrement = speed * dt;
  state.distance += distIncrement;

  // Score for distance
  state.score += distIncrement * 0.5;

  if (state.energyPackActive) {
    state.distance += distIncrement; // double mileage
  }

  // Road scroll
  state.roadOffset += speed * dt;

  // Lane change
  if (state.laneChangeProgress < 1) {
    state.laneChangeProgress = Math.min(1, state.laneChangeProgress + dt / LANE_CHANGE_DURATION);
  }

  // Powerup timers
  if (state.speedBoostActive) {
    state.speedBoostTimer -= dt;
    if (state.speedBoostTimer <= 0) state.speedBoostActive = false;
  }
  if (state.energyPackActive) {
    state.energyPackTimer -= dt;
    if (state.energyPackTimer <= 0) state.energyPackActive = false;
  }
  if (state.magnetActive) {
    state.magnetTimer -= dt;
    if (state.magnetTimer <= 0) state.magnetActive = false;
  }
  if (state.slowActive) {
    state.slowTimer -= dt;
    if (state.slowTimer <= 0) state.slowActive = false;
  }
  if (state.stopActive) {
    state.stopTimer -= dt;
    if (state.stopTimer <= 0) state.stopActive = false;
  }

  // Auto-drive recharges after use
  if (state.autoDriveActive && state.autoDodgeUsed) {
    state.autoDriveActive = false;
    state.autoDodgeUsed = false;
  }

  // Combo timer
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.comboCount = 0;
    }
  }

  // Spawn obstacles
  state.obstacleSpawnTimer -= dt;
  if (state.obstacleSpawnTimer <= 0) {
    spawnObstacleGroup(state, config);
    state.obstacleSpawnTimer = config.obstacleInterval + randomRange(-0.5, 0.5);
  }

  // Spawn items
  state.itemSpawnTimer -= dt;
  if (state.itemSpawnTimer <= 0) {
    spawnItem(state);
    state.itemSpawnTimer = ITEM_SPAWN_INTERVAL + randomRange(-ITEM_SPAWN_VARIANCE, ITEM_SPAWN_VARIANCE);
  }

  // Move obstacles
  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    const obs = state.obstacles[i];
    obs.y += speed * dt * 0.09;
    // Update x position based on current y
    obs.x = getLaneCenterX(obs.lane, obs.y);
    const laneW = getLaneWidthAtY(obs.y);
    obs.width = laneW * 0.8;
    obs.height = obs.width * 0.6;

    if (obs.y > 1.05) {
      state.obstacles.splice(i, 1);
      state.obstaclesDodged++;
    }
  }

  // Move items
  for (let i = state.items.length - 1; i >= 0; i--) {
    const item = state.items[i];
    item.y += speed * dt * 0.09;
    item.x = getLaneCenterX(item.lane, item.y);
    const laneW = getLaneWidthAtY(item.y);
    item.width = laneW * 0.6;
    item.height = item.width;

    if (item.y > 1.1) {
      state.items.splice(i, 1);
    }
  }

  // Magnet: attract nearby items (coins and powerups)
  if (state.magnetActive) {
    const playerX = getLaneCenterX(state.playerLane, PLAYER_Y);
    for (const item of state.items) {
      const dx = playerX - item.x;
      const dy = PLAYER_Y - item.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < MAGNET_RADIUS && dist > 0.01) {
        item.x += dx * dt * 3;
        item.y += dy * dt * 3;
      }
    }
  }

  // Update particles
  updateParticles(state, dt);

  // Update floating texts
  updateFloatingTexts(state, dt);

  // Screen shake decay
  if (state.screenShake > 0.5) {
    state.screenShake *= SCREEN_SHAKE_DECAY;
  } else {
    state.screenShake = 0;
  }

  // Obstacle dodge count also tracks obstacles that pass safely
}

// ============================================================
// DRAWING FUNCTIONS
// ============================================================
function drawBackground(ctx, w, h) {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, '#1a2a3a');
  gradient.addColorStop(0.4, '#e0a35f');
  gradient.addColorStop(0.7, '#386844');
  gradient.addColorStop(1, '#2d5a35');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

function drawRoad(ctx, w, h) {
  const topY = ROAD_TOP_Y * h;
  const botY = ROAD_BOTTOM_Y * h;
  const topL = ROAD_TOP_LEFT * w;
  const topR = ROAD_TOP_RIGHT * w;
  const botL = ROAD_BOTTOM_LEFT * w;
  const botR = ROAD_BOTTOM_RIGHT * w;

  // Road surface
  ctx.beginPath();
  ctx.moveTo(topL, topY);
  ctx.lineTo(topR, topY);
  ctx.lineTo(botR, botY);
  ctx.lineTo(botL, botY);
  ctx.closePath();

  const roadGrad = ctx.createLinearGradient(0, topY, 0, botY);
  roadGrad.addColorStop(0, '#555555');
  roadGrad.addColorStop(0.5, '#666666');
  roadGrad.addColorStop(1, '#777777');
  ctx.fillStyle = roadGrad;
  ctx.fill();

  // Road edges
  ctx.strokeStyle = BRAND_WHITE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(topL, topY);
  ctx.lineTo(botL, botY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(topR, topY);
  ctx.lineTo(botR, botY);
  ctx.stroke();

  // Grass / side strips
  ctx.fillStyle = '#2d5a32';
  ctx.fillRect(0, topY, topL, botY - topY);
  ctx.fillRect(topR, topY, w - topR, botY - topY);
}

function drawRoadMarkings(ctx, w, h, state) {
  const dashCount = 12;
  const dashHeight = 0.03 * h;
  const roadTopY = ROAD_TOP_Y * h;
  const roadBotY = ROAD_BOTTOM_Y * h;
  const roadHeight = roadBotY - roadTopY;
  const spacing = roadHeight / dashCount;

  for (let i = 0; i < dashCount; i++) {
    const rawY = roadTopY + i * spacing + (state.roadOffset * h * 0.01) % spacing;
    const y = ((rawY - roadTopY) % roadHeight) + roadTopY;
    if (y < roadTopY) continue;

    const t = (y - roadTopY) / roadHeight;

    for (let lane = 1; lane < LANE_COUNT; lane++) {
      const roadLeft = ROAD_TOP_LEFT + (ROAD_BOTTOM_LEFT - ROAD_TOP_LEFT) * t;
      const roadRight = ROAD_TOP_RIGHT + (ROAD_BOTTOM_RIGHT - ROAD_TOP_RIGHT) * t;
      const laneW = (roadRight - roadLeft) / LANE_COUNT;
      const x = (roadLeft + laneW * lane) * w;

      // Perspective dash size
      const dashW = Math.max(2, 4 * (0.3 + t * 0.7));
      const dashH = Math.max(4, dashHeight * (0.3 + t * 0.7));
      const alpha = 0.3 + t * 0.5;

      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(x - dashW / 2, y, dashW, dashH);
    }
  }
}

function drawObstacle(ctx, w, h, obs) {
  const x = obs.x * w;
  const y = obs.y * h;
  const bw = obs.width * w;
  const bh = obs.height * h;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.roundRect(x - bw / 2 + 3, y - bh / 2 + 3, bw, bh, 4);
  ctx.fill();

  // Body
  ctx.fillStyle = obs.color;
  ctx.beginPath();
  ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 4);
  ctx.fill();

  // Windows
  const winW = bw * 0.5;
  const winH = bh * 0.25;
  ctx.fillStyle = 'rgba(200, 230, 255, 0.6)';
  ctx.beginPath();
  ctx.roundRect(x - winW / 2, y - bh / 2 + bh * 0.15, winW, winH, 2);
  ctx.fill();

  // Rear window
  ctx.fillStyle = 'rgba(200, 230, 255, 0.4)';
  ctx.beginPath();
  ctx.roundRect(x - winW / 2, y - bh / 2 + bh * 0.55, winW, winH * 0.7, 2);
  ctx.fill();

  // Wheels
  const wheelW = bw * 0.15;
  const wheelH = bh * 0.15;
  ctx.fillStyle = '#222';
  ctx.fillRect(x - bw / 2 - wheelW / 2, y - bh / 2 + bh * 0.1, wheelW, wheelH);
  ctx.fillRect(x + bw / 2 - wheelW / 2, y - bh / 2 + bh * 0.1, wheelW, wheelH);
  ctx.fillRect(x - bw / 2 - wheelW / 2, y + bh / 2 - bh * 0.2, wheelW, wheelH);
  ctx.fillRect(x + bw / 2 - wheelW / 2, y + bh / 2 - bh * 0.2, wheelW, wheelH);

  // Type indicator
  if (obs.type === 'gas') {
    // Flame decal
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath();
    ctx.arc(x, y - bh * 0.05, bw * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (obs.type === 'charger') {
    // Lightning bolt
    ctx.fillStyle = '#ff0';
    ctx.font = `${bw * 0.5}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y + bh * 0.1);
  } else if (obs.type === 'traffic') {
    // Traffic icon
    ctx.fillStyle = '#ff4444';
    ctx.beginPath();
    ctx.arc(x, y - bh * 0.05, bw * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawItem(ctx, w, h, item) {
  const x = item.x * w;
  const y = item.y * h;
  const size = item.width * w;

  // Glow effect
  ctx.save();
  ctx.globalAlpha = 0.3 + Math.sin(Date.now() / 200) * 0.15;
  ctx.fillStyle = item.color;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Main shape
  ctx.save();
  ctx.shadowColor = item.color;
  ctx.shadowBlur = 10;

  if (item.type === 'coin') {
    // Coin: circle with inner detail
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d4a830';
    ctx.beginPath();
    ctx.arc(x, y, size * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5d76e';
    ctx.font = `${size * 0.35}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', x, y);
  } else if (item.type === 'shield') {
    // Shield icon
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.moveTo(x, y - size * 0.4);
    ctx.lineTo(x + size * 0.4, y - size * 0.2);
    ctx.lineTo(x + size * 0.4, y + size * 0.1);
    ctx.lineTo(x, y + size * 0.4);
    ctx.lineTo(x - size * 0.4, y + size * 0.1);
    ctx.lineTo(x - size * 0.4, y - size * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = BRAND_WHITE;
    ctx.font = `${size * 0.3}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', x, y + 1);
  } else if (item.type === 'magnet') {
    // Magnet icon
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.roundRect(x - size * 0.25, y - size * 0.35, size * 0.5, size * 0.7, 4);
    ctx.fill();
    ctx.fillStyle = BRAND_WHITE;
    ctx.fillRect(x - size * 0.15, y - size * 0.35, size * 0.1, size * 0.3);
    ctx.fillRect(x + size * 0.05, y - size * 0.35, size * 0.1, size * 0.3);
  } else if (item.type === 'fastCharge') {
    // Lightning bolt (快充)
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.moveTo(x + size * 0.1, y - size * 0.4);
    ctx.lineTo(x - size * 0.2, y + size * 0.05);
    ctx.lineTo(x, y + size * 0.05);
    ctx.lineTo(x - size * 0.1, y + size * 0.4);
    ctx.lineTo(x + size * 0.2, y - size * 0.05);
    ctx.lineTo(x, y - size * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = BRAND_WHITE;
    ctx.font = `${size * 0.22}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('快充', x, y + size * 0.3);
  } else if (item.type === 'autoDrive') {
    // Steering wheel (自动驾驶)
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BRAND_WHITE;
    ctx.lineWidth = size * 0.05;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    // 三个辐条
    for (let a = 0; a < 3; a++) {
      const angle = a * Math.PI * 2 / 3 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * size * 0.35, y + Math.sin(angle) * size * 0.35);
      ctx.stroke();
    }
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.type === 'energyPack') {
    // Battery (能量包)
    ctx.fillStyle = item.color;
    ctx.roundRect(x - size * 0.3, y - size * 0.25, size * 0.6, size * 0.5, 4);
    ctx.fill();
    // 电池正极
    ctx.fillRect(x + size * 0.3, y - size * 0.1, size * 0.08, size * 0.2);
    // 电量条
    ctx.fillStyle = BRAND_WHITE;
    ctx.fillRect(x - size * 0.22, y - size * 0.15, size * 0.44, size * 0.3);
    ctx.fillStyle = item.color;
    ctx.fillRect(x - size * 0.18, y - size * 0.1, size * 0.36, size * 0.2);
    ctx.fillStyle = BRAND_WHITE;
    ctx.font = `${size * 0.18}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', x, y);
  }

  ctx.restore();
}

function drawPlayer(ctx, w, h, state) {
  // Smooth lane change interpolation
  const displayLane = state.laneChangeProgress < 1
    ? lerp(state._prevLane || state.playerLane, state.playerLane, state.laneChangeProgress)
    : state.playerLane;

  const px = getLaneCenterX(displayLane, PLAYER_Y) * w;
  const py = PLAYER_Y * h;
  const pw = PLAYER_WIDTH * w;
  const ph = PLAYER_HEIGHT * h;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.roundRect(px - pw / 2 + 4, py - ph / 2 + 4, pw, ph, 8);
  ctx.fill();

  // Car body
  ctx.fillStyle = BRAND_UI_GREEN;
  ctx.beginPath();
  ctx.roundRect(px - pw / 2, py - ph / 2, pw, ph, 8);
  ctx.fill();

  // Body highlight
  const bodyGrad = ctx.createLinearGradient(px, py - ph / 2, px, py + ph / 2);
  bodyGrad.addColorStop(0, 'rgba(255,255,255,0.2)');
  bodyGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
  bodyGrad.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(px - pw / 2, py - ph / 2, pw, ph, 8);
  ctx.fill();

  // Windshield
  const wsW = pw * 0.55;
  const wsH = ph * 0.25;
  ctx.fillStyle = 'rgba(180, 220, 255, 0.7)';
  ctx.beginPath();
  ctx.roundRect(px - wsW / 2, py - ph / 2 + ph * 0.12, wsW, wsH, 4);
  ctx.fill();

  // Rear window
  ctx.fillStyle = 'rgba(180, 220, 255, 0.4)';
  ctx.beginPath();
  ctx.roundRect(px - wsW * 0.7 / 2, py - ph / 2 + ph * 0.55, wsW * 0.7, wsH * 0.6, 3);
  ctx.fill();

  // Front lights
  ctx.fillStyle = '#ffffcc';
  ctx.shadowColor = '#ffffcc';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(px - pw * 0.28, py - ph / 2 + ph * 0.05, pw * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px + pw * 0.28, py - ph / 2 + ph * 0.05, pw * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Rear lights
  ctx.fillStyle = '#ff3333';
  ctx.shadowColor = '#ff3333';
  ctx.shadowBlur = 4;
  ctx.beginPath();
  ctx.arc(px - pw * 0.28, py + ph / 2 - ph * 0.05, pw * 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px + pw * 0.28, py + ph / 2 - ph * 0.05, pw * 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Wheels
  const wheelW = pw * 0.12;
  const wheelH = ph * 0.18;
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.roundRect(px - pw / 2 - wheelW * 0.3, py - ph / 2 + ph * 0.1, wheelW, wheelH, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(px + pw / 2 - wheelW * 0.7, py - ph / 2 + ph * 0.1, wheelW, wheelH, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(px - pw / 2 - wheelW * 0.3, py + ph / 2 - ph * 0.25, wheelW, wheelH, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(px + pw / 2 - wheelW * 0.7, py + ph / 2 - ph * 0.25, wheelW, wheelH, 2);
  ctx.fill();

  // Shield glow
  if (state.shieldActive) {
    ctx.save();
    ctx.strokeStyle = 'rgba(52, 152, 219, 0.6)';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#3498db';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(px, py, pw * 0.7 + Math.sin(Date.now() / 150) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Speed boost trail
  if (state.speedBoostActive) {
    ctx.save();
    ctx.fillStyle = 'rgba(117, 210, 232, 0.3)';
    ctx.beginPath();
    ctx.moveTo(px - pw * 0.3, py + ph / 2);
    ctx.lineTo(px, py + ph / 2 + ph * 0.5);
    ctx.lineTo(px + pw * 0.3, py + ph / 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, w, h, particles) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, p.size * w * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFloatingTexts(ctx, w, h, texts) {
  for (const ft of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.fillStyle = ft.color;
    ctx.font = `bold ${20 * (0.8 + ft.life * 0.2)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 4;
    ctx.fillText(ft.text, ft.x * w, ft.y * h);
    ctx.restore();
  }
}

function drawHUD(ctx, w, h, state, playsLeft, nickname) {
  // Top bar background
  ctx.save();
  ctx.fillStyle = 'rgba(0, 45, 40, 0.7)';
  ctx.fillRect(0, 0, w, h * 0.08);

  // Nickname (top left, small)
  if (nickname) {
    ctx.fillStyle = BRAND_SAND;
    ctx.font = `bold ${11}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(nickname, 10, h * 0.02);
  }

  ctx.fillStyle = BRAND_WHITE;
  ctx.font = `bold ${16}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // Mileage
  ctx.fillStyle = BRAND_SAND;
  ctx.font = `bold ${18}px sans-serif`;
  ctx.fillText(`${state.distance.toFixed(1)} km`, 10, h * 0.055);

  // Score
  ctx.fillStyle = BRAND_WHITE;
  ctx.font = `14px sans-serif`;
  ctx.fillText(`得分: ${Math.floor(state.score)}`, w * 0.3, h * 0.04);

  // Difficulty badge
  const diffLabels = { easy: '简单', medium: '中等', hard: '困难' };
  const diffColors = { easy: '#4CAF50', medium: '#FF9800', hard: '#f44336' };
  ctx.fillStyle = diffColors[state.difficulty];
  ctx.font = `bold ${12}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.beginPath();
  ctx.roundRect(w * 0.58 - 25, h * 0.015, 50, h * 0.05, 4);
  ctx.fill();
  ctx.fillStyle = BRAND_WHITE;
  ctx.fillText(diffLabels[state.difficulty], w * 0.58, h * 0.04);

  // Speed indicator
  ctx.textAlign = 'right';
  ctx.fillStyle = BRAND_WHITE;
  ctx.font = `12px sans-serif`;
  const config = getDifficultyConfig(state.difficulty);
  let displaySpeed = config.baseSpeed;
  if (state.speedBoostActive) displaySpeed *= 1.8;
  if (state.slowActive) displaySpeed *= 0.4;
  ctx.fillText(`${displaySpeed.toFixed(1)} km/h`, w - 10, h * 0.04);

  // Plays left
  ctx.fillStyle = BRAND_SAND;
  ctx.font = `bold ${12}px sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText(`剩余: ${playsLeft ?? 0}次`, w - 10, h * 0.075);

  // Powerup indicators (bottom of HUD bar)
  let puIndex = 0;
  const renderPowerup = (active, timer, color, label) => {
    if (!active) return;
    const bx = w * 0.75 + puIndex * 70;
    const by = h * 0.015;
    const bw = 60;
    const bh = h * 0.05;

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 4);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.font = `10px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, bx + bw / 2, by + bh / 2);

    if (timer > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(bx, by + bh - 3, bw * (timer / 5), 3);
      ctx.fillStyle = color;
      ctx.fillRect(bx, by + bh - 3, bw * (timer / 5), 3);
    }
    puIndex++;
  };

  renderPowerup(state.shieldActive, 0, '#3498db', '护盾');
  renderPowerup(state.speedBoostActive, state.speedBoostTimer, '#75d2e8', '快充');
  renderPowerup(state.autoDriveActive, 0, '#b46ef5', '智驾');
  renderPowerup(state.energyPackActive, state.energyPackTimer, '#4CAF50', '能量');
  renderPowerup(state.magnetActive, state.magnetTimer, '#e91e63', '磁铁');
  renderPowerup(state.slowActive, state.slowTimer, '#95a5a6', '减速');
  renderPowerup(state.stopActive, state.stopTimer, '#e67e22', '停止');

  // Combo
  if (state.comboCount >= 2) {
    ctx.fillStyle = '#f5c451';
    ctx.font = `bold ${14}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`COMBO x${state.comboCount}`, 10, h * 0.075);
  }

  ctx.restore();
}

function drawDifficultyNotification(ctx, w, h, notification) {
  ctx.save();
  ctx.globalAlpha = notification.alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, h * 0.35, w, h * 0.1);

  ctx.fillStyle = BRAND_SAND;
  ctx.font = `bold ${28}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(notification.text, w / 2, h * 0.4);
  ctx.restore();
}

function drawPauseOverlay(ctx, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = BRAND_WHITE;
  ctx.font = `bold ${36}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('暂停', w / 2, h / 2 - 20);

  ctx.font = `16px sans-serif`;
  ctx.fillStyle = BRAND_SAND;
  ctx.fillText('按空格键继续', w / 2, h / 2 + 30);
  ctx.restore();
}

function drawGameOver(ctx, w, h, state) {
  // This is a fallback canvas-based game over (modal is the primary)
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = BRAND_WHITE;
  ctx.font = `bold ${40}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('游戏结束', w / 2, h * 0.3);

  ctx.font = `24px sans-serif`;
  ctx.fillStyle = BRAND_SAND;
  ctx.fillText(`${state.distance.toFixed(1)} km`, w / 2, h * 0.4);

  ctx.fillText(`得分: ${Math.floor(state.score)}`, w / 2, h * 0.48);
  ctx.restore();
}

// ============================================================
// MAIN DRAW
// ============================================================
function draw(ctx, state, w, h, playsLeft, nickname) {
  ctx.save();

  // Screen shake
  if (state.screenShake > 0.5) {
    const sx = (Math.random() - 0.5) * state.screenShake;
    const sy = (Math.random() - 0.5) * state.screenShake;
    ctx.translate(sx, sy);
  }

  // Clear
  ctx.clearRect(0, 0, w, h);

  // Layers
  drawBackground(ctx, w, h);
  drawRoad(ctx, w, h);
  drawRoadMarkings(ctx, w, h, state);

  // Obstacles
  for (const obs of state.obstacles) {
    drawObstacle(ctx, w, h, obs);
  }

  // Items
  for (const item of state.items) {
    drawItem(ctx, w, h, item);
  }

  // Player
  drawPlayer(ctx, w, h, state);

  // Particles
  drawParticles(ctx, w, h, state.particles);

  // Floating texts
  drawFloatingTexts(ctx, w, h, state.floatingTexts);

  // HUD
  drawHUD(ctx, w, h, state, playsLeft, nickname);

  // Difficulty notification
  if (state.difficultyNotification) {
    drawDifficultyNotification(ctx, w, h, state.difficultyNotification);
  }

  // Pause overlay
  if (state.phase === 'paused') {
    drawPauseOverlay(ctx, w, h);
  }

  // Game over (canvas fallback)
  if (state.phase === 'gameover') {
    drawGameOver(ctx, w, h, state);
  }

  ctx.restore();
}

// ============================================================
// CANVAS POLYFILL (iOS Safari < 15.4 compatibility)
// ============================================================
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const radius = Array.isArray(r) ? r : [r, r, r, r];
    const [tl = 0, tr = 0, br = 0, bl = 0] = radius;
    this.moveTo(x + tl, y);
    this.lineTo(x + w - tr, y);
    this.quadraticCurveTo(x + w, y, x + w, y + tr);
    this.lineTo(x + w, y + h - br);
    this.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    this.lineTo(x + bl, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - bl);
    this.lineTo(x, y + tl);
    this.quadraticCurveTo(x, y, x + tl, y);
    this.closePath();
    return this;
  };
}

// ============================================================
// REACT COMPONENT
// ============================================================
function GameCanvas({ nickname, onGameEnd, playsLeft, gameStarted }) {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const rafRef = useRef(null);
  const containerRef = useRef(null);
  const onGameEndRef = useRef(onGameEnd);
  const playsLeftRef = useRef(playsLeft);
  const nicknameRef = useRef(nickname);
  const gameOverFiredRef = useRef(false);
  const gameStartedRef = useRef(gameStarted);

  // Keep refs in sync with latest props
  useEffect(() => { onGameEndRef.current = onGameEnd; }, [onGameEnd]);
  useEffect(() => { playsLeftRef.current = playsLeft; }, [playsLeft]);
  useEffect(() => { nicknameRef.current = nickname; }, [nickname]);
  useEffect(() => {
    gameStartedRef.current = gameStarted;
    // When gameStarted becomes true, ensure the game state is in 'playing' mode
    if (gameStarted && gameRef.current && gameRef.current.phase === 'ready') {
      gameRef.current.phase = 'playing';
    }
  }, [gameStarted]);

  const handleGameEnd = useCallback((state) => {
    if (gameOverFiredRef.current) return;
    gameOverFiredRef.current = true;
    const finalState = {
      distance: state.distance,
      score: Math.floor(state.score),
      difficulty: state.difficulty,
      duration: state.duration,
      obstaclesDodged: state.obstaclesDodged,
      itemsCollected: state.itemsCollected,
      usedRevive: false,
    };
    onGameEndRef.current && onGameEndRef.current(finalState);
  }, []);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e) => {
      const gs = gameRef.current;
      if (!gs || gs.phase === 'gameover') return;

      if (e.key === ' ' || e.key === 'Space') {
        e.preventDefault();
        gs.phase = gs.phase === 'paused' ? 'playing' : 'paused';
        return;
      }

      if (gs.phase !== 'playing') return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (gs.targetLane > 0) {
          gs._prevLane = gs.playerLane;
          gs.targetLane--;
          gs.playerLane = gs.targetLane;
          gs.laneChangeProgress = 0;
        }
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (gs.targetLane < LANE_COUNT - 1) {
          gs._prevLane = gs.playerLane;
          gs.targetLane++;
          gs.playerLane = gs.targetLane;
          gs.laneChangeProgress = 0;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Touch controls
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;

    const handleTouchStart = (e) => {
      const touch = e.touches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      touchStartTime = Date.now();
    };

    const handleTouchEnd = (e) => {
      const gs = gameRef.current;
      if (!gs || gs.phase === 'gameover') return;

      const touch = e.changedTouches[0];
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      const dt = Date.now() - touchStartTime;

      if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && dt < 300) {
        // Tap to pause/resume
        gs.phase = gs.phase === 'paused' ? 'playing' : 'paused';
        return;
      }

      if (gs.phase !== 'playing') return;

      if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
        // Horizontal swipe
        if (dx > 0 && gs.targetLane < LANE_COUNT - 1) {
          gs._prevLane = gs.playerLane;
          gs.targetLane++;
          gs.playerLane = gs.targetLane;
          gs.laneChangeProgress = 0;
        } else if (dx < 0 && gs.targetLane > 0) {
          gs._prevLane = gs.playerLane;
          gs.targetLane--;
          gs.playerLane = gs.targetLane;
          gs.laneChangeProgress = 0;
        }
      } else if (Math.abs(dy) > SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        // Vertical swipe to pause
        gs.phase = gs.phase === 'paused' ? 'playing' : 'paused';
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchend', handleTouchEnd);
    };
  }, []);

  // Main game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const state = createInitialGameState();
    gameRef.current = state;

    // Handle resize
    const resize = () => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    // Game loop
    let lastTime = 0;

    const loop = (timestamp) => {
      if (!lastTime) lastTime = timestamp;
      const rawDt = Math.min((timestamp - lastTime) / 1000, 0.05);
      lastTime = timestamp;

      const gs = gameRef.current;
      if (!gs) return;

      // Transition from 'ready' to 'playing' when gameStarted is true
      if (gs.phase === 'ready' && gameStartedRef.current) {
        gs.phase = 'playing';
      }

      if (gs.phase === 'playing') {
        updateGame(gs, rawDt);
        checkCollisions(gs);

        // Check game over
        if (gs.phase === 'gameover') {
          handleGameEnd(gs);
          return; // Stop the rAF loop after game over
        }
      }
      // 'ready' state: just render, don't update game logic

      const w = canvas.width / (window.devicePixelRatio || 1);
      const h = canvas.height / (window.devicePixelRatio || 1);
      draw(ctx, gs, w, h, playsLeftRef.current, nicknameRef.current);
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
      gameRef.current = null;
    };
  }, [handleGameEnd]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        touchAction: 'none',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      />
    </div>
  );
}

export default GameCanvas;