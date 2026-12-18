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
  const value = Number.parseInt(raw, 10);
  return Number.isSafeInteger(value) ? value : defaultValue;
}
function setStorageJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
function setStorageInt(key, value) {
  localStorage.setItem(key, String(value));
}

// ------------------------------------------------------------
// 词库进度（聚合存储 + 进程内缓存，避免渲染时反复解析大 JSON）
// ------------------------------------------------------------

const progressCache = new Map();

function loadProgress(id) {
  if (!progressCache.has(id)) {
    // 自定义单词也可能叫 constructor 或 __proto__。
    progressCache.set(id, Object.assign(Object.create(null), getStorageJSON(WR_PROGRESS_PREFIX + id, {})));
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
function setFamiliarity(wordbookId, word, value) {
  setWordEntry(wordbookId, word, { familiarity: value });
}

// 立即绑定到正在编辑的单词，返回、切换词库或重排都不会丢失笔记。
function saveNote(index, value) {
  const word = currentWords[index];
  word.note = value;
  setWordEntry(currentWordbook.id, word.word, { note: value });
}

function startNextRound(id) {
  const progress = loadProgress(id);
  Object.values(progress).forEach(entry => { entry.clickCount = 0; });
  saveProgress(id);
  clearRoundComplete(id);
  saveScrollPos(id, 0);
}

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
  if (todaySet.includes(wordKey)) return;
  todaySet.push(wordKey);
  setStorageJSON(setKey, todaySet);
  setStorageInt(`wr_today_${today}`, todaySet.length);

  const lastDate = localStorage.getItem('wr_last_date');
  if (lastDate !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const streak = lastDate === yesterday.toDateString() ? getStorageInt('wr_streak') + 1 : 1;
    setStorageInt('wr_streak', streak);
    localStorage.setItem('wr_last_date', today);
  }

  const studied = getStorageJSON('wr_studied', {});
  if (!studied[wordKey]) {
    studied[wordKey] = true;
    setStorageJSON('wr_studied', studied);
  }
}

// 更新熟悉度（点击显示中文 = 不熟悉，减少熟悉度）
function updateFamiliarity(wordbookId, word) {
  const familiarity = Math.max(0, getFamiliarity(wordbookId, word) - 2);
  const clickCount = getClickCount(wordbookId, word) + 1;
  setWordEntry(wordbookId, word, { familiarity, clickCount });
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

  // 只处理实际存在的旧键，首次打开不再遍历全部词条。
  const customWordbooks = getStorageJSON('customWordbooks', []);
  const allWordbooks = [...builtinWordbooks, ...customWordbooks];
  const oldKeys = Object.keys(localStorage).filter(key => {
    const [field, ...parts] = key.split('_');
    const suffix = parts.join('_');
    if (['familiarity', 'clickCount', 'note'].includes(field)) {
      return allWordbooks.some(book => suffix.startsWith(book.id + '_'));
    }
    if (['wordOrder', 'scrollPos', 'roundComplete', 'roundCount'].includes(field)) {
      return allWordbooks.some(book => suffix === book.id);
    }
    return /^(todayWords_|todayUniqueWords_|customWordbooks$|studiedWords$|totalWords$|streak$|lastStudyDate$)/.test(key);
  });
  if (!oldKeys.length) {
    localStorage.setItem('wr_migrated', 'v2');
    return;
  }

  allWordbooks.forEach(book => {
    const id = book.id;

    // 单词级数据：familiarity_/clickCount_/note_ → wr_progress_
    const progress = loadProgress(id);
    oldKeys.forEach(key => {
      const field = key.split('_', 1)[0];
      const prefix = `${field}_${id}_`;
      if (!['familiarity', 'clickCount', 'note'].includes(field) || !key.startsWith(prefix)) return;
      const word = key.slice(prefix.length);
      const entry = progress[word] ??= { familiarity: 50, clickCount: 0, note: '' };
      entry[field] = field === 'note' ? localStorage.getItem(key) : getStorageInt(key, entry[field]);
    });
    if (Object.keys(progress).length) saveProgress(id);

    // 词库级数据
    const order = getStorageJSON(`wordOrder_${id}`, []);
    if (order.length === book.words.length) setStorageJSON(`wr_order_${id}`, order);

    const scroll = getStorageInt(`scrollPos_${id}`, 0);
    if (scroll > 0) setStorageInt(`wr_scroll_${id}`, scroll);

    if (localStorage.getItem(`roundComplete_${id}`) === 'true') setRoundComplete(id);

    const rounds = getStorageInt(`roundCount_${id}`, 0);
    if (rounds > 0) setRoundCount(id, rounds);
  });

  // 全局数据
  const studied = getStorageJSON('studiedWords', []);
  if (studied.length) {
    const map = {};
    studied.forEach(k => { map[k] = true; });
    setStorageJSON('wr_studied', map);
  }

  // 今日数据（其他日期的过期计数不迁移）
  const today = new Date().toDateString();
  const todayCount = getStorageInt(`todayWords_${today}`, 0);
  if (todayCount > 0) setStorageInt(`wr_today_${today}`, todayCount);

  const todaySet = getStorageJSON(`todayUniqueWords_${today}`, []);
  if (todaySet.length) setStorageJSON(`wr_today_set_${today}`, todaySet);

  const streak = getStorageInt('streak', 0);
  if (streak > 0) setStorageInt('wr_streak', streak);

  const lastDate = localStorage.getItem('lastStudyDate');
  if (lastDate) localStorage.setItem('wr_last_date', lastDate);

  if (customWordbooks.length) saveCustomWordbooks(customWordbooks);

  localStorage.setItem('wr_migrated', 'v2');
  oldKeys.forEach(key => localStorage.removeItem(key));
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

function isValidBackup(data) {
  const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isCount = value => Number.isSafeInteger(value) && value >= 0;
  const isText = value => typeof value === 'string';
  if (data?.app !== 'word-roam' || data.version !== 2 || !isRecord(data.storage) ||
      data.storage.wr_migrated !== 'v2') return false;
  try {
    return Object.entries(data.storage).every(([key, raw]) => {
      if (!isText(raw)) return false;
      if (key === 'wr_migrated') return true;
      if (key === 'wr_last_date') return Number.isFinite(Date.parse(raw));
      if (key.startsWith('wr_round_complete_')) return raw === 'true';
      if (key.startsWith('wr_scroll_')) return raw !== '' && Number.isFinite(+raw) && +raw >= 0;
      const value = JSON.parse(raw);
      if (key === 'wr_custom_wordbooks') {
        return Array.isArray(value) && value.every(book =>
          book?.type === 'custom' && isText(book.id) && /^custom_[\w-]+$/.test(book.id) &&
          isText(book.name) && book.name.trim() && Array.isArray(book.words) && book.words.length &&
          book.words.every(w => isText(w?.word) && w.word.trim() && isText(w.meaning) &&
            (w.phonetic === undefined || isText(w.phonetic)))) &&
          new Set(value.map(book => book.id)).size === value.length;
      }
      if (key.startsWith('wr_progress_')) {
        return isRecord(value) && Object.values(value).every(entry =>
          isRecord(entry) && isCount(entry.familiarity) && entry.familiarity <= 100 &&
          isCount(entry.clickCount) && isText(entry.note));
      }
      if (key === 'wr_studied') return isRecord(value) && Object.values(value).every(v => v === true);
      if (/^wr_(order|today_set)_/.test(key)) return Array.isArray(value) && value.every(isText);
      return /^wr_(rounds_|today_|streak$)/.test(key) && isCount(value);
    });
  } catch {
    return false;
  }
}

function applyBackupData(data) {
  if (!isValidBackup(data)) return false;
  const original = collectBackupData().storage;
  function replaceStorage(next) {
    Object.keys(localStorage).filter(key => key.startsWith('wr_')).forEach(key => localStorage.removeItem(key));
    Object.entries(next).forEach(([key, raw]) => localStorage.setItem(key, raw));
  }
  try {
    replaceStorage(data.storage);
    invalidateProgress();
    return true;
  } catch {
    replaceStorage(original);
    return false;
  }
}

async function importBackup(event) {
  const file = event.target.files[0];
  event.target.value = ''; // 允许重复选择同一文件
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    showToast('无法读取备份，请选择词漫游导出的 JSON 文件');
    return;
  }
  if (!isValidBackup(data)) {
    showToast('备份内容不完整或版本不兼容，当前数据已保留');
    return;
  }
  if (!confirm('恢复备份将覆盖当前进度、笔记和自定义词库。确定继续吗？')) return;
  if (!applyBackupData(data)) {
    showToast('恢复失败，请检查浏览器剩余空间。原数据已保留');
    return;
  }
  loadWordbooks();
  loadStats();
  showToast('备份已恢复');
}
