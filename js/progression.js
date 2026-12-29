// El saldo se guarda separado del perfil y de las reglas de combate.
function createProgression(storage) {
  const key = 'playerProgression';
  const balance = { coins: 0, powerPoints: 0, trophies: 0 };

  try {
    const saved = JSON.parse(storage.getItem(key));
    for (const field of Object.keys(balance)) {
      if (Number.isSafeInteger(saved?.[field]) && saved[field] >= 0) {
        balance[field] = saved[field];
      }
    }
  } catch {
    // Si el almacenamiento falla, el saldo funciona durante esta sesión.
  }

  return {
    getBalance() {
      return { ...balance };
    },
    finishMatch(victory) {
      balance.trophies = Math.max(0, balance.trophies + (victory ? 8 : -3));
      try {
        storage.setItem(key, JSON.stringify(balance));
      } catch {
        // El saldo seguirá disponible hasta cerrar la página.
      }
      return { ...balance };
    }
  };
}
