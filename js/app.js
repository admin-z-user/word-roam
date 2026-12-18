// 页面共享状态
let currentWordbook = null;
let currentWords = [];
let toastTimer;

function byId(id) {
  return document.getElementById(id);
}

function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

// 词库、文件名和笔记只作为纯文本展示。
function escapeHTML(text) {
  return String(text ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function showToast(message) {
  const toast = byId('toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

function confirmAction(title, description, action) {
  const dialog = byId('confirmDialog');
  byId('confirmTitle').textContent = title;
  byId('confirmDescription').textContent = description;
  byId('confirmBtn').textContent = action;
  dialog.returnValue = '';
  return new Promise(resolve => {
    dialog.onclose = () => resolve(dialog.returnValue === 'confirm');
    dialog.showModal();
  });
}

function applyTheme() {
  const dark = getStorageJSON('wr_theme', 'light') === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const button = byId('themeBtn');
  button.innerHTML = icon(dark ? 'sun' : 'moon');
  button.title = dark ? '切换到浅色模式' : '切换到深色模式';
  button.setAttribute('aria-label', button.title);
}

function openBook(id) {
  location.hash = 'study/' + id;
}

// 以网址片段区分页面，浏览器的返回、前进和刷新都能回到相应视图。
async function renderPage() {
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  if (currentWordbook) {
    rememberScroll();
    window.speechSynthesis?.cancel();
    byId('wordList').replaceChildren();
    currentWordbook = null;
    currentWords = [];
  }
  const route = location.hash;
  const id = route.startsWith('#study/') ? route.slice(7) : '';
  const records = route === '#records';
  byId('mainPage').hidden = records || !!id;
  byId('recordsPage').hidden = !records;
  byId('learningPage').hidden = !id;
  document.body.classList.toggle('studying', !!id);
  byId(records ? 'recordsLink' : 'homeLink').setAttribute('aria-current', 'page');
  byId(records ? 'homeLink' : 'recordsLink').removeAttribute('aria-current');
  window.scrollTo(0, 0);

  if (id) {
    byId('learningTitle').textContent = '正在加载词库…';
    byId('learningPage').setAttribute('aria-busy', 'true');
    let book;
    try {
      book = id.startsWith('custom_') ? getCustomBook(id) : await loadBuiltinWordbook(id);
    } catch {
      showToast('无法加载词库，请检查网络后重试');
    }
    if (route !== location.hash) return;
    byId('learningPage').removeAttribute('aria-busy');
    if (!book) {
      location.replace('#home');
      return;
    }
    document.title = `${book.name} · 词漫游`;
    selectWordbook(book);
  } else if (records) {
    document.title = '学习记录 · 词漫游';
    renderRecords();
  } else {
    document.title = '词漫游 WordRoam · 浏览式背单词';
    loadWordbooks();
    loadStats();
  }
}

byId('themeBtn').onclick = () => {
  setStorageJSON('wr_theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  applyTheme();
};
byId('backupBtn').onclick = () => byId('backupDialog').showModal();
byId('tempExport').onclick = byId('exportBtn').onclick = () => {
  if (currentWordbook) rememberScroll();
  byId('backupDialog').close();
  exportBackup();
};
byId('restoreBtn').onclick = () => byId('backupInput').click();
byId('backupInput').onchange = event => {
  byId('backupDialog').close();
  importBackup(event);
};
document.querySelectorAll('[data-close]').forEach(button => {
  button.onclick = () => button.closest('dialog').close();
});
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
      dialog.close();
    }
  };
});
history.scrollRestoration = 'manual';
window.addEventListener('hashchange', renderPage);
window.addEventListener('pagehide', rememberScroll);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) rememberScroll();
  else if (!byId('mainPage').hidden) loadStats();
});

migrateLegacyData();
applyTheme();
initWordbooks();
initStudy();
renderPage();
