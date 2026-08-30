# 词漫游 word-roam

**浏览式背单词** —— 打开就学，点击单词显示中文，颜色深浅标记熟悉度。

无需安装、无需注册、无服务器：一个纯前端开源应用，所有学习数据保存在你自己的浏览器里。

[在线使用](#) <!-- 部署后把这里替换为你的 GitHub Pages 地址，如 https://<用户名>.github.io/word-roam/ -->

## 功能特性

- 📖 **浏览式学习**：点击单词显示/隐藏中文释义，符合"见词回想"的记忆直觉
- 🎨 **颜色标记熟悉度**：红（不熟）→ 白（默认）→ 绿（掌握），一眼看出薄弱词
- ✅ **一键标记认识**：✓ 按钮标记掌握，再点一次取消
- 🔄 **轮次学习**：完成一轮后自动按熟悉度排序（不熟的排前面），开始新一轮
- 📝 **单词注释**：每个单词可写常驻笔记，自动保存
- 🔊 **单词发音**：使用浏览器内置语音合成，无需网络请求
- 📚 **六大内置词库**：高考 / 四级 / 六级 / 考研 / 雅思 / 托福，共 18500 词（按使用频率排序）
- 📂 **自定义词库**：导入 txt / csv 词表，随建随删
- 🔍 **搜索**：按单词或释义快速过滤
- 📊 **学习统计**：今日学习、累计单词、连续天数
- 💾 **数据备份**：一键导出 / 导入 JSON 备份，跨设备迁移数据
- 📱 **响应式布局**：手机、平板、桌面均可使用

## 界面预览

![主页](docs/screenshot-main.png)

![学习页](docs/screenshot-study.png)

## 快速开始

**在线使用（推荐）**：GitHub Pages 部署后直接访问链接。

**本地使用**：克隆或下载本仓库后，直接双击 `index.html` 即可在浏览器打开，无需安装任何依赖：

```bash
git clone https://github.com/<你的用户名>/word-roam.git
cd word-roam
# Windows
start index.html
# macOS
open index.html
```

## 导入自定义词库

支持两种格式（进入主页 →「+ 导入词库」）：

```
# txt：每行一个单词，单词与释义以空格分隔
abandon 放弃；抛弃
ability 能力；才能
```

```csv
# csv：第一列单词，第二列释义
abandon,放弃；抛弃
ability,能力；才能
```

## 数据与隐私

- 所有学习数据（进度、熟悉度、注释、自定义词库）仅保存在**你浏览器的 localStorage** 中，没有任何网络上传
- 更换浏览器 / 设备前，用主页底部的「导出备份」生成 JSON 文件，在新设备上「导入备份」即可完整恢复
- 清除浏览器缓存会清空学习数据，建议定期导出备份

## 技术实现

- 纯原生 HTML / CSS / JavaScript，**零依赖、无构建步骤**，`git clone` 后即可直接运行
- 采用普通 `<script>` 按依赖顺序加载（而非 ES Modules），因此同时支持本地 `file://` 双击打开与静态托管

```
├── index.html            # 页面结构，按序引入 css/js
├── css/style.css         # 样式
├── js/
│   ├── storage.js        # 数据层：localStorage 聚合存取、备份导出/导入
│   ├── wordbook.js       # 主页：词库列表、自定义词库
│   ├── study.js          # 学习页：渲染（分批加载）、交互、轮次
│   ├── speech.js         # 单词发音（Web Speech API）
│   └── app.js            # 入口：全局状态、页面切换、事件委托
├── data/                 # 内置词库数据（由脚本生成）
│   ├── wordbooks.js      # 词库注册表
│   └── gaokao.js / cet4.js / cet6.js / kaoyan.js / ielts.js / toefl.js
└── tools/
    └── build-wordbooks.py # 词库生成脚本（源数据：ECDICT）
```

**更新词库数据**（贡献者）：

```bash
# 1. 下载词库源数据（约 66MB，已 gitignore）
curl -L -o tools/cache/ecdict.csv https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv
# 2. 重新生成 data/*.js
python tools/build-wordbooks.py
```

词库源数据来自 [ECDICT](https://github.com/skywind3000/ECDICT)（MIT License），每个考试词库按语料库词频取核心词。

## Roadmap

- [ ] 间隔重复复习（SRS，参考艾宾浩斯遗忘曲线）
- [ ] 测验 / 自测模式（选择题、拼写默写）
- [ ] 可选云同步（跨设备账号同步）
- [ ] PWA 离线安装
- [ ] 界面多语言（中 / 英切换）

欢迎通过 Issue 讨论功能建议，通过 PR 参与贡献——本项目刻意保持"无框架、无构建"的简单形态，读懂任意一个 js 文件即可上手。

## License

[MIT](LICENSE) · 词库数据来自 [ECDICT](https://github.com/skywind3000/ECDICT)（MIT License）
