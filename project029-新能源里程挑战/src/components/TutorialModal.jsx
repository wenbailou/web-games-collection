import { useState } from 'react';
import { ChevronLeft, ChevronRight, MoveHorizontal, ArrowLeft, ArrowRight, Zap, Smartphone, Battery, AlertTriangle, Gauge, Check } from 'lucide-react';

/**
 * 游戏教程弹窗
 * 分页展示操作说明、障碍物、道具和难度
 */

const PAGES = [
  {
    title: '操作方式',
    icon: MoveHorizontal,
    content: (
      <div className="flex-col gap-12" style={{ padding: '8px 0' }}>
        {/* 左右滑动 */}
        <div className="flex-center gap-16" style={{ padding: '16px', background: 'rgba(255,255,255,0.05)', borderRadius: 8 }}>
          <div className="flex-center" style={{ flexDirection: 'column', gap: 4 }}>
            <ArrowLeft size={32} color="#CEA472" />
            <span className="text-small" style={{ color: '#999' }}>左滑</span>
          </div>
          <div style={{ width: 60, height: 4, background: 'rgba(206,164,114,0.3)', borderRadius: 2, position: 'relative' }}>
            <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#CEA472', position: 'absolute', top: -8, left: '50%', transform: 'translateX(-50%)' }} />
          </div>
          <div className="flex-center" style={{ flexDirection: 'column', gap: 4 }}>
            <ArrowRight size={32} color="#CEA472" />
            <span className="text-small" style={{ color: '#999' }}>右滑</span>
          </div>
        </div>

        <p className="text-secondary text-center">
          手指左右滑动屏幕控制车辆<strong>变道</strong>，躲避前方障碍物，收集能量道具！
        </p>

        <div className="flex-col gap-8" style={{ padding: '12px', background: 'rgba(206,164,114,0.08)', borderRadius: 8, border: '1px solid rgba(206,164,114,0.2)' }}>
          <p className="text-small" style={{ color: '#CEA472', fontWeight: 600 }}>
            <Zap size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            技巧提示
          </p>
          <p className="text-small" style={{ color: '#999', lineHeight: 1.6 }}>
            提前预判障碍物位置，灵活变道。连续成功躲避可获得连击加分！
          </p>
        </div>
      </div>
    ),
  },
  {
    title: '障碍物',
    icon: AlertTriangle,
    content: (
      <div className="flex-col gap-12" style={{ padding: '8px 0' }}>
        <p className="text-secondary text-center mb-8">
          前方会出现各种障碍物，注意躲避！
        </p>

        {/* 障碍物 1 */}
        <div className="flex-center gap-12" style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.05)', borderRadius: 8 }}>
          <div style={{ width: 48, height: 48, borderRadius: 8, background: 'rgba(255,77,77,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FF4D4D" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </div>
          <div style={{ flex: 1 }}>
            <p className="text-secondary" style={{ fontSize: 14, fontWeight: 600, marginBottom: 2 }}>燃油车占位</p>
            <p className="text-small" style={{ color: '#999' }}>燃油车占用充电车位，需要绕行躲避</p>
          </div>
        </div>

        {/* 障碍物 2 */}
        <div className="flex-center gap-12" style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.05)', borderRadius: 8 }}>
          <div style={{ width: 48, height: 48, borderRadius: 8, background: 'rgba(255,165,0,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FF8C00" strokeWidth="2">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <div style={{ flex: 1 }}>
            <p className="text-secondary" style={{ fontSize: 14, fontWeight: 600, marginBottom: 2 }}>充电桩故障</p>
            <p className="text-small" style={{ color: '#999' }}>充电桩故障无法使用，注意避开</p>
          </div>
        </div>

        {/* 障碍物 3 */}
        <div className="flex-center gap-12" style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.05)', borderRadius: 8 }}>
          <div style={{ width: 48, height: 48, borderRadius: 8, background: 'rgba(255,99,132,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FF6384" strokeWidth="2">
              <rect x="4" y="4" width="16" height="16" rx="2" />
              <path d="M9 9h6M9 13h6M9 17h4" />
            </svg>
          </div>
          <div style={{ flex: 1 }}>
            <p className="text-secondary" style={{ fontSize: 14, fontWeight: 600, marginBottom: 2 }}>交通拥堵</p>
            <p className="text-small" style={{ color: '#999' }}>前方交通拥堵，减速慢行或变道</p>
          </div>
        </div>
      </div>
    ),
  },
  {
    title: '道具',
    icon: Zap,
    content: (
      <div className="flex-col gap-12" style={{ padding: '8px 0' }}>
        <p className="text-secondary text-center mb-8">
          收集路上的道具，助你一臂之力！
        </p>

        {/* 道具 1 */}
        <div className="flex-center gap-12" style={{ padding: '12px 16px', background: 'rgba(0,114,109,0.1)', borderRadius: 8, border: '1px solid rgba(0,114,109,0.2)' }}>
          <div style={{ width: 48, height: 48, borderRadius: 8, background: 'rgba(0,114,109,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Battery size={24} color="#00726D" />
          </div>
          <div style={{ flex: 1 }}>
            <p className="text-secondary" style={{ fontSize: 14, fontWeight: 600, marginBottom: 2, color: '#00726D' }}>快充补给</p>
            <p className="text-small" style={{ color: '#999' }}>快速充电，增加行驶里程，续航更远</p>
          </div>
        </div>

        {/* 道具 2 */}
        <div className="flex-center gap-12" style={{ padding: '12px 16px', background: 'rgba(206,164,114,0.1)', borderRadius: 8, border: '1px solid rgba(206,164,114,0.2)' }}>
          <div style={{ width: 48, height: 48, borderRadius: 8, background: 'rgba(206,164,114,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Smartphone size={24} color="#CEA472" />
          </div>
          <div style={{ flex: 1 }}>
            <p className="text-secondary" style={{ fontSize: 14, fontWeight: 600, marginBottom: 2, color: '#CEA472' }}>智能驾驶</p>
            <p className="text-small" style={{ color: '#999' }}>开启自动驾驶模式，自动躲避障碍物</p>
          </div>
        </div>

        {/* 道具 3 */}
        <div className="flex-center gap-12" style={{ padding: '12px 16px', background: 'rgba(255,215,0,0.1)', borderRadius: 8, border: '1px solid rgba(255,215,0,0.2)' }}>
          <div style={{ width: 48, height: 48, borderRadius: 8, background: 'rgba(255,215,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Zap size={24} color="#FFD700" />
          </div>
          <div style={{ flex: 1 }}>
            <p className="text-secondary" style={{ fontSize: 14, fontWeight: 600, marginBottom: 2, color: '#FFD700' }}>能量包</p>
            <p className="text-small" style={{ color: '#999' }}>大量能量补给，短时间内无限加速</p>
          </div>
        </div>
      </div>
    ),
  },
  {
    title: '难度与奖励',
    icon: Gauge,
    content: (
      <div className="flex-col gap-12" style={{ padding: '8px 0' }}>
        <p className="text-secondary text-center mb-8">
          游戏难度逐步提升，挑战自我！
        </p>

        {/* 难度递进 */}
        <div className="flex-col gap-8">
          <div className="flex-center gap-12" style={{ padding: '10px 16px', background: 'rgba(0,114,109,0.1)', borderRadius: 8 }}>
            <span style={{ width: 60, fontSize: 13, fontWeight: 600, color: '#00726D' }}>简单模式</span>
            <div className="flex-center gap-4" style={{ flex: 1 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#00726D' }} />
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'rgba(255,255,255,0.2)' }} />
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'rgba(255,255,255,0.2)' }} />
            </div>
            <span className="text-small" style={{ color: '#999' }}>速度慢</span>
          </div>

          <div className="flex-center gap-12" style={{ padding: '10px 16px', background: 'rgba(206,164,114,0.1)', borderRadius: 8 }}>
            <span style={{ width: 60, fontSize: 13, fontWeight: 600, color: '#CEA472' }}>普通模式</span>
            <div className="flex-center gap-4" style={{ flex: 1 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#CEA472' }} />
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#CEA472' }} />
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'rgba(255,255,255,0.2)' }} />
            </div>
            <span className="text-small" style={{ color: '#999' }}>速度适中</span>
          </div>

          <div className="flex-center gap-12" style={{ padding: '10px 16px', background: 'rgba(255,77,77,0.1)', borderRadius: 8 }}>
            <span style={{ width: 60, fontSize: 13, fontWeight: 600, color: '#FF4D4D' }}>困难模式</span>
            <div className="flex-center gap-4" style={{ flex: 1 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#FF4D4D' }} />
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#FF4D4D' }} />
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#FF4D4D' }} />
            </div>
            <span className="text-small" style={{ color: '#999' }}>速度快</span>
          </div>
        </div>

        {/* 奖励提示 */}
        <div className="flex-col gap-8" style={{ padding: '12px', background: 'rgba(206,164,114,0.08)', borderRadius: 8, border: '1px solid rgba(206,164,114,0.2)' }}>
          <p className="text-small" style={{ color: '#CEA472', fontWeight: 600 }}>
            <Gauge size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            得分规则
          </p>
          <p className="text-small" style={{ color: '#999', lineHeight: 1.6 }}>
            - 行驶距离 = 基础得分<br />
            - 连续躲避障碍物可获得连击加分<br />
            - 收集道具可获得额外里程奖励<br />
            - 难度越高，得分倍率越高
          </p>
        </div>
      </div>
    ),
  },
];

export default function TutorialModal({ onClose }) {
  const [currentPage, setCurrentPage] = useState(0);
  const totalPages = PAGES.length;

  const handleNext = () => {
    if (currentPage < totalPages - 1) {
      setCurrentPage((prev) => prev + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentPage > 0) {
      setCurrentPage((prev) => prev - 1);
    }
  };

  const PageIcon = PAGES[currentPage].icon;

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <button className="close-btn" onClick={onClose} aria-label="关闭">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        {/* 页面指示器 */}
        <div className="flex-center gap-6 mb-12">
          {PAGES.map((_, idx) => (
            <div
              key={idx}
              style={{
                width: idx === currentPage ? 24 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: idx === currentPage ? '#CEA472' : 'rgba(255,255,255,0.2)',
                transition: 'all 0.3s ease',
              }}
            />
          ))}
        </div>

        {/* 标题 */}
        <div className="text-center mb-16">
          <div className="flex-center mb-8">
            <PageIcon size={36} color="#CEA472" />
          </div>
          <h2 className="title" style={{ marginBottom: 4 }}>
            {PAGES[currentPage].title}
          </h2>
        </div>

        {/* 内容 */}
        <div style={{ minHeight: 280 }}>{PAGES[currentPage].content}</div>

        {/* 底部按钮 */}
        <div className="flex-between mt-16" style={{ gap: 12 }}>
          {currentPage > 0 ? (
            <button className="btn btn-secondary" onClick={handlePrev} style={{ flex: 1 }}>
              <ChevronLeft size={18} />
              上一步
            </button>
          ) : (
            <div style={{ flex: 1 }} />
          )}

          <button className="btn btn-primary" onClick={handleNext} style={{ flex: 1 }}>
            {currentPage < totalPages - 1 ? (
              <>
                下一步
                <ChevronRight size={18} />
              </>
            ) : (
              <>
                <Check size={18} />
                开始游戏
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}