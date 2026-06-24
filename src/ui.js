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

  const markBtn = card.querySelector('.mark-btn');
  if (markBtn) markBtn.classList.toggle('marked', word.familiarity >= 80);

  let badge = card.querySelector('.viewed-badge');
  if (isViewed && !badge) {
    badge = document.createElement('div');
    badge.className = 'viewed-badge';
    badge.textContent = '已学';
    card.appendChild(badge);
  } else if (!isViewed && badge) {
    badge.remove();
  }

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
