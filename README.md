# 词漫游 word-roam

**[打开词漫游](https://admin-z-user.github.io/word-roam/)**，选一本词库就能开始。先回想词义，再点单词核对中文。熟悉的词可以直接点「认识」。

无需安装或注册。学习数据保存在当前浏览器里，换设备时可以用备份文件迁移。

## 功能特性

- **选词库**　内置高考、四级、六级、考研、雅思和托福词库，共 18,500 个词条，按词频排列。也可导入自己的 TXT 或 CSV 词表。
- **继续学习**　首页记住最近打开的词库。再次进入时会恢复单词顺序和阅读位置，切换设备前可以导出备份。
- **集中复习**　按「未学」「待巩固」「已掌握」「有笔记」筛选。按 `/` 聚焦搜索框，搜索单词、中文释义或笔记。
- **听发音、写笔记**　点击喇叭使用浏览器语音合成，优先选择本地英语语音。点铅笔写下联想和例句，输入时自动保存。
- **按轮学习**　查看释义会降低熟悉度，卡片从白色逐渐变红。「认识」会将卡片标绿，再次点击可取消。完成一轮后，下次进入会优先显示不熟的词。全部掌握后，重复打开不会增加轮数。
- **查看记录**　按 7 天或 30 天查看每日学习量和各词库进度。查看释义或标记认识都会计入学习量，同一词库内的同一单词每天只计一次。
- **手机和桌面**　支持浅色、深色两种主题。手机上可以点开笔记编辑区，保存后仍能看到笔记内容。

## 界面预览

![主页](docs/screenshot-main.png)

![学习页](docs/screenshot-study.png)

## 快速开始

在线版见 [GitHub Pages](https://admin-z-user.github.io/word-roam/)。

本地使用时请克隆或下载完整仓库，直接双击 `index.html` 即可打开，无需安装依赖。

```bash
git clone https://github.com/admin-z-user/word-roam.git
cd word-roam
# Windows
start index.html
# macOS
open index.html
```

## 导入自定义词库

在首页点击「导入词库」，选择或拖入 UTF-8 文件，核对预览和名称后再导入。重复拼写保留第一条，缺少释义时显示「暂无释义」。

TXT 每行一个词条，用空格分隔单词和释义。短语和释义之间请使用制表符。

```
abandon 放弃；抛弃
ability 能力；才能
```

CSV 前两列分别为英文和释义。带逗号、换行的字段可用双引号包裹。

```csv
word,meaning
abandon,放弃；抛弃
look up,"查阅, 查找"
```

## 数据与隐私

- 网站使用 `localStorage` 保存学习数据，没有账号或云同步。在线版、本地文件、不同浏览器的存储彼此独立。
- 更换设备或清除站点数据前，请先点击顶部「数据备份」→「导出备份」。恢复时选择「导入备份」，核对后再确认覆盖。兼容原有 v2 备份。
- 浏览器禁止存储或写入空间不足时，页面会提示使用临时存储。请在刷新或关闭页面前导出备份。
- 朗读使用系统或浏览器提供的语音服务。可用语音、是否需要联网取决于设备设置。

## 技术实现

- 纯原生 HTML / CSS / JavaScript，**零依赖、无构建步骤**，`git clone` 后即可直接运行
- 普通脚本按序执行，支持本地 `file://` 打开和静态托管。首页加载词库目录，进入学习页时按需加载对应词表。
- 开发时可在仓库根目录运行 `node tools/test.cjs`，检查词库数据、导入解析、旧进度迁移和备份恢复。

```
├── index.html            # 页面结构，按序引入 css/js
├── assets/               # 站点标志、首页插画和词库封面
├── css/style.css         # 样式
├── js/
│   ├── storage.js        # 数据层：localStorage 聚合存取、备份导出/导入
│   ├── wordbook.js       # 词库列表、学习记录和文件导入
│   ├── study.js          # 学习页：渲染（分批加载）、交互、轮次
│   ├── speech.js         # 单词发音（Web Speech API）
│   └── app.js            # 入口：全局状态、页面切换、事件委托
├── data/                 # 内置词库数据（由脚本生成）
│   ├── wordbooks.js      # 词库目录和按需加载
│   └── gaokao.js / cet4.js / cet6.js / kaoyan.js / ielts.js / toefl.js
└── tools/
    ├── test.cjs          # 运行回归测试
    └── build-wordbooks.py # 词库生成脚本（源数据：ECDICT）
```

**更新词库数据**（贡献者）：

```bash
# 1. 下载词库源数据（约 66MB，已 gitignore）
curl -L --create-dirs -o tools/cache/ecdict.csv https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv
# 2. 重新生成 data/*.js
python tools/build-wordbooks.py
# 3. 如果词条数量有变化，同步更新 data/wordbooks.js 中的目录，再执行检查
node tools/test.cjs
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
