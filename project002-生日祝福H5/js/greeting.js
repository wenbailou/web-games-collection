(function() {
  function $(sel) { return document.querySelector(sel); }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  function showError(msg) {
    var content = $('#greeting-content');
    if (content) {
      content.innerHTML = '<div style="text-align:center;padding:40px 20px;color:#666;max-width:320px"><p>😢 加载失败</p><p style="font-size:0.9rem;margin-top:12px;line-height:1.6">' + escapeHtml(msg) + '</p><button onclick="location.reload()" style="margin-top:16px;padding:8px 20px;border:none;background:#f0f0f0;border-radius:20px;cursor:pointer">刷新重试</button></div>';
    }
    var loading = $('#loading');
    if (loading) loading.classList.add('hidden');
  }

  function showFallbackContent(name, birthday, age, tpl) {
    var content = $('#greeting-content');
    content.innerHTML = `
      <div class="avatar-frame" id="avatar-frame">
        <div class="avatar-inner" id="avatar-inner">
          <div class="avatar-placeholder" style="color:${tpl.palette.accent};background:rgba(255,255,255,0.5)">${name.charAt(0)}</div>
        </div>
        <div class="avatar-decor decor-ring"></div>
      </div>
      <div class="greeting-name" id="greeting-name">${escapeHtml(name)}</div>
      <div class="greeting-age" id="greeting-age">${age ? (age + '岁 · ' + formatDate(birthday)) : formatDate(birthday)}</div>
      <div class="greeting-divider" id="greeting-divider"></div>
      <div class="greeting-title" id="greeting-title">${escapeHtml(tpl.defaults.greetingTitle.replace(/{姓名}/g, name))}</div>
      <div class="greeting-subtitle" id="greeting-subtitle">${escapeHtml(tpl.defaults.greetingSubtitle.replace(/{姓名}/g, name))}</div>
      <div class="greeting-signature" id="greeting-signature">— ${escapeHtml(tpl.defaults.signature)}</div>
      <div class="greeting-actions">
        <button class="greeting-btn primary-btn" id="btn-share">📋 复制链接</button>
        <button class="greeting-btn outline-btn" id="btn-poster">🖼️ 保存海报</button>
      </div>
    `;
    
    var loading = $('#loading');
    if (loading) loading.classList.add('hidden');
    
    $('#btn-poster').addEventListener('click', exportPoster);
    $('#btn-share').addEventListener('click', function() {
      navigator.clipboard.writeText(window.location.href).then(function() {
        var btn = $('#btn-share');
        var orig = btn.textContent;
        btn.textContent = '✅ 已复制';
        setTimeout(function() { btn.textContent = orig; }, 2000);
      });
    });
  }

  function parseGreetingData() {
    var params = new URLSearchParams(window.location.search);
    var encoded = params.get('d');

    if (!encoded) return null;

    try {
      var json = b64decode(encoded);
      return JSON.parse(json);
    } catch(e) {
      console.error('Failed to parse greeting data:', e);
      return null;
    }
  }

  function applyTemplate(tpl) {
    var stage = $('#greeting-stage');
    var p = tpl.palette;

    if (tpl.backgroundImage) {
      stage.style.background = 'url(' + tpl.backgroundImage + ')';
      stage.style.backgroundSize = 'cover';
      stage.style.backgroundPosition = 'center';
      stage.style.backgroundRepeat = 'no-repeat';
      document.body.style.background = p.bgStart;
    } else {
      stage.style.background = 'linear-gradient(170deg, ' + p.bgStart + ' 0%, ' + p.bgMid + ' 50%, ' + p.bgEnd + ' 100%)';
      document.body.style.background = 'linear-gradient(170deg, ' + p.bgStart + ' 0%, ' + p.bgMid + ' 50%, ' + p.bgEnd + ' 100%)';
    }
    
    stage.style.setProperty('--text-primary', p.textPrimary);
    stage.style.setProperty('--text-secondary', p.textSecondary);
    stage.style.setProperty('--accent', p.accent);

    $('#greeting-name').style.fontFamily = tpl.typography.nameFamily;
    $('#greeting-name').style.fontSize = tpl.typography.nameSize;
    $('#greeting-name').style.fontWeight = tpl.typography.nameWeight;
    $('#greeting-name').style.color = p.textPrimary;

    $('#greeting-title').style.fontFamily = tpl.typography.titleFamily;
    $('#greeting-title').style.fontSize = tpl.typography.titleSize;
    $('#greeting-title').style.fontWeight = tpl.typography.titleWeight;
    $('#greeting-title').style.color = p.textPrimary;

    $('#greeting-subtitle').style.color = p.textSecondary;
    $('#greeting-age').style.color = p.textSecondary;
    $('#greeting-signature').style.color = p.textSecondary;
    $('#greeting-divider').style.background = p.textSecondary;

    var primaryBtn = $('#btn-share');
    primaryBtn.style.background = p.accent;
    primaryBtn.style.color = 'white';

    var outlineBtn = $('#btn-poster');
    outlineBtn.style.border = '1.5px solid ' + p.border;
    outlineBtn.style.color = p.textPrimary;
    outlineBtn.style.background = p.surface;

    var ring = document.querySelector('.decor-ring');
    if (ring) ring.style.borderColor = p.border;
  }

  function spawnParticles(tpl) {
    var container = $('#particles-layer');
    container.innerHTML = '';

    if (!tpl.decor || !tpl.decor.shapes || !tpl.decor.colors || !tpl.decor.density) {
      return;
    }

    var p = tpl.palette;
    var colors = tpl.decor.colors;
    var density = tpl.decor.density;
    var shapes = tpl.decor.shapes;

    function createParticle() {
      var el = document.createElement('div');
      el.className = 'particle';
      var size = Math.random() * 16 + 6;
      var x = Math.random() * 100;
      var delay = Math.random() * 5;
      var duration = Math.random() * 4 + 4;
      var color = colors[Math.floor(Math.random() * colors.length)];

      el.style.left = x + '%';
      el.style.bottom = '-' + size + 'px';
      el.style.width = size + 'px';
      el.style.height = size + 'px';
      el.style.animationDuration = duration + 's';
      el.style.animationDelay = delay + 's';

      if (shapes.includes('star')) {
        el.innerHTML = Math.random() > 0.5 ? '✦' : '✧';
        el.style.fontSize = size + 'px';
        el.style.color = color;
      } else if (shapes.includes('heart')) {
        el.innerHTML = Math.random() > 0.5 ? '♥' : '💕';
        el.style.fontSize = size + 'px';
      } else if (shapes.includes('flower')) {
        var flowers = ['🌸', '🌺', '💐', '🌷', '🌻'];
        el.innerHTML = flowers[Math.floor(Math.random() * flowers.length)];
        el.style.fontSize = size + 'px';
      } else if (shapes.includes('ring')) {
        el.style.borderRadius = '50%';
        el.style.border = '1.5px solid ' + color;
        el.style.background = 'transparent';
      } else {
        el.style.borderRadius = '50%';
        el.style.background = color;
      }

      container.appendChild(el);

      el.addEventListener('animationend', function() { el.remove(); });
    }

    for (var i = 0; i < density; i++) {
      setTimeout(function() { createParticle(); }, Math.random() * 1000);
    }

    setInterval(function() { createParticle(); }, 400);
  }

  function addDecorElements(tpl) {
    var stage = $('#greeting-stage');
    var p = tpl.palette;
    var decor = tpl.decor;

    if (!decor || !decor.shapes) {
      return;
    }

    if (decor.shapes.includes('ring')) {
      for (var i = 0; i < decor.density; i++) {
        var ring = document.createElement('div');
        ring.className = 'ring-decor';
        var size = Math.random() * 400 + 80;
        var x = Math.random() * 90 - 20;
        var y = Math.random() * 80 - 10;
        ring.style.width = size + 'px';
        ring.style.height = size + 'px';
        ring.style.left = x + '%';
        ring.style.top = y + '%';
        ring.style.borderColor = decor.colors[i % decor.colors.length];
        ring.style.animationDelay = (Math.random() * 4) + 's';
        ring.style.animationDuration = (Math.random() * 4 + 3) + 's';
        stage.appendChild(ring);
      }
    }

    if (decor.shapes.includes('chineseSeal')) {
      var seal = document.createElement('div');
      seal.className = 'chinese-seal-decor';
      seal.textContent = '福';
      seal.style.color = p.accent;
      seal.style.top = '10%';
      seal.style.right = '5%';
      stage.appendChild(seal);
    }
  }

  function render(person, tpl) {
    if (!person) {
      $('#greeting-name').textContent = '未找到祝福对象';
      $('#greeting-title').textContent = '😢';
      $('#loading').classList.add('hidden');
      return;
    }

    var loadingEl = $('#loading');
    if (loadingEl) loadingEl.classList.add('hidden');

    document.title = person.name + ' 生日快乐';

    var nameEl = $('#greeting-name');
    nameEl.textContent = person.name;

    var avatarEl = $('#avatar-inner');
    avatarEl.innerHTML = '<div class="avatar-placeholder" style="color:' + tpl.palette.accent + ';background:rgba(255,255,255,0.5)">' + person.name.charAt(0) + '</div>';

    var age = calculateAge(person.birthYear);
    var ageEl = $('#greeting-age');
    ageEl.textContent = age ? (age + '岁 · ' + formatDate(person.birthday)) : formatDate(person.birthday);

    var title = tpl.defaults.greetingTitle
      .replace(/{姓名}/g, person.name)
      .replace(/{年龄}/g, age || '')
      .replace(/{日期}/g, formatDate(person.birthday));
    $('#greeting-title').textContent = title;

    var subtitle = tpl.defaults.greetingSubtitle
      .replace(/{姓名}/g, person.name)
      .replace(/{年龄}/g, age || '')
      .replace(/{日期}/g, formatDate(person.birthday));
    $('#greeting-subtitle').textContent = subtitle;

    var sig = tpl.defaults.signature
      .replace(/{姓名}/g, person.name)
      .replace(/{年龄}/g, age || '')
      .replace(/{日期}/g, formatDate(person.birthday));
    $('#greeting-signature').textContent = '— ' + sig;

    var ring = document.querySelector('.decor-ring');
    if (ring) ring.style.borderColor = tpl.palette.border;

    var loadingEl = $('#loading');
    loadingEl.style.background = 'linear-gradient(170deg, ' + tpl.palette.bgStart + ' 0%, ' + tpl.palette.bgMid + ' 50%, ' + tpl.palette.bgEnd + ' 100%)';
    loadingEl.style.color = tpl.palette.textPrimary;

    setTimeout(function() {
      loadingEl.classList.add('hidden');
    }, 800);
  }

  function exportPoster() {
    var content = $('#greeting-content');
    html2canvas(content, {
      backgroundColor: null,
      scale: 2,
      useCORS: true
    }).then(function(canvas) {
      var link = document.createElement('a');
      link.download = '生日祝福海报.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    }).catch(function() {
      alert('导出失败，请重试');
    });
  }

  function init() {
    var data = parseGreetingData();
    var tplId = data ? (data.t || 'warm') : 'warm';
    var overrides = data ? (data.o || {}) : {};
    var embeddedTpl = data ? (data.tplData || null) : null;

    var personName = data ? (data.n || '朋友') : '朋友';
    var personBirthday = data ? (data.b || '01-01') : '01-01';
    var personBirthYear = data ? (data.y || null) : null;

    // 如果URL中包含完整的模板数据，直接使用
    if (embeddedTpl) {
      console.log('Using embedded template from URL');
      registerCustomTemplates([embeddedTpl]);
      var tpl = getTemplate(embeddedTpl.id, overrides);
      applyTemplate(tpl);
      spawnParticles(tpl);
      addDecorElements(tpl);
      showFallbackContent(personName, personBirthday, calculateAge(personBirthYear), tpl);
      return;
    }

    // 检查 IndexedDB 是否可用
    if (!window.indexedDB) {
      console.warn('IndexedDB not available, using default templates');
      var tpl = getTemplate(tplId, overrides);
      applyTemplate(tpl);
      spawnParticles(tpl);
      addDecorElements(tpl);
      showFallbackContent(personName, personBirthday, calculateAge(personBirthYear), tpl);
      return;
    }

    DB.init().then(function() {
      return DB.getAllCustomTemplates();
    }).then(function(customTpls) {
      registerCustomTemplates(customTpls || []);
      
      // 确保模板存在，否则使用默认模板
      var allTemplates = getAllTemplates();
      if (!allTemplates[tplId]) {
        console.warn('Template not found:', tplId, ', falling back to warm');
        if (tplId !== 'warm') {
          tplId = 'warm';
        } else {
          showError('无法找到指定的模板，数据可能已丢失。请重新生成祝福链接。');
          return;
        }
      }
      
      var tpl = getTemplate(tplId, overrides);
      applyTemplate(tpl);
      spawnParticles(tpl);
      addDecorElements(tpl);
      showFallbackContent(personName, personBirthday, calculateAge(personBirthYear), tpl);
    }).catch(function(err) {
      console.error('Failed to load templates:', err);
      showError('模板加载失败，可能是浏览器存储已满。请尝试刷新或使用其他浏览器。');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
