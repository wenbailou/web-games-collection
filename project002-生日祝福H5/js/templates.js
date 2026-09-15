var TEMPLATES = {
  warm: {
    id: 'warm',
    name: '温馨暖阳',
    description: '暖黄色调、柔和光晕，适合家人朋友间传递温暖祝福',
    tags: ['家人', '朋友', '温暖'],
    palette: {
      bgStart: '#FFF7ED',
      bgMid: '#FFEDD5',
      bgEnd: '#FED7AA',
      textPrimary: '#7C2D12',
      textSecondary: '#9A3412',
      accent: '#F97316',
      accentLight: '#FDBA74',
      surface: 'rgba(255,255,255,0.65)',
      border: 'rgba(251,146,60,0.3)'
    },
    decor: {
      type: 'particles',
      shapes: ['circle', 'star'],
      colors: ['#FBBF24', '#F59E0B', '#FCD34D', '#FDE68A'],
      density: 30
    },
    typography: {
      nameSize: '1.6rem',
      titleSize: '2.6rem',
      subtitleSize: '1.1rem',
      nameWeight: '600',
      titleWeight: '800',
      nameFamily: "'Noto Serif SC', 'STSong', serif",
      titleFamily: "'Noto Serif SC', 'STSong', serif"
    },
    defaults: {
      greetingTitle: '生日快乐',
      greetingSubtitle: '愿你每一天都闪闪发光，被世界温柔以待 ✨',
      signature: '你的好朋友'
    },
    animation: {
      intro: 'fadeScale',
      particles: 'floatUp'
    }
  },

  elegant: {
    id: 'elegant',
    name: '简约轻奢',
    description: '深色底配金色点缀，极简几何线条，适合职场与商务场景',
    tags: ['职场', '商务', '简约'],
    palette: {
      bgStart: '#0F172A',
      bgMid: '#1E293B',
      bgEnd: '#334155',
      textPrimary: '#F1F5F9',
      textSecondary: '#CBD5E1',
      accent: '#D4A574',
      accentLight: '#E2C9A3',
      surface: 'rgba(30,41,59,0.8)',
      border: 'rgba(212,165,116,0.25)'
    },
    decor: {
      type: 'geometric',
      shapes: ['ring', 'line'],
      colors: ['rgba(212,165,116,0.15)', 'rgba(212,165,116,0.08)'],
      density: 8
    },
    typography: {
      nameSize: '1.3rem',
      titleSize: '2.2rem',
      subtitleSize: '0.95rem',
      nameWeight: '400',
      titleWeight: '200',
      nameFamily: "'Cormorant Garamond', 'Noto Serif SC', serif",
      titleFamily: "'Cormorant Garamond', 'Noto Serif SC', serif"
    },
    defaults: {
      greetingTitle: 'Happy Birthday',
      greetingSubtitle: 'Wishing you a year filled with elegance and joy',
      signature: 'Your Colleague'
    },
    animation: {
      intro: 'fadeUp',
      particles: 'drift'
    }
  },

  chinese: {
    id: 'chinese',
    name: '国风雅韵',
    description: '中国红底色与传统纹样，毛笔字体，适合长辈与中式场合',
    tags: ['长辈', '传统', '中式'],
    palette: {
      bgStart: '#7F1D1D',
      bgMid: '#991B1B',
      bgEnd: '#B91C1C',
      textPrimary: '#FEF3C7',
      textSecondary: '#FDE68A',
      accent: '#FBBF24',
      accentLight: '#FCD34D',
      surface: 'rgba(127,29,29,0.7)',
      border: 'rgba(251,191,36,0.3)'
    },
    decor: {
      type: 'pattern',
      shapes: ['chineseSeal', 'cloud'],
      colors: ['rgba(251,191,36,0.08)', 'rgba(253,230,138,0.12)'],
      density: 6
    },
    typography: {
      nameSize: '1.8rem',
      titleSize: '2.8rem',
      subtitleSize: '1.1rem',
      nameWeight: '700',
      titleWeight: '700',
      nameFamily: "'ZCOOL XiaoWei', 'STKaiti', 'KaiTi', serif",
      titleFamily: "'ZCOOL XiaoWei', 'STKaiti', 'KaiTi', serif"
    },
    defaults: {
      greetingTitle: '福寿安康',
      greetingSubtitle: '岁岁常欢愉，年年皆胜意',
      signature: '晚辈敬贺'
    },
    animation: {
      intro: 'fadeScale',
      particles: 'floatUp'
    }
  },

  cute: {
    id: 'cute',
    name: '可爱少女',
    description: '粉嫩渐变与花朵星星元素，圆润字体，适合闺蜜与年轻女性',
    tags: ['闺蜜', '年轻女性', '可爱'],
    palette: {
      bgStart: '#FCE7F3',
      bgMid: '#F9A8D4',
      bgEnd: '#F472B6',
      textPrimary: '#831843',
      textSecondary: '#9D174D',
      accent: '#EC4899',
      accentLight: '#F9A8D4',
      surface: 'rgba(255,255,255,0.6)',
      border: 'rgba(236,72,153,0.3)'
    },
    decor: {
      type: 'particles',
      shapes: ['heart', 'star', 'flower'],
      colors: ['#F472B6', '#F9A8D4', '#FBCFE8', '#FDE047'],
      density: 40
    },
    typography: {
      nameSize: '1.5rem',
      titleSize: '2.4rem',
      subtitleSize: '1rem',
      nameWeight: '700',
      titleWeight: '800',
      nameFamily: "'ZCOOL QingKe HuangYou', 'PingFang SC', sans-serif",
      titleFamily: "'ZCOOL QingKe HuangYou', 'PingFang SC', sans-serif"
    },
    defaults: {
      greetingTitle: '生日快乐鸭 🎂',
      greetingSubtitle: '今天你最可爱，愿你每天都甜甜的～🌸',
      signature: '你的小可爱'
    },
    animation: {
      intro: 'bounceIn',
      particles: 'floatUp'
    }
  }
};

var CUSTOM_TEMPLATES = {};

function registerCustomTemplates(templates) {
  templates.forEach(function(tpl) {
    CUSTOM_TEMPLATES[tpl.id] = tpl;
  });
}

function getAllTemplates() {
  return Object.assign({}, TEMPLATES, CUSTOM_TEMPLATES);
}

function getTemplate(id, overrides) {
  var all = getAllTemplates();
  var tpl = JSON.parse(JSON.stringify(all[id] || TEMPLATES.warm));
  if (overrides) {
    if (overrides.greetingTitle) tpl.defaults.greetingTitle = overrides.greetingTitle;
    if (overrides.greetingSubtitle) tpl.defaults.greetingSubtitle = overrides.greetingSubtitle;
    if (overrides.signature) tpl.defaults.signature = overrides.signature;
    if (overrides.primaryColor) {
      tpl.palette.accent = overrides.primaryColor;
      tpl.palette.accentLight = overrides.primaryColor + '99';
    }
    if (overrides.bgStart) tpl.palette.bgStart = overrides.bgStart;
    if (overrides.bgEnd) tpl.palette.bgEnd = overrides.bgEnd;
  }
  return tpl;
}

function getTemplateList() {
  var all = getAllTemplates();
  return Object.keys(all).map(function(k) {
    var t = all[k];
    return { id: t.id, name: t.name, description: t.description, tags: t.tags, palette: t.palette, isCustom: !!t.isCustom };
  });
}
