// ============================================================
// speech.js — 单词发音
// ============================================================

// 播放发音
function playAudio(word, event) {
  const audio = new Audio(`https://dict.youdao.com/dictvoice?audio=${word}&type=1`);
  audio.play().catch(err => console.log('播放失败:', err));
}
