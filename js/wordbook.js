// 主页、学习记录和自定义词库
function getCatalog() {
  const custom = getCustomWordbooks().map(book => ({
    id: book.id, name: book.name, total: new Set(book.words.map(w => w.word)).size
  }));
  return [...custom, ...builtinCatalog].map(book => {
    const entries = Object.values(loadProgress(book.id));
    const studied = entries.filter(isStudied).length;
    const known = entries.filter(w => w.familiarity >= 80).length;
    const rounds = getRoundCount(book.id);
    const round = isRoundComplete(book.id) ? rounds : rounds + 1;
    return { ...book, studied, known, round };
  });
}

function bookCover(book) {
  const design = book.code ? book.id : 'custom';
  return `<span aria-hidden="true" class="cover ${design}">${book.code || icon('book')}</span>`;
}

function loadWordbooks(preferredId = getStorageJSON('wr_last_book', '')) {
  const books = getCatalog();
  const picker = byId('bookSelect');
  picker.replaceChildren(...books.map(book => new Option(book.name, book.id)));
  const selected = books.find(book => book.id === preferredId) || books.find(book => book.studied) || books[0];
  picker.value = selected.id;
  picker.onchange = () => {
    const book = books[picker.selectedIndex];
    byId('selectedName').textContent = book.name;
    byId('startBtn').querySelector('span').textContent = book.studied ? '继续学习' : '开始学习';
  };
  picker.onchange();
  byId('bookCount').textContent = books.length;
  byId('wordbookGrid').innerHTML = books.map(book => {
    const id = escapeHTML(book.id);
    const name = escapeHTML(book.name);
    const percent = Math.floor(book.studied * 100 / book.total);
    return `<div class="book-wrap">
      <button class="wordbook-card" data-id="${id}">
        ${bookCover(book)}
        <span class="book-content">
          <span class="wordbook-name" title="${name}">${name}</span>
          <span class="wordbook-count">${book.total.toLocaleString()} 词<span>·</span>第 ${book.round} 轮</span>
          <span class="wordbook-progress">
            <span>已学 ${book.studied.toLocaleString()} 词</span><strong>${book.studied && !percent ? '&lt;1' : percent}%</strong>
          </span>
          <progress value="${book.studied}" max="${book.total}" aria-label="学习进度"></progress>
        </span>
        ${book.code ? icon('next') : ''}
      </button>
      ${book.code ? '' : `<button class="delete-btn icon-btn" data-id="${id}" aria-label="删除${name}" title="删除词库">${icon('bin')}</button>`}
    </div>`;
  }).join('');
}

async function deleteCustomWordbook(id) {
  const books = getCustomWordbooks();
  const book = books.find(b => b.id === id);
  if (!book || !await confirmAction('删除词库？', `《${book.name}》的词条、进度和笔记都会删除，此操作无法撤销。`, '删除词库')) return;
  saveCustomWordbooks(books.filter(b => b.id !== id));
  clearWordbookStudyData(id);
  removeCustomBookStats(id);
  loadWordbooks();
  loadStats();
  showToast('已删除词库');
}

function renderRecords() {
  const range = Number(byId('chartRange').value);
  const days = Array.from({ length: range }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - range + i + 1);
    return { date: `${date.getMonth() + 1}/${date.getDate()}`, count: getStorageInt('wr_today_' + date.toDateString()) };
  });
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const max = Math.max(1, ...days.map(day => day.count));
  byId('recordSummary').textContent = `近 ${range} 天学习了 ${days.filter(d => d.count).length} 天，共 ${total.toLocaleString()} 词次`;
  const chart = byId('dailyChart');
  chart.classList.toggle('monthly', range === 30);
  chart.innerHTML = days.map((day, i) => {
    const label = i === range - 1 ? '今天' : day.date;
    return `<span class="day" aria-label="${day.date} 学习 ${day.count} 词" ${range === 30 ? 'tabindex="0"' : ''}>
      <span class="column" style="height:${day.count * 100 / max}%"><strong>${range === 30 ? label + ' · ' : ''}${day.count}</strong></span>
      <span class="day-label">${label}</span>
    </span>`;
  }).join('');
  byId('bookRecords').innerHTML = getCatalog().map(book => `
    <button class="record" data-id="${escapeHTML(book.id)}">
      ${bookCover(book)}
      <span class="record-name">${escapeHTML(book.name)}</span>
      <span>已学 ${book.studied.toLocaleString()} / ${book.total.toLocaleString()}</span>
      <span>已掌握 ${book.known.toLocaleString()}</span>
      <progress value="${book.studied}" max="${book.total}" aria-label="学习进度"></progress>
      ${icon('next')}
    </button>`).join('');
}

// CSV 支持带引号的逗号、换行和双引号转义。
function csvRows(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { field += char; i++; }
      else if (quoted || !field.trim()) quoted = !quoted;
      else field += char;
    } else if (!quoted && (char === ',' || char === '\n')) {
      row.push(field.trim());
      field = '';
      if (char === '\n') { rows.push(row); row = []; }
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error('CSV 中有未闭合的引号，请检查文件');
  row.push(field.trim());
  rows.push(row);
  return rows;
}

function parseWordFile(text, csv) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (text.includes('\uFFFD') || text.includes('\0')) throw new Error('文件编码有误，请另存为 UTF-8 后导入');
  const rows = csv ? csvRows(text) : text.split('\n').map(line =>
    line.trim().split(line.includes('\t') ? /\t(.+)/ : /\s(.+)/, 2));
  const unique = new Map();
  let duplicates = 0;
  rows.forEach(([word, ...parts], index) => {
    word = word.trim();
    const meaning = parts.join(csv ? ',' : ' ').trim();
    if (!word || word.startsWith('#')) return;
    if (index === 0 && /^(word|english|单词|英文)$/i.test(word) && /^(meaning|translation|definition|释义|中文|翻译)$/i.test(meaning)) return;
    if (unique.has(word)) { duplicates++; return; }
    unique.set(word, { word, phonetic: '', meaning: meaning || '暂无释义' });
  });
  if (!unique.size) throw new Error('没有找到单词，请检查文件内容');
  return { words: [...unique.values()], duplicates };
}

let selectedFile = null;
let importedWords = [];
const fileHint = '支持 UTF-8 编码的 TXT 和 CSV 文件';

async function previewFile(file) {
  selectedFile = file;
  importedWords = [];
  byId('fileError').textContent = '';
  byId('createBtn').disabled = true;
  byId('fileLabel').textContent = file?.name || '选择文件或拖放到这里';
  byId('fileHint').textContent = fileHint;
  byId('filePreview').textContent = 'wander 漫游，闲逛\nexplore 探索，探寻';
  byId('fileName').value = file?.name.replace(/\.(txt|csv)$/i, '') || '';
  if (!file) return;
  if (!/\.(txt|csv)$/i.test(file.name)) {
    byId('fileError').textContent = '请选择 .txt 或 .csv 文件';
    return;
  }
  try {
    const text = await file.text();
    if (selectedFile !== file) return;
    const { words, duplicates } = parseWordFile(text, /\.csv$/i.test(file.name));
    importedWords = words;
    byId('fileHint').textContent = `共 ${words.length} 词` + (duplicates ? `，已跳过 ${duplicates} 个重复词` : '');
    byId('filePreview').textContent = words.slice(0, 3).map(w => `${w.word}  ${w.meaning}`).join('\n');
    byId('createBtn').disabled = false;
  } catch (error) {
    if (selectedFile === file) byId('fileError').textContent = error.message || '文件读取失败';
  }
}

function importWordbook(event) {
  event.preventDefault();
  const name = byId('fileName').value.trim();
  if (!name || !importedWords.length) {
    byId('fileError').textContent = name ? '请先选择文件' : '请输入词库名称';
    return;
  }
  const id = 'custom_' + Date.now();
  const book = { id, name, type: 'custom', words: importedWords };
  try {
    saveCustomWordbooks([book, ...getCustomWordbooks()]);
  } catch {
    byId('fileError').textContent = '浏览器存储空间不足，请缩小文件或先备份并清理旧词库';
    return;
  }
  byId('importDialog').close();
  loadWordbooks(id);
  showToast(`已导入 ${book.words.length} 个单词`);
}

function initWordbooks() {
  byId('startBtn').onclick = () => openBook(byId('bookSelect').value);
  byId('wordbookGrid').onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.classList.contains('delete-btn')) deleteCustomWordbook(button.dataset.id);
    else openBook(button.dataset.id);
  };
  byId('chartRange').onchange = renderRecords;
  byId('bookRecords').onclick = e => {
    const button = e.target.closest('.record');
    if (button) openBook(button.dataset.id);
  };
  byId('importBtn').onclick = () => byId('importDialog').showModal();
  byId('importDialog').onclose = () => {
    byId('importForm').reset();
    previewFile(null);
  };
  byId('fileInput').onchange = e => previewFile(e.target.files[0]);
  byId('importForm').onsubmit = importWordbook;
  const zone = byId('dropZone');
  zone.ondragover = event => {
    event.preventDefault();
    zone.classList.add('dragging');
  };
  zone.ondragleave = () => zone.classList.remove('dragging');
  zone.ondrop = event => {
    event.preventDefault();
    zone.classList.remove('dragging');
    previewFile(event.dataTransfer.files[0]);
  };
}
