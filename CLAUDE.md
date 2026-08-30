# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

词漫游 word-roam —— 浏览式英语单词记忆工具，通过颜色深浅标记熟悉度。纯前端应用（原生 HTML/CSS/JS，零依赖、无构建、无框架），可双击 index.html 本地运行，也可静态托管到 GitHub Pages。所有数据存储在 localStorage。

## 运行与验证

```bash
python -m http.server 8642   # 本地预览（浏览器自动化验证时用）
start index.html             # Windows 直接打开
```

修改后必须在浏览器实测核心流程：选词库 → 点击单词 → ✓ 标记 → 注释 → 搜索 → 返回 → 刷新后进度保持。

## 文件结构与加载顺序

index.html 按「词库数据 → 存储 → 主页 → 学习页 → 发音 → 入口」顺序用普通 `<script>` 引入（不用 ES Modules，以兼容 file:// 双击打开）：

- `data/wordbooks.js` — `const builtinWordbooks = []` 注册表；各词库文件（gaokao/cet4/cet6/kaoyan/ielts/toefl.js）通过 `builtinWordbooks.push(...)` 注册，由 `tools/build-wordbooks.py` 从 ECDICT 生成，勿手动编辑
- `js/storage.js` — 数据层：所有 localStorage 读写集中于此；带 `wr_` 前缀；聚合存储 + 进程内缓存 `progressCache`；备份导出/导入；`migrateLegacyData()` 一次性迁移 v1 旧数据
- `js/wordbook.js` — 主页：词库卡片列表、进度条、自定义词库导入/删除、`selectWordbook()`
- `js/study.js` — 学习页：`renderWords()`（分批渲染，RENDER_BATCH_SIZE=300 + "显示更多"）、`toggleMeaning()`、`markFamiliar()`、`checkRoundComplete()`、`resetProgress()`
- `js/speech.js` — `playAudio()` 用 Web Speech API（speechSynthesis，en-US）
- `js/app.js` — 全局状态 `currentWordbook/currentWords/selectedFile`、页面切换 `goBack()`、事件委托、`init()`（先跑迁移）

跨文件共享的是顶层 `let/const` 全局词法绑定（非 window 属性），函数均在运行时被调用，加载顺序不影响。

## localStorage 存储结构（v2，键名均带 wr_ 前缀）

```
wr_progress_${wordbookId}       { [word]: { familiarity, clickCount, note } }  按词库聚合
wr_order_${wordbookId}          [word, ...] 当前排序
wr_scroll_${wordbookId}         number 滚动位置
wr_round_complete_${wordbookId} 'true' 本轮完成标记
wr_rounds_${wordbookId}         number 累计轮数
wr_custom_wordbooks             [词库对象] 自定义词库
wr_studied                      { ['${id}_${word}': true] } 累计学过去重
wr_today_${date}                number 今日学习数
wr_today_set_${date}            [key, ...] 今日去重集合
wr_streak / wr_last_date        连续天数 / 最后学习日期
wr_migrated                     'v2' 迁移标记
```

## 核心机制

**熟悉度算法**（保持不变，勿随意改动）：
- 初始 50；点击显示中文 -2（最低 0）；✓ 按钮 100 ↔ 50 切换
- 颜色 `getCardColor()`：红(0) → 白(50) → 绿(100) 连续渐变
- 已学判定：`showMeaning || clickCount > 0 || familiarity >= 80`

**一轮学习**：所有词满足已学判定 → `setRoundComplete` + 轮数 +1 + toast；再次进入词库时按熟悉度升序排序（不熟优先）、清空 clickCount/showMeaning、保留熟悉度颜色。

**分批渲染**：词库最大 3500 词，`renderWords()` 只渲染前 300 条过滤结果，"显示更多"按钮调用 `loadMoreWords()`；搜索/重排会重置批次；恢复滚动位置时需循环加载到覆盖保存位置。

**已知行为（原版如此，非 bug）**：仅用 ✓ 标记（从未点击查看释义）的词不会计入 `wr_studied`，因此"累计单词"统计不含它们。

## 词库数据再生成

```bash
curl -L -o tools/cache/ecdict.csv https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv
python tools/build-wordbooks.py   # 输出 data/*.js；bnc/frq 为 0 或缺失视为无词频（排末尾）
```

## 约定

- 中文界面；提交信息用中文 conventional 风格（feat:/fix:/refactor:）
- 改动保持"零依赖、无构建"；新增数据文件记得在 index.html 中按顺序引入
- 重要行为变更拆小步提交，每步浏览器验证
