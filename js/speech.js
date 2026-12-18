// ============================================================
// speech.js — 单词发音
// 使用浏览器内置语音合成（Web Speech API），无需网络请求
// ============================================================

// 播放发音
function playAudio(word) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    showToast('当前浏览器不支持朗读');
    return;
  }
  try {
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'en-US';
    utterance.rate = 0.9;
    // 优先指定英语语音；语音列表可能异步加载，为空时由浏览器按 lang 自选
    const voices = speechSynthesis.getVoices().filter(v => /^en\b/i.test(v.lang));
    const voice = voices.find(v => v.localService && v.lang === 'en-US') ||
      voices.find(v => v.localService) || voices[0];
    if (voice) utterance.voice = voice;
    utterance.onerror = event => {
      if (!['interrupted', 'canceled'].includes(event.error)) {
        showToast('无法播放，请检查系统是否已安装英语语音');
      }
    };
    speechSynthesis.speak(utterance);
  } catch {
    showToast('播放失败，请检查浏览器朗读设置');
  }
}
