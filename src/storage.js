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