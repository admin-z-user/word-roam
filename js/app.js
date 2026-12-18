// ============================================================
// app.js — 应用入口：全局状态、页面切换、事件绑定、初始化
// ============================================================

// 全局变量
let currentWordbook = null;
let currentWords = [];
let selectedFile = null;

// 自定义词库和笔记始终作为纯文本显示。
function escapeHTML(value) {
  const node = document.createElement('span');
  node.textContent = value;
  return node.innerHTML.replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

// 显示提示
function showToast(message) {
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

// 返回
function goBack() {
  // 保存滚动位置和单词排序
  if (currentWordbook) {
    const wordList = document.getElementById('wordList');
    saveScrollPos(currentWordbook.id, wordList.scrollTop);
    saveWordOrder(currentWordbook.id);
  }

  document.getElementById('learningPage').style.display = 'none';
  document.getElementById('importPage').style.display = 'none';
  document.getElementById('mainPage').style.display = 'block';
  document.getElementById('searchInput').value = '';
  currentWordbook = null;
  currentWords = [];
  loadWordbooks();
  loadStats();
}

// 初始化
function init() {
  migrateLegacyData();
  loadWordbooks();
  loadStats();
}

// 使用事件委托处理点击
document.addEventListener('DOMContentLoaded', function() {
  const wordList = document.getElementById('wordList');

  wordList.addEventListener('click', function(e) {
    // 忽略注释区域的点击
    if (e.target.closest('.note-area')) return;

    // 处理音频按钮
    if (e.target.closest('.audio-btn')) {
      const word = e.target.closest('.audio-btn').dataset.word;
      playAudio(word, e);
      return;
    }

    // 处理标记按钮
    if (e.target.closest('.mark-btn')) {
      const index = parseInt(e.target.closest('.mark-btn').dataset.index);
      markFamiliar(index, e);
      return;
    }

    // 处理单词项点击（显示/隐藏中文）
    const wordItem = e.target.closest('.word-item');
    if (wordItem) {
      const index = parseInt(wordItem.dataset.index);
      toggleMeaning(index);
    }
  });
});

// 初始化
init();
