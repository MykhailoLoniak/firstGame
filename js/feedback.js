// Las voces dependen de las disponibles en el navegador.
const fighterVoiceLines = {
  steve: {
    start: '¡Vamos a por todas!',
    kill: '¡Uno menos!',
    hurt: '¡Ay! Eso dolió.',
    death: '¡Me han derribado!',
    ultimate: '¡Ahora verás!',
    victory: '¡Así se hace!',
    defeat: 'Necesito más práctica.'
  },
  null: {
    start: 'Sistema activado.',
    kill: 'Objetivo eliminado.',
    hurt: 'Daño detectado.',
    death: 'Sistemas desactivados.',
    ultimate: 'Iniciando destrucción.',
    victory: 'Misión completada.',
    defeat: 'Error crítico.'
  }
};

let lastHurtLine = -Infinity;

function speakFighterHurt(character, defeated) {
  const now = performance.now();
  if (defeated) {
    speakFighter(character, 'death');
    lastHurtLine = now;
  } else if (now - lastHurtLine > 5000) {
    speakFighter(character, 'hurt');
    lastHurtLine = now;
  }
}

function speakFighter(character, event) {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
  const text = fighterVoiceLines[character]?.[event];
  if (!text) return;
  try {
    const line = new SpeechSynthesisUtterance(text);
    line.lang = 'es-ES';
    line.pitch = character === 'null' ? 0.65 : 1;
    line.rate = character === 'null' ? 0.9 : 1.05;
    line.volume = gameAudio.getVolume('effects') / 100;
    const voice = speechSynthesis.getVoices().find(item => item.lang.startsWith('es'));
    if (voice) line.voice = voice;
    speechSynthesis.cancel();
    speechSynthesis.speak(line);
  } catch {
    // El combate continúa si el navegador no ofrece voz.
  }
}
