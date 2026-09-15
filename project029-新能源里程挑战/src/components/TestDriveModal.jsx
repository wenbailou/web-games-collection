import { useState, useCallback, useRef, useEffect } from 'react';
import { submitTestDriveLead } from '../services/supabase';
import { analytics } from '../services/analytics';
import { Phone, User, Car, Send } from 'lucide-react';

/**
 * 试驾预约表单
 * 字段：姓名、手机号、城市、车型、时间段、短信验证码
 */
const CITIES = [
  '北京', '上海', '广州', '深圳', '成都', '杭州', '武汉', '西安',
  '重庆', '南京', '苏州', '天津', '长沙', '郑州', '东莞', '青岛',
  '沈阳', '宁波', '昆明', '大连', '厦门', '合肥', '佛山', '福州',
  '哈尔滨', '济南', '温州', '南宁', '长春', '泉州', '贵阳', '南昌',
  '无锡', '常州', '兰州', '中山', '海口', '珠海', '绍兴', '徐州',
];

const MODELS = [
  '纯电轿车 A', '纯电轿车 B', '纯电 SUV C', '纯电 SUV D',
  '智能轿跑 E', '旗舰车型 F',
];

const TIME_SLOTS = [
  '周一至周五 上午 9:00-12:00',
  '周一至周五 下午 13:00-17:00',
  '周末 上午 9:00-12:00',
  '周末 下午 13:00-17:00',
];

const PHONE_REGEX = /^1[3-9]\d{9}$/;

export default function TestDriveModal({ onClose, playerId }) {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    city: '',
    model: '',
    timeSlot: '',
    verificationCode: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef(null);

  /**
   * 表单字段更新
   */
  const updateField = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError('');
  }, []);

  /**
   * 发送验证码（模拟）
   */
  const handleSendVerification = useCallback(() => {
    if (!PHONE_REGEX.test(form.phone)) {
      setError('请输入正确的手机号');
      return;
    }

    setVerificationSent(true);
    setCountdown(60);

    // 模拟发送验证码
    console.log(`[TestDrive] 验证码已发送到 ${form.phone}`);

    // 倒计时
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [form.phone]);

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  /**
   * 表单验证
   */
  const validate = useCallback(() => {
    if (!form.name.trim()) return '请输入姓名';
    if (form.name.length > 20) return '姓名不超过 20 个字符';
    if (!PHONE_REGEX.test(form.phone)) return '请输入正确的 11 位手机号';
    if (!form.city) return '请选择城市';
    if (!form.model) return '请选择车型';
    if (!form.timeSlot) return '请选择时间段';
    if (!form.verificationCode.trim()) return '请输入验证码';
    return '';
  }, [form]);

  /**
   * 提交表单
   */
  const handleSubmit = useCallback(async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await submitTestDriveLead(playerId, {
        name: form.name.trim(),
        phone: form.phone,
        city: form.city,
        model: form.model,
        time_slot: form.timeSlot,
        verification_code: form.verificationCode,
      });

      if (result.success) {
        setSubmitted(true);
        // 埋点：试驾预约提交成功
        analytics.track('test_drive_confirm', {
          city: form.city,
          model: form.model,
          time_slot: form.timeSlot,
        });
      } else {
        setError(result.error || '提交失败，请稍后重试');
      }
    } catch (err) {
      setError('网络异常，请检查后重试');
    } finally {
      setLoading(false);
    }
  }, [form, playerId, validate]);

  /**
   * 渲染表单字段
   */
  const renderField = (label, icon, field, type = 'text', placeholder, options = null) => (
    <div className="flex-col gap-4">
      <label className="text-small" style={{ color: '#999', fontSize: 13 }}>
        {label}
      </label>
      {options ? (
        <select
          className="select-field"
          value={form[field]}
          onChange={(e) => updateField(field, e.target.value)}
          disabled={loading}
        >
          <option value="">{placeholder}</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : (
        <div style={{ position: 'relative' }}>
          {icon && (
            <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#666' }}>
              {icon}
            </span>
          )}
          <input
            className="input-field"
            type={type}
            value={form[field]}
            onChange={(e) => updateField(field, e.target.value)}
            placeholder={placeholder}
            disabled={loading}
            style={icon ? { paddingLeft: 40 } : {}}
            maxLength={type === 'tel' ? 11 : undefined}
          />
        </div>
      )}
    </div>
  );

  // 提交成功展示
  if (submitted) {
    return (
      <div className="modal-overlay">
        <div className="modal-card" style={{ textAlign: 'center' }}>
          <button className="close-btn" onClick={onClose} aria-label="关闭">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>

          <div className="mb-16 mt-16">
            <svg
              width="72"
              height="72"
              viewBox="0 0 72 72"
              fill="none"
              style={{ margin: '0 auto' }}
            >
              <circle cx="36" cy="36" r="34" stroke="#00726D" strokeWidth="2" fill="rgba(0,114,109,0.1)" />
              <path
                d="M24 37l8 8 16-16"
                stroke="#00726D"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <h2 className="title" style={{ color: '#00726D' }}>预约成功</h2>
          <p className="text-secondary mb-16">
            感谢你的预约！我们的顾问将在 24 小时内与你联系，
            <br />
            安排试驾具体事宜。
          </p>
          <button className="btn btn-primary" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <button className="close-btn" onClick={onClose} aria-label="关闭">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        <h2 className="title">
          <Car size={22} style={{ marginRight: 8, verticalAlign: 'middle' }} />
          预约试驾
        </h2>
        <p className="text-secondary text-center mb-16">填写信息，预约专属试驾体验</p>

        {/* 表单 */}
        <div className="flex-col gap-12">
          {renderField(
            '姓名',
            <User size={16} />,
            'name',
            'text',
            '请输入您的姓名'
          )}

          {renderField(
            '手机号',
            <Phone size={16} />,
            'phone',
            'tel',
            '请输入 11 位手机号'
          )}

          {/* 验证码 */}
          <div className="flex-col gap-4">
            <label className="text-small" style={{ color: '#999', fontSize: 13 }}>
              短信验证码
            </label>
            <div className="flex-center gap-8">
              <input
                className="input-field"
                type="text"
                value={form.verificationCode}
                onChange={(e) => updateField('verificationCode', e.target.value.replace(/\D/g, ''))}
                placeholder="输入验证码"
                disabled={loading}
                maxLength={6}
                style={{ flex: 1 }}
              />
              <button
                className="btn btn-secondary btn-small"
                onClick={handleSendVerification}
                disabled={countdown > 0 || !PHONE_REGEX.test(form.phone) || loading}
                style={{ whiteSpace: 'nowrap', minWidth: 100 }}
              >
                {countdown > 0 ? `${countdown}s` : verificationSent ? '重新发送' : '获取验证码'}
              </button>
            </div>
          </div>

          {renderField('城市', null, 'city', 'text', '请选择城市', CITIES)}
          {renderField('车型', null, 'model', 'text', '请选择车型', MODELS)}
          {renderField('时间段', null, 'timeSlot', 'text', '请选择时间段', TIME_SLOTS)}
        </div>

        {/* 错误提示 */}
        {error && <div className="error-message mt-12">{error}</div>}

        {/* 提交按钮 */}
        <button
          className="btn btn-primary w-full mt-16"
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <span className="flex-center gap-8">
              <span className="loading-spinner" />
              提交中...
            </span>
          ) : (
            <span className="flex-center gap-8">
              <Send size={18} />
              提交预约
            </span>
          )}
        </button>
      </div>
    </div>
  );
}