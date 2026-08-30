// ============================================================
// study.js — 学习页：渲染、点击/✓/注释/搜索、排序、轮次完成
// ============================================================

// 获取卡片颜色（红=不熟 → 白=默认 → 绿=熟悉，基于熟悉度）
function getCardColor(familiarity) {
  if (familiarity === 50) return 'white';
  if (familiarity < 50) {
    // 红 → 白：0→50
    const ratio = familiarity / 50;
    const r = 255;
    const g = Math.round(72 + ratio * 183); // 72 → 255
    const b = Math.round(72 + ratio * 183); // 72 → 255
    return `rgb(${r}, ${g}, ${b})`;
  }
  // 白 → 绿：50→100
  const ratio = (familiarity - 50) / 50;
  const r = Math.round(255 - ratio * 195); // 255 → 60
  const g = Math.round(255 - ratio * 30);  // 255 → 225
  const b = Math.round(255 - ratio * 120); // 255 → 135
  return `rgb(${r}, ${g}, ${b})`;
}

// 渲染单词列表（保持当前顺序）
function renderWords() {
  const list = document.getElementById('wordList');
  const searchTerm = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();

  const filteredWords = searchTerm
    ? currentWords.map((w, i) => ({ ...w, originalIndex: i }))
        .filter(w => w.word.toLowerCase().includes(searchTerm) || w.meaning.toLowerCase().includes(searchTerm))
    : currentWords.map((w, i) => ({ ...w, originalIndex: i }));

  list.innerHTML = filteredWords.map(w => `
    <div class="word-item ${w.showMeaning || w.clickCount > 0 || w.familiarity >= 80 ? 'viewed' : ''}" style="background-color: ${getCardColor(w.familiarity)}" data-index="${w.originalIndex}">
      ${w.showMeaning || w.clickCount > 0 || w.familiarity >= 80 ? '<div class="viewed-badge">已学</div>' : ''}
      <div class="word-main">
        <div class="word-left">
          <div class="word-text">${w.word}</div>
          <div class="note-area">
            <textarea class="note-input" placeholder="注释..." data-index="${w.originalIndex}" oninput="debouncedSaveNote(${w.originalIndex}, this.value)">${w.note}</textarea>
          </div>
        </div>
        <div class="word-actions">
          <button class="action-btn audio-btn" data-word="${w.word}" aria-label="播放发音">🔊</button>
          <button class="action-btn ${w.familiarity >= 80 ? 'marked' : ''} mark-btn" data-index="${w.originalIndex}" aria-label="标记认识">
            ✓
          </button>
        </div>
      </div>
      ${w.showMeaning ? `
        <div class="word-meaning">
          <span class="phonetic">${w.phonetic}</span>
          <span class="meaning">${w.meaning}</span>
        </div>
      ` : ''}
    </div>
  `).join('');

  // 检查是否完成一轮学习
  checkRoundComplete();
}

// 筛选单词
function filterWords() {
  renderWords();
}

// 检查是否完成一轮学习
function checkRoundComplete() {
  const roundAlreadyComplete = localStorage.getItem(`roundComplete_${currentWordbook.id}`) === 'true';
  const viewedCount = currentWords.filter(w => w.showMeaning || w.clickCount > 0 || w.familiarity >= 80).length;

  if (viewedCount === currentWords.length && currentWords.length > 0 && !roundAlreadyComplete) {
    localStorage.setItem(`roundComplete_${currentWordbook.id}`, 'true');

    // 累计轮数
    const roundCount = getStorageInt(`roundCount_${currentWordbook.id}`) + 1;
    localStorage.setItem(`roundCount_${currentWordbook.id}`, roundCount.toString());

    // 显示完成提示
    showToast(`🎉 恭喜完成第 ${roundCount} 轮学习！`);
  }
}

// 手动重新排序
function resortWords() {
  const confirmed = confirm('确定要重新排序吗？\n\n不熟悉的单词会排在前面');
  if (confirmed) {
    currentWords.sort((a, b) => a.familiarity - b.familiarity);
    saveWordOrder(currentWordbook.id);
    renderWords();
  }
}

// 局部更新单张卡片（避免全量重建 DOM）
function updateWordCard(index) {
  const card = document.querySelector(`.word-item[data-index="${index}"]`);
  if (!card) { renderWords(); return; }
  const word = currentWords[index];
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
    meaningEl.innerHTML = `<span class="phonetic">${word.phonetic}</span><span class="meaning">${word.meaning}</span>`;
    card.appendChild(meaningEl);
  } else if (!word.showMeaning && meaningEl) {
    meaningEl.remove();
  }
}

// 切换显示中文
function toggleMeaning(index) {
  const word = currentWords[index];
  word.showMeaning = !word.showMeaning;

  // 每次点击显示中文都减少熟悉度
  if (word.showMeaning) {
    word.familiarity = updateFamiliarity(currentWordbook.id, word.word, true);
    word.clickCount++;
    countUniqueWord(currentWordbook.id, word.word);
  }

  updateWordCard(index);
  updateProgress();
  checkRoundComplete();
}

// 标记为熟悉（认识）- 再点一次取消
function markFamiliar(index, event) {
  const word = currentWords[index];
  const familiarityKey = `familiarity_${currentWordbook.id}_${word.word}`;

  // 切换状态：已熟悉 → 变回默认，未熟悉 → 变成熟悉
  if (word.familiarity >= 80) {
    word.familiarity = 50;  // 变回默认
  } else {
    word.familiarity = 100; // 变成熟悉
  }

  localStorage.setItem(familiarityKey, word.familiarity.toString());
  countUniqueWord(currentWordbook.id, word.word);
  updateWordCard(index);
  updateProgress();
}

// 更新进度
function updateProgress() {
  const viewed = currentWords.filter(w => w.showMeaning || w.clickCount > 0 || w.familiarity >= 80).length;
  document.getElementById('learningProgress').textContent = `${viewed}/${currentWords.length}`;
}

// 重置进度
function resetProgress() {
  if (!confirm('确定要重置所有学习进度吗？')) return;

  const id = currentWordbook.id;
  currentWords.forEach(w => {
    localStorage.removeItem(`familiarity_${id}_${w.word}`);
    localStorage.removeItem(`clickCount_${id}_${w.word}`);
    localStorage.removeItem(`note_${id}_${w.word}`);
    w.familiarity = 50;
    w.clickCount = 0;
    w.showMeaning = false;
    w.note = '';
  });

  localStorage.removeItem(`wordOrder_${id}`);
  localStorage.removeItem(`scrollPos_${id}`);
  updateProgress();
  renderWords();
}
