// 在仓库根目录运行 node tools/test.cjs，无需安装依赖。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

class Storage {
  getItem(key) { return this[key] ?? null; }
  setItem(key, value) { this[key] = String(value); }
  removeItem(key) { delete this[key]; }
}

function setup(localStorage = new Storage()) {
  const context = vm.createContext({ localStorage });
  const run = code => vm.runInContext(code, context);
  const load = file => run(readFileSync(file, 'utf8'));
  ['data/wordbooks.js', 'js/storage.js', 'js/study.js', 'js/wordbook.js'].forEach(load);
  return { ...context, run, load };
}

test('首页目录和实际词表的 ID、名称、词数一致，词条没有重复', () => {
  const { run, load } = setup();
  for (const info of run('builtinCatalog')) {
    load('data/' + info.id + '.js');
    const book = run('builtinWordbooks.at(-1)');
    assert.equal(book.id, info.id);
    assert.equal(book.name, info.name);
    assert.equal(book.words.length, info.total);
    assert.equal(new Set(book.words.map(w => w.word)).size, info.total);
    assert.ok(book.words.every(w => w.word && w.meaning && typeof w.phonetic === 'string'));
  }
});

test('TXT 和 CSV 支持表头、短语、转义和去重，拒绝空文件、损坏的引号与非法编码', () => {
  const { parseWordFile } = setup();
  const txt = parseWordFile('abandon 放弃；抛弃\r\nlook up\t查找\n# 注释\nrun\nrun 跑', false);
  assert.equal(txt.words.length, 3);
  assert.equal(txt.duplicates, 1);
  assert.equal(txt.words[1].word, 'look up');
  assert.equal(txt.words[1].meaning, '查找');
  assert.equal(txt.words[2].meaning, '暂无释义');
  const csv = parseWordFile('\uFEFFword,meaning\r\n"sit down","坐下,就座"\r\nwonder,"想知道\n""好奇"""', true);
  assert.equal(csv.words.length, 2);
  assert.equal(csv.words[0].meaning, '坐下,就座');
  assert.equal(csv.words[1].meaning, '想知道\n"好奇"');
  for (const invalid of ['', '  ', 'word,meaning\n,空', 'notice,"未闭合', 'bad\u0000file']) {
    assert.throws(() => parseWordFile(invalid, true));
  }
});

test('旧进度迁移无需载入内置词表，保留原笔记、熟悉度、轮次和其他应用的键', () => {
  const app = setup();
  const store = app.localStorage;
  Object.assign(store, {
    familiarity_cet4_lake: '38', clickCount_cet4_lake: '6', note_cet4_lake: '湖泊',
    roundCount_cet4: '3', scrollPos_cet4: '53', note_other_page: 'keep',
    customWordbooks: JSON.stringify([{ id: 'custom_1', type: 'custom', name: '词表', words: [{ word: 'a_b', meaning: '甲乙' }] }]),
    note_custom_1_a_b: '划线'
  });
  app.migrateLegacyData();
  assert.equal(app.getNote('cet4', 'lake'), '湖泊');
  assert.equal(app.getClickCount('cet4', 'lake'), 6);
  assert.equal(app.getFamiliarity('cet4', 'lake'), 38);
  assert.equal(app.getNote('custom_1', 'a_b'), '划线');
  assert.equal(app.getRoundCount('cet4'), 3);
  assert.equal(app.getScrollPos('cet4'), 53);
  assert.equal(store.note_other_page, 'keep');
  assert.equal(store.note_cet4_lake, undefined);
  assert.equal(store.wr_migrated, 'v2');
  assert.equal(app.isValidBackup(app.collectBackupData()), true);
});

test('熟悉度有下限，换轮保留笔记和颜色，同一词同一天只计一次', () => {
  const app = setup();
  app.migrateLegacyData();
  for (const word of ['constructor', '__proto__', 'lake']) {
    for (let i = 0; i < 30; i++) {
      app.updateFamiliarity('custom_1', word);
      app.countUniqueWord('custom_1', word);
    }
    app.setWordEntry('custom_1', word, { note: '保留' });
  }
  assert.equal(app.localStorage['wr_today_' + new Date().toDateString()], '3');
  assert.equal(app.localStorage.wr_streak, '1');
  assert.equal(Object.keys(JSON.parse(app.localStorage.wr_studied)).length, 3);
  app.startNextRound('custom_1');
  app.invalidateProgress();
  assert.equal(app.getClickCount('custom_1', 'constructor'), 0);
  assert.equal(app.getFamiliarity('custom_1', '__proto__'), 0);
  assert.equal(app.getNote('custom_1', '__proto__'), '保留');
});

test('备份恢复拒绝损坏的数据，空间不足时回滚，成功时不会清空非词漫游的数据', () => {
  class LimitedStorage extends Storage {
    setItem(key, value) {
      if (value.length > 300) throw new Error('QuotaExceededError');
      super.setItem(key, value);
    }
  }
  const app = setup(new LimitedStorage());
  const store = app.localStorage;
  store.unrelated = 'keep';
  app.migrateLegacyData();
  app.setFamiliarity('cet4', 'lake', 100);
  const original = app.collectBackupData();
  const { storage } = original;
  for (const bad of [null, {}, [], { ...storage, wr_custom_wordbooks: '{}' },
    { ...storage, wr_progress_cet4: '{"lake":null}' }, { ...storage, wr_studied: 'not JSON' },
    { ...storage, unrelated: 'write' }, { ...storage, wr_order_cet4: JSON.stringify(['a'.repeat(400)]) }]) {
    assert.equal(app.applyBackupData({ ...original, storage: bad }), false);
    assert.deepEqual({ ...app.collectBackupData().storage }, { ...storage });
  }
  app.setFamiliarity('cet4', 'lake', 50);
  assert.equal(app.applyBackupData(original), true);
  assert.equal(app.getFamiliarity('cet4', 'lake'), 100);
  assert.equal(store.unrelated, 'keep');
});

test('旧版重复词条只在学习时去重，删除自定义词库不会带走其他词库的同名单词', () => {
  const app = setup();
  const words = [{ word: 'arm', meaning: '手臂' }, { word: 'arm', meaning: '武装' }];
  app.migrateLegacyData();
  app.saveCustomWordbooks([{ id: 'custom_1', name: '旧词表', type: 'custom', words }]);
  assert.equal(app.getCustomBook('custom_1').words.length, 1);
  assert.equal(app.getCustomWordbooks()[0].words.length, 2);
  app.countUniqueWord('custom_1', 'arm');
  app.countUniqueWord('custom_11', 'arm');
  app.removeCustomBookStats('custom_1');
  assert.equal(app.localStorage['wr_today_' + new Date().toDateString()], '1');
  assert.deepEqual(JSON.parse(app.localStorage.wr_studied), { custom_11_arm: true });
});

test('阅读位置兼容旧像素数，并能随备份恢复单词和偏移量', () => {
  const app = setup();
  app.migrateLegacyData();
  app.localStorage.wr_scroll_cet4 = '532.5';
  assert.equal(app.getScrollPos('cet4'), 532.5);
  app.saveScrollPos('cet4', { word: 'wander', offset: -2 });
  const backup = app.collectBackupData();
  app.saveScrollPos('cet4', 0);
  assert.equal(app.applyBackupData(backup), true);
  assert.deepEqual({ ...app.getScrollPos('cet4') }, { word: 'wander', offset: -2 });
});
