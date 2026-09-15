export default function TutorialModal({ onClose }) {
  return (
    <div className="modal-overlay">
      <div className="modal-panel">
        <h2>玩法说明</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <p><strong>目标：</strong>控制汽车在三车道公路上行驶，躲避障碍物，收集道具，尽可能跑得更远。</p>
          <p><strong>操控：</strong></p>
          <p>· 键盘 A/D 或方向键左右变道</p>
          <p>· 移动端左右滑动变道</p>
          <p>· 空格/回车 或上下滑动 暂停/继续</p>
          <p><strong>道具：</strong></p>
          <p>· 金币（黄色）+75 分</p>
          <p>· 护盾（蓝色）抵消一次碰撞</p>
          <p>· 磁吸（紫色）自动吸收视野内金币和护盾</p>
          <p><strong>难度：</strong>随里程增加自动提升，分为简单/中等/困难三个阶段。</p>
        </div>
        <button className="primary-action" onClick={onClose} style={{ width: '100%', justifyContent: 'center' }}>
          我知道了
        </button>
      </div>
    </div>
  )
}
