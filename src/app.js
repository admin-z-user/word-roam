// src/app.js — 业务逻辑层
// 初始化、事件绑定、业务流程控制

import { 
  getState, setCurrentWordbook, setCurrentWords, updateWord,
  getAllWordbooks, getFamiliarity, getClickCount, getNote,
  updateFamiliarity, saveWordData, removeWordData,
  saveCustomWordbook, deleteCustomWordbook,
  getWordbookProgress, countUniqueWord,
  subscribe
} from './state.js';

import { Storage } from './storage.js';
import {
  renderWordbooks, renderWords, updateWordCard, filterWords,
  updateProgress, updateStats, showToast,
  showPage, showMainPage
} from './ui.js';

// 音频缓存
const audioCache = new Map();

// debounce 工具
function debounce(fn, ms) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
}

// 保存注释（防抖）
const noteTimers = {};
function debouncedSaveNote(index, value) {
  clearTimeout(noteTimers[index]);
  noteTimers[index] = setTimeout(() => {
    const { currentWordbook, currentWords } = getState();
    const word = currentWords[index];
    word.note = value;
    saveWordData(currentWordbook.id, word.word, 'note', value);
  }, 400);
}

// 检查是否完成一轮学习
function checkRoundComplete() {
  const { currentWordbook, currentWords } = getState();
  const roundAlreadyComplete = localStorage.getItem(`roundComplete_${currentWordbook.id}`) === 'true';
  const viewedCount = currentWords.filter(w => w.showMeaning || w.clickCount > 0 || w.familiarity >= 80).length;

  if (viewedCount === currentWords.length && currentWords.length > 0 && !roundAlreadyComplete) {
    localStorage.setItem(`roundComplete_${currentWordbook.id}`, 'true');

    const roundCount = Storage.getRoundCount(currentWordbook.id) + 1;
    Storage.set(`roundCount_${currentWordbook.id}`, roundCount);

    showToast(`🎉 恭喜完成第 ${roundCount} 轮学习！`);
  }
}

// 播放发音
function playAudio(word) {
  let audio = audioCache.get(word);
  if (!audio) {
    audio = new Audio(`https://dict.youdao.com/dictvoice?audio=${word}&type=1`);
    audioCache.set(word, audio);
  }
  audio.currentTime = 0;
  audio.play().catch(err => console.log('播放失败:', err));
}

// 选择词库
function selectWordbook(id) {
  const wordbook = getAllWordbooks().find(b => b.id === id);
  if (!wordbook) return;

  setCurrentWordbook(wordbook);

  const words = wordbook.words.map(w => ({
    ...w,
    familiarity: getFamiliarity(id, w.word),
    clickCount: getClickCount(id, w.word),
    showMeaning: false,
    note: getNote(id, w.word)
  }));

  // 检查是否完成过一轮
  const roundComplete = localStorage.getItem(`roundComplete_${id}`);
  if (roundComplete === 'true') {
    words.sort((a, b) => a.familiarity - b.familiarity);
    words.forEach(w => {
      w.clickCount = 0;
      w.showMeaning = false;
      saveWordData(id, w.word, 'clickCount', 0);
    });
    localStorage.removeItem(`roundComplete_${id}`);
  }

  setCurrentWords(words);

  // 切换页面
  showPage('learningPage');
  document.getElementById('learningTitle').textContent = wordbook.name;
  document.getElementById('searchInput').value = '';

  // 显示轮数
  const roundCount = Storage.getRoundCount(id);
  document.getElementById('roundInfo').textContent = roundCount > 0 ? `已完成 ${roundCount} 轮` : '';

  refreshProgress();
  renderWords(words);
}

// 切换显示中文
function toggleMeaning(index) {
  const { currentWordbook, currentWords } = getState();
  const word = currentWords[index];
  word.showMeaning = !word.showMeaning;

  if (word.showMeaning) {
    word.familiarity = updateFamiliarity(currentWordbook.id, word.word, true);
    word.clickCount++;
    countUniqueWord(currentWordbook.id, word.word);
  }

  updateWordCard(index, word);
  refreshProgress();
  checkRoundComplete();
}

// 标记为熟悉
function markFamiliar(index) {
  const { currentWordbook, currentWords } = getState();
  const word = currentWords[index];

  word.familiarity = word.familiarity >= 80 ? 50 : 100;
  saveWordData(currentWordbook.id, word.word, 'familiarity', word.familiarity);
  countUniqueWord(currentWordbook.id, word.word);
  updateWordCard(index, word);
  refreshProgress();
}

// 更新进度
function refreshProgress() {
  const { currentWords } = getState();
  const viewed = currentWords.filter(w => w.showMeaning || w.clickCount > 0 || w.familiarity >= 80).length;
  updateProgress(viewed, currentWords.length);
}

// 重新排序
function resortWords() {
  if (confirm('确定要重新排序吗？\n\n不熟悉的单词会排在前面')) {
    const { currentWords } = getState();
    currentWords.sort((a, b) => a.familiarity - b.familiarity);
    renderWords(currentWords);
  }
}

// 重置进度
function resetProgress() {
  if (!confirm('确定要重置所有学习进度吗？')) return;

  const { currentWordbook, currentWords } = getState();
  currentWords.forEach(w => {
    removeWordData(currentWordbook.id, w.word);
    w.familiarity = 50;
    w.clickCount = 0;
    w.showMeaning = false;
    w.note = '';
  });

  refreshProgress();
  renderWords(currentWords);
}

// 返回主页
function goBack() {
  showMainPage();
  setCurrentWordbook(null);
  setCurrentWords([]);
  loadWordbooks();
  loadStats();
}

// 加载词库列表
function loadWordbooks() {
  const wordbooks = getAllWordbooks();
  renderWordbooks(wordbooks, getWordbookProgress, Storage.getRoundCount);
}

// 加载统计
function loadStats() {
  updateStats(Storage.getTodayWords(), Storage.getTotalWords(), Storage.getStreak());
}

// 文件选择
function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file) {
    document.getElementById('fileName').value = file.name.replace(/\.(txt|csv)$/, '');
    getState().selectedFile = file;
  }
}

// 从文件导入
function importFromFile(btn) {
  const { selectedFile } = getState();
  if (!selectedFile) {
    showToast('请先选择文件');
    return;
  }

  const name = document.getElementById('fileName').value.trim();
  if (!name) {
    showToast('请输入词库名称');
    return;
  }

  btn.disabled = true;
  btn.textContent = '导入中...';

  const reader = new FileReader();
  reader.onload = function (e) {
    const content = e.target.result;
    let words = [];

    if (selectedFile.name.endsWith('.txt')) {
      const lines = content.split('\n').filter(line => line.trim());
      words = lines.map(line => {
        const parts = line.trim().split(/\s+/);
        return {
          word: parts[0],
          phonetic: '',
          meaning: parts.slice(1).join(' ') || '暂无释义'
        };
      });
    } else if (selectedFile.name.endsWith('.csv')) {
      const lines = content.split('\n').filter(line => line.trim());
      words = lines.map(line => {
        const parts = line.split(',');
        return {
          word: parts[0]?.trim() || '',
          phonetic: '',
          meaning: parts[1]?.trim() || '暂无释义'
        };
      }).filter(w => w.word);
    }

    if (words.length === 0) {
      showToast('文件中没有找到单词');
      btn.disabled = false;
      btn.textContent = '导入词库';
      return;
    }

    saveCustomWordbook(name, words);
    showToast('词库创建成功！');
    loadWordbooks();

    document.getElementById('fileName').value = '';
    getState().selectedFile = null;
    btn.disabled = false;
    btn.textContent = '导入词库';
  };
  reader.readAsText(selectedFile);
}

// 初始化事件绑定
function initEventListeners() {
  // 词库点击（事件委托）
  document.getElementById('wordbookGrid').addEventListener('click', (e) => {
    const deleteBtn = e.target.closest('[data-action="delete"]');
    if (deleteBtn) {
      e.stopPropagation();
      if (confirm('确定要删除这个词库吗？')) {
        deleteCustomWordbook(deleteBtn.dataset.id);
        loadWordbooks();
      }
      return;
    }

    const card = e.target.closest('.wordbook-card');
    if (card) selectWordbook(card.dataset.id);
  });

  // 单词列表点击（事件委托）
  document.getElementById('wordList').addEventListener('click', (e) => {
    if (e.target.closest('.note-area')) return;

    if (e.target.closest('.audio-btn')) {
      playAudio(e.target.closest('.audio-btn').dataset.word);
      return;
    }

    if (e.target.closest('.mark-btn')) {
      markFamiliar(parseInt(e.target.closest('.mark-btn').dataset.index));
      return;
    }

    const wordItem = e.target.closest('.word-item');
    if (wordItem) toggleMeaning(parseInt(wordItem.dataset.index));
  });

  // 注释输入（事件委托）
  document.getElementById('wordList').addEventListener('input', (e) => {
    if (e.target.dataset.action === 'saveNote') {
      debouncedSaveNote(parseInt(e.target.dataset.index), e.target.value);
    }
  });

  // 搜索输入
  document.getElementById('searchInput').addEventListener('input', (e) => {
    const { currentWords } = getState();
    filterWords(currentWords, e.target.value.toLowerCase().trim());
  });

  // 返回按钮
  document.querySelectorAll('.back-btn').forEach(btn => {
    btn.addEventListener('click', goBack);
  });

  // 导入按钮
  document.querySelector('[onclick="showImportPage()"]').addEventListener('click', () => showPage('importPage'));

  // 文件选择
  document.getElementById('fileInput').addEventListener('change', handleFileSelect);

  // 导入提交
  document.querySelector('[onclick="importFromFile(this)"]').addEventListener('click', function() {
    importFromFile(this);
  });

  // 重新排序
  document.querySelector('[onclick="resortWords()"]').addEventListener('click', resortWords);

  // 重置进度
  document.querySelector('[onclick="resetProgress()"]').addEventListener('click', resetProgress);
}

// 初始化
function init() {
  initEventListeners();
  loadWordbooks();
  loadStats();
}

// 启动
init();
