// 学习页只缓存过滤后的索引，单词状态始终以 currentWords 为准。
const RENDER_BATCH_SIZE = 100;
let filteredIndices = [];
let renderedStart = 0;
let renderedCount = 0;
let studyFilter = 'all';
let lastScroll = 0;
let showingAll = false;

function isStudied(word) {
  return word.showMeaning || word.clickCount > 0 || word.familiarity >= 80;
}

function wordState(word) {
  if (word.familiarity >= 80) return 'known';
  return isStudied(word) ? 'review' : 'new';
}

function selectWordbook(book) {
  currentWordbook = book;
  const id = book.id;
  setStorageJSON('wr_last_book', id);
  const progress = loadProgress(id);
  const nextRound = isRoundComplete(id) && !book.words.every(w => progress[w.word]?.familiarity >= 80);
  if (nextRound) startNextRound(id);
  currentWords = book.words.map((word, position) => ({
    ...word, position, showMeaning: false, editing: false,
    familiarity: getFamiliarity(id, word.word),
    clickCount: getClickCount(id, word.word),
    note: getNote(id, word.word)
  }));

  const sort = byId('sortOrder');
  sort.value = 'default';
  if (nextRound) {
    sort.value = 'weak';
    currentWords.sort((a, b) => a.familiarity - b.familiarity);
    saveWordOrder(id);
  } else {
    const order = getSavedOrder(id);
    if (order.length === currentWords.length && new Set(order).size === currentWords.length) {
      const words = new Map(currentWords.map(w => [w.word, w]));
      if (order.every(word => words.has(word))) {
        currentWords = order.map(word => words.get(word));
        sort.value = 'saved';
      }
    }
  }

  byId('learningTitle').textContent = book.name;
  byId('learningTitle').title = book.name;
  byId('searchInput').value = '';
  lastScroll = getScrollPos(id);
  showingAll = false;
  setFilter('all');
  updateProgress();
}

function rememberScroll() {
  if (!currentWordbook || !showingAll) return;
  const list = byId('wordList');
  const top = list.getBoundingClientRect().top;
  // 用可见的单词定位。换屏幕宽度或收起上方释义都不会让位置逐渐偏移。
  const card = Array.from(list.children).find(item =>
    item.matches('.word-item') && item.getBoundingClientRect().bottom > top);
  if (card) {
    const word = currentWords[card.dataset.index].word;
    lastScroll = { word, offset: Math.round(top - card.getBoundingClientRect().top) };
  }
  saveScrollPos(currentWordbook.id, lastScroll);
}

function matchesFilter(word) {
  if (studyFilter === 'notes') return !!word.note.trim();
  return studyFilter === 'all' || wordState(word) === studyFilter;
}

function setFilter(value) {
  rememberScroll();
  studyFilter = value;
  byId('studyFilters').querySelectorAll('button').forEach(button => {
    button.setAttribute('aria-pressed', button.dataset.filter === value);
  });
  renderWords();
}

function wordCardHTML(index) {
  const word = currentWords[index];
  const state = wordState(word);
  const marked = state === 'known';
  const text = escapeHTML(word.word);
  const note = escapeHTML(word.note);
  // 保留红 → 白 → 绿的熟悉度变化，用浅色底确保文字对比度。
  const tint = Math.abs(word.familiarity - 50) * 0.28 + (word.familiarity === 50 ? 0 : 4);
  return `<article class="word-item ${state}" data-index="${index}" style="--tint:${tint}%">
    <div class="word-row">
      <button class="word-toggle" aria-expanded="${word.showMeaning}" aria-label="${text}，${word.showMeaning ? '收起' : '查看'}释义">
        <span class="ordinal">${index + 1}</span>
        <span class="word-spelling">
          <strong class="word-text" lang="en">${text}</strong>
          ${word.phonetic ? `<span class="phonetic">/${escapeHTML(word.phonetic)}/</span>` : ''}
        </span>
        ${state === 'review' ? '<span class="review-label">待巩固</span>' : ''}
        ${icon('down')}
      </button>
      <button class="icon-btn audio-btn" aria-label="播放 ${text} 的发音" title="播放发音">${icon('audio')}</button>
      <button class="icon-btn note-btn" aria-expanded="${word.editing}" aria-label="${text} 的笔记" title="编辑笔记">${icon('note')}</button>
      <button class="mark-btn" aria-pressed="${marked}" aria-label="${marked ? '取消掌握' : '标记认识'} ${text}">
        ${icon('check')}${marked ? '已掌握' : '认识'}
      </button>
    </div>
    ${word.showMeaning ? `<div class="word-meaning">${escapeHTML(word.meaning)}</div>` : ''}
    ${word.editing ? `<div class="note-area">
      <textarea class="note-input" rows="2" aria-label="${text} 的笔记" placeholder="写下联想或例句，自动保存…">${note}</textarea>
      <button class="note-done">完成</button>
    </div>` : word.note.trim() ? `<button class="note-preview">${icon('note')}<span>${note}</span></button>` : ''}
  </article>`;
}

function renderWords() {
  const query = byId('searchInput').value.trim().toLowerCase();
  filteredIndices = [];
  currentWords.forEach((word, index) => {
    if (!matchesFilter(word)) return;
    if (!query || [word.word, word.meaning, word.note].some(s => s.toLowerCase().includes(query))) {
      filteredIndices.push(index);
    }
  });
  byId('resultCount').textContent = `点击单词查看释义 · 共 ${filteredIndices.length.toLocaleString()} 词`;
  const list = byId('wordList');
  list.replaceChildren();
  showingAll = studyFilter === 'all' && !query;
  renderedStart = 0;
  renderedCount = 0;
  if (!filteredIndices.length) {
    list.innerHTML = `<div class="empty">${icon('search')}<strong>${query ? '没有匹配的单词' : '这里暂时没有单词'}</strong>
      <button class="text-link clear-filter">查看全部单词</button></div>`;
    return;
  }
  const restore = showingAll ? lastScroll : 0;
  if (restore && typeof restore === 'object') {
    const index = currentWords.findIndex(w => w.word === restore.word);
    if (index >= RENDER_BATCH_SIZE * 2) {
      // 直接从阅读位置附近渲染，之前的内容可向上按批加载。
      renderedStart = index - RENDER_BATCH_SIZE;
      renderedCount = renderedStart;
      list.innerHTML = `<button class="btn load-prev-btn">加载之前的单词</button>`;
    }
    loadMoreWords();
    if (index >= renderedCount - 10) loadMoreWords();
    const card = list.querySelector(`[data-index="${index}"]`);
    list.scrollTop = 0;
    if (card) {
      const offset = Math.min(restore.offset, card.offsetHeight - 1);
      list.scrollTop = card.getBoundingClientRect().top - list.getBoundingClientRect().top + offset;
    }
    return;
  }
  // 兼容旧版本仅记录像素的阅读位置。
  do {
    loadMoreWords();
  } while (renderedCount < filteredIndices.length && list.scrollHeight - list.clientHeight < restore);
  list.scrollTop = restore;
}

function loadPreviousWords() {
  const list = byId('wordList');
  const height = list.scrollHeight;
  const top = list.scrollTop;
  const start = Math.max(0, renderedStart - RENDER_BATCH_SIZE);
  const batch = filteredIndices.slice(start, renderedStart);
  const button = list.querySelector('.load-prev-btn');
  button.insertAdjacentHTML('afterend', batch.map(wordCardHTML).join(''));
  renderedStart = start;
  if (!start) button.remove();
  list.scrollTop = top + list.scrollHeight - height;
}

function loadMoreWords() {
  const list = byId('wordList');
  const batch = filteredIndices.slice(renderedCount, renderedCount + RENDER_BATCH_SIZE);
  renderedCount += batch.length;
  list.querySelector('.load-more-btn')?.remove();
  const remaining = filteredIndices.length - renderedCount;
  list.insertAdjacentHTML('beforeend', batch.map(wordCardHTML).join('') +
    (remaining ? `<button class="btn load-more-btn">显示更多（剩余 ${remaining.toLocaleString()} 词）</button>` : ''));
}

function updateProgress() {
  const viewed = currentWords.filter(isStudied).length;
  const rounds = getRoundCount(currentWordbook.id);
  const complete = isRoundComplete(currentWordbook.id) && viewed === currentWords.length;
  byId('roundInfo').textContent = complete ? `已完成 ${rounds} 轮` : `第 ${rounds + 1} 轮`;
  byId('learningProgress').textContent = `${viewed.toLocaleString()} / ${currentWords.length.toLocaleString()}`;
  byId('studyBar').max = currentWords.length;
  byId('studyBar').value = viewed;
}

function updateWordCard(card, focus) {
  const index = Number(card.dataset.index);
  const word = currentWords[index];
  // 在「未学」中展开释义时保留当前词，收起后再移出筛选结果。
  if (!matchesFilter(word) && !word.editing && !(word.showMeaning && focus === '.word-toggle')) {
    const list = byId('wordList');
    const top = list.scrollTop;
    const previousCount = renderedCount;
    renderWords();
    while (renderedCount < Math.min(previousCount, filteredIndices.length)) loadMoreWords();
    list.scrollTop = top;
    return;
  }
  const next = card.nextElementSibling;
  const list = card.parentElement;
  card.outerHTML = wordCardHTML(index);
  const replacement = next ? next.previousElementSibling : list.lastElementChild;
  replacement.querySelector(focus)?.focus({ preventScroll: focus !== '.note-input' });
}

function studyWord(card, mark) {
  const word = currentWords[card.dataset.index];
  const id = currentWordbook.id;
  const wasStudied = isStudied(word);
  if (mark) {
    word.familiarity = word.familiarity >= 80 ? 50 : 100;
    setFamiliarity(id, word.word, word.familiarity);
    if (word.familiarity >= 80) countUniqueWord(id, word.word);
  } else {
    word.showMeaning = !word.showMeaning;
    if (word.showMeaning) {
      word.familiarity = updateFamiliarity(id, word.word);
      word.clickCount++;
      countUniqueWord(id, word.word);
    }
  }
  // 只在本次操作使最后一个未学词变为已学时结算，搜索和重新进入不增加轮次。
  if (!wasStudied && currentWords.every(isStudied) && !isRoundComplete(id)) {
    const count = getRoundCount(id) + 1;
    setRoundComplete(id);
    setRoundCount(id, count);
    showToast(`恭喜完成第 ${count} 轮学习！`);
  }
  updateProgress();
  updateWordCard(card, mark ? '.mark-btn' : '.word-toggle');
}

function resortWords() {
  const order = byId('sortOrder').value;
  if (order === 'weak') currentWords.sort((a, b) => a.familiarity - b.familiarity);
  if (order === 'alpha') currentWords.sort((a, b) => a.word.localeCompare(b.word, 'en'));
  if (order === 'default') currentWords.sort((a, b) => a.position - b.position);
  saveWordOrder(currentWordbook.id);
  lastScroll = 0;
  renderWords();
}

async function resetProgress() {
  const book = currentWordbook;
  if (!await confirmAction('重置本词库进度？', `《${book.name}》的学习进度、熟悉度、轮次和笔记都会清空。其他词库和学习记录不受影响。`, '重置进度')) return;
  clearWordbookStudyData(book.id);
  selectWordbook(book);
  showToast('本词库的学习进度已重置');
}

function initStudy() {
  const list = byId('wordList');
  list.addEventListener('input', event => {
    if (event.target.matches('.note-input')) {
      saveNote(Number(event.target.closest('.word-item').dataset.index), event.target.value);
    }
  });
  list.addEventListener('click', e => {
    if (e.target.closest('.load-more-btn')) return loadMoreWords();
    if (e.target.closest('.load-prev-btn')) return loadPreviousWords();
    if (e.target.closest('.clear-filter')) {
      byId('searchInput').value = '';
      setFilter('all');
      return;
    }
    const card = e.target.closest('.word-item');
    if (!card || e.target.closest('.note-input')) return;
    const word = currentWords[card.dataset.index];
    if (e.target.closest('.audio-btn')) return playAudio(word.word);
    if (e.target.closest('.note-btn, .note-preview, .note-done')) {
      word.editing = !word.editing;
      updateWordCard(card, word.editing ? '.note-input' : '.note-btn');
      return;
    }
    if (!e.target.closest('.note-area')) studyWord(card, !!e.target.closest('.mark-btn'));
  });
  byId('searchInput').oninput = () => {
    rememberScroll();
    renderWords();
  };
  byId('studyFilters').onclick = e => {
    if (e.target.matches('[data-filter]')) setFilter(e.target.dataset.filter);
  };
  byId('sortOrder').onchange = resortWords;
  byId('resetBtn').onclick = resetProgress;
  document.addEventListener('keydown', e => {
    if (!currentWordbook || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === '/' && !e.target.matches('input, textarea, select')) {
      e.preventDefault();
      byId('searchInput').focus();
    }
  });
}
