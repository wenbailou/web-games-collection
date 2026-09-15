import { useRef } from 'react';

// Brand colors from specification
const BRAND = {
  deepGreen: '#002D28',
  sand: '#CEA472',
  uiGreen: '#00726D',
  white: '#FFF',
};

const DIFFICULTY_LABELS = {
  easy: '简单模式',
  medium: '中等难度',
  hard: '困难挑战',
};

const DIFFICULTY_COLORS = {
  easy: '#4CAF50',
  medium: '#FF9800',
  hard: '#f44336',
};

const POWERUP_LABELS = {
  shield: '护盾',
  speedBoost: '快充',
  energyPack: '能量包',
  magnet: '磁铁',
  slow: '减速',
  stop: '停止',
};

const POWERUP_COLORS = {
  shield: '#3498db',
  speedBoost: '#75d2e8',
  energyPack: '#4CAF50',
  magnet: '#e91e63',
  slow: '#95a5a6',
  stop: '#e67e22',
};

function PowerupBar({ name, active, timer }) {
  if (!active) return null;

  const maxTime = 5;
  const percentage = (timer / maxTime) * 100;
  const color = POWERUP_COLORS[name];

  return (
    <div style={styles.powerupContainer}>
      <div style={styles.powerupLabel}>
        <span style={{ color }}>{POWERUP_LABELS[name]}</span>
      </div>
      {timer > 0 && (
        <div style={styles.powerupBarBackground}>
          <div
            style={{
              ...styles.powerupBarFill,
              backgroundColor: color,
              width: `${percentage}%`,
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function InGameHUD({
  mileage,
  score,
  playsLeft,
  difficulty,
  powerups,
}) {
  const prevPowerupsRef = useRef(null);
  const hasPowerups = powerups && (
    powerups.shield || powerups.speedBoost || powerups.energyPack ||
    powerups.magnet || powerups.slow || powerups.stop
  );

  // Avoid re-rendering powerup bars if nothing changed
  if (hasPowerups) {
    prevPowerupsRef.current = powerups;
  }

  const displayPowerups = hasPowerups ? powerups : prevPowerupsRef.current;
  const showPowerups = displayPowerups && (
    displayPowerups.shield || displayPowerups.speedBoost || displayPowerups.energyPack ||
    displayPowerups.magnet || displayPowerups.slow || displayPowerups.stop
  );

  const diffColor = DIFFICULTY_COLORS[difficulty] || DIFFICULTY_COLORS.easy;

  return (
    <div style={styles.overlay}>
      <div style={styles.container}>
        {/* Left side - Mileage */}
        <div style={styles.mileageContainer}>
          <div style={styles.mileageLabel}>总里程</div>
          <div style={styles.mileageValue}>{(mileage || 0).toFixed(1)} km</div>
        </div>

        {/* Middle - Score and Difficulty */}
        <div style={styles.scoreDifficultyContainer}>
          <div style={styles.scoreContainer}>
            <div style={styles.scoreLabel}>得分</div>
            <div style={styles.scoreValue}>{score || 0}</div>
          </div>

          <div
            style={{
              ...styles.difficultyBadge,
              backgroundColor: diffColor,
            }}
          >
            <span style={styles.difficultyText}>
              {DIFFICULTY_LABELS[difficulty] || DIFFICULTY_LABELS.easy}
            </span>
          </div>
        </div>

        {/* Right side - Plays left */}
        <div style={styles.playsContainer}>
          <div style={styles.playsLabel}>剩余次数</div>
          <div style={styles.playsValue}>{playsLeft || 0}</div>
        </div>
      </div>

      {/* Powerups area */}
      {showPowerups && (
        <div style={styles.powerupsArea}>
          <PowerupBar name="shield" active={displayPowerups.shield} timer={0} />
          <PowerupBar name="speedBoost" active={displayPowerups.speedBoost} timer={displayPowerups.speedBoostTimer || 0} />
          <PowerupBar name="energyPack" active={displayPowerups.energyPack} timer={displayPowerups.energyPackTimer || 0} />
          <PowerupBar name="magnet" active={displayPowerups.magnet} timer={displayPowerups.magnetTimer || 0} />
          <PowerupBar name="slow" active={displayPowerups.slow} timer={displayPowerups.slowTimer || 0} />
          <PowerupBar name="stop" active={displayPowerups.stop} timer={displayPowerups.stopTimer || 0} />
        </div>
      )}
    </div>
  );
}

const styles = {
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: '12px 16px',
    backgroundColor: 'rgba(0, 45, 40, 0.85)',
    zIndex: 10,
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
    pointerEvents: 'none',
  },
  container: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '16px',
  },
  mileageContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  mileageLabel: {
    fontSize: '12px',
    color: BRAND.sand,
    opacity: 0.8,
  },
  mileageValue: {
    fontSize: '28px',
    fontWeight: 'bold',
    color: BRAND.sand,
    lineHeight: 1,
  },
  scoreDifficultyContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
  },
  scoreContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  scoreLabel: {
    fontSize: '11px',
    color: BRAND.white,
    opacity: 0.7,
  },
  scoreValue: {
    fontSize: '20px',
    fontWeight: 'bold',
    color: BRAND.white,
  },
  difficultyBadge: {
    padding: '4px 12px',
    borderRadius: '12px',
  },
  difficultyText: {
    fontSize: '11px',
    fontWeight: 'bold',
    color: BRAND.white,
  },
  playsContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '2px',
  },
  playsLabel: {
    fontSize: '12px',
    color: BRAND.white,
    opacity: 0.8,
  },
  playsValue: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: BRAND.white,
  },
  powerupsArea: {
    marginTop: '10px',
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
  },
  powerupContainer: {
    flex: '1 1 90px',
    maxWidth: '120px',
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
  },
  powerupLabel: {
    fontSize: '11px',
    textAlign: 'center',
  },
  powerupBarBackground: {
    height: '6px',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: '3px',
    overflow: 'hidden',
  },
  powerupBarFill: {
    height: '100%',
    borderRadius: '3px',
    transition: 'width 0.1s linear',
  },
};
