# 单词记忆工具 - 模块化重构计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use compose:subagent (recommended) or compose:execute to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将单文件 index.html 重构为模块化架构，提升可维护性，同时保持 GitHub Pages 单文件部署能力。

**Architecture:** 开发时拆分为 4 个 JS 模块 + 1 个 CSS 文件，部署时通过构建脚本合并为单个 index.html。

**Tech Stack:** 纯 JavaScript (ES6 modules)，无框架依赖。

---

## 文件结构

```
project1 english_memory/
├── index.html              # 入口文件（开发时引用模块）
├── src/
│   ├── storage.js          # 数据持久化层（localStorage 封装）
│   ├── state.js            # 状态管理器（集中式状态 + 事件订阅）
│   ├── ui.js               # UI 渲染层（DOM 操作）
│   └── app.js              # 业务逻辑层（初始化 + 事件绑定）
├── style.css               # 样式文件
├── build.js                # 构建脚本（合并为单文件）
├── package.json            # 项目配置
└── docs/
    └── compose/
        └── plans/
            └── 2026-06-23-modular-refactor.md  # 本计划
```

---

### Task 1: 创建项目配置和构建脚本

**Covers:** 架构基础

**Files:**
- Create: `package.json`
- Create: `build.js`

- [ ] **Step 1: 创建 package.json**

```json
{
  "name": "english-memory",
  "version": "1.0.0",
  "description": "英语单词记忆工具",
  "scripts": {
    "build": "node build.js",
    "dev": "start index.html"
  },
  "keywords": ["english", "vocabulary", "learning"],
  "license": "MIT"
}
```

- [ ] **Step 2: 创建构建脚本 build.js**

```javascript
const fs = require('fs');
const path = require('path');

// 读取源文件
const html = fs.readFileSync('index.html', 'utf8');
const style = fs.readFileSync('style.css', 'utf8');
const storage = fs.readFileSync('src/storage.js', 'utf8');
const state = fs.readFileSync('src/state.js', 'utf8');
const ui = fs.readFileSync('src/ui.js', 'utf8');
const app = fs.readFileSync('src/app.js', 'utf8');

// 合并 JS
const combinedJS = `${storage}\n${state}\n${ui}\n${app}`;

// 替换 HTML 中的引用
let output = html
  .replace('<link rel="stylesheet" href="style.css">', `<style>\n${style}\n  </style>`)
  .replace('<script type="module" src="src/app.js"></script>', `<script>\n${combinedJS}\n  </script>`);

// 写入构建产物
fs.writeFileSync('dist/index.html', output);
console.log('✓ 构建完成: dist/index.html');
```

- [ ] **Step 3: 创建 dist 目录并测试构建**

```bash
mkdir dist
npm run build
```

Expected: 创建 dist/index.html，大小约 40KB

- [ ] **Step 4: 验证构建产物可在浏览器打开**

用浏览器打开 dist/index.html，确认功能正常。

---

### Task 2: 创建 storage.js — 数据持久化层

**Covers:** 数据层抽象

**Files:**
- Create: `src/storage.js`

- [ ] **Step 1: 创建 src 目录**

```bash
mkdir src
```

- [ ] **Step 2: 创建 storage.js**

```javascript
// src/storage.js — 数据持久化层
// 所有 localStorage 操作封装在此，未来可替换为 IndexedDB 或云端同步

export const Storage = {
  // 通用读取
  getJSON(key, defaultValue = []) {
    const raw = localStorage.getItem(key);
    if (raw === null) return defaultValue;
    try { return JSON.parse(raw) ?? defaultValue; }
    catch { return defaultValue; }
  },

  getInt(key, defaultValue = 0) {
    const raw = localStorage.getItem(key);
    if (raw === null) return defaultValue;
    return parseInt(raw) ?? defaultValue;
  },

  // 通用写入
  set(key, value) {
    localStorage.setItem(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
  },

  remove(key) {
    localStorage.removeItem(key);
  },

  // 单词数据操作（按词库存储）
  getWordDataMap(wordbookId) {
    return this.getJSON(`wordData_${wordbookId}`, {});
  },

  getWordData(wordbookId, word, field, defaultValue) {
    const map = this.getWordDataMap(wordbookId);
    return map[word]?.[field] ?? defaultValue;
  },

  saveWordData(wordbookId, word, field, value) {
    const map = this.getWordDataMap(wordbookId);
    if (!map[word]) map[word] = {};
    map[word][field] = value;
    this.set(`wordData_${wordbookId}`, map);
  },

  removeWordData(wordbookId, word) {
    const map = this.getWordDataMap(wordbookId);
    delete map[word];
    this.set(`wordData_${wordbookId}`, map);
  },

  // 词库操作
  getCustomWordbooks() {
    return this.getJSON('customWordbooks');
  },

  saveCustomWordbooks(wordbooks) {
    this.set('customWordbooks', wordbooks);
  },

  // 统计数据
  getTodayWords() {
    const today = new Date().toDateString();
    return this.getInt(`todayWords_${today}`);
  },

  getTotalWords() {
    return this.getInt('totalWords');
  },

  getStreak() {
    return this.getInt('streak');
  },

  getRoundCount(wordbookId) {
    return this.getInt(`roundCount_${wordbookId}`);
  }
};
```

- [ ] **Step 3: 验证语法正确**

```bash
node -c src/storage.js
```

Expected: 输出为空（无语法错误）

---

### Task 3: 创建 state.js — 状态管理器

**Covers:** 集中式状态管理

**Files:**
- Create: `src/state.js`

- [ ] **Step 1: 创建 state.js**

```javascript
// src/state.js — 状态管理器
// 集中管理所有应用状态，提供事件订阅机制

import { Storage } from './storage.js';

// 内置词库数据
const BUILTIN_WORDBOOKS = [
  {
    id: 'cet4',
    name: '四级核心词汇',
    description: 'CET-4 核心词汇精选',
    type: 'built-in',
    words: [
      { word: "abandon", phonetic: "əˈbændən", meaning: "放弃；抛弃" },
      { word: "ability", phonetic: "əˈbɪləti", meaning: "能力；才能" },
      { word: "absent", phonetic: "ˈæbsənt", meaning: "缺席的；缺少的" },
      { word: "absolute", phonetic: "ˈæbsəluːt", meaning: "绝对的；完全的" },
      { word: "absorb", phonetic: "əbˈsɔːrb", meaning: "吸收；吸引" },
      { word: "abstract", phonetic: "ˈæbstrækt", meaning: "抽象的；摘要" },
      { word: "abuse", phonetic: "əˈbjuːz", meaning: "滥用；虐待" }
    ]
  }
];

// 状态
let state = {
  currentWordbook: null,
  currentWords: [],
  selectedFile: null
};

// 事件监听器
const listeners = new Map();

// 订阅状态变化
export function subscribe(event, callback) {
  if (!listeners.has(event)) listeners.set(event, []);
  listeners.get(event).push(callback);
}

// 触发事件
function emit(event, data) {
  const callbacks = listeners.get(event) || [];
  callbacks.forEach(cb => cb(data));
}

// 获取所有词库
export function getAllWordbooks() {
  return [...BUILTIN_WORDBOOKS, ...Storage.getCustomWordbooks()];
}

// 获取当前状态
export function getState() {
  return { ...state };
}

// 设置当前词库
export function setCurrentWordbook(wordbook) {
  state.currentWordbook = wordbook;
  emit('wordbookChanged', wordbook);
}

// 设置当前单词列表
export function setCurrentWords(words) {
  state.currentWords = words;
  emit('wordsChanged', words);
}

// 更新单个单词
export function updateWord(index, updates) {
  Object.assign(state.currentWords[index], updates);
  emit('wordUpdated', { index, updates });
}

// 获取单词的熟悉度
export function getFamiliarity(wordbookId, word) {
  return Storage.getWordData(wordbookId, word, 'familiarity', 50);
}

// 获取单词的点击次数
export function getClickCount(wordbookId, word) {
  return Storage.getWordData(wordbookId, word, 'clickCount', 0);
}

// 获取单词的注释
export function getNote(wordbookId, word) {
  return Storage.getWordData(wordbookId, word, 'note', '');
}

// 更新熟悉度
export function updateFamiliarity(wordbookId, word, isClick) {
  let familiarity = getFamiliarity(wordbookId, word);
  let clickCount = getClickCount(wordbookId, word);

  if (isClick) {
    familiarity = Math.max(0, familiarity - 2);
    clickCount++;
  }

  Storage.saveWordData(wordbookId, word, 'familiarity', familiarity);
  Storage.saveWordData(wordbookId, word, 'clickCount', clickCount);

  // 更新连续天数和累计单词
  if (isClick) {
    const today = new Date().toDateString();
    const lastDate = localStorage.getItem('lastStudyDate');
    let streak = Storage.getStreak();

    if (lastDate !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      streak = (lastDate === yesterday.toDateString()) ? streak + 1 : 1;
      Storage.set('streak', streak);
      Storage.set('lastStudyDate', today);
    }

    // 更新累计单词（去重）
    const studied = Storage.getJSON('studiedWords');
    const wordKey = `${wordbookId}_${word}`;
    if (!studied.includes(wordKey)) {
      studied.push(wordKey);
      Storage.set('studiedWords', studied);
      Storage.set('totalWords', studied.length);
    }
  }

  return familiarity;
}

// 保存单词数据
export function saveWordData(wordbookId, word, field, value) {
  Storage.saveWordData(wordbookId, word, field, value);
}

// 移除单词数据
export function removeWordData(wordbookId, word) {
  Storage.removeWordData(wordbookId, word);
}

// 保存自定义词库
export function saveCustomWordbook(name, words) {
  const customWordbooks = Storage.getCustomWordbooks();
  const id = 'custom_' + Date.now();

  customWordbooks.push({
    id,
    name,
    description: `自定义词库 - ${words.length}个单词`,
    type: 'custom',
    words
  });

  Storage.saveCustomWordbooks(customWordbooks);
  emit('wordbooksChanged');
}

// 删除自定义词库
export function deleteCustomWordbook(id) {
  const customWordbooks = Storage.getCustomWordbooks();
  const book = customWordbooks.find(b => b.id === id);

  if (book) {
    // 清除单词数据
    book.words.forEach(w => removeWordData(id, w.word));

    // 清除 studiedWords 中该词库的条目
    const studied = Storage.getJSON('studiedWords');
    const wordPrefix = `${id}_`;
    const filteredStudied = studied.filter(k => !k.startsWith(wordPrefix));
    Storage.set('studiedWords', filteredStudied);
    Storage.set('totalWords', filteredStudied.length);
  }

  Storage.saveCustomWordbooks(customWordbooks.filter(b => b.id !== id));
  emit('wordbooksChanged');
}

// 获取词库学习进度
export function getWordbookProgress(wordbookId, words) {
  let studied = 0;
  words.forEach(w => {
    const familiarity = getFamiliarity(wordbookId, w.word);
    const clickCount = getClickCount(wordbookId, w.word);
    if (familiarity >= 80 || clickCount > 0) studied++;
  });
  return { studied, total: words.length };
}

// 统计今日唯一学习单词数
export function countUniqueWord(wordbookId, word) {
  const today = new Date().toDateString();
  const todayKey = `todayUniqueWords_${today}`;
  const todaySet = Storage.getJSON(todayKey);
  const wordKey = `${wordbookId}_${word}`;

  if (!todaySet.includes(wordKey)) {
    todaySet.push(wordKey);
    Storage.set(todayKey, todaySet);
    Storage.set(`todayWords_${today}`, todaySet.length);
    emit('statsChanged');
  }
}
```

- [ ] **Step 2: 验证语法正确**

```bash
node -c src/state.js
```

Expected: 输出为空（无语法错误）

---

### Task 4: 创建 ui.js — UI 渲染层

**Covers:** DOM 渲染逻辑

**Files:**
- Create: `src/ui.js`

- [ ] **Step 1: 创建 ui.js**

```javascript
// src/ui.js — UI 渲染层
// 所有 DOM 操作封装在此

// HTML 转义（防 XSS）
function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// 获取卡片颜色（红=不熟 → 白=默认 → 绿=熟悉）
export function getCardColor(familiarity) {
  if (familiarity === 50) return 'white';
  if (familiarity < 50) {
    const ratio = familiarity / 50;
    return `rgb(255, ${Math.round(72 + ratio * 183)}, ${Math.round(72 + ratio * 183)})`;
  }
  const ratio = (familiarity - 50) / 50;
  return `rgb(${Math.round(255 - ratio * 195)}, ${Math.round(255 - ratio * 30)}, ${Math.round(255 - ratio * 120)})`;
}

// 渲染词库列表
export function renderWordbooks(wordbooks, progressFn, roundCountFn) {
  const grid = document.getElementById('wordbookGrid');
  grid.innerHTML = wordbooks.map(book => {
    const progress = progressFn(book.id, book.words);
    const percent = progress.total > 0 ? Math.round((progress.studied / progress.total) * 100) : 0;
    const isCustom = book.type === 'custom';
    const roundCount = roundCountFn(book.id);
    return `
    <div class="wordbook-card" data-id="${book.id}">
      ${isCustom ? `<button class="delete-btn" data-action="delete" data-id="${book.id}" title="删除词库">×</button>` : ''}
      <div class="wordbook-name">${escapeHTML(book.name)}</div>
      <div class="wordbook-count">${book.words.length}个单词${roundCount > 0 ? ` · 已完成${roundCount}轮` : ''}</div>
      <div class="wordbook-progress">
        <div class="progress-bar">
          <div class="progress-fill" style="width: ${percent}%"></div>
        </div>
        <div class="progress-text">${progress.studied}/${progress.total} 已学</div>
      </div>
    </div>`;
  }).join('');
}

// 渲染单词列表
export function renderWords(words, searchTerm = '') {
  const list = document.getElementById('wordList');
  const filteredWords = searchTerm
    ? words.map((w, i) => ({ ...w, originalIndex: i }))
        .filter(w => w.word.toLowerCase().includes(searchTerm) || w.meaning.toLowerCase().includes(searchTerm))
    : words.map((w, i) => ({ ...w, originalIndex: i }));

  list.innerHTML = filteredWords.map(w => `
    <div class="word-item ${w.showMeaning || w.clickCount > 0 || w.familiarity >= 80 ? 'viewed' : ''}" 
         style="background-color: ${getCardColor(w.familiarity)}" 
         data-index="${w.originalIndex}">
      ${w.showMeaning || w.clickCount > 0 || w.familiarity >= 80 ? '<div class="viewed-badge">已学</div>' : ''}
      <div class="word-main">
        <div class="word-left">
          <div class="word-text">${escapeHTML(w.word)}</div>
          <div class="note-area">
            <textarea class="note-input" placeholder="注释..." 
                      data-index="${w.originalIndex}" 
                      data-action="saveNote">${escapeHTML(w.note)}</textarea>
          </div>
        </div>
        <div class="word-actions">
          <button class="action-btn audio-btn" data-word="${escapeHTML(w.word)}" aria-label="播放发音">🔊</button>
          <button class="action-btn ${w.familiarity >= 80 ? 'marked' : ''} mark-btn" 
                  data-index="${w.originalIndex}" aria-label="标记认识">✓</button>
        </div>
      </div>
      ${w.showMeaning ? `
        <div class="word-meaning">
          <span class="phonetic">${escapeHTML(w.phonetic)}</span>
          <span class="meaning">${escapeHTML(w.meaning)}</span>
        </div>
      ` : ''}
    </div>
  `).join('');
}

// 局部更新单张卡片
export function updateWordCard(index, word) {
  const card = document.querySelector(`.word-item[data-index="${index}"]`);
  if (!card) return;

  const isViewed = word.showMeaning || word.clickCount > 0 || word.familiarity >= 80;

  card.style.backgroundColor = getCardColor(word.familiarity);
  card.classList.toggle('viewed', isViewed);

  // 更新 ✓ 按钮状态
  const markBtn = card.querySelector('.mark-btn');
  if (markBtn) markBtn.classList.toggle('marked', word.familiarity >= 80);

  // 更新已学标签
  let badge = card.querySelector('.viewed-badge');
  if (isViewed && !badge) {
    badge = document.createElement('div');
    badge.className = 'viewed-badge';
    badge.textContent = '已学';
    card.appendChild(badge);
  } else if (!isViewed && badge) {
    badge.remove();
  }

  // 更新释义区域
  let meaningEl = card.querySelector('.word-meaning');
  if (word.showMeaning && !meaningEl) {
    meaningEl = document.createElement('div');
    meaningEl.className = 'word-meaning';
    meaningEl.innerHTML = `<span class="phonetic">${escapeHTML(word.phonetic)}</span><span class="meaning">${escapeHTML(word.meaning)}</span>`;
    card.appendChild(meaningEl);
  } else if (!word.showMeaning && meaningEl) {
    meaningEl.remove();
  }
}

// 筛选单词（局部更新）
export function filterWords(words, searchTerm) {
  const wordItems = document.querySelectorAll('.word-item');
  wordItems.forEach(item => {
    const index = parseInt(item.dataset.index);
    const word = words[index];
    if (!word) return;
    const match = !searchTerm ||
      word.word.toLowerCase().includes(searchTerm) ||
      word.meaning.toLowerCase().includes(searchTerm);
    item.style.display = match ? '' : 'none';
  });
}

// 更新进度显示
export function updateProgress(viewed, total) {
  document.getElementById('learningProgress').textContent = `${viewed}/${total}`;
}

// 更新统计显示
export function updateStats(todayWords, totalWords, streak) {
  document.getElementById('todayWords').textContent = todayWords;
  document.getElementById('totalWords').textContent = totalWords;
  document.getElementById('streak').textContent = streak;
}

// 显示提示
export function showToast(message) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// 页面切换
export function showPage(pageId) {
  document.getElementById('mainPage').style.display = 'none';
  document.getElementById('learningPage').style.display = 'none';
  document.getElementById('importPage').style.display = 'none';
  document.getElementById(pageId).style.display = 'block';
}

export function showMainPage() {
  showPage('mainPage');
  document.getElementById('searchInput').value = '';
}
```

- [ ] **Step 2: 验证语法正确**

```bash
node -c src/ui.js
```

Expected: 输出为空（无语法错误）

---

### Task 5: 创建 app.js — 业务逻辑层

**Covers:** 业务流程控制 + 初始化

**Files:**
- Create: `src/app.js`

- [ ] **Step 1: 创建 app.js**

```javascript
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

  updateProgress();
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
  updateProgress();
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
  updateProgress();
}

// 更新进度
function updateProgress() {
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

  updateProgress();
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
```

- [ ] **Step 2: 验证语法正确**

```bash
node -c src/app.js
```

Expected: 输出为空（无语法错误）

---

### Task 6: 更新 index.html — 使用模块化结构

**Covers:** 入口文件改造

**Files:**
- Modify: `index.html`

- [ ] **Step 1: 更新 index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>单词记忆 - 浏览式学习</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="container">
    <!-- 主页 -->
    <div id="mainPage">
      <div class="header">
        <h1>单词记忆</h1>
        <p>浏览式学习 · 点击显示中文 · 颜色标记熟悉度</p>
      </div>

      <div class="stats">
        <div class="stat-card">
          <div class="stat-number" id="todayWords">0</div>
          <div class="stat-label">今日学习</div>
        </div>
        <div class="stat-card">
          <div class="stat-number" id="totalWords">0</div>
          <div class="stat-label">累计单词</div>
        </div>
        <div class="stat-card">
          <div class="stat-number" id="streak">0</div>
          <div class="stat-label">连续天数</div>
        </div>
      </div>

      <div class="wordbook-section">
        <div class="section-title">选择词库</div>
        <div class="wordbook-grid" id="wordbookGrid"></div>
      </div>

      <div class="import-section">
        <button class="btn btn-primary" style="width: 100%;">+ 导入词库</button>
      </div>
    </div>

    <!-- 学习页面 -->
    <div id="learningPage" class="sub-page">
      <div class="page-header">
        <button class="back-btn">←</button>
        <div class="page-title" id="learningTitle">学习中...</div>
        <div class="page-meta">
          <span id="roundInfo" style="margin-right: 12px; font-size: 13px; color: #94a3b8;"></span>
          <span id="learningProgress">0/0</span>
        </div>
      </div>

      <div class="search-bar">
        <label for="searchInput" class="sr-only">搜索单词或释义</label>
        <input type="text" class="search-input" id="searchInput" placeholder="搜索单词或释义...">
      </div>

      <div class="word-list" id="wordList"></div>

      <div class="bottom-bar">
        <button class="btn btn-secondary">📊 重新排序</button>
        <button class="btn btn-secondary">🔄 重置进度</button>
      </div>
    </div>

    <!-- 导入页面 -->
    <div id="importPage" class="sub-page">
      <div class="page-header">
        <button class="back-btn">←</button>
        <div class="page-title">导入词库</div>
      </div>

      <label class="file-upload" for="fileInput">
        <div class="file-upload-icon">📁</div>
        <div class="file-upload-text">点击选择文件</div>
        <div class="file-upload-hint">支持 .txt 和 .csv 格式</div>
        <input type="file" id="fileInput" accept=".txt,.csv" class="sr-only">
      </label>
      <div class="form-group" style="margin-top: 16px;">
        <label class="form-label">词库名称</label>
        <input type="text" class="form-input" id="fileName" placeholder="请输入词库名称">
      </div>
      <button class="btn btn-primary" style="width: 100%;">导入词库</button>
    </div>
  </div>

  <script type="module" src="src/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: 创建 style.css（从 index.html 提取样式）**

将原 index.html 中的 `<style>` 内容复制到 style.css 文件。

- [ ] **Step 3: 测试开发模式**

用浏览器直接打开 index.html，确认模块加载正常（需要本地服务器）。

```bash
# 如果用 Python
python -m http.server 8000

# 或者用 Node
npx serve .
```

---

### Task 7: 构建和测试

**Covers:** 部署验证

**Files:**
- Modify: `build.js`（如果需要调整）

- [ ] **Step 1: 运行构建**

```bash
npm run build
```

Expected: 生成 dist/index.html

- [ ] **Step 2: 测试构建产物**

用浏览器打开 dist/index.html，确认所有功能正常：
- 词库列表显示
- 点击词库进入学习页面
- 单词点击显示释义
- 搜索功能
- 音频播放
- 标记熟悉
- 导入词库

- [ ] **Step 3: 提交代码**

```bash
git add .
git commit -m "refactor: 模块化重构，拆分为 state/storage/ui/app 模块"
```

---

## 架构优势

重构后的架构：

| 优势 | 说明 |
|------|------|
| **可维护性** | 每个文件职责单一，修改 UI 不影响业务逻辑 |
| **可测试性** | 可以单独测试 state.js 的逻辑 |
| **可扩展性** | 要加云同步？只改 storage.js |
| **部署简单** | 一个构建命令生成单文件，GitHub Pages 直接用 |

## 后续扩展点

1. **数据导出/备份** — 在 state.js 加 export/import 方法
2. **PWA 支持** — 加 manifest.json + service worker
3. **云同步** — storage.js 加 IndexedDB 或 Firebase 适配器
4. **单元测试** — 用 Jest 测试 state.js 逻辑
