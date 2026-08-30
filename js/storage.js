// ============================================================
// storage.js — 数据存储层
// 所有 localStorage 读写集中在这里，其他模块不直接碰 localStorage
// ============================================================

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

// debounce 工具
function debounce(fn, ms) {
  let timer;
  return function(...args) { clearTimeout(timer); timer = setTimeout(() => fn.apply(this, args), ms); };
}
const debouncedSaveNote = debounce(function(index, value) {
  const word = currentWords[index];
  word.note = value;
  localStorage.setItem(`note_${currentWordbook.id}_${word.word}`, value);
}, 400);

// 保存当前单词排序
function saveWordOrder(id) {
  localStorage.setItem(`wordOrder_${id}`, JSON.stringify(currentWords.map(w => w.word)));
}

// 获取熟悉度
function getFamiliarity(wordbookId, word) {
  return getStorageInt(`familiarity_${wordbookId}_${word}`, 50);
}

// 获取点击次数
function getClickCount(wordbookId, word) {
  return getStorageInt(`clickCount_${wordbookId}_${word}`);
}

// 获取注释
function getNote(wordbookId, word) {
  return localStorage.getItem(`note_${wordbookId}_${word}`) || '';
}

// 保存注释（即时，供其他场景使用）
function saveNote(index, value) {
  const word = currentWords[index];
  word.note = value;
  localStorage.setItem(`note_${currentWordbook.id}_${word.word}`, value);
}

// 统计今日唯一学习单词数
function countUniqueWord(wordbookId, word) {
  const today = new Date().toDateString();
  const todayKey = `todayUniqueWords_${today}`;
  const todaySet = getStorageJSON(todayKey);
  const wordKey = `${wordbookId}_${word}`;
  if (!todaySet.includes(wordKey)) {
    todaySet.push(wordKey);
    localStorage.setItem(todayKey, JSON.stringify(todaySet));
    const todayCountKey = `todayWords_${today}`;
    localStorage.setItem(todayCountKey, todaySet.length.toString());
    loadStats();
  }
}

// 更新熟悉度（点击显示中文 = 不熟悉，减少熟悉度）
function updateFamiliarity(wordbookId, word, isClick) {
  const familiarityKey = `familiarity_${wordbookId}_${word}`;
  const clickCountKey = `clickCount_${wordbookId}_${word}`;

  let familiarity = getStorageInt(familiarityKey, 50);
  let clickCount = getStorageInt(clickCountKey);

  if (isClick) {
    // 每次点击减少2点熟悉度（变得更不熟悉）
    familiarity = Math.max(0, familiarity - 2);
    clickCount++;
  }

  localStorage.setItem(familiarityKey, familiarity.toString());
  localStorage.setItem(clickCountKey, clickCount.toString());

  // 更新连续天数和累计单词
  if (isClick) {
    const today = new Date().toDateString();
    const lastDate = localStorage.getItem('lastStudyDate');
    let streak = getStorageInt('streak');
    if (lastDate !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      if (lastDate === yesterday.toDateString()) {
        streak++;
      } else {
        streak = 1;
      }
      localStorage.setItem('streak', streak.toString());
      localStorage.setItem('lastStudyDate', today);
    }

    // 更新累计单词（去重）
    const studied = getStorageJSON('studiedWords');
    const wordKey = `${wordbookId}_${word}`;
    if (!studied.includes(wordKey)) {
      studied.push(wordKey);
      localStorage.setItem('studiedWords', JSON.stringify(studied));
      localStorage.setItem('totalWords', studied.length.toString());
    }
  }

  return familiarity;
}

// 加载统计
function loadStats() {
  const today = new Date().toDateString();
  const todayWords = getStorageInt(`todayWords_${today}`);
  const totalWords = getStorageInt('totalWords');
  let streak = getStorageInt('streak');

  // 检查连续天数是否过期（超过昨天则重置为0）
  const lastDate = localStorage.getItem('lastStudyDate');
  if (lastDate) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (lastDate !== today && lastDate !== yesterday.toDateString()) {
      streak = 0;
      localStorage.setItem('streak', '0');
    }
  }

  document.getElementById('todayWords').textContent = todayWords;
  document.getElementById('totalWords').textContent = totalWords;
  document.getElementById('streak').textContent = streak;
}
