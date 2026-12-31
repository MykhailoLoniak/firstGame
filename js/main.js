const arena = document.querySelector('#arena');
const context = arena.getContext('2d');

const skin = '#a86e4c';
const hair = '#171719';
const shirt = '#69c9f3';
const trousers = '#5553a5';

const cardCanvas = document.querySelector('#steve-card');
const cardContext = cardCanvas.getContext('2d');
const steveImage = document.createElement('canvas');
steveImage.width = arena.width;
steveImage.height = arena.height;
const steveContext = steveImage.getContext('2d');

function drawSteve(time) {
  const target = steveContext;
  target.clearRect(0, 0, steveImage.width, steveImage.height);

  function block(color, x, y, width, height) {
    target.fillStyle = color;
    target.fillRect(x, y, width, height);
  }

  target.save();
  target.translate(320, 180);
  target.scale(1.55, 1.55);
  target.translate(-320, -201);

  block(trousers, 288, 228, 30, 65);
  block(trousers, 322, 228, 30, 65);
  block('#343c6c', 284, 288, 34, 15);
  block('#343c6c', 322, 288, 34, 15);

  // Los brazos giran suavemente desde los hombros.
  const breeze = Math.sin(time / 650) * 0.045;
  target.save();
  target.translate(273, 188);
  target.rotate(breeze);
  block(skin, -13, -6, 25, 52);
  target.restore();
  target.save();
  target.translate(367, 188);
  target.rotate(-breeze);
  block(skin, -12, -6, 25, 52);
  target.restore();

  block(shirt, 285, 174, 70, 60);
  block(shirt, 258, 174, 27, 24);
  block(shirt, 355, 174, 27, 24);
  block('#399ccf', 285, 223, 70, 11);
  block('#d5f3ff', 310, 187, 20, 6);
  block(skin, 287, 107, 66, 65);
  block(hair, 282, 99, 76, 19);
  block(hair, 282, 113, 12, 24);
  block(hair, 294, 113, 22, 10);
  block(hair, 343, 113, 15, 17);

  const blinking = time % 3000 >= 2850;
  const eyeHeight = blinking ? 2 : 10;
  const eyeY = blinking ? 145 : 137;
  block('#111111', 300, eyeY, 8, eyeHeight);
  block('#111111', 332, eyeY, 8, eyeHeight);
  block('#76472f', 312, 158, 16, 5);
  target.restore();
}

drawSteve(0);
cardContext.drawImage(steveImage, 215, 15, 210, 330, 2, 0, 96, 150);


const homeScreen = document.querySelector('#home-screen');
const charactersScreen = document.querySelector('#characters-screen');
const charactersButton = document.querySelector('#characters-button');
const backButton = document.querySelector('#back-button');
const steveButton = document.querySelector('#steve-button');
const steveScreen = document.querySelector('#steve-screen');
const detailBackButton = document.querySelector('#detail-back-button');
const chooseButton = document.querySelector('#choose-button');
const selectionStatus = document.querySelector('#selection-status');
const nullButton = document.querySelector('#null-button');
const nullCard = document.querySelector('#null-card');
const selectedName = document.querySelector('#selected-character');
const detailTitle = document.querySelector('#steve-title');
const description = document.querySelector('#character-description');
const avatarCanvas = document.querySelector('#steve-avatar');
const avatarContext = avatarCanvas.getContext('2d');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const characters = {
  steve: {
    name: 'Steve',
    description: 'Steve es un luchador de bloques con una actitud tranquila y un gran espíritu de equipo.'
  },
  null: {
    name: 'Null',
    description: 'Null es un pequeño robot misterioso. Su pantalla roja y su antena siempre están en movimiento.'
  }
};

let selectedCharacter = 'steve';
let viewingCharacter = 'steve';

// Cada luchador conserva su propio paso y el instante de su último ataque.
const poses = new WeakMap();

function animateAttack(actor, dx, dy, ultimate = false) {
  actor.attackPose = { start: performance.now(), angle: Math.atan2(dy, dx), ultimate };
}

function drawNull(target, x, y, width, height, time) {
  target.save();
  target.translate(x, y);
  target.scale(width / 100, height / 150);
  const bob = Math.round(Math.sin(time / 330) * 2);
  target.translate(0, bob);

  function block(color, left, top, blockWidth, blockHeight) {
    target.fillStyle = color;
    target.fillRect(left, top, blockWidth, blockHeight);
  }

  const outline = '#171322';
  const metal = '#423b56';
  const highlight = '#716680';
  const antenna = Math.round(Math.sin(time / 250) * 3);

  // Antena articulada
  block(outline, 45, 16, 8, 24);
  block(metal, 47, 17, 4, 20);
  block(outline, 48, 10, 15 + antenna, 9);
  block(highlight, 51, 12, 10 + antenna, 4);
  block(outline, 59 + antenna, 15, 11, 12);
  block(metal, 61 + antenna, 17, 7, 7);

  // Piernas, brazos y cuerpo
  block(outline, 32, 113, 15, 31);
  block(outline, 54, 113, 15, 31);
  block(metal, 35, 115, 9, 23);
  block(metal, 57, 115, 9, 23);
  block(outline, 28, 137, 19, 9);
  block(outline, 54, 137, 20, 9);
  block(highlight, 31, 138, 13, 3);
  block(highlight, 57, 138, 14, 3);
  block(outline, 19, 91, 13, 30);
  block(outline, 69, 91, 13, 30);
  block(metal, 21, 94, 8, 21);
  block(metal, 72, 94, 8, 21);
  block(outline, 30, 88, 40, 35);
  block(metal, 33, 91, 34, 28);
  block(highlight, 38, 96, 24, 3);
  block('#242032', 41, 101, 18, 14);

  // Cabeza y pantalla
  block(outline, 15, 36, 70, 53);
  block(outline, 20, 32, 60, 61);
  block(highlight, 20, 37, 60, 48);
  block(metal, 23, 40, 57, 47);
  block(outline, 25, 44, 51, 36);
  block('#120f1c', 28, 47, 45, 30);

  const red = '#ff2929';
  if (Math.floor(time / 1800) % 2 === 1) {
    target.fillStyle = red;
    target.font = 'bold 14px monospace';
    target.textAlign = 'center';
    target.fillText('NULL', 50, 67);
  } else {
    const blink = time % 2400 > 2250;
    block(red, 33, 63, 13, blink ? 2 : 3);
    block(red, 55, 63, 13, blink ? 2 : 3);
    if (!blink) {
      block(red, 36, 60, 7, 3);
      block(red, 58, 60, 7, 3);
    }
  }
  target.restore();
}



let lastSteveFrame = -1;
function drawFighter(c, id, x, y, scale, time, actor) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const attack = actor && actor.attackPose;
  const progress = attack ? (time - attack.start) / 300 : -1;
  if (!reducedMotion.matches && progress >= 0 && progress < 1) {
    const recoil = Math.sin(progress * Math.PI) * 7;
    c.translate(-Math.cos(attack.angle) * recoil, -Math.sin(attack.angle) * recoil);
  }
  if (id === 'null') {
    drawNull(c, -50, 0, 100, 150, time);
  } else {
    if (time !== lastSteveFrame) {
      drawSteve(time);
      lastSteveFrame = time;
    }
    c.drawImage(steveImage, 215, 15, 210, 330, -50, 0, 100, 150);
  }
  c.restore();
}

function renderAvatar(target, character, width, height, time) {
  target.clearRect(0, 0, width, height);
  drawFighter(target, character, width / 2, 0, height / 150, time);
}

function updateHome(time) {
  context.clearRect(0, 0, arena.width, arena.height);
  drawFighter(context, selectedCharacter, arena.width / 2, 12, 2.2, time);
  selectedName.textContent = characters[selectedCharacter].name;
  arena.setAttribute('aria-label', characters[selectedCharacter].name);
}

function animateCharacters(timestamp) {
  const time = reducedMotion.matches ? 0 : timestamp;
  if (!homeScreen.hidden) updateHome(time);
  if (!charactersScreen.hidden) {
    renderAvatar(cardContext, 'steve', 100, 150, time);
    renderAvatar(nullCard.getContext('2d'), 'null', 100, 150, time);
  }
  if (!steveScreen.hidden) renderAvatar(avatarContext, viewingCharacter, 160, 240, time);
  requestAnimationFrame(animateCharacters);
}
try {
  const savedCharacter = localStorage.getItem('selectedCharacter');
  if (savedCharacter && Object.hasOwn(characters, savedCharacter)) {
    selectedCharacter = savedCharacter;
    selectionStatus.textContent = characters[selectedCharacter].name + ' está elegido.';
  }
} catch {
  // El navegador puede impedir el acceso al almacenamiento local.
}

updateHome(0);
requestAnimationFrame(animateCharacters);

charactersButton.addEventListener('click', () => {
  homeScreen.hidden = true;
  charactersScreen.hidden = false;
  document.querySelector('#characters-title').focus();
});

backButton.addEventListener('click', () => {
  charactersScreen.hidden = true;
  homeScreen.hidden = false;
  charactersButton.focus();
});

function openCharacter(character) {
  viewingCharacter = character;
  charactersScreen.hidden = true;
  steveScreen.hidden = false;
  renderCharacterLevel();
  document.querySelector('#upgrade-status').textContent = '';
  document.querySelector('#shield-status').textContent = '';
  description.textContent = characters[character].description;
  avatarCanvas.setAttribute('aria-label', 'Avatar de ' + characters[character].name);
  renderAvatar(avatarContext, character, 160, 240, 0);
  detailTitle.focus();
}

function renderCharacterLevel() {
  const level = progression.getLevel(viewingCharacter);
  const stats = fighterStats(level);
  const shield = progression.getShield(viewingCharacter);
  const cost = progression.upgradeCost(viewingCharacter);
  const balance = progression.getBalance();
  detailTitle.textContent = characters[viewingCharacter].name + ' · Nivel ' + level;
  document.querySelector('#character-stats').textContent = '❤️ Vida ' + (stats.maxHealth + (shield.equipped ? 300 : 0)) +
    ' · 💥 Daño y ulti +' + Math.round((stats.damageMultiplier - 1) * 100) + ' %';
  const costLabel = document.querySelector('#upgrade-cost');
  costLabel.replaceChildren();
  if (cost) {
    costLabel.append('Coste · ⚡ ' + cost.powerPoints + ' puntos de fuerza · ', createCoinIcon(), ' ' + cost.coins + ' monedas');
  } else {
    costLabel.textContent = 'Nivel máximo alcanzado';
  }
  const button = document.querySelector('#upgrade-button');
  button.disabled = !cost || balance.powerPoints < cost.powerPoints || balance.coins < cost.coins;
  document.querySelector('#shield-info').textContent = '+300 de vida máxima · 500 monedas · Disponible desde nivel 8';
  const shieldButton = document.querySelector('#shield-button');
  shieldButton.textContent = shield.owned ? (shield.equipped ? 'Quitar escudo' : 'Equipar escudo') : 'Comprar escudo';
  shieldButton.disabled = level < 8 || (!shield.owned && balance.coins < 500);
}

document.querySelector('#shield-button').addEventListener('click', () => {
  const owned = progression.getShield(viewingCharacter).owned;
  const success = owned ? progression.toggleShield(viewingCharacter) : progression.buyShield(viewingCharacter);
  if (!success) return;
  renderBalance();
  renderCharacterLevel();
  document.querySelector('#shield-status').textContent = 'Escudo actualizado.';
});

document.querySelector('#upgrade-button').addEventListener('click', () => {
  if (!progression.upgrade(viewingCharacter)) return;
  renderBalance();
  renderCharacterLevel();
  document.querySelector('#upgrade-status').textContent = characters[viewingCharacter].name + ' ha subido de nivel.';
});

steveButton.addEventListener('click', () => openCharacter('steve'));
nullButton.addEventListener('click', () => openCharacter('null'));

detailBackButton.addEventListener('click', () => {
  steveScreen.hidden = true;
  charactersScreen.hidden = false;
  if (viewingCharacter === 'null') {
    nullButton.focus();
  } else {
    steveButton.focus();
  }
});

chooseButton.addEventListener('click', () => {
  selectedCharacter = viewingCharacter;
  const name = characters[selectedCharacter].name;
  try {
    localStorage.setItem('selectedCharacter', selectedCharacter);
    selectionStatus.textContent = name + ' está elegido.';
  } catch {
    selectionStatus.textContent = name + ' está elegido para esta sesión.';
  }
  steveScreen.hidden = true;
  homeScreen.hidden = false;
  updateHome(0);
  charactersButton.focus();
});

const profileButton = document.querySelector('#profile-button');
const profileDialog = document.querySelector('#profile-dialog');
const profileForm = document.querySelector('#profile-form');
const nicknameInput = document.querySelector('#profile-nickname');
const ageInput = document.querySelector('#profile-age');
const favoriteInput = document.querySelector('#profile-favorite');
const profileStatus = document.querySelector('#profile-status');
let profile = { nickname: '', age: '', favorite: '' };

try {
  const saved = JSON.parse(localStorage.getItem('playerProfile'));
  if (saved && typeof saved === 'object') {
    profile.nickname = typeof saved.nickname === 'string' ? saved.nickname.trim().slice(0, 16) : '';
    profile.age = Number.isInteger(saved.age) && saved.age >= 1 && saved.age <= 120 ? saved.age : '';
    profile.favorite = Object.hasOwn(characters, saved.favorite) ? saved.favorite : '';
  }
} catch {
  // El perfil se puede usar durante esta sesión si el almacenamiento falla.
}

for (const [id, name] of [['', 'Sin favorito'], ...Object.entries(characters).map(([id, character]) => [id, character.name])]) {
  const option = document.createElement('option');
  option.value = id;
  option.textContent = name;
  favoriteInput.append(option);
}

profileButton.addEventListener('click', () => {
  nicknameInput.value = profile.nickname;
  ageInput.value = profile.age;
  favoriteInput.value = profile.favorite;
  profileStatus.textContent = '';
  profileDialog.showModal();
});

document.querySelector('#profile-cancel').addEventListener('click', () => profileDialog.close());
profileForm.addEventListener('submit', event => {
  event.preventDefault();
  profile = {
    nickname: nicknameInput.value.trim(),
    age: ageInput.value === '' ? '' : ageInput.valueAsNumber,
    favorite: favoriteInput.value
  };
  try {
    localStorage.setItem('playerProfile', JSON.stringify(profile));
    profileDialog.close();
  } catch {
    profileStatus.textContent = 'Perfil guardado durante esta sesión.';
  }
});

const mapChoices = [
  { id: 'campo-cristal', mode: 'training', name: 'Campo de cristal', theme: 'crystal' },
  { id: 'estadio-neon', mode: 'training', name: 'Estadio neón', theme: 'orange' },
  { id: 'paso-de-cuarzo', mode: 'knockout', name: 'Paso de cuarzo', theme: 'crystal' },
  { id: 'estadio-neon-ball', mode: 'ball', name: 'Estadio neón', theme: 'orange' }
];

const mapModes = {
  training: { label: 'Entrenamiento', options: document.querySelector('#training-maps') },
  knockout: { label: 'Noqueo', options: document.querySelector('#knockout-maps') },
  ball: { label: 'Brawl Ball', options: document.querySelector('#ball-maps') }
};
const mapBar = document.querySelector('#map-bar');
const mapBarLabel = document.querySelector('#map-bar-label');
const mapStatus = document.querySelector('#map-status');
const mapDialog = document.querySelector('#map-dialog');
const closeMapDialog = document.querySelector('#close-map-dialog');
let selectedMap = null;

function selectMap(map) {
  selectedMap = map;
  mapBarLabel.textContent = mapModes[map.mode].label + ' · ' + map.name;
  mapBar.dataset.theme = map.theme;
  mapStatus.textContent = '';
}

try {
  const savedMap = localStorage.getItem('selectedMap');
  const matchingMap = mapChoices.find(map => map.id === savedMap);
  if (matchingMap) {
    selectMap(matchingMap);
  }
} catch {
  // La selección seguirá disponible durante esta sesión.
}

for (const map of mapChoices) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'menu-button map-option';
  button.textContent = map.name;
  button.addEventListener('click', () => {
    selectMap(map);
    try {
      localStorage.setItem('selectedMap', selectedMap.id);
    } catch {
      // El navegador puede impedir el acceso al almacenamiento local.
    }
    mapDialog.close();
  });
  mapModes[map.mode].options.append(button);
}

mapBar.addEventListener('click', () => mapDialog.showModal());
closeMapDialog.addEventListener('click', () => mapDialog.close());

const practiceScreen = document.querySelector('#practice-screen');
const playButton = document.querySelector('#play-button');
const practiceBack = document.querySelector('#practice-back');
const practiceCanvas = document.querySelector('#practice-canvas');
const resultsScreen = document.querySelector('#results-screen');
const resultsTitle = document.querySelector('#results-title');
const progression = createProgression(localStorage);
const trophyDialog = document.querySelector('#trophy-dialog');
const trophyRewardsList = document.querySelector('#trophy-rewards');

function createCoinIcon() {
  const icon = document.createElement('img');
  icon.src = 'assets/coin.svg';
  icon.alt = '';
  icon.className = 'coin-icon';
  return icon;
}

document.querySelector('#open-trophy-pass').addEventListener('click', () => trophyDialog.showModal());
document.querySelector('#close-trophy-dialog').addEventListener('click', () => trophyDialog.close());

function renderTrophyRewards(trophies) {
  document.querySelector('#trophy-dialog-progress').textContent = 'Tienes ' + trophies + ' copas';
  trophyRewardsList.replaceChildren();
  for (const reward of trophyRewards) {
    const item = document.createElement('li');
    const status = progression.rewardStatus(reward.trophies);
    const label = document.createElement('span');
    if (reward.currency === 'coins') {
      label.append(createCoinIcon(), ' ' + reward.amount + ' ' + reward.label);
    } else {
      label.append(reward.icon + ' ' + reward.amount + ' ' + reward.label);
    }
    if (reward.bonusCoins) label.append(' + ', createCoinIcon(), ' ' + reward.bonusCoins + ' monedas');
    if (reward.bonusPowerPoints) label.append(' + ⚡ ' + reward.bonusPowerPoints + ' puntos de fuerza');
    label.append(' · ' + reward.trophies + ' copas');
    item.append(label);
    item.dataset.unlocked = String(status !== 'locked');
    if (status === 'available') {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'menu-button claim-button';
      button.textContent = 'Reclamar';
      button.addEventListener('click', () => {
        if (!progression.claimReward(reward.trophies)) return;
        renderBalance();
        const message = document.querySelector('#trophy-claim-status');
        message.textContent = 'Has recibido ' + rewardDescription(reward) + '.';
        message.focus();
      });
      item.append(button);
    } else {
      const state = document.createElement('span');
      state.textContent = status === 'claimed' ? 'Reclamado ✓' : 'Bloqueado';
      item.append(state);
    }
    trophyRewardsList.append(item);
  }
}

function rewardDescription(reward) {
  return (reward.icon ? reward.icon + ' ' : '') + reward.amount + ' ' + reward.label +
    (reward.bonusCoins ? ' + ' + reward.bonusCoins + ' monedas' : '') +
    (reward.bonusPowerPoints ? ' + ⚡ ' + reward.bonusPowerPoints + ' puntos de fuerza' : '');
}

function renderBalance() {
  const balance = progression.getBalance();
  document.querySelector('#wallet-coins').textContent = balance.coins;
  document.querySelector('#wallet-power').textContent = balance.powerPoints;
  document.querySelector('#wallet-trophies').textContent = balance.trophies;
  const passProgress = Math.min(balance.trophies, 100);
  document.querySelector('#trophy-pass-progress').textContent = balance.trophies + ' / 100 copas';
  document.querySelector('.trophy-fill').style.width = passProgress + '%';
  document.querySelector('.trophy-track').setAttribute('aria-valuenow', passProgress);
  renderTrophyRewards(balance.trophies);
  steveButton.querySelector('span').textContent = 'Steve · Nivel ' + progression.getLevel('steve');
  nullButton.querySelector('span').textContent = 'Null · Nivel ' + progression.getLevel('null');
}

renderBalance();

const practiceArena = createPracticeArena(practiceCanvas, (target, character, x, y, timestamp, actor) => {
  target.save();
  target.fillStyle = '#101a3055';
  target.beginPath();
  target.ellipse(x + 4, y + 17, 21, 7, 0, 0, Math.PI * 2);
  target.fill();
  target.restore();
  drawFighter(target, character, x, y - 33, 0.36, reducedMotion.matches ? 0 : timestamp, actor);
}, result => {
  gameAudio.scene(result.victory ? 'victory' : 'defeat');
  speakFighter(selectedCharacter, result.victory ? 'victory' : 'defeat');
  const previousTrophies = progression.getBalance().trophies;
  const balance = progression.finishMatch(result.victory, result.star);
  const change = balance.trophies - previousTrophies;
  document.querySelector('#results-star').hidden = !result.star;
  document.querySelector('#results-trophies').textContent = '🏆 Copas ' + (change > 0 ? '+' : '') + change;
  renderBalance();
  practiceScreen.hidden = true;
  resultsScreen.hidden = false;
  resultsScreen.dataset.outcome = result.victory ? 'victory' : 'defeat';
  resultsTitle.textContent = result.victory ? 'Victoria' : 'Derrota';
  document.querySelector('#results-score').textContent = result.mode + ' · ' + result.score.join(' — ');
  for (const [id, value] of [
    ['stat-dealt', result.damageDealt],
    ['stat-received', result.damageReceived],
    ['stat-healing', result.healing],
    ['stat-deaths', result.deaths],
    ['stat-kills', result.kills]
  ]) {
    document.getElementById(id).textContent = String(Math.round(value));
  }
  resultsTitle.focus();
});

document.querySelector('#results-back').addEventListener('click', () => {
  gameAudio.scene('menu');
  resultsScreen.hidden = true;
  homeScreen.hidden = false;
  playButton.focus();
});

playButton.addEventListener('click', () => {
  gameAudio.scene(null);
  if (!selectedMap) {
    selectMap(mapChoices[0]);
    try {
      localStorage.setItem('selectedMap', selectedMap.id);
    } catch {
      // La selección seguirá disponible durante esta sesión.
    }
  }
  homeScreen.hidden = true;
  practiceScreen.hidden = false;
  document.querySelector('#practice-controls').textContent = selectedMap.mode === 'ball'
    ? 'WASD para moverte · Ratón para apuntar · Clic izquierdo para disparar o chutar · E para pasar · Q para la ulti o el chute potente'
    : 'W, A, S, D para moverte · Ratón para apuntar · Clic izquierdo para disparar · Q para la ulti';
  document.querySelector('#practice-title').textContent =
    selectedMap.mode === 'training' ? 'Arena de prueba' :
      mapModes[selectedMap.mode].label + ' · ' + selectedMap.name;
  practiceArena.start(selectedCharacter, selectedMap.theme, selectedMap.mode, profile.nickname,
    progression.getLevel(selectedCharacter), progression.getShield(selectedCharacter).equipped);
  speakFighter(selectedCharacter, 'start');
  document.querySelector('#practice-title').focus();
});

practiceBack.addEventListener('click', () => {
  gameAudio.scene('menu');
  practiceArena.stop();
  practiceScreen.hidden = true;
  homeScreen.hidden = false;
  playButton.focus();
});
