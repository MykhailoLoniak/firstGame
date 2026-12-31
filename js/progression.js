// El saldo se guarda separado del perfil y de las reglas de combate.
const trophyRewards = [
  { trophies: 20, amount: 100, currency: 'coins', label: 'monedas', bonusPowerPoints: 75 },
  { trophies: 50, amount: 100, currency: 'powerPoints', label: 'puntos de fuerza', icon: '⚡', bonusCoins: 150 },
  { trophies: 100, amount: 200, currency: 'coins', label: 'monedas' }
];

const levelCosts = [
  [10, 15], [20, 30], [30, 50], [50, 80], [80, 120],
  [120, 180], [160, 250], [220, 350], [300, 500], [400, 700]
];

function fighterStats(level) {
  return { maxHealth: 2500 + (level - 1) * 200, damageMultiplier: 1 + (level - 1) * 0.05 };
}

function createMatchStandings(player) {
  const entries = new Map();
  const id = fighter => fighter === player ? 'player' : fighter.team + ':' + fighter.nickname;
  function entry(fighter) {
    const key = id(fighter);
    if (!entries.has(key)) entries.set(key, { damage: 0, kills: 0, deaths: 0 });
    return entries.get(key);
  }
  return {
    hit(attacker, target, damage, health) {
      if (!attacker || damage <= 0 || health <= 0) return;
      const actual = Math.min(damage, health);
      const source = entry(attacker);
      source.damage += actual;
      if (actual === health) {
        source.kills++;
        entry(target).deaths++;
      }
    },
    playerIsStar(bots) {
      entry(player);
      for (const bot of bots) entry(bot);
      const score = item => item.kills * 1000 + item.damage - item.deaths * 500;
      const ranked = [...entries].sort(([a, x], [b, y]) => score(y) - score(x) || a.localeCompare(b));
      return ranked.length > 0 && ranked[0][0] === 'player';
    }
  };
}

function createProgression(storage) {
  const key = 'playerProgression';
  const balance = { coins: 0, powerPoints: 0, trophies: 0 };
  let bestTrophies = 0;
  let claimed = [];
  let reward20BonusGranted = false;
  let reward50Updated = false;
  const levels = { steve: 1, null: 1 };
  const shields = { steve: false, null: false };
  const shieldEquipped = { steve: false, null: false };

  function save() {
    try {
      storage.setItem(key, JSON.stringify({ ...balance, bestTrophies, claimed, reward20BonusGranted, reward50Updated, levels, shields, shieldEquipped }));
    } catch {
      // El saldo seguirá disponible durante esta sesión.
    }
  }

  try {
    const saved = JSON.parse(storage.getItem(key));
    for (const field of Object.keys(balance)) {
      if (Number.isSafeInteger(saved?.[field]) && saved[field] >= 0) {
        balance[field] = saved[field];
      }
    }
    bestTrophies = Math.max(balance.trophies,
      Number.isSafeInteger(saved?.bestTrophies) && saved.bestTrophies >= 0 ? saved.bestTrophies : 0);
    claimed = trophyRewards.filter(reward => Array.isArray(saved?.claimed) && saved.claimed.includes(reward.trophies))
      .map(reward => reward.trophies);
    reward20BonusGranted = saved?.reward20BonusGranted === true;
    reward50Updated = saved?.reward50Updated === true;
    for (const id of Object.keys(levels)) {
      const level = saved?.levels?.[id];
      if (Number.isInteger(level) && level >= 1 && level <= 11) levels[id] = level;
      shields[id] = saved?.shields?.[id] === true;
      shieldEquipped[id] = shields[id] && saved?.shieldEquipped?.[id] === true;
    }
    if (claimed.includes(20) && !reward20BonusGranted) {
      balance.powerPoints += 75;
      reward20BonusGranted = true;
      save();
    }
    if (claimed.includes(50) && !reward50Updated) {
      balance.coins += 150;
      balance.powerPoints += 60;
      reward50Updated = true;
      save();
    }
  } catch {
    // Si el almacenamiento falla, el saldo funciona durante esta sesión.
  }

  return {
    getBalance() {
      return { ...balance };
    },
    getLevel(id) {
      return Object.hasOwn(levels, id) ? levels[id] : 1;
    },
    getShield(id) {
      return { owned: shields[id] === true, equipped: shieldEquipped[id] === true };
    },
    buyShield(id) {
      if (!Object.hasOwn(levels, id) || levels[id] < 8 || shields[id] || balance.coins < 500) return false;
      balance.coins -= 500;
      shields[id] = true;
      shieldEquipped[id] = true;
      save();
      return true;
    },
    toggleShield(id) {
      if (!Object.hasOwn(levels, id) || !shields[id]) return false;
      shieldEquipped[id] = !shieldEquipped[id];
      save();
      return true;
    },
    upgradeCost(id) {
      const cost = Object.hasOwn(levels, id) && levelCosts[levels[id] - 1];
      return cost ? { powerPoints: cost[0], coins: cost[1] } : null;
    },
    upgrade(id) {
      if (!Object.hasOwn(levels, id)) return false;
      const cost = levelCosts[levels[id] - 1];
      if (!cost || balance.powerPoints < cost[0] || balance.coins < cost[1]) return false;
      balance.powerPoints -= cost[0];
      balance.coins -= cost[1];
      levels[id]++;
      save();
      return true;
    },
    rewardStatus(trophies) {
      if (claimed.includes(trophies)) return 'claimed';
      return bestTrophies >= trophies ? 'available' : 'locked';
    },
    claimReward(trophies) {
      const reward = trophyRewards.find(item => item.trophies === trophies);
      if (!reward || claimed.includes(trophies) || bestTrophies < trophies) return false;
      balance[reward.currency] += reward.amount;
      if (reward.bonusPowerPoints) {
        balance.powerPoints += reward.bonusPowerPoints;
        reward20BonusGranted = true;
      }
      if (reward.bonusCoins) {
        balance.coins += reward.bonusCoins;
        reward50Updated = true;
      }
      claimed.push(trophies);
      save();
      return true;
    },
    finishMatch(victory, star = false) {
      balance.trophies = Math.max(0, balance.trophies + (victory ? 8 : -3) + (star ? 4 : 0));
      bestTrophies = Math.max(bestTrophies, balance.trophies);
      save();
      return { ...balance };
    }
  };
}
