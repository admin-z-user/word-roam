# word-roam（词漫游）开源改造计划

## 核心承诺：浏览式学习体验完全不变

你现在习惯的所有交互一行逻辑都不会动：点击单词显示/隐藏中文（熟悉度 -2）、红→白→绿颜色标记、✓ 标记认识、完成一轮后 toast + 轮数累计 + 不熟优先重排、常驻注释框、搜索、手动重新排序、自定义词库导入——全部保持原样。改动全部在代码组织、存储底座、词库数量、品牌包装层面，页面布局和操作流程与现状一致。

## 目标

把现有单文件「单词记忆」工具改造成可开源、部署在 GitHub Pages 的纯前端英语学习应用「词漫游 word-roam」。

已确认的需求：
- 基于现有项目改造；技术栈：原生 JS 多文件（无框架、无 npm）
- v1 功能：保留浏览式学习 + 单词发音；数据存本地（localStorage）+ 导出/导入备份；云同步、SRS、测验列入 README 路线图
- 内置多词库：高考 / 四级 / 六级 / 考研 / 雅思 / 托福，数据来自开源词库
- 中文界面为主；项目命名 word-roam（词漫游）

## 关键设计决策

1. **多文件方式用普通 `<script>` 标签 + `window.WR` 命名空间，不用 ES modules**。原因：ES modules 在本地 file:// 双击打开时会被浏览器 CORS 拦截；普通 script 方式「双击 index.html」和「GitHub Pages」都能直接用，也避免上次模块化重构踩坑的复杂度。
2. **存储重构**：现在是每个单词 3 个 localStorage key（如 `familiarity_cet4_abandon`），真实词库上万个词会产生几万个 key 拖垮 localStorage。改为每个词库一个聚合 JSON（`wr_progress_cet4 = {word: {familiarity, clickCount, note}}`），全局键加 `wr_` 前缀，并带一次性迁移逻辑自动兼容你现有的学习进度。
3. **发音改造**：现在用有道第三方接口（外部网络请求、有隐私问题），改为浏览器内置的 Web Speech API（离线、零依赖、开源友好）。🔊 按钮位置和交互不变，仅发音来源更换。
4. **词库数据**：源数据用 skywind3000/ECDICT（MIT 许可，含音标+释义+各考试标签），写一个一次性脚本（放 `tools/`）提取每库约 2000–4000 核心词，生成 `data/*.js` 提交进仓库。若实施时网络下载失败，回退方案：先用现有 7 词演示数据上线，词库扩充作为后续单独任务。

## 目标文件结构

```
index.html                  # 页面结构，按序引入 css/js
css/style.css               # 从 <style> 原样抽出
js/storage.js               # localStorage 封装：聚合存取、旧数据迁移、统计、备份导出/导入
js/wordbook.js              # 主页：词库卡片列表、进度、自定义词库导入/删除、备份入口
js/study.js                 # 学习页：渲染、点击/✓/注释/搜索/排序、轮次完成、进度
js/speech.js                # Web Speech API 单词发音
js/app.js                   # init、页面切换、事件委托、toast
data/wordbooks.js           # 词库注册表
data/gaoKao.js / cet4.js / cet6.js / kaoYan.js / ielts.js / toefl.js
tools/build-wordbooks.py    # 从 ECDICT 生成词库数据的一次性脚本（贡献者可复跑）
docs/screenshot-*.png       # README 用截图
.github/workflows/deploy.yml # GitHub Pages 自动部署
README.md / LICENSE(MIT) / .gitignore
```

## 实施步骤（小步提交，每步浏览器验证后再进入下一步）

1. **固化现状**：先把当前「回退成单文件」的工作区原样提交一次，结束 git 里删除未提交的悬空状态，作为安全网。
2. **骨架拆分（只搬不改）**：CSS 抽到 `css/style.css`；JS 按上面结构拆成 5 个文件，`index.html` 按序引入。此阶段不改任何逻辑，浏览器全流程验证后提交。
3. **存储层重写**：聚合存储 + 旧数据自动迁移；新增「备份」区（一键导出全部数据 JSON / 导入恢复）。验证：学习、✓、注释、刷新后进度保持；导出→清空→导入后数据一致。
4. **发音改造**：新增 `speech.js`，🔊 按钮改用 speechSynthesis 朗读英文单词，失败时静默降级。
5. **词库扩充**：运行 ECDICT 提取脚本生成六个词库数据文件；主页词库列表自动展示全部内置词库；移除 7 词演示库。验证：各词库可打开学习、加载无明显卡顿、自定义词库功能不受影响。
6. **品牌化与开源配套**：标题/页头改为「词漫游 word-roam」、页脚加 GitHub 链接；写 README（简介、在线体验链接、功能特性、截图、本地运行、词库来源与许可说明、导入格式、Roadmap：SRS/测验/云同步/PWA、贡献指引）、LICENSE(MIT)、.gitignore。
7. **部署**：添加 GitHub Actions 的 Pages 部署 workflow，提交并打 tag `v1.0.0`。需要你在 GitHub 仓库 Settings → Pages 里把 Source 设为 GitHub Actions（一步操作，我会给指引）；建议顺手把仓库改名为 word-roam。
8. **终验**：浏览器完整回归：主页 → 选词库 → 学习 → 发音 → ✓ → 完成一轮 toast → 搜索 → 注释 → 刷新后进度保持 → 备份导出/导入 → 手机宽度下的响应式布局。

## 风险与对策

- 每个步骤独立提交，出问题可单独回退；拆分阶段「只搬不改」，行为变更放在拆分完成之后的独立提交里——这是针对上次重构出 bug 的教训。
- ECDICT 下载失败 → 用回退方案，不阻塞整体交付。
- 提交信息沿用现有仓库的中文 conventional 风格（feat:/fix:/refactor:）。