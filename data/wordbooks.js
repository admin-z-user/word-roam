// ============================================================
// 内置词库注册表
// 各词库数据文件（data/gaokao.js、data/cet4.js 等）在页面中
// 先于 js/ 加载，并通过 builtinWordbooks.push(...) 注册。
// 词库数据由 tools/build-wordbooks.py 从 ECDICT（MIT License）生成。
//
// 词库格式：{ id, name, description, type, words: [{ word, phonetic, meaning }] }
// ============================================================
const builtinWordbooks = [];
