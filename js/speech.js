// ============================================================
// speech.js — 单词发音
// 使用浏览器内置语音合成（Web Speech API），无需网络请求
// ============================================================

// 播放发音
function playAudio(word, event) {
  if (!('speechSynthesis' in window)) {
    console.log('当前浏览器不支持语音合成');
    return;
  }
  try {
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'en-US';
    utterance.rate = 0.9;
    // 优先指定英语语音；语音列表可能异步加载，为空时由浏览器按 lang 自选
    const voice = speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith('en'));
    if (voice) utterance.voice = voice;
    speechSynthesis.speak(utterance);
  } catch (err) {
    console.log('播放失败:', err);
  }
}
