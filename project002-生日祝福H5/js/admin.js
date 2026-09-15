(function() {
  var currentPanel = 'people';
  var currentTpl = 'warm';
  var currentOverrides = {};
  var editingPersonId = null;

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return document.querySelectorAll(sel); }

  function toast(msg) {
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function() { el.remove(); }, 2800);
  }

  function showPanel(panel) {
    currentPanel = panel;
    $$('.panel.active').forEach(function(p) { p.classList.remove('active'); });
    $$('.nav-item.active').forEach(function(n) { n.classList.remove('active'); });
    var panelEl = $('#panel-' + panel);
    var navEl = document.querySelector('[data-panel="' + panel + '"]');
    if (panelEl) panelEl.classList.add('active');
    if (navEl) navEl.classList.add('active');

    if (panel === 'template') renderTemplates();
    if (panel === 'config') renderConfig();
    if (panel === 'generate') renderGenerate();
    if (panel === 'custom-template') renderCustomTemplates();
    if (panel === 'history') renderHistory();
  }

  function initNavigation() {
    $$('.nav-item').forEach(function(item) {
      item.addEventListener('click', function() {
        showPanel(item.dataset.panel);
      });
    });
  }

  function renderPeopleList() {
    DB.getAllPeople().then(function(people) {
      var tbody = $('#people-tbody');
      var empty = $('#people-empty');
      var countBadge = $('#people-count');
      var birthdayBadge = $('#birthday-count');

      countBadge.textContent = people.length;
      countBadge.classList.toggle('show', people.length > 0);

      if (!people.length) {
        tbody.innerHTML = '';
        empty.style.display = 'block';
        $('#people-table-wrap').style.display = 'none';
        birthdayBadge.classList.remove('show');
        return;
      }

      empty.style.display = 'none';
      $('#people-table-wrap').style.display = 'block';

      var now = new Date();
      var thisMonth = now.getMonth() + 1;
      var thisMonthPrefix = (thisMonth < 10 ? '0' : '') + thisMonth + '-';
      var birthdayCount = 0;

      var rows = people.map(function(p) {
        var isCurrent = p.birthday.startsWith(thisMonthPrefix);
        if (isCurrent) birthdayCount++;
        var avatar = p.avatar
          ? '<img src="' + p.avatar + '" alt="">'
          : p.name.charAt(0);
        return '<tr>' +
          '<td class="avatar-cell"><div class="avatar-thumb">' + avatar + '</div></td>' +
          '<td><strong>' + escapeHtml(p.name) + '</strong></td>' +
          '<td>' + formatDate(p.birthday) + '</td>' +
          '<td><span class="birthday-badge' + (isCurrent ? '' : ' inactive') + '">' + (isCurrent ? '🎂 本月寿星' : '—') + '</span></td>' +
          '<td style="color:var(--ink-muted);font-size:0.82rem">' + escapeHtml(p.note || '') + '</td>' +
          '<td><button class="btn-outline btn-small edit-person" data-id="' + p.id + '">编辑</button> <button class="btn-danger delete-person" data-id="' + p.id + '">删除</button></td>' +
          '</tr>';
      });

      tbody.innerHTML = rows.join('');
      birthdayBadge.textContent = birthdayCount;
      birthdayBadge.classList.toggle('show', birthdayCount > 0);

      $$('.edit-person').forEach(function(btn) {
        btn.addEventListener('click', function() { openPersonModal(btn.dataset.id); });
      });
      $$('.delete-person').forEach(function(btn) {
        btn.addEventListener('click', function() { deletePerson(btn.dataset.id); });
      });
    });
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  function openPersonModal(id) {
    var isEdit = !!id;
    editingPersonId = id || null;

    var promise = isEdit ? DB.getPerson(id) : Promise.resolve({ name: '', birthday: '', birthYear: '', note: '', avatar: '' });
    promise.then(function(person) {
      if (!person && isEdit) { toast('未找到该人员'); return; }

      var modal = $('#modal-content');
      modal.innerHTML = '<h2>' + (isEdit ? '编辑人员' : '添加人员') + '</h2>' +
        '<div class="avatar-upload" id="avatar-upload">' +
          (person.avatar ? '<img src="' + person.avatar + '" alt="">' : '<span class="upload-hint">点击上传<br>头像</span>') +
          '<input type="file" accept="image/*" id="avatar-input">' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">姓名</label>' +
          '<input class="form-input" id="form-name" value="' + escapeHtml(person.name) + '" placeholder="姓名">' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">生日（月-日）</label>' +
          '<input class="form-input" id="form-birthday" value="' + escapeHtml(person.birthday) + '" placeholder="如 06-15" maxlength="5">' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">出生年份（可选）</label>' +
          '<input class="form-input" id="form-birthyear" value="' + (person.birthYear || '') + '" placeholder="如 1990" maxlength="4">' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">备注（可选）</label>' +
          '<input class="form-input" id="form-note" value="' + escapeHtml(person.note || '') + '" placeholder="如 技术部">' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button class="btn btn-outline" id="btn-cancel-modal">取消</button>' +
          '<button class="btn btn-primary" id="btn-save-person">' + (isEdit ? '保存修改' : '添加') + '</button>' +
        '</div>';

      $('#modal-overlay').style.display = 'flex';

      var avatarData = person.avatar || '';
      var avatarUpload = $('#avatar-upload');
      var avatarInput = $('#avatar-input');

      avatarUpload.addEventListener('click', function() { avatarInput.click(); });
      avatarInput.addEventListener('change', function(e) {
        var file = e.target.files[0];
        if (!file) return;
        readFileAsDataURL(file).then(function(dataUrl) {
          avatarData = dataUrl;
          avatarUpload.innerHTML = '<img src="' + dataUrl + '" alt=""><input type="file" accept="image/*" id="avatar-input">';
          var newInput = avatarUpload.querySelector('input');
          newInput.addEventListener('change', arguments.callee);
        });
      });

      $('#btn-cancel-modal').addEventListener('click', closeModal);
      $('#modal-overlay').addEventListener('click', function(e) {
        if (e.target === this) closeModal();
      });

      $('#btn-save-person').addEventListener('click', function() {
        var name = $('#form-name').value.trim();
        var birthday = $('#form-birthday').value.trim();
        var birthYear = parseInt($('#form-birthyear').value.trim()) || null;
        var note = $('#form-note').value.trim();

        if (!name) { toast('请输入姓名'); return; }
        if (!/^\d{2}-\d{2}$/.test(birthday)) { toast('请输入正确的生日格式，如 06-15'); return; }

        var data = {
          id: editingPersonId || undefined,
          name: name,
          avatar: avatarData,
          birthday: birthday,
          birthYear: birthYear,
          note: note
        };

        var action = editingPersonId ? 'updatePerson' : 'addPerson';
        DB[action](data).then(function() {
          closeModal();
          toast(editingPersonId ? '已更新 ' + name : '已添加 ' + name);
          renderPeopleList();
        });
      });
    });
  }

  function deletePerson(id) {
    DB.getPerson(id).then(function(p) {
      if (!confirm('确定删除「' + p.name + '」吗？此操作不可撤销。')) return;
      DB.deletePerson(id).then(function() {
        toast('已删除 ' + p.name);
        renderPeopleList();
      });
    });
  }

  function closeModal() {
    $('#modal-overlay').style.display = 'none';
    editingPersonId = null;
  }

  function handleImportCSV() {
    $('#csv-input').click();
  }

  function handleCSVFile(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(ev) {
      var records = parseCSV(ev.target.result);
      if (!records.length) { toast('CSV文件为空或格式错误'); return; }
      var people = records.map(function(r) {
        return {
          id: uuid(),
          name: r['姓名'] || r['name'] || '',
          birthday: r['生日'] || r['birthday'] || '',
          birthYear: parseInt(r['出生年份'] || r['birthYear']) || null,
          note: r['备注'] || r['note'] || '',
          avatar: '',
          createdAt: Date.now()
        };
      }).filter(function(p) { return p.name && p.birthday; });

      if (!people.length) { toast('没有找到有效的人员数据'); return; }
      DB.importPeople(people).then(function() {
        toast('成功导入 ' + people.length + ' 人');
        renderPeopleList();
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function handleExportCSV() {
    DB.getAllPeople().then(function(people) {
      if (!people.length) { toast('没有可导出的人员'); return; }
      var headers = ['姓名', '生日', '出生年份', '备注'];
      var lines = [headers.join(',')];
      people.forEach(function(p) {
        lines.push([csvEscape(p.name), csvEscape(p.birthday), csvEscape(p.birthYear || ''), csvEscape(p.note || '')].join(','));
      });
      var blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '生日祝福人员列表.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast('导出成功');
    });
  }

  function downloadTemplate() {
    var headers = ['姓名', '生日', '出生年份', '备注'];
    var example = ['张三', '06-15', '1990', '技术部'];
    var content = '\uFEFF' + [headers.join(','), example.join(',')].join('\n');
    var blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'CSV导入模板.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function renderTemplates() {
    var grid = $('#template-grid');
    var list = getTemplateList();
    grid.innerHTML = list.map(function(t) {
      var tpl = getTemplate(t.id);
      var selected = currentTpl === t.id ? ' selected' : '';
      var previewStyle = '';
      if (tpl.backgroundImage) {
        previewStyle = 'background-image:url(' + tpl.backgroundImage + ');background-size:cover;background-position:center';
      } else {
        previewStyle = 'background:linear-gradient(135deg,' + tpl.palette.bgStart + ',' + tpl.palette.bgMid + ',' + tpl.palette.bgEnd + ')';
      }
      return '<div class="template-card' + selected + '" data-tpl="' + t.id + '">' +
        '<div class="template-preview" style="' + previewStyle + '">' +
          '<div class="template-overlay"></div>' +
          '<div class="tp-name" style="color:' + tpl.palette.textPrimary + '">' + '张三' + '</div>' +
          '<div class="tp-title" style="color:' + tpl.palette.textPrimary + '">' + tpl.defaults.greetingTitle + '</div>' +
        '</div>' +
        '<div class="template-info">' +
          '<h3>' + t.name + '</h3>' +
          '<p>' + t.description + '</p>' +
          '<div class="template-tags">' + t.tags.map(function(tag) { return '<span class="tag">' + tag + '</span>'; }).join('') + '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    $$('.template-card').forEach(function(card) {
      card.addEventListener('click', function() {
        currentTpl = card.dataset.tpl;
        currentOverrides = {};
        DB.setConfig('selectedTemplate', currentTpl);
        renderTemplates();
      });
    });
  }

  function renderCustomTemplates() {
    DB.getAllCustomTemplates().then(function(templates) {
      var grid = $('#custom-tpl-grid');
      var empty = $('#custom-empty');

      if (!templates.length) {
        grid.innerHTML = '';
        empty.style.display = 'block';
        return;
      }

      empty.style.display = 'none';
      grid.innerHTML = templates.map(function(tpl) {
        return '<div class="template-card" data-tpl="' + tpl.id + '">' +
          '<div class="template-preview" style="background-image:url(' + tpl.backgroundImage + ')">' +
          '<div class="template-overlay"></div>' +
          '<div class="template-avatar" style="color:' + tpl.palette.accent + '">' + tpl.name.charAt(0) + '</div>' +
          '</div>' +
          '<div class="template-info">' +
          '<h4>' + escapeHtml(tpl.name) + '</h4>' +
          '<p class="template-tags">' + tpl.tags.join(' ') + '</p>' +
          '<div class="template-actions">' +
          '<button class="btn btn-xs" onclick="deleteCustomTemplate(\'' + tpl.id + '\')">删除</button>' +
          '</div>' +
          '</div>' +
          '</div>';
      }).join('');
    });
  }

  function deleteCustomTemplate(id) {
    if (confirm('确定要删除这个模板吗？')) {
      DB.deleteCustomTemplate(id).then(function() {
        toast('模板已删除');
        registerCustomTemplates([]);
        renderCustomTemplates();
      });
    }
  }

  function showCustomTemplateModal() {
    var modal = $('#modal-content');
    modal.innerHTML = '<div class="modal-header">' +
      '<h3>创建自定义模板</h3>' +
      '<button class="modal-close" onclick="closeModal()">×</button>' +
      '</div>' +
      '<div class="modal-body">' +
      '<div class="form-group">' +
      '<label>模板名称</label>' +
      '<input type="text" id="tpl-name" placeholder="给你的模板起个名字">' +
      '</div>' +
      '<div class="form-group">' +
      '<label>上传背景图片</label>' +
      '<div class="upload-area" id="bg-upload">' +
      '<input type="file" id="bg-file" accept="image/*" style="display:none">' +
      '<div class="upload-icon">🖼️</div>' +
      '<p>点击或拖拽上传图片</p>' +
      '<p class="upload-hint">推荐尺寸：1080×1920（竖版）</p>' +
      '</div>' +
      '<div id="bg-preview" style="display:none;margin-top:12px"></div>' +
      '</div>' +
      '<div class="form-group">' +
      '<label>文字颜色</label>' +
      '<div class="color-picker">' +
      '<input type="color" id="text-color" value="#ffffff">' +
      '<input type="color" id="accent-color" value="#FFD700">' +
      '<span>正文色</span><span>强调色</span>' +
      '</div>' +
      '</div>' +
      '<div class="form-group">' +
      '<label>标签（用空格分隔）</label>' +
      '<input type="text" id="tpl-tags" placeholder="例如：企业 年会 喜庆">' +
      '</div>' +
      '</div>' +
      '<div class="modal-footer">' +
      '<button class="btn btn-outline" id="btn-modal-cancel">取消</button>' +
      '<button class="btn btn-primary" id="btn-modal-save">保存模板</button>' +
      '</div>';

    var uploadArea = $('#bg-upload');
    var fileInput = $('#bg-file');
    
    uploadArea.addEventListener('click', function() { fileInput.click(); });
    uploadArea.addEventListener('dragover', function(e) { e.preventDefault(); this.classList.add('dragover'); });
    uploadArea.addEventListener('dragleave', function() { uploadArea.classList.remove('dragover'); });
    uploadArea.addEventListener('drop', function(e) {
      e.preventDefault();
      uploadArea.classList.remove('dragover');
      var files = e.dataTransfer.files;
      if (files.length) handleBgUpload(files[0]);
    });
    fileInput.addEventListener('change', function(e) {
      if (e.target.files.length) handleBgUpload(e.target.files[0]);
    });

    $('#btn-modal-cancel').addEventListener('click', closeModal);
    $('#btn-modal-save').addEventListener('click', saveCustomTemplate);

    $('#modal-overlay').style.display = 'flex';
  }

  var bgImageData = '';

  function handleBgUpload(file) {
    var reader = new FileReader();
    reader.onload = function(e) {
      bgImageData = e.target.result;
      $('#bg-preview').innerHTML = '<img src="' + e.target.result + '" style="max-width:100%;max-height:200px;border-radius:8px">';
      $('#bg-preview').style.display = 'block';
    };
    reader.readAsDataURL(file);
  }

  function saveCustomTemplate() {
    var name = $('#tpl-name').value.trim();
    if (!name) { toast('请输入模板名称'); return; }
    if (!bgImageData) { toast('请上传背景图片'); return; }

    var newTpl = {
      id: uuid(),
      name: name,
      isCustom: true,
      description: '自定义模板',
      tags: $('#tpl-tags').value.split(/\s+/).filter(function(t) { return t; }),
      backgroundImage: bgImageData,
      palette: {
        bgStart: '#000000',
        bgMid: '#000000',
        bgEnd: '#000000',
        textPrimary: $('#text-color').value,
        textSecondary: $('#text-color').value + 'cc',
        accent: $('#accent-color').value,
        accentLight: $('#accent-color').value + '99',
        surface: 'rgba(0,0,0,0.3)',
        border: 'rgba(255,255,255,0.1)'
      },
      decor: { type: 'none' },
      typography: {
        nameSize: '1.6rem',
        titleSize: '2.6rem',
        subtitleSize: '1.1rem',
        nameWeight: '600',
        titleWeight: '800',
        nameFamily: "'Noto Serif SC', serif",
        titleFamily: "'Noto Serif SC', serif"
      },
      defaults: {
        greetingTitle: '生日快乐',
        greetingSubtitle: '愿你每一天都闪闪发光，被世界温柔以待 ✨',
        signature: '你的好朋友'
      },
      animation: { intro: 'fadeScale', particles: 'none' }
    };

    DB.addCustomTemplate(newTpl).then(function() {
      toast('模板创建成功');
      closeModal();
      bgImageData = '';
      DB.getAllCustomTemplates().then(function(tpls) {
        registerCustomTemplates(tpls);
        renderCustomTemplates();
      });
    }).catch(function(err) {
      console.error('保存模板失败:', err);
      toast('保存失败，请重试');
    });
  }

  function closeModal() {
    $('#modal-overlay').style.display = 'none';
    $('#modal-content').innerHTML = '';
    bgImageData = '';
  }

  function renderConfig() {
    renderConfigPreview();
    renderConfigForm();
  }

  function renderConfigPreview() {
    var tpl = getTemplate(currentTpl, currentOverrides);
    var container = $('#config-preview');
    container.innerHTML = '<div class="preview-card" style="background:linear-gradient(135deg,' +
      tpl.palette.bgStart + ',' + tpl.palette.bgMid + ',' + tpl.palette.bgEnd + ')">' +
      '<div class="preview-avatar" style="background:rgba(255,255,255,0.7)">😊</div>' +
      '<div class="preview-name" style="color:' + tpl.palette.textPrimary + '">张三</div>' +
      '<div class="preview-title" style="color:' + tpl.palette.textPrimary + '">' + escapeHtml(tpl.defaults.greetingTitle) + '</div>' +
      '<div class="preview-subtitle" style="color:' + tpl.palette.textSecondary + '">' + escapeHtml(tpl.defaults.greetingSubtitle) + '</div>' +
      '<div class="preview-sig" style="color:' + tpl.palette.textSecondary + '">— ' + escapeHtml(tpl.defaults.signature) + '</div>' +
      '</div>';
  }

  function renderConfigForm() {
    var tpl = getTemplate(currentTpl, currentOverrides);

    $('#cfg-title').value = currentOverrides.greetingTitle || tpl.defaults.greetingTitle || '';
    $('#cfg-subtitle').value = currentOverrides.greetingSubtitle || tpl.defaults.greetingSubtitle || '';
    $('#cfg-signature').value = currentOverrides.signature || tpl.defaults.signature || '';

    var swatchesEl = $('#color-swatches');
    var presets = [
      { bgStart: tpl.palette.bgStart, bgEnd: tpl.palette.bgEnd },
      { bgStart: '#FEF2F2', bgEnd: '#FECACA' },
      { bgStart: '#EFF6FF', bgEnd: '#BFDBFE' },
      { bgStart: '#ECFDF5', bgEnd: '#A7F3D0' },
      { bgStart: '#F5F3FF', bgEnd: '#DDD6FE' },
      { bgStart: '#FEFCE8', bgEnd: '#FEF08A' }
    ];

    var selectedIdx = 0;
    if (currentOverrides.bgStart) {
      var found = presets.findIndex(function(p) { return p.bgStart === currentOverrides.bgStart; });
      if (found >= 0) selectedIdx = found;
    }

    swatchesEl.innerHTML = presets.map(function(p, i) {
      return '<div class="color-swatch' + (i === selectedIdx ? ' selected' : '') +
        '" style="background:linear-gradient(135deg,' + p.bgStart + ',' + p.bgEnd + ')" data-idx="' + i + '"></div>';
    }).join('') + '<div class="color-picker"><input type="color" id="custom-color" value="' + (currentOverrides.primaryColor || '#D4A574') + '"></div>';

    $$('.color-swatch').forEach(function(sw) {
      sw.addEventListener('click', function() {
        var idx = parseInt(sw.dataset.idx);
        var preset = presets[idx];
        if (idx === 0) {
          delete currentOverrides.bgStart;
          delete currentOverrides.bgEnd;
        } else {
          currentOverrides.bgStart = preset.bgStart;
          currentOverrides.bgEnd = preset.bgEnd;
        }
        renderConfig();
      });
    });

    $('#custom-color').addEventListener('input', function() {
      currentOverrides.primaryColor = this.value;
    });
    $('#custom-color').addEventListener('change', function() {
      currentOverrides.primaryColor = this.value;
      renderConfig();
    });
  }

  function handleConfigInput() {
    currentOverrides.greetingTitle = $('#cfg-title').value;
    currentOverrides.greetingSubtitle = $('#cfg-subtitle').value;
    currentOverrides.signature = $('#cfg-signature').value;
    renderConfigPreview();
  }

  function saveConfig() {
    currentOverrides.greetingTitle = $('#cfg-title').value;
    currentOverrides.greetingSubtitle = $('#cfg-subtitle').value;
    currentOverrides.signature = $('#cfg-signature').value;
    DB.setConfig('templateOverrides', currentOverrides).then(function() {
      toast('配置已保存');
    });
  }

  function renderGenerate() {
    var grid = $('#generate-grid');
    var empty = $('#generate-empty');
    var now = new Date();
    var thisMonth = now.getMonth() + 1;
    var thisMonthPrefix = (thisMonth < 10 ? '0' : '') + thisMonth + '-';

    DB.getAllPeople().then(function(people) {
      var thisMonthPeople = people.filter(function(p) { return p.birthday.startsWith(thisMonthPrefix); });

      if (!thisMonthPeople.length) {
        grid.innerHTML = '';
        empty.style.display = 'block';
        $('#gen-results').innerHTML = '';
        return;
      }

      empty.style.display = 'none';

      grid.innerHTML = thisMonthPeople.map(function(p) {
        var avatar = p.avatar
          ? '<img src="' + p.avatar + '" alt="">'
          : p.name.charAt(0);
        return '<div class="gen-card" data-id="' + p.id + '">' +
          '<input type="checkbox" class="gen-check">' +
          '<div class="gen-avatar">' + avatar + '</div>' +
          '<div class="gen-info">' +
            '<div class="gen-name">' + escapeHtml(p.name) + '</div>' +
            '<div class="gen-date">' + formatDate(p.birthday) + (p.birthYear ? ' · ' + calculateAge(p.birthYear) + '岁' : '') + '</div>' +
          '</div>' +
          '<span class="gen-badge this-month">🎂 本月</span>' +
        '</div>';
      }).join('');

      $$('.gen-card').forEach(function(card) {
        card.addEventListener('click', function(e) {
          if (e.target.tagName === 'INPUT') return;
          var cb = card.querySelector('.gen-check');
          cb.checked = !cb.checked;
          card.classList.toggle('selected', cb.checked);
        });
        card.querySelector('.gen-check').addEventListener('change', function() {
          card.classList.toggle('selected', this.checked);
        });
      });
    });
  }

  function selectAllBirthday() {
    $$('.gen-check').forEach(function(cb) {
      cb.checked = true;
      cb.closest('.gen-card').classList.add('selected');
    });
  }

  function generateGreetings() {
    var selected = [];
    $$('.gen-check:checked').forEach(function(cb) {
      selected.push(cb.closest('.gen-card').dataset.id);
    });

    console.log('Selected people:', selected);
    console.log('Current template:', currentTpl);
    console.log('Current overrides:', currentOverrides);

    if (!selected.length) { toast('请至少选择一位寿星'); return; }

    var baseUrl = window.location.origin + window.location.pathname.replace(/\/admin(\.html)?$/, '/greeting.html');
    console.log('Base URL:', baseUrl);
    var resultsHtml = '';
    var promises = [];

    selected.forEach(function(personId) {
      promises.push(
        DB.getPerson(personId).then(function(person) {
          if (!person) {
            console.error('Person not found:', personId);
            return;
          }
          console.log('Generating for person:', person);
          var data = {
            n: person.name,
            b: person.birthday,
            y: person.birthYear || 0,
            t: currentTpl,
            o: currentOverrides
          };
          
          // 如果使用的是自定义模板，将完整模板数据包含在URL中
          var allTemplates = getAllTemplates();
          if (allTemplates[currentTpl] && allTemplates[currentTpl].isCustom) {
            var tpl = allTemplates[currentTpl];
            
            // 检查背景图片大小
            if (tpl.backgroundImage && tpl.backgroundImage.length > 1048576) {
              toast('背景图片过大，请选择小于1MB的图片');
              return;
            }
            
            // 使用简化的模板数据，只包含必要字段
            var tplCopy = {
              id: tpl.id,
              name: tpl.name,
              isCustom: true,
              palette: tpl.palette,
              backgroundImage: tpl.backgroundImage,
              typography: tpl.typography,
              defaults: tpl.defaults,
              decor: tpl.decor
            };
            
            console.log('Adding custom template data, size:', JSON.stringify(tplCopy).length);
            data.tplData = tplCopy;
          }
          
          var jsonStr;
          try {
            jsonStr = JSON.stringify(data);
          } catch(err) {
            console.error('JSON stringify error:', err);
            toast('生成链接失败：数据序列化错误');
            return;
          }
          console.log('Data size:', jsonStr.length);
          
          if (jsonStr.length > 100000) {
            toast('数据过大，请选择较小的图片作为背景');
            return;
          }
          
          var encoded = b64encode(jsonStr);
          var url = baseUrl + '?d=' + encoded;
          console.log('Generated URL length:', url.length);
          
          if (url.length > 2000) {
            toast('生成的链接过长，建议使用较小的背景图片');
          }
          
          console.log('Generated URL:', url);
          
          return DB.addHistory({
            personId: personId,
            personName: person.name,
            templateId: currentTpl,
            url: url
          }).then(function(entry) {
            resultsHtml += '<div class="result-item">' +
              '<div class="gen-avatar">' + (person.avatar ? '<img src="' + person.avatar + '" alt="">' : person.name.charAt(0)) + '</div>' +
              '<div class="result-link">' + escapeHtml(person.name) + ' — <a href="' + url + '" target="_blank">' + url + '</a></div>' +
              '<div class="result-actions">' +
                '<button class="btn-outline btn-small copy-link" data-url="' + url + '">复制</button>' +
              '</div>' +
            '</div>';
          });
        }).catch(function(err) {
          console.error('Error generating greeting:', err);
          toast('生成祝福时出错: ' + err.message);
        })
      );
    });

    Promise.all(promises).then(function() {
      console.log('All promises resolved, showing results');
      $('#gen-results').innerHTML = '<h3 style="margin-bottom:12px;font-family:Cormorant Garamond,serif;font-size:1.2rem;">✅ 生成成功 (' + selected.length + '个)</h3>' +
        '<div class="result-list">' + resultsHtml + '</div>';

      $$('.copy-link').forEach(function(btn) {
        btn.addEventListener('click', function() {
          navigator.clipboard.writeText(btn.dataset.url).then(function() {
            toast('链接已复制');
          });
        });
      });
    }).catch(function(err) {
      console.error('Promise.all failed:', err);
      toast('生成失败，请重试');
    });
  }

  function renderHistory() {
    var list = $('#history-list');
    var empty = $('#history-empty');

    DB.getHistory().then(function(history) {
      if (!history.length) {
        list.innerHTML = '';
        empty.style.display = 'block';
        return;
      }

      empty.style.display = 'none';
      var now = Date.now();

      list.innerHTML = history.map(function(h) {
        var time = new Date(h.createdAt);
        var timeStr = time.getFullYear() + '-' +
          String(time.getMonth() + 1).padStart(2, '0') + '-' +
          String(time.getDate()).padStart(2, '0') + ' ' +
          String(time.getHours()).padStart(2, '0') + ':' +
          String(time.getMinutes()).padStart(2, '0');

        return '<div class="result-item">' +
          '<span style="font-size:1.3rem">🎂</span>' +
          '<strong style="font-size:0.9rem;white-space:nowrap">' + escapeHtml(h.personName) + '</strong>' +
          '<div class="result-link"><a href="' + h.url + '" target="_blank">' + h.url + '</a></div>' +
          '<span class="result-time">' + timeStr + '</span>' +
          '<div class="result-actions">' +
            '<button class="btn-outline btn-small copy-link" data-url="' + h.url + '">复制</button>' +
            '<button class="btn-danger delete-history" data-id="' + h.id + '">删除</button>' +
          '</div>' +
        '</div>';
      }).join('');

      $$('.copy-link').forEach(function(btn) {
        btn.addEventListener('click', function() {
          navigator.clipboard.writeText(btn.dataset.url).then(function() {
            toast('链接已复制');
          });
        });
      });

      $$('.delete-history').forEach(function(btn) {
        btn.addEventListener('click', function() {
          DB.deleteHistory(btn.dataset.id).then(function() {
            toast('已删除记录');
            renderHistory();
          });
        });
      });
    });
  }

  function init() {
    DB.init().then(function() {
      return Promise.all([
      DB.getConfig('selectedTemplate'),
      DB.getConfig('templateOverrides'),
      DB.getAllCustomTemplates()
    ]);
  }).then(function(results) {
    if (results[0]) currentTpl = results[0];
    if (results[1]) currentOverrides = results[1];
    if (results[2]) registerCustomTemplates(results[2]);

    initNavigation();
    renderPeopleList();

    $('#btn-add-person').addEventListener('click', function() { openPersonModal(); });
    $('#btn-add-person-empty').addEventListener('click', function() { openPersonModal(); });
    $('#btn-import-csv').addEventListener('click', handleImportCSV);
    $('#btn-export-csv').addEventListener('click', handleExportCSV);
    $('#btn-download-template').addEventListener('click', downloadTemplate);
    $('#csv-input').addEventListener('change', handleCSVFile);

    $('#btn-save-config').addEventListener('click', saveConfig);
    $('#cfg-title').addEventListener('input', debounce(handleConfigInput, 300));
    $('#cfg-subtitle').addEventListener('input', debounce(handleConfigInput, 300));
    $('#cfg-signature').addEventListener('input', debounce(handleConfigInput, 300));

    $('#btn-select-all').addEventListener('click', selectAllBirthday);
    $('#btn-generate').addEventListener('click', generateGreetings);

    $('#btn-add-custom-tpl').addEventListener('click', showCustomTemplateModal);
  });
}

  document.addEventListener('DOMContentLoaded', init);
})();
