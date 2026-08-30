// ============================================================
// storage.js — 数据存储层
// 所有 localStorage 读写集中在这里，其他模块不直接碰 localStorage。
//
// 存储结构（v2，键名均带 wr_ 前缀）：
//   wr_progress_${id}       { [word]: { familiarity, clickCount, note } } 按词库聚合的学习进度
//   wr_order_${id}          [word, ...]   当前单词排序
//   wr_scroll_${id}         number        学习页滚动位置
//   wr_round_complete_${id} 'true'        本轮已完成标记
//   wr_rounds_${id}         number        累计完成轮数
//   wr_custom_wordbooks     [词库对象]    自定义词库
//   wr_studied              { ['${id}_${word}']: true } 累计学过（去重）
//   wr_today_${date}        number        今日学习数
//   wr_today_set_${date}    [key, ...]    今日学习去重集合
//   wr_streak               number        连续天数
//   wr_last_date            string        最后学习日期
//   wr_migrated             'v2'          旧版分散存储已迁移
// ============================================================

const WR_PROGRESS_PREFIX = 'wr_progress_';

// localStorage 工具函数
function getStorageJSON(key, defaultValue = []) {
  const raw = localStorage.getItem(key);
  if (raw === null) return defaultValue;
  try { return JSON.parse(raw) ?? defaultValue; }
  catch { return defaultValue; }
}
function getStorageInt(key, defaultValue = 0) {
  const raw = localStorage.getItem(key);
  if (raw === null) return defaultValue;
  return parseInt(raw) ?? defaultValue;
}
function setStorageJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
function setStorageInt(key, value) {
  localStorage.setItem(key, String(value));
}

// debounce 工具
function debounce(fn, ms) {
  let timer;
  return function(...args) { clearTimeout(timer); timer = setTimeout(() => fn.apply(this, args), ms); };
}

// ------------------------------------------------------------
// 词库进度（聚合存储 + 进程内缓存，避免渲染时反复解析大 JSON）
// ------------------------------------------------------------

const progressCache = new Map();

function loadProgress(id) {
  if (!progressCache.has(id)) {
    progressCache.set(id, getStorageJSON(WR_PROGRESS_PREFIX + id, {}));
  }
  return progressCache.get(id);
}

function saveProgress(id) {
  setStorageJSON(WR_PROGRESS_PREFIX + id, loadProgress(id));
}

function invalidateProgress(id) {
  if (id) progressCache.delete(id);
  else progressCache.clear();
}

function getWordEntry(id, word) {
  return loadProgress(id)[word] || {};
}

function setWordEntry(id, word, patch) {
  const map = loadProgress(id);
  map[word] = { familiarity: 50, clickCount: 0, note: '', ...map[word], ...patch };
  saveProgress(id);
}

// ------------------------------------------------------------
// 对外 API：单词级别读写
// ------------------------------------------------------------

function getFamiliarity(wordbookId, word) {
  return getWordEntry(wordbookId, word).familiarity ?? 50;
}
function getClickCount(wordbookId, word) {
  return getWordEntry(wordbookId, word).clickCount ?? 0;
}
function getNote(wordbookId, word) {
  return getWordEntry(wordbookId, word).note ?? '';
}
function setNote(wordbookId, word, value) {
  setWordEntry(wordbookId, word, { note: value });
}
function setFamiliarity(wordbookId, word, value) {
  setWordEntry(wordbookId, word, { familiarity: value });
}

// 注释输入的防抖保存
const debouncedSaveNote = debounce(function(index, value) {
  const word = currentWords[index];
  word.note = value;
  setNote(currentWordbook.id, word.word, value);
}, 400);

// ------------------------------------------------------------
// 对外 API：排序 / 轮次 / 滚动位置
// ------------------------------------------------------------

function saveWordOrder(id) {
  setStorageJSON(`wr_order_${id}`, currentWords.map(w => w.word));
}
function getSavedOrder(id) {
  return getStorageJSON(`wr_order_${id}`, []);
}

function isRoundComplete(id) {
  return localStorage.getItem(`wr_round_complete_${id}`) === 'true';
}
function setRoundComplete(id) {
  localStorage.setItem(`wr_round_complete_${id}`, 'true');
}
function clearRoundComplete(id) {
  localStorage.removeItem(`wr_round_complete_${id}`);
}
function getRoundCount(id) {
  return getStorageInt(`wr_rounds_${id}`);
}
function setRoundCount(id, n) {
  setStorageInt(`wr_rounds_${id}`, n);
}

function getScrollPos(id) {
  return getStorageInt(`wr_scroll_${id}`);
}
function saveScrollPos(id, pos) {
  setStorageInt(`wr_scroll_${id}`, pos);
}

// ------------------------------------------------------------
// 对外 API：自定义词库
// ------------------------------------------------------------

function getCustomWordbooks() {
  return getStorageJSON('wr_custom_wordbooks', []);
}
function saveCustomWordbooks(list) {
  setStorageJSON('wr_custom_wordbooks', list);
}

// 清除某词库的全部学习数据（删除词库 / 重置进度时用）
function clearWordbookStudyData(id) {
  ['wr_progress_', 'wr_order_', 'wr_scroll_', 'wr_round_complete_', 'wr_rounds_'].forEach(prefix =>
    localStorage.removeItem(prefix + id));
  invalidateProgress(id);
}

// ------------------------------------------------------------
// 统计
// ------------------------------------------------------------

// 统计今日唯一学习单词数
function countUniqueWord(wordbookId, word) {
  const today = new Date().toDateString();
  const setKey = `wr_today_set_${today}`;
  const todaySet = getStorageJSON(setKey, []);
  const wordKey = `${wordbookId}_${word}`;
  if (!todaySet.includes(wordKey)) {
    todaySet.push(wordKey);
    setStorageJSON(setKey, todaySet);
    setStorageInt(`wr_today_${today}`, todaySet.length);
    loadStats();
  }
}

// 更新熟悉度（点击显示中文 = 不熟悉，减少熟悉度）
function updateFamiliarity(wordbookId, word, isClick) {
  let familiarity = getFamiliarity(wordbookId, word);
  let clickCount = getClickCount(wordbookId, word);

  if (isClick) {
    // 每次点击减少2点熟悉度（变得更不熟悉）
    familiarity = Math.max(0, familiarity - 2);
    clickCount++;
    setWordEntry(wordbookId, word, { familiarity, clickCount });

    // 更新连续天数
    const today = new Date().toDateString();
    const lastDate = localStorage.getItem('wr_last_date');
    let streak = getStorageInt('wr_streak');
    if (lastDate !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      if (lastDate === yesterday.toDateString()) {
        streak++;
      } else {
        streak = 1;
      }
      setStorageInt('wr_streak', streak);
      localStorage.setItem('wr_last_date', today);
    }

    // 更新累计单词（去重）
    const studied = getStorageJSON('wr_studied', {});
    const wordKey = `${wordbookId}_${word}`;
    if (!studied[wordKey]) {
      studied[wordKey] = true;
      setStorageJSON('wr_studied', studied);
    }
  }

  return familiarity;
}

// 加载统计
function loadStats() {
  const today = new Date().toDateString();
  const todayWords = getStorageInt(`wr_today_${today}`);
  const totalWords = Object.keys(getStorageJSON('wr_studied', {})).length;
  let streak = getStorageInt('wr_streak');

  // 检查连续天数是否过期（超过昨天则重置为0）
  const lastDate = localStorage.getItem('wr_last_date');
  if (lastDate) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (lastDate !== today && lastDate !== yesterday.toDateString()) {
      streak = 0;
      setStorageInt('wr_streak', 0);
    }
  }

  document.getElementById('todayWords').textContent = todayWords;
  document.getElementById('totalWords').textContent = totalWords;
  document.getElementById('streak').textContent = streak;
}

// ------------------------------------------------------------
// 一次性迁移：v1（每单词独立 key）→ v2（按词库聚合）
// ------------------------------------------------------------

function migrateLegacyData() {
  if (localStorage.getItem('wr_migrated') === 'v2') return;

  const customWordbooks = getStorageJSON('customWordbooks', []);
  const allWordbooks = [...builtinWordbooks, ...customWordbooks];

  allWordbooks.forEach(book => {
    const id = book.id;

    // 单词级数据：familiarity_/clickCount_/note_ → wr_progress_
    const progress = {};
    book.words.forEach(w => {
      const familiarity = getStorageInt(`familiarity_${id}_${w.word}`, 50);
      const clickCount = getStorageInt(`clickCount_${id}_${w.word}`, 0);
      const note = localStorage.getItem(`note_${id}_${w.word}`) ?? '';
      if (familiarity !== 50 || clickCount !== 0 || note !== '') {
        progress[w.word] = { familiarity, clickCount, note };
      }
      localStorage.removeItem(`familiarity_${id}_${w.word}`);
      localStorage.removeItem(`clickCount_${id}_${w.word}`);
      localStorage.removeItem(`note_${id}_${w.word}`);
    });
    if (Object.keys(progress).length) setStorageJSON(WR_PROGRESS_PREFIX + id, progress);

    // 词库级数据
    const order = getStorageJSON(`wordOrder_${id}`, []);
    if (order.length === book.words.length) setStorageJSON(`wr_order_${id}`, order);
    localStorage.removeItem(`wordOrder_${id}`);

    const scroll = getStorageInt(`scrollPos_${id}`, 0);
    if (scroll > 0) setStorageInt(`wr_scroll_${id}`, scroll);
    localStorage.removeItem(`scrollPos_${id}`);

    if (localStorage.getItem(`roundComplete_${id}`) === 'true') setRoundComplete(id);
    localStorage.removeItem(`roundComplete_${id}`);

    const rounds = getStorageInt(`roundCount_${id}`, 0);
    if (rounds > 0) setRoundCount(id, rounds);
    localStorage.removeItem(`roundCount_${id}`);
  });

  // 全局数据
  const studied = getStorageJSON('studiedWords', []);
  if (studied.length) {
    const map = {};
    studied.forEach(k => { map[k] = true; });
    setStorageJSON('wr_studied', map);
  }
  localStorage.removeItem('studiedWords');
  localStorage.removeItem('totalWords');

  // 今日数据（其他日期的过期计数不迁移）
  const today = new Date().toDateString();
  const todayCount = getStorageInt(`todayWords_${today}`, 0);
  if (todayCount > 0) setStorageInt(`wr_today_${today}`, todayCount);
  localStorage.removeItem(`todayWords_${today}`);

  const todaySet = getStorageJSON(`todayUniqueWords_${today}`, []);
  if (todaySet.length) setStorageJSON(`wr_today_set_${today}`, todaySet);
  localStorage.removeItem(`todayUniqueWords_${today}`);

  const streak = getStorageInt('streak', 0);
  if (streak > 0) setStorageInt('wr_streak', streak);
  localStorage.removeItem('streak');

  const lastDate = localStorage.getItem('lastStudyDate');
  if (lastDate) localStorage.setItem('wr_last_date', lastDate);
  localStorage.removeItem('lastStudyDate');

  if (customWordbooks.length) saveCustomWordbooks(customWordbooks);
  localStorage.removeItem('customWordbooks');

  localStorage.setItem('wr_migrated', 'v2');
  invalidateProgress();
}

// ------------------------------------------------------------
// 备份：导出 / 导入（只覆盖 wr_ 前缀数据）
// ------------------------------------------------------------

function collectBackupData() {
  const data = {
    app: 'word-roam',
    version: 2,
    exportedAt: new Date().toISOString(),
    storage: {}
  };
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith('wr_')) {
      data.storage[key] = localStorage.getItem(key);
    }
  }
  return data;
}

function exportBackup() {
  const data = collectBackupData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `word-roam-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('备份已导出');
}

function applyBackupData(data) {
  // 清除现有 wr_ 数据后写入备份内容
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith('wr_')) keysToRemove.push(key);
  }
  keysToRemove.forEach(k => localStorage.removeItem(k));

  Object.entries(data.storage).forEach(([k, v]) => {
    if (k.startsWith('wr_')) localStorage.setItem(k, v);
  });
  invalidateProgress();
}

function importBackup(event) {
  const file = event.target.files[0];
  event.target.value = ''; // 允许重复选择同一文件
  if (!file) return;

  if (!confirm('导入备份将覆盖当前所有学习数据，确定继续吗？')) return;

  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data || data.app !== 'word-roam' || typeof data.storage !== 'object') {
        showToast('备份文件格式不正确');
        return;
      }
      applyBackupData(data);
      showToast('备份导入成功');
      loadWordbooks();
      loadStats();
    } catch {
      showToast('备份文件解析失败');
    }
  };
  reader.readAsText(file);
}
