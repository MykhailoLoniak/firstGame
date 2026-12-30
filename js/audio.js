// Música y efectos tienen volúmenes independientes.
const gameAudio = (() => {
  const tracks = {
    menu: new Audio('assets/menu.wav'),
    victory: new Audio('assets/victory.wav'),
    defeat: new Audio('assets/defeat.wav')
  };
  tracks.menu.loop = true;
  const volumes = { music: 55, effects: 70 };
  let current = 'menu';
  let audioContext;
  try {
    const saved = JSON.parse(localStorage.getItem('audioSettings'));
    for (const key of Object.keys(volumes)) {
      if (Number.isFinite(saved?.[key])) volumes[key] = Math.max(0, Math.min(100, saved[key]));
    }
  } catch {}

  function applyVolumes() {
    for (const track of Object.values(tracks)) track.volume = volumes.music / 100;
  }
  function playCurrent() {
    if (current && tracks[current]) tracks[current].play().catch(() => {});
  }
  function setVolume(key, value) {
    if (!(key in volumes)) return;
    volumes[key] = Math.max(0, Math.min(100, value));
    applyVolumes();
    try { localStorage.setItem('audioSettings', JSON.stringify(volumes)); } catch {}
  }
  applyVolumes();
  document.addEventListener('pointerdown', () => {
    if (current && tracks[current].paused && !tracks[current].ended) playCurrent();
  });
  document.addEventListener('keydown', () => {
    if (current && tracks[current].paused && !tracks[current].ended) playCurrent();
  });
  return {
    getVolume: key => volumes[key],
    setVolume,
    scene(name) {
      if (current === name) { playCurrent(); return; }
      if (current && tracks[current]) {
        tracks[current].pause();
        tracks[current].currentTime = 0;
      }
      current = name;
      playCurrent();
    },
    effect(kind) {
      if (!volumes.effects) return;
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        audioContext ||= new AudioContextClass();
        if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const now = audioContext.currentTime;
        oscillator.type = kind === 'hit' ? 'triangle' : 'sine';
        oscillator.frequency.setValueAtTime(kind === 'hit' ? 220 : 620, now);
        oscillator.frequency.exponentialRampToValueAtTime(kind === 'hit' ? 75 : 320, now + 0.1);
        gain.gain.setValueAtTime(volumes.effects / 100 * 0.13, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(now);
        oscillator.stop(now + 0.13);
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      } catch {}
    }
  };
})();

const settingsDialog = document.querySelector('#settings-dialog');
function refreshVolumeControls() {
  for (const key of ['music', 'effects']) {
    const value = gameAudio.getVolume(key);
    document.querySelector('#' + key + '-volume').value = value;
    document.querySelector('#' + key + '-value').textContent = value + ' %';
  }
}
for (const key of ['music', 'effects']) {
  document.querySelector('#' + key + '-volume').addEventListener('input', event => {
    gameAudio.setVolume(key, Number(event.target.value));
    refreshVolumeControls();
  });
}
for (const button of document.querySelectorAll('[data-volume]')) {
  button.addEventListener('click', () => {
    const key = button.dataset.volume;
    gameAudio.setVolume(key, gameAudio.getVolume(key) + Number(button.dataset.step));
    refreshVolumeControls();
    if (key === 'effects') gameAudio.effect('click');
  });
}
document.querySelector('#settings-button').addEventListener('click', () => {
  refreshVolumeControls();
  settingsDialog.showModal();
});
document.querySelector('#settings-close').addEventListener('click', () => settingsDialog.close());
gameAudio.scene('menu');
