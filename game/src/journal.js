/*
 * PROJECT 017 — Investigation Journal
 * ------------------------------------
 * A self-contained add-on module for Wake Protocol.
 *
 * What it does:
 *   - Watches the game's own state (the global `s` object) without
 *     touching the original code: new clues, new items and stage
 *     changes are detected by polling and diffing.
 *   - Records every discovery into a chronological journal panel
 *     (press J to open / close, Esc to close).
 *   - Shows an overall progress percentage plus a spoiler-free
 *     hint about the current stage.
 *   - Persists the journal in localStorage so a refresh does not
 *     lose the record; the player can clear it at any time.
 *   - Pops a small toast the first time a clue is found and when
 *     the story stage advances.
 *
 * The module is defensive by design: if the expected DOM or the
 * game state is missing it exits silently and the game runs as
 * before. It makes no network requests and loads no assets.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'project017.journal.v1';
  var POLL_MS = 600;
  var MAX_ENTRIES = 200;

  /* ---------- tiny helpers ---------- */

  function $(id) {
    return document.getElementById(id);
  }

  function nowLabel() {
    var d = new Date();
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function isEnglish() {
    try {
      if (typeof lang === 'string') return lang === 'en';
    } catch (e) { /* fall through to DOM check */ }
    var btn = $('langBtn');
    return !!(btn && /EN/.test(btn.textContent || '') && document.documentElement.lang !== 'zh-CN');
  }

  function t(zh, en) {
    return isEnglish() ? en : zh;
  }

  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function gameState() {
    try {
      if (typeof s === 'object' && s !== null) return s;
    } catch (e) { /* state not ready yet */ }
    return null;
  }

  /* ---------- journal data ---------- */

  var entries = [];
  var seenClues = {};
  var seenItems = {};
  var lastStageKey = '';
  var startedAt = Date.now();

  function loadEntries() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        entries = parsed.filter(function (e) {
          return e && typeof e.text === 'string';
        }).slice(-MAX_ENTRIES);
      }
    } catch (e) {
      entries = [];
    }
  }

  function saveEntries() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-MAX_ENTRIES)));
    } catch (e) { /* storage full or unavailable: journal still works in memory */ }
  }

  function clearEntries() {
    entries = [];
    saveEntries();
    renderList();
    showToast(t('调查日志已清空', 'Journal cleared'));
  }

  function addEntry(kind, zh, en) {
    entries.push({
      kind: kind,
      zh: zh,
      en: en,
      at: nowLabel(),
      elapsed: Math.round((Date.now() - startedAt) / 1000)
    });
    if (entries.length > MAX_ENTRIES) {
      entries = entries.slice(entries.length - MAX_ENTRIES);
    }
    saveEntries();
    renderList();
  }

  function kindLabel(kind) {
    if (kind === 'clue') return t('线索', 'CLUE');
    if (kind === 'item') return t('物品', 'ITEM');
    if (kind === 'stage') return t('进展', 'STAGE');
    return t('记录', 'NOTE');
  }

  function kindColor(kind) {
    if (kind === 'clue') return '#79e0cf';
    if (kind === 'item') return '#e6ad67';
    if (kind === 'stage') return '#df7779';
    return '#839ca9';
  }

  /* ---------- progress & stage hints ---------- */

  var STAGES = [
    { key: 'power', zh: '恢复应急电源', en: 'Restore emergency power',
      hintZh: '听 017-A 的方向，先找到配电箱。',
      hintEn: 'Follow 017-A and find the power panel first.' },
    { key: 'camOff', zh: '处理监控', en: 'Deal with surveillance',
      hintZh: '终端里的规则和摄像头铭牌值得细看。',
      hintEn: 'The terminal rules and the camera plate are worth a close look.' },
    { key: 'caseOpen', zh: '打开金属箱', en: 'Open the metal case',
      hintZh: '密码藏在你已经记录的隐藏信息里。',
      hintEn: 'The code hides inside records you have already found.' },
    { key: 'backupRead', zh: '读取备份', en: 'Read the backup',
      hintZh: '挂载之前，先想清楚恢复的代价。',
      hintEn: 'Before mounting anything, weigh what restoration costs.' },
    { key: 'repairOpen', zh: '开启维修通道', en: 'Open the service route',
      hintZh: '房间里不起眼的角落往往连着出路。',
      hintEn: 'Unremarkable corners of the room often connect to a way out.' },
    { key: 'doorOpen', zh: '打开 017 号门', en: 'Open door 017',
      hintZh: '最后一步了，确认你想带走的是什么。',
      hintEn: 'One last step. Decide what you are taking with you.' }
  ];

  function stageProgress(state) {
    var done = 0;
    for (var i = 0; i < STAGES.length; i++) {
      if (state && state[STAGES[i].key]) done++;
    }
    return { done: done, total: STAGES.length };
  }

  function currentStage(state) {
    for (var i = 0; i < STAGES.length; i++) {
      if (!state || !state[STAGES[i].key]) return STAGES[i];
    }
    return null;
  }

  function progressPercent(state) {
    var clueCount = state && state.clues ? Object.keys(state.clues).length : 0;
    var stage = stageProgress(state);
    var stagePart = stage.total ? stage.done / stage.total : 0;
    var cluePart = Math.min(clueCount / 20, 1);
    return Math.round((stagePart * 0.75 + cluePart * 0.25) * 100);
  }

  /* ---------- panel UI ---------- */

  var panel = null;
  var listEl = null;
  var headerEl = null;
  var toastEl = null;
  var toastTimer = null;

  function buildStyles() {
    var style = document.createElement('style');
    style.textContent = [
      '#journalPanel{position:fixed;top:64px;right:16px;width:340px;max-width:92vw;',
      'max-height:calc(100vh - 96px);display:none;flex-direction:column;z-index:60;',
      'background:rgba(13,22,33,.97);border:1px solid #344b5b;color:#d6e2e8;',
      'font:13px/1.55 "Microsoft YaHei","Noto Sans CJK SC",Arial,sans-serif;',
      'box-shadow:0 12px 40px rgba(0,0,0,.55)}',
      '#journalPanel.open{display:flex}',
      '#journalPanel .jp-head{padding:12px 14px;border-bottom:1px solid #263641}',
      '#journalPanel .jp-title{letter-spacing:.14em;color:#79e0cf;font-size:13px}',
      '#journalPanel .jp-sub{color:#839ca9;margin-top:4px;font-size:12px}',
      '#journalPanel .jp-bar{height:5px;background:#263641;margin-top:9px}',
      '#journalPanel .jp-bar i{display:block;height:100%;background:#79e0cf;transition:width .4s}',
      '#journalList{overflow-y:auto;padding:10px 14px;flex:1}',
      '#journalList .jp-empty{color:#839ca9;padding:18px 0;text-align:center}',
      '#journalList .jp-row{display:flex;gap:8px;padding:7px 0;border-bottom:1px dashed #22313f}',
      '#journalList .jp-tag{flex:0 0 44px;font-size:11px;letter-spacing:.08em;padding-top:1px}',
      '#journalList .jp-text{flex:1}',
      '#journalList .jp-time{flex:0 0 auto;color:#5f7482;font-size:11px;padding-top:1px}',
      '#journalPanel .jp-foot{display:flex;gap:8px;padding:10px 14px;border-top:1px solid #263641}',
      '#journalPanel .jp-foot button{flex:1;cursor:pointer;background:#192a37;color:#d6e2e8;',
      'border:1px solid #4c6571;padding:7px 0;font:inherit}',
      '#journalPanel .jp-foot button:hover{border-color:#79e0cf;color:#79e0cf}',
      '#journalToast{position:fixed;left:50%;bottom:118px;transform:translateX(-50%) translateY(8px);',
      'background:rgba(13,22,33,.95);border:1px solid #79e0cf;color:#d6e2e8;z-index:61;',
      'padding:8px 16px;opacity:0;pointer-events:none;transition:opacity .25s,transform .25s;',
      'font:13px/1.5 "Microsoft YaHei","Noto Sans CJK SC",Arial,sans-serif}',
      '#journalToast.show{opacity:1;transform:translateX(-50%) translateY(0)}'
    ].join('');
    document.head.appendChild(style);
  }

  function buildPanel() {
    panel = document.createElement('section');
    panel.id = 'journalPanel';
    panel.setAttribute('aria-label', 'Investigation journal');

    headerEl = document.createElement('div');
    headerEl.className = 'jp-head';
    panel.appendChild(headerEl);

    listEl = document.createElement('div');
    listEl.id = 'journalList';
    panel.appendChild(listEl);

    var foot = document.createElement('div');
    foot.className = 'jp-foot';

    var clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.id = 'journalClearBtn';
    clearBtn.addEventListener('click', clearEntries);
    foot.appendChild(clearBtn);

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.id = 'journalCloseBtn';
    closeBtn.addEventListener('click', closePanel);
    foot.appendChild(closeBtn);

    panel.appendChild(foot);
    document.body.appendChild(panel);

    toastEl = document.createElement('div');
    toastEl.id = 'journalToast';
    document.body.appendChild(toastEl);
  }

  function renderHeader() {
    if (!headerEl) return;
    var state = gameState();
    var pct = progressPercent(state);
    var stage = currentStage(state);
    var stageText = stage
      ? t('当前阶段：' + stage.zh, 'Stage: ' + stage.en)
      : t('已抵达出口', 'You reached the exit');
    var hintText = stage
      ? t(stage.hintZh, stage.hintEn)
      : t('日志封存。017-A 的信号仍在。', 'Journal sealed. 017-A is still transmitting.');
    headerEl.innerHTML =
      '<div class="jp-title">' + escapeHtml(t('调查日志 / JOURNAL', 'JOURNAL / 调查日志')) + '</div>' +
      '<div class="jp-sub">' + escapeHtml(stageText) + ' · ' + pct + '%</div>' +
      '<div class="jp-bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="jp-sub">' + escapeHtml(hintText) + '</div>';
    var clearBtn = $('journalClearBtn');
    if (clearBtn) clearBtn.textContent = t('清空存档', 'Clear save');
    var closeBtn = $('journalCloseBtn');
    if (closeBtn) closeBtn.textContent = t('关闭 (J)', 'Close (J)');
  }

  function renderList() {
    if (!listEl) return;
    renderHeader();
    if (!entries.length) {
      listEl.innerHTML = '<div class="jp-empty">' +
        escapeHtml(t('还没有记录。去调查房间里的东西吧。',
                     'Nothing recorded yet. Go investigate the room.')) +
        '</div>';
      return;
    }
    var html = '';
    for (var i = entries.length - 1; i >= 0; i--) {
      var e = entries[i];
      var text = isEnglish() ? (e.en || e.zh) : (e.zh || e.en);
      html += '<div class="jp-row">' +
        '<span class="jp-tag" style="color:' + kindColor(e.kind) + '">' +
          escapeHtml(kindLabel(e.kind)) + '</span>' +
        '<span class="jp-text">' + escapeHtml(text) + '</span>' +
        '<span class="jp-time">' + escapeHtml(e.at || '') + '</span>' +
        '</div>';
    }
    listEl.innerHTML = html;
  }

  function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2400);
  }

  function openPanel() {
    if (!panel) return;
    renderList();
    panel.classList.add('open');
  }

  function closePanel() {
    if (!panel) return;
    panel.classList.remove('open');
  }

  function togglePanel() {
    if (!panel) return;
    if (panel.classList.contains('open')) closePanel();
    else openPanel();
  }

  /* ---------- state watching ---------- */

  var ITEM_NAMES = {
    card: ['门禁卡', 'Access card'],
    crank: ['摇柄', 'Crank handle'],
    usb: ['U盘', 'USB drive'],
    note: ['便签', 'Sticky note'],
    terminal: ['终端权限', 'Terminal access'],
    bump: ['碰撞记录', 'Bump record'],
    lightpulse: ['光脉冲', 'Light pulse'],
    show: ['展示权限', 'Display access'],
    walk: ['移动记录', 'Movement record']
  };

  function itemName(id) {
    var pair = ITEM_NAMES[id];
    if (pair) return pair;
    return [id, id];
  }

  function watchClues(state) {
    if (!state.clues) return;
    Object.keys(state.clues).forEach(function (id) {
      if (seenClues[id]) return;
      seenClues[id] = true;
      var clue = state.clues[id] || {};
      addEntry('clue',
        '发现线索：' + (clue.zh || id),
        'Clue found: ' + (clue.en || id));
      showToast(t('✦ 新线索已记入日志 (J)', '✦ New clue logged (J)'));
    });
  }

  function watchItems(state) {
    if (!Array.isArray(state.items)) return;
    state.items.forEach(function (id) {
      if (seenItems[id]) return;
      seenItems[id] = true;
      var pair = itemName(id);
      addEntry('item', '获得物品：' + pair[0], 'Item gained: ' + pair[1]);
    });
  }

  function watchStage(state) {
    var stage = currentStage(state);
    var key = stage ? stage.key : 'escaped';
    if (key === lastStageKey) return;
    var first = lastStageKey === '';
    lastStageKey = key;
    if (first) return;
    if (stage) {
      addEntry('stage', '进入新阶段：' + stage.zh, 'New stage: ' + stage.en);
      showToast(t('✦ 阶段推进：' + stage.zh, '✦ Stage advanced: ' + stage.en));
    } else {
      addEntry('stage', '抵达出口，调查结束。', 'Reached the exit. Investigation complete.');
      showToast(t('✦ 调查完成', '✦ Investigation complete'));
    }
  }

  function poll() {
    var state = gameState();
    if (!state) return;
    watchClues(state);
    watchItems(state);
    watchStage(state);
    if (panel && panel.classList.contains('open')) renderHeader();
  }

  function seedSeen(state) {
    if (!state) return;
    if (state.clues) {
      Object.keys(state.clues).forEach(function (id) { seenClues[id] = true; });
    }
    if (Array.isArray(state.items)) {
      state.items.forEach(function (id) { seenItems[id] = true; });
    }
    var stage = currentStage(state);
    lastStageKey = stage ? stage.key : 'escaped';
  }

  /* ---------- wiring ---------- */

  function onKeyDown(event) {
    var key = (event.key || '').toLowerCase();
    var tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (key === 'j') {
      togglePanel();
    } else if (key === 'escape') {
      closePanel();
    }
  }

  function hookLanguageButton() {
    var btn = $('langBtn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      setTimeout(renderList, 60);
    });
  }

  function init() {
    if (!$('room') && !$('dialogtext')) return;
    buildStyles();
    buildPanel();
    loadEntries();
    seedSeen(gameState());
    renderList();
    document.addEventListener('keydown', onKeyDown);
    hookLanguageButton();
    setInterval(poll, POLL_MS);
    if (!entries.length) {
      addEntry('note',
        '在 017 号宿舍醒来。017-A 在线。',
        'Woke up in dorm 017. 017-A is online.');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* Small public surface, handy for debugging in the console. */
  window.Project017Journal = {
    open: openPanel,
    close: closePanel,
    toggle: togglePanel,
    entries: function () { return entries.slice(); },
    progress: function () { return progressPercent(gameState()); }
  };
})();
