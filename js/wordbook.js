// ============================================================
// wordbook.js — 主页：词库列表、进度、自定义词库导入/删除
// ============================================================

// 获取词库学习进度
function getWordbookProgress(wordbookId, words) {
  const progress = loadProgress(wordbookId);
  let studied = 0;
  words.forEach(w => {
    const entry = progress[w.word] || {};
    const familiarity = entry.familiarity ?? 50;
    const clickCount = entry.clickCount ?? 0;
    if (familiarity >= 80 || clickCount > 0) studied++;
  });
  return { studied, total: words.length };
}

// 加载词库列表
function loadWordbooks() {
  const grid = document.getElementById('wordbookGrid');
  const customWordbooks = getCustomWordbooks();
  const allWordbooks = [...builtinWordbooks, ...customWordbooks];

  grid.innerHTML = allWordbooks.map(book => {
    const progress = getWordbookProgress(book.id, book.words);
    const percent = progress.total > 0 ? Math.round((progress.studied / progress.total) * 100) : 0;
    const isCustom = book.type === 'custom';
    const roundCount = getRoundCount(book.id);
    return `
    <div class="wordbook-card" onclick="selectWordbook('${book.id}')">
      ${isCustom ? `<button class="delete-btn" onclick="deleteCustomWordbook('${book.id}', event)" title="删除词库">×</button>` : ''}
      <div class="wordbook-name">${book.name}</div>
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

// 删除自定义词库
function deleteCustomWordbook(id, event) {
  event.stopPropagation();
  if (!confirm('确定要删除这个词库吗？')) return;

  const customWordbooks = getCustomWordbooks();
  saveCustomWordbooks(customWordbooks.filter(b => b.id !== id));

  // 清除该词库的学习数据与累计统计条目
  clearWordbookStudyData(id);
  const studied = getStorageJSON('wr_studied', {});
  const wordPrefix = `${id}_`;
  let changed = false;
  Object.keys(studied).forEach(k => {
    if (k.startsWith(wordPrefix)) { delete studied[k]; changed = true; }
  });
  if (changed) setStorageJSON('wr_studied', studied);

  loadWordbooks();
}

// 选择词库
function selectWordbook(id) {
  const customWordbooks = getCustomWordbooks();
  const allWordbooks = [...builtinWordbooks, ...customWordbooks];
  const wordbook = allWordbooks.find(b => b.id === id);

  if (!wordbook) return;

  currentWordbook = wordbook;
  currentWords = wordbook.words.map(w => ({
    ...w,
    familiarity: getFamiliarity(id, w.word),
    clickCount: getClickCount(id, w.word),
    showMeaning: false,
    note: getNote(id, w.word)
  }));

  // 检查是否完成过一轮，如果是则排序并清空标记
  if (isRoundComplete(id)) {
    // 按熟悉度排序（不熟悉的优先）
    currentWords.sort((a, b) => a.familiarity - b.familiarity);

    // 清空已学标记（保留熟悉度颜色）
    currentWords.forEach(w => {
      w.clickCount = 0;
      w.showMeaning = false;
      setWordEntry(id, w.word, { clickCount: 0 });
    });

    // 清除完成标记
    clearRoundComplete(id);
    saveWordOrder(id);
  } else {
    // 恢复上次保存的排序
    const savedOrder = getSavedOrder(id);
    if (savedOrder.length === currentWords.length) {
      const orderMap = {};
      currentWords.forEach(w => { orderMap[w.word] = w; });
      currentWords = savedOrder.map(word => orderMap[word]).filter(Boolean);
    }
  }

  // 切换到学习页面
  document.getElementById('mainPage').style.display = 'none';
  document.getElementById('learningPage').style.display = 'block';
  document.getElementById('learningTitle').textContent = wordbook.name;
  document.getElementById('searchInput').value = '';

  // 显示轮数
  const roundCount = getRoundCount(id);
  document.getElementById('roundInfo').textContent = roundCount > 0 ? `已完成 ${roundCount} 轮` : '';
  updateProgress();
  renderWords();

  // 恢复滚动位置（分批渲染下先加载到覆盖位置的内容）
  const savedScroll = getScrollPos(id);
  if (savedScroll > 0) {
    const wordList = document.getElementById('wordList');
    let guard = 0;
    while (wordList.scrollHeight < savedScroll && filteredWordsCache.length > renderedCount && guard++ < 60) {
      loadMoreWords();
    }
    wordList.scrollTop = savedScroll;
  }
}

// 显示导入页面
function showImportPage() {
  document.getElementById('mainPage').style.display = 'none';
  document.getElementById('importPage').style.display = 'block';
}

// 文件选择
function handleFileSelect(event) {
  selectedFile = event.target.files[0];
  if (selectedFile) {
    document.getElementById('fileName').value = selectedFile.name.replace(/\.(txt|csv)$/, '');
  }
}

// 从文件导入
function importFromFile(btn) {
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
  reader.onload = function(e) {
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
    btn.disabled = false;
    btn.textContent = '导入词库';
  };
  reader.readAsText(selectedFile);
}

// 保存自定义词库
function saveCustomWordbook(name, words) {
  const customWordbooks = getCustomWordbooks();
  const id = 'custom_' + Date.now();

  customWordbooks.push({
    id,
    name,
    description: `自定义词库 - ${words.length}个单词`,
    type: 'custom',
    words
  });

  saveCustomWordbooks(customWordbooks);
  showToast('词库创建成功！');
  loadWordbooks();

  // 清空表单
  document.getElementById('fileName').value = '';
  selectedFile = null;
}
