#!/usr/bin/env python3
# ============================================================
# 从 ECDICT 生成内置词库数据文件（一次性构建工具）
#
# 数据源：ECDICT https://github.com/skywind3000/ECDICT （MIT License）
# 用法：
#   1. 下载词库源数据（约 66MB，不入库）：
#      curl -L -o tools/cache/ecdict.csv \
#        https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv
#   2. 运行：python tools/build-wordbooks.py
#   3. data/*.js 会重新生成（data/wordbooks.js 注册表不受影响）
# ============================================================
import csv
import os
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(BASE, 'cache', 'ecdict.csv')
OUT = os.path.join(BASE, '..', 'data')

# (数据文件名, 词库 id, 显示名, ECDICT 标签, 收词上限)
BOOKS = [
    ('gaokao', 'gaokao', '高考核心词汇', 'gk', 3500),
    ('cet4',   'cet4',   '四级核心词汇', 'cet4', 3000),
    ('cet6',   'cet6',   '六级核心词汇', 'cet6', 2500),
    ('kaoyan', 'kaoyan', '考研核心词汇', 'ky', 3500),
    ('ielts',  'ielts',  '雅思核心词汇', 'ielts', 3000),
    ('toefl',  'toefl',  '托福核心词汇', 'toefl', 3000),
]

MAX_MEANING_LEN = 80


def freq_key(row):
    """按使用频率排序：bnc/frq 是语料库词频排名，越小越常用；缺失或 0 视为无数据。"""
    def rank(value):
        try:
            n = int(value)
        except (TypeError, ValueError):
            return 10 ** 9
        return n if n > 0 else 10 ** 9
    return (rank(row.get('bnc')), rank(row.get('frq')), row.get('word') or '')


def format_meaning(translation):
    """ECDICT 释义是多行文本，压缩为分号连接的紧凑释义。"""
    if not translation:
        return '暂无释义'
    text = translation.replace('\\n', '\n')
    lines = [line.strip() for line in text.split('\n') if line.strip()]
    meaning = '；'.join(lines)
    if len(meaning) > MAX_MEANING_LEN:
        meaning = meaning[:MAX_MEANING_LEN].rstrip('；;，, ') + '…'
    return meaning


def format_phonetic(phonetic):
    """ECDICT 用 ' 和 , 标注重音，转成常见 IPA 符号。"""
    return (phonetic or '').replace("'", '\u02c8').replace(',', '\u02cc').strip()


def js_escape(text):
    return text.replace('\\', '\\\\').replace('"', '\\"')


def main():
    if not os.path.exists(CACHE):
        sys.exit('未找到 tools/cache/ecdict.csv，请先按文件头注释下载')

    collected = {name: [] for name, *_ in BOOKS}
    tag_map = {tag: (name, limit) for name, _bid, _display, tag, limit in BOOKS}

    with open(CACHE, newline='', encoding='utf-8') as f:
        for row in csv.DictReader(f):
            word = (row.get('word') or '').strip()
            if not word or ' ' in word:
                continue
            for tag in (row.get('tag') or '').split():
                if tag in tag_map:
                    name, limit = tag_map[tag]
                    collected[name].append(row)

    for name, book_id, display, tag, limit in BOOKS:
        rows = sorted(collected[name], key=freq_key)[:limit]
        words = []
        for r in rows:
            words.append((
                js_escape(r['word'].strip()),
                js_escape(format_phonetic(r.get('phonetic'))),
                js_escape(format_meaning(r.get('translation'))),
            ))
        path = os.path.join(OUT, f'{name}.js')
        with open(path, 'w', encoding='utf-8') as f:
            f.write('// 由 tools/build-wordbooks.py 从 ECDICT（MIT License）生成，请勿手动编辑\n')
            f.write('builtinWordbooks.push({\n')
            f.write(f"  id: '{book_id}',\n")
            f.write(f"  name: '{display}',\n")
            f.write(f"  description: '{display}（按使用频率排序）',\n")
            f.write("  type: 'built-in',\n")
            f.write('  words: [\n')
            for word, phonetic, meaning in words:
                f.write(f'    {{"word":"{word}","phonetic":"{phonetic}","meaning":"{meaning}"}},\n')
            f.write('  ]\n});\n')
        print(f'{display}: {len(words)} 词 -> data/{name}.js')


if __name__ == '__main__':
    main()
