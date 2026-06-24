# AGENTS.md

## What this is

Single-file HTML app (英语单词记忆工具) — no build tools, no framework, no server. All data in localStorage.

## Run

```bash
start index.html   # Windows
open index.html    # macOS
```

## Architecture

- Everything lives in `index.html`: HTML + inline CSS + inline JS.
- SPA-style navigation via `display` toggling between pages (主页, 学习页面, 导入页面).
- Data persistence: `localStorage` keys prefixed by wordbook ID (e.g., `familiarity_cet4_abandon`).

## Key gotchas

- No package.json, no npm, no bundler. Editing `index.html` is the only workflow.
- The `builtinWordbooks` array is hardcoded in JS — adding words means editing JS directly.
- Custom wordbooks are stored as JSON in localStorage under `customWordbooks`.
- Familiarity algorithm: starts at 50, -2 per meaning click (floor 0), ✓ toggles between 50↔100. Color: red(0)→white(50)→green(100).
- Round completion triggers toast + auto-sort (unfamiliar first) + clears "studied" markers but preserves familiarity values.

## Style

- Chinese UI. All user-facing text in Chinese.
- No comments in code unless explicitly requested.
