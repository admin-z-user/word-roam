# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

英语单词记忆工具 - 浏览式学习，通过颜色深浅标记熟悉度。单文件 HTML 应用，无需构建和服务器，所有数据存储在 localStorage。

## 运行方式

```bash
start index.html  # Windows
open index.html   # macOS
```

## 核心架构（index.html）

**页面结构**：主页 → 子页面切换（学习页面 / 导入页面），通过 `display` 切换实现 SPA 导航。

**数据流**：
1. `builtinWordbooks` 数组定义内置词库（当前仅四级，7 个测试单词）
2. `currentWords` 数组保存当前学习的单词（含熟悉度、点击次数、注释）
3. 用户操作 → 更新 `currentWords` → `renderWords()` 重新渲染
4. 学习进度保存到 localStorage

**关键函数**：
- `selectWordbook(id)` - 选择词库，检查轮次完成状态，自动排序并重置已学标记
- `toggleMeaning(index)` - 点击单词显示/隐藏中文，熟悉度 -2
- `markFamiliar(index)` - ✓ 按钮切换熟悉度（50 ↔ 100）
- `renderWords()` - 渲染单词列表（事件委托 + 搜索筛选）
- `checkRoundComplete()` - 检测一轮完成（含 ✓ 标记），触发 toast + 轮数累计
- `goBack()` - 返回主页，刷新词库进度和统计

**熟悉度算法**：
- 初始值：50
- 每次点击显示中文：-2（最低 0）
- ✓ 按钮：设为 100（熟悉）或 50（取消）
- 颜色：红(0) → 白(50) → 绿(100)，基于 `getCardColor(familiarity)`

**一轮学习机制**：
- 判定条件：`showMeaning || clickCount > 0 || familiarity >= 80`
- 完成后：设置 `roundComplete_${id}`，累计 `roundCount_${id}`，弹出 toast
- 下次打开：按熟悉度排序（不熟优先）+ 清空已学标记 + 保留熟悉度颜色

**单词卡片布局**：
- 左侧：英文单词（flex:1）
- 中间：注释输入框（140px，始终可见）
- 右侧：操作按钮（发音 + ✓）

## localStorage 存储结构

```
wordData_${wordbookId}               # 按词库存储的单词数据 JSON：{word: {familiarity, clickCount, note}}
roundComplete_${wordbookId}          # 是否完成一轮
roundCount_${wordbookId}             # 累计轮数
todayWords_${date}                   # 今日学习单词数
totalWords                           # 累计唯一单词数
lastStudyDate                        # 最后学习日期
streak                               # 连续天数
studiedWords                         # 已学单词 key 数组（去重）
customWordbooks                      # 自定义词库 JSON 数组
```

## 词库数据格式

```javascript
{
  id: 'cet4',
  name: '四级核心词汇',
  description: 'CET-4 核心词汇精选',
  type: 'built-in',  // 或 'custom'
  words: [
    { word: "abandon", phonetic: "əˈbændən", meaning: "放弃；抛弃" },
  ]
}
```

## 已完成功能

- 浏览式学习（点击显示中文 + 注释）
- 颜色标记熟悉度（红→白→绿渐变）
- ✓ 按钮标记认识（可切换）
- 已学标识（左边框 + 右上角标签）
- 完成一轮后自动排序 + toast 提示 + 轮数累计
- 手动重新排序（带确认）
- 词库卡片进度条 + 轮数显示
- 自定义词库导入（txt/csv）+ 删除
- 搜索单词或释义
- 单词注释（常驻显示，自动保存）
- 学习统计（今日/累计/连续天数）
- 页面切换动画（slideIn）
- 响应式布局（768px 断点）
- 可访问性（aria-label、sr-only、aria-live）
