// 首页只需要目录。词条文件在首次进入相应词库时加载（兼容 file://）。
const builtinCatalog = [
  { id: 'gaokao', name: '高考核心词汇', code: 'GAOKAO', total: 3500 },
  { id: 'cet4', name: '四级核心词汇', code: 'CET-4', total: 3000 },
  { id: 'cet6', name: '六级核心词汇', code: 'CET-6', total: 2500 },
  { id: 'kaoyan', name: '考研核心词汇', code: 'KAOYAN', total: 3500 },
  { id: 'ielts', name: '雅思核心词汇', code: 'IELTS', total: 3000 },
  { id: 'toefl', name: '托福核心词汇', code: 'TOEFL', total: 3000 }
];

// tools/build-wordbooks.py 生成的各词表会向这里注册。
const builtinWordbooks = [];
const loadingBooks = new Map();

function loadBuiltinWordbook(id) {
  if (!builtinCatalog.some(book => book.id === id)) return;
  if (!loadingBooks.has(id)) {
    const request = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `data/${id}.js`;
      script.onload = () => resolve(builtinWordbooks.find(book => book.id === id));
      script.onerror = () => {
        loadingBooks.delete(id);
        script.remove();
        reject(new Error('词库加载失败'));
      };
      document.head.append(script);
    });
    loadingBooks.set(id, request);
  }
  return loadingBooks.get(id);
}
