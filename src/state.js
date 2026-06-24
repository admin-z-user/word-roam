// src/state.js — 状态管理器
// 集中管理所有应用状态，提供事件订阅机制

import { Storage } from './storage.js';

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

let state = {
  currentWordbook: null,
  currentWords: [],
  selectedFile: null
};

const listeners = new Map();

export function subscribe(event, callback) {
  if (!listeners.has(event)) listeners.set(event, []);
  listeners.get(event).push(callback);
}

function emit(event, data) {
  const callbacks = listeners.get(event) || [];
  callbacks.forEach(cb => cb(data));
}

export function getAllWordbooks() {
  return [...BUILTIN_WORDBOOKS, ...Storage.getCustomWordbooks()];
}

export function getState() {
  return { ...state };
}

export function setCurrentWordbook(wordbook) {
  state.currentWordbook = wordbook;
  emit('wordbookChanged', wordbook);
}

export function setCurrentWords(words) {
  state.currentWords = words;
  emit('wordsChanged', words);
}

export function updateWord(index, updates) {
  Object.assign(state.currentWords[index], updates);
  emit('wordUpdated', { index, updates });
}

export function getFamiliarity(wordbookId, word) {
  return Storage.getWordData(wordbookId, word, 'familiarity', 50);
}

export function getClickCount(wordbookId, word) {
  return Storage.getWordData(wordbookId, word, 'clickCount', 0);
}

export function getNote(wordbookId, word) {
  return Storage.getWordData(wordbookId, word, 'note', '');
}

export function updateFamiliarity(wordbookId, word, isClick) {
  let familiarity = getFamiliarity(wordbookId, word);
  let clickCount = getClickCount(wordbookId, word);

  if (isClick) {
    familiarity = Math.max(0, familiarity - 2);
    clickCount++;
  }

  Storage.saveWordData(wordbookId, word, 'familiarity', familiarity);
  Storage.saveWordData(wordbookId, word, 'clickCount', clickCount);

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

export function saveWordData(wordbookId, word, field, value) {
  Storage.saveWordData(wordbookId, word, field, value);
}

export function removeWordData(wordbookId, word) {
  Storage.removeWordData(wordbookId, word);
}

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

export function deleteCustomWordbook(id) {
  const customWordbooks = Storage.getCustomWordbooks();
  const book = customWordbooks.find(b => b.id === id);

  if (book) {
    book.words.forEach(w => removeWordData(id, w.word));

    const studied = Storage.getJSON('studiedWords');
    const wordPrefix = `${id}_`;
    const filteredStudied = studied.filter(k => !k.startsWith(wordPrefix));
    Storage.set('studiedWords', filteredStudied);
    Storage.set('totalWords', filteredStudied.length);
  }

  Storage.saveCustomWordbooks(customWordbooks.filter(b => b.id !== id));
  emit('wordbooksChanged');
}

export function getWordbookProgress(wordbookId, words) {
  let studied = 0;
  words.forEach(w => {
    const familiarity = getFamiliarity(wordbookId, w.word);
    const clickCount = getClickCount(wordbookId, w.word);
    if (familiarity >= 80 || clickCount > 0) studied++;
  });
  return { studied, total: words.length };
}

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
