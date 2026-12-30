function createBallBots(width, height, goalLine) {
  const bots = [];
  const previousChaser = [-1, -1];
  let kickoff = true;

  function reset() {
    bots.length = 0;
    kickoff = true;
    for (const team of [0, 1]) {
      const positions = team === 0 ? [[0.24, -120], [0.24, 120]] : [[0.76, 0], [0.76, -120], [0.76, 120]];
      const available = positions.map((_, slot) => slot).filter(slot => slot !== previousChaser[team]);
      const chaser = available[Math.floor(Math.random() * available.length)];
      previousChaser[team] = chaser;
      const coverSlots = positions.map((_, slot) => slot).filter(slot => slot !== chaser);
      const cover = positions.length === 3 ? coverSlots[Math.floor(Math.random() * coverSlots.length)] : -1;
      const wingSide = Math.random() < 0.5 ? -1 : 1;
      const nicknames = team === 0 ? ['Chispa', 'Eco'] : ['Rayo', 'Sombra', 'Vórtice'];
      for (const [slot, [position, offset]] of positions.entries()) {
        bots.push({
          x: width * position, y: height / 2 + offset,
          team, radius: 15, character: offset > 0 ? 'null' : 'steve',
          nickname: nicknames[slot],
          lane: offset, spawnX: width * position, spawnY: height / 2 + offset,
          role: slot === chaser ? 'chase' : slot === cover ? 'cover' : 'wing',
          wingSide, approachY: height / 2 + wingSide * (52 + Math.random() * 38),
          approachDone: Math.random() < 0.35,
          patrolPhase: Math.random() * Math.PI * 2,
          detour: 0,
          escapeTime: 0,
          escapeSide: wingSide,
          health: 2500, ammo: 3, reload: 0, timeSinceDamage: 0, fireTimer: 0.6
        });
      }
    }
  }

  function chooseShot(bot, goalX, centerY, defenders, blocked) {
    let bestY = null;
    let bestClearance = 0;
    for (const offset of [0, -23, 23, -46, 46]) {
      const aimY = centerY + offset;
      const dx = goalX - bot.x;
      const dy = aimY - bot.y;
      const length = Math.hypot(dx, dy);
      if (length > 260 || length === 0) continue;

      const samples = Math.ceil(length / 6);
      let clear = true;
      for (let index = 1; index < samples; index++) {
        const fraction = index / samples;
        if (blocked(bot.x + dx * fraction, bot.y + dy * fraction, 13)) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;

      let clearance = 120;
      for (const defender of defenders) {
        const projection = ((defender.x - bot.x) * dx + (defender.y - bot.y) * dy) / (length * length);
        const fraction = Math.max(0, Math.min(1, projection));
        const distance = Math.hypot(defender.x - bot.x - dx * fraction, defender.y - bot.y - dy * fraction);
        clearance = Math.min(clearance, distance - defender.radius - 13);
      }
      const quality = clearance - Math.abs(offset) * 0.12;
      if (quality > bestClearance) {
        bestClearance = quality;
        bestY = aimY;
      }
    }
    return bestY;
  }

  function canPassToPlayer(bot, player, defenders, blocked) {
    const dx = player.x - bot.x;
    const dy = player.y - bot.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 55 || distance > 260) return false;
    const samples = Math.ceil(distance / 8);
    for (let index = 1; index <= samples; index++) {
      const fraction = index / samples;
      const x = bot.x + dx * fraction;
      const y = bot.y + dy * fraction;
      if (blocked(x, y, 13) || defenders.some(rival => Math.hypot(x - rival.x, y - rival.y) < 38)) {
        return false;
      }
    }
    return true;
  }

  function update(delta, ball, player, canMove, shoot, blocked, fire, pass) {
    const centerY = height / 2;
    if (ball.holder) kickoff = false;
    for (const bot of bots) {
      if (bot.health <= 0) {
        bot.respawn -= delta;
        if (bot.respawn <= 0) {
          Object.assign(bot, { x: bot.spawnX, y: bot.spawnY, health: 2500,
            ammo: 3, reload: 0, timeSinceDamage: 0, fireTimer: 0.6 });
        }
        continue;
      }
      const previousTime = bot.timeSinceDamage;
      bot.timeSinceDamage += delta;
      const healingTime = Math.max(0, bot.timeSinceDamage - 3) - Math.max(0, previousTime - 3);
      bot.health = Math.min(2500, bot.health + healingTime * 400);
      if (bot.ammo < 3) {
        bot.reload += delta;
        if (bot.reload >= 1.5) {
          bot.ammo++;
          bot.reload -= 1.5;
          if (bot.ammo === 3) bot.reload = 0;
        }
      }
      bot.fireTimer -= delta;
    }
    const living = bots.filter(bot => bot.health > 0);
    const closest = [0, 1].map(team => {
      const candidates = living.filter(bot => bot.team === team);
      if (!candidates.length) return null;
      const assigned = kickoff && candidates.find(bot => bot.role === 'chase');
      if (assigned) return assigned;
      return candidates.reduce((nearest, bot) =>
        Math.hypot(bot.x - ball.x, bot.y - ball.y) < Math.hypot(nearest.x - ball.x, nearest.y - ball.y) ? bot : nearest);
    });

    for (const bot of living) {
      bot.patrolPhase += delta * 1.7;
      const goalX = bot.team === 0 ? width - goalLine : goalLine;
      const attackDirection = bot.team === 0 ? 1 : -1;
      const carrying = ball.holder === bot;
      const defenders = living.filter(other => other.team !== bot.team);
      if (bot.team === 1 && player) defenders.push(player);
      const nearGoal = Math.abs(bot.x - goalX) < 230;
      if (carrying && nearGoal) {
        const aimY = chooseShot(bot, goalX, centerY, defenders, blocked);
        if (aimY !== null) {
          shoot(goalX, aimY);
          continue;
        }
      }
      if (carrying && bot.team === 0 && player && canPassToPlayer(bot, player, defenders, blocked)) {
        if (pass(player)) continue;
      }

      if (!carrying && bot.ammo > 0 && bot.fireTimer <= 0) {
        const targets = defenders.map(target => ({ target, distance: Math.hypot(target.x - bot.x, target.y - bot.y) }));
        targets.sort((a, b) => a.distance - b.distance);
        for (const { target, distance } of targets) {
          if (distance <= 0 || distance > 310) continue;
          const samples = Math.ceil(distance / 8);
          let clear = true;
          for (let index = 1; index < samples; index++) {
            const fraction = index / samples;
            if (blocked(bot.x + (target.x - bot.x) * fraction, bot.y + (target.y - bot.y) * fraction, 7)) {
              clear = false;
              break;
            }
          }
          if (!clear) continue;
          fire(bot, target);
          bot.ammo--;
          bot.fireTimer = 0.85;
          bot.timeSinceDamage = 0;
          break;
        }
      }
      const chase = !ball.holder && closest[bot.team] === bot;
      const flankDirection = bot.lane > 0 ? 1 : -1;
      const approachX = width / 2 - attackDirection * 75;
      if (chase && kickoff && Math.hypot(bot.x - approachX, bot.y - bot.approachY) < 16) {
        bot.approachDone = true;
      }
      const useApproach = chase && kickoff && !bot.approachDone;
      const opposingPossession = ball.holder && ball.holder !== bot &&
        (ball.holder === player ? bot.team === 1 : ball.holder.team !== bot.team);
      const patrol = Math.sin(bot.patrolPhase);
      let supportX = ball.x + attackDirection * (bot.role === 'cover' ? -145 : 115);
      let supportY = bot.role === 'cover' ? centerY + patrol * 75 : centerY + bot.wingSide * 145 + patrol * 35;
      if (opposingPossession) {
        if (bot.role === 'chase') {
          supportX = ball.x - attackDirection * 78;
          supportY = ball.y + patrol * 62;
        } else {
          const ownGoalX = bot.team === 0 ? goalLine : width - goalLine;
          supportX = (ball.x + ownGoalX) / 2 + patrol * 30;
          supportY = centerY + (bot.role === 'cover' ? 0 : bot.wingSide * 92) + patrol * 40;
        }
      } else {
        supportX += patrol * 55;
      }
      // Solo buscamos posiciones de apoyo dentro de la cancha.
      supportX = Math.max(goalLine + 55, Math.min(width - goalLine - 55, supportX));
      supportY = Math.max(75, Math.min(height - 75, supportY));
      let targetX = carrying ? goalX - attackDirection * 70 : useApproach ? approachX : chase ? ball.x : supportX;
      const carryingY = nearGoal ? centerY + flankDirection * 105 : centerY;
      let targetY = carrying ? carryingY : useApproach ? bot.approachY : chase ? ball.y : supportY;
      if (bot.escapeTime > 0) {
        bot.escapeTime -= delta;
        targetX = width / 2;
        targetY = Math.max(75, Math.min(height - 75, bot.y + bot.escapeSide * 95));
      }
      const dx = targetX - bot.x;
      const dy = targetY - bot.y;
      const distance = Math.hypot(dx, dy);
      const neighbors = living.filter(other => other !== bot);
      if (player) neighbors.push(player);
      let moveX = dx / Math.max(distance, 5);
      let moveY = dy / Math.max(distance, 5);
      for (const neighbor of neighbors) {
        const awayX = bot.x - neighbor.x;
        const awayY = bot.y - neighbor.y;
        const gap = Math.hypot(awayX, awayY);
        const spacing = neighbor.team === bot.team ? 60 : 38;
        if (gap >= spacing) continue;
        const strength = 3 * (1 - gap / spacing);
        moveX += (gap ? awayX / gap : bot.wingSide) * strength;
        moveY += (gap ? awayY / gap : 1) * strength;
      }
      const movement = Math.hypot(moveX, moveY);
      if (movement < 0.05) continue;
      const angle = Math.atan2(moveY, moveX);
      const step = Math.min((carrying ? 150 : 165) * delta, Math.max(distance, 8) * movement);
      const turn = bot.detour || bot.wingSide;
      let moved = false;
      for (const offset of [0, turn * 0.75, -turn * 0.75, turn * 1.5, -turn * 1.5, turn * 2.2, -turn * 2.2, Math.PI]) {
        const heading = angle + offset;
        const x = bot.x + Math.cos(heading) * step;
        const y = bot.y + Math.sin(heading) * step;
        if (!canMove(x, y)) continue;
        if (neighbors.some(other => {
          const next = Math.hypot(x - other.x, y - other.y);
          const minimum = other.team === bot.team ? 38 : 30;
          return next < minimum && next < Math.hypot(bot.x - other.x, bot.y - other.y);
        })) continue;
        bot.x = x;
        bot.y = y;
        bot.detour = Math.sign(offset);
        moved = true;
        break;
      }
      if (!moved && bot.escapeTime <= 0) {
        bot.escapeSide *= -1;
        bot.escapeTime = 0.65;
      }
    }
  }

  return { bots, reset, update };
}
