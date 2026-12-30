// Equipos, bots y rondas de Noqueo.
function createKnockout() {
  const obstacles = [
    { x: 255, y: 120, width: 65, height: 85 },
    { x: 640, y: 120, width: 65, height: 85 },
    { x: 255, y: 335, width: 65, height: 85 },
    { x: 640, y: 335, width: 65, height: 85 },
    { x: 450, y: 235, width: 60, height: 70 }
  ];
  const bots = [];
  const shots = [];
  const zones = [];
  const score = [0, 0];
  let phase = 'playing';
  let pause = 0;
  let round = 1;
  let message = '';

  function resetRound(player) {
    player.x = 95;
    player.y = 270;
    bots.length = 0;
    shots.length = 0;
    zones.length = 0;
    for (const [team, x] of [[0, 95], [1, 865]]) {
      const ys = team === 0 ? [190, 350] : [190, 270, 350];
      const nicknames = team === 0 ? ['Chispa', 'Eco'] : ['Rayo', 'Sombra', 'Vórtice'];
      for (const [index, y] of ys.entries()) {
        bots.push({
          x, y, team, health: 2500, radius: 15,
          character: y === 350 ? 'null' : 'steve',
          nickname: nicknames[index],
          timeSinceDamage: 0, charge: 0, path: [], pathTimer: 0,
          movementTimer: 0.7 + Math.random() * 1.2,
          fireTimer: 0.6 + Math.random(),
          strafeDirection: Math.random() < 0.5 ? -1 : 1
        });
      }
    }
    phase = 'playing';
    message = '';
  }

  function start(player) {
    score[0] = 0;
    score[1] = 0;
    round = 1;
    resetRound(player);
  }

  function clearLine(from, to, canMove) {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 10);
    for (let index = 1; index <= steps; index++) {
      const fraction = index / steps;
      if (!canMove(from.x + (to.x - from.x) * fraction, from.y + (to.y - from.y) * fraction)) return false;
    }
    return true;
  }

  function findPath(from, target, canMove) {
    if (clearLine(from, target, canMove)) return [target];
    const size = 24;
    const gridPoint = point => ({ x: Math.round(point.x / size), y: Math.round(point.y / size) });
    const start = gridPoint(from);
    const end = gridPoint(target);
    const key = point => point.x + ',' + point.y;
    const world = point => ({ x: point.x * size, y: point.y * size });
    const open = [{ ...start, cost: 0, parent: null }];
    const visited = new Map([[key(start), open[0]]]);
    while (open.length) {
      open.sort((a, b) => a.cost + Math.hypot(a.x - end.x, a.y - end.y) -
        b.cost - Math.hypot(b.x - end.x, b.y - end.y));
      const current = open.shift();
      if (key(current) === key(end) || clearLine(world(current), target, canMove)) {
        const path = [target];
        let node = current;
        while (node.parent) {
          path.unshift(world(node));
          node = node.parent;
        }
        return path;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const next = { x: current.x + dx, y: current.y + dy };
        if (!clearLine(world(current), world(next), canMove)) continue;
        const cost = current.cost + Math.hypot(dx, dy);
        const previous = visited.get(key(next));
        if (previous && previous.cost <= cost) continue;
        const node = { ...next, cost, parent: current };
        visited.set(key(next), node);
        open.push(node);
      }
    }
    return [];
  }

  function hurtBot(bot, damage, owner, onBotHit) {
    onBotHit(owner, bot, damage, bot.health);
    bot.health = Math.max(0, bot.health - damage);
    bot.timeSinceDamage = 0;
  }

  function fireBot(bot, target) {
    const travelTime = Math.min(0.5, Math.hypot(target.x - bot.x, target.y - bot.y) / 400);
    const dx = target.x + (bot.targetVelocityX || 0) * travelTime - bot.x;
    const dy = target.y + (bot.targetVelocityY || 0) * travelTime - bot.y;
    const distance = Math.hypot(dx, dy);
    if (!distance) return;
    bot.timeSinceDamage = 0;
    const angle = Math.atan2(dy, dx);
    const required = bot.character === 'null' ? 5 : 6;
    animateAttack(bot, dx, dy, bot.charge >= required && distance < 260);
    if (bot.charge >= required && distance < 260) {
      bot.charge = 0;
      if (bot.character === 'null') {
        const scale = Math.min(1, 260 / distance);
        zones.push({ x: bot.x + dx * scale, y: bot.y + dy * scale, team: bot.team, owner: bot, elapsed: 0, ticks: 0 });
      } else {
        for (let index = -2; index <= 2; index++) {
          const direction = angle + index * 0.16;
          shots.push({ x: bot.x, y: bot.y, originX: bot.x, originY: bot.y,
            dx: Math.cos(direction), dy: Math.sin(direction), team: bot.team,
            remaining: 350, travelled: 0, character: 'steve', ultimate: true, owner: bot });
        }
      }
      return;
    }
    shots.push({ x: bot.x, y: bot.y, originX: bot.x, originY: bot.y,
      dx: dx / distance, dy: dy / distance, team: bot.team, remaining: 350,
      travelled: 0, character: bot.character, owner: bot });
  }

  function update(delta, player, playerHealth, canMove, hitsObstacle, damagePlayer, onBotHit) {
    if (phase === 'finished') return false;
    if (phase === 'pause') {
      pause -= delta;
      if (pause <= 0) {
        if (score.some(wins => wins === 2)) {
          phase = 'finished';
          message = score[0] === 2 ? 'Victoria' : 'Derrota';
          return false;
        }
        round++;
        resetRound(player);
        return true;
      }
      return false;
    }

    for (const bot of bots) {
      if (bot.health <= 0) continue;
      const previousTime = bot.timeSinceDamage;
      bot.timeSinceDamage += delta;
      const healingTime = Math.max(0, bot.timeSinceDamage - 3) - Math.max(0, previousTime - 3);
      bot.health = Math.min(2500, bot.health + healingTime * 400);
      const enemies = bots.filter(other => other.team !== bot.team && other.health > 0);
      if (bot.team === 1 && playerHealth > 0) enemies.push(player);
      if (!enemies.length) continue;
      enemies.sort((a, b) => Math.hypot(a.x - bot.x, a.y - bot.y) - Math.hypot(b.x - bot.x, b.y - bot.y));
      const target = enemies[0];
      if (bot.previousTarget === target && delta > 0) {
        bot.targetVelocityX = (target.x - bot.targetX) / delta;
        bot.targetVelocityY = (target.y - bot.targetY) / delta;
      } else {
        bot.targetVelocityX = 0;
        bot.targetVelocityY = 0;
      }
      bot.previousTarget = target;
      bot.targetX = target.x;
      bot.targetY = target.y;
      const dx = target.x - bot.x;
      const dy = target.y - bot.y;
      const distance = Math.hypot(dx, dy);
      bot.movementTimer -= delta;
      if (bot.movementTimer <= 0) {
        bot.strafeDirection = Math.random() < 0.5 ? -1 : 1;
        bot.movementTimer = 0.8 + Math.random() * 1.4;
      }
      bot.pathTimer -= delta;
      if (bot.pathTimer <= 0) {
        bot.path = findPath(bot, target, canMove);
        bot.pathTimer = 0.8;
      }
      while (bot.path.length > 1 && Math.hypot(bot.path[0].x - bot.x, bot.path[0].y - bot.y) < 14) {
        bot.path.shift();
      }
      const waypoint = bot.path[0] || target;
      const waypointDistance = Math.hypot(waypoint.x - bot.x, waypoint.y - bot.y);
      const directionX = waypointDistance ? (waypoint.x - bot.x) / waypointDistance : 1;
      const directionY = waypointDistance ? (waypoint.y - bot.y) / waypointDistance : 0;
      const approach = distance > 230 ? 1 : distance < 140 ? -1 : 0;
      const navigating = bot.path.length > 1;
      const strafe = navigating ? 0 : bot.strafeDirection * 0.8;
      let moveX = directionX * (navigating ? 1 : approach) - directionY * strafe;
      let moveY = directionY * (navigating ? 1 : approach) + directionX * strafe;

      const neighbors = bots.filter(other => other !== bot && other.health > 0);
      if (playerHealth > 0) neighbors.push(player);
      let crowded = false;
      for (const neighbor of neighbors) {
        const awayX = bot.x - neighbor.x;
        const awayY = bot.y - neighbor.y;
        const separation = Math.hypot(awayX, awayY);
        if (neighbor.team === bot.team && separation < 38) crowded = true;
        if (separation >= 65) continue;
        const strength = (65 - separation) / 65 * 3;
        moveX += (separation ? awayX / separation : bot.strafeDirection) * strength;
        moveY += (separation ? awayY / separation : 1) * strength;
      }

      const movement = Math.atan2(moveY, moveX);
      const step = 125 * delta;
      const aiming = !crowded && bot.fireTimer <= 0.5 && distance < 330 && clearLine(bot, target, canMove);
      for (const offset of aiming ? [] : [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) {
        const nextX = bot.x + Math.cos(movement + offset) * step;
        const nextY = bot.y + Math.sin(movement + offset) * step;
        if (!canMove(nextX, nextY)) continue;
        const overlaps = neighbors.some(neighbor => {
          const current = Math.hypot(bot.x - neighbor.x, bot.y - neighbor.y);
          const next = Math.hypot(nextX - neighbor.x, nextY - neighbor.y);
          const minimum = neighbor.team === bot.team ? 38 : 32;
          return next < minimum && next < current;
        });
        if (overlaps) continue;
        bot.x = nextX;
        bot.y = nextY;
        break;
      }
      bot.fireTimer -= delta;
      if (bot.fireTimer <= 0 && distance > 0 && distance < 330 && clearLine(bot, target, canMove)) {
        fireBot(bot, target);
        bot.fireTimer = 0.9 + Math.random() * 0.6;
      }
    }

    for (let index = shots.length - 1; index >= 0; index--) {
      const shot = shots[index];
      const step = Math.min((shot.character === 'null' ? 400 : 480) * delta, shot.remaining);
      shot.travelled += step;
      const sway = shot.character === 'null'
        ? Math.sin(shot.travelled * Math.PI * 2 / 80) * 12 * Math.min(1, shot.travelled / 20) : 0;
      shot.x = shot.originX + shot.dx * shot.travelled - shot.dy * sway;
      shot.y = shot.originY + shot.dy * shot.travelled + shot.dx * sway;
      shot.remaining -= step;
      let hit = hitsObstacle(shot.x, shot.y, 6);
      if (!hit && shot.team === 1 && playerHealth > 0 && Math.hypot(shot.x - player.x, shot.y - player.y) < 21) {
        damagePlayer(shot.ultimate ? 160 : shot.character === 'null' ? 200 : 250, shot.owner);
        if (!shot.ultimate) shot.owner.charge = Math.min(shot.character === 'null' ? 5 : 6, shot.owner.charge + 1);
        hit = true;
      }
      if (!hit) {
        const target = bots.find(bot => bot.team !== shot.team && bot.health > 0 &&
          Math.hypot(shot.x - bot.x, shot.y - bot.y) < 21);
        if (target) {
          hurtBot(target, shot.ultimate ? 160 : shot.character === 'null' ? 200 : 250, shot.owner, onBotHit);
          if (!shot.ultimate) shot.owner.charge = Math.min(shot.character === 'null' ? 5 : 6, shot.owner.charge + 1);
          hit = true;
        }
      }
      if (hit || shot.remaining <= 0) shots.splice(index, 1);
    }

    for (let index = zones.length - 1; index >= 0; index--) {
      const zone = zones[index];
      zone.elapsed += delta;
      while (zone.ticks < 4 && zone.elapsed + 0.000001 >= (zone.ticks + 1) * 0.6) {
        zone.ticks++;
        if (zone.team === 1 && playerHealth > 0 && Math.hypot(player.x - zone.x, player.y - zone.y) <= 90) damagePlayer(120, zone.owner);
        for (const bot of bots) {
          if (bot.team !== zone.team && bot.health > 0 && Math.hypot(bot.x - zone.x, bot.y - zone.y) <= 90) {
            hurtBot(bot, 120, zone.owner, onBotHit);
          }
        }
      }
      if (zone.ticks === 4) zones.splice(index, 1);
    }

    const alliesAlive = playerHealth > 0 || bots.some(bot => bot.team === 0 && bot.health > 0);
    const rivalsAlive = bots.some(bot => bot.team === 1 && bot.health > 0);
    if (!alliesAlive || !rivalsAlive) {
      const winner = alliesAlive ? 0 : 1;
      score[winner]++;
      phase = 'pause';
      pause = 3;
      message = winner === 0 ? 'Ronda ganada' : 'Ronda perdida';
      shots.length = 0;
    }
    return false;
  }

  function draw(context, drawAvatar, timestamp, drawFighterName) {
    for (const bot of bots) {
      if (bot.health <= 0) continue;
      context.beginPath();
      context.strokeStyle = bot.team === 0 ? '#3db4ff' : '#ff4444';
      context.lineWidth = 4;
      context.arc(bot.x, bot.y + 8, 21, 0, Math.PI * 2);
      context.stroke();
      drawAvatar(context, bot.character, bot.x, bot.y, timestamp, bot);
      context.fillStyle = '#172033';
      context.fillRect(bot.x - 25, bot.y - 42, 50, 6);
      context.fillStyle = '#5de478';
      context.fillRect(bot.x - 25, bot.y - 42, 50 * bot.health / 2500, 6);
      context.font = 'bold 12px system-ui';
      context.textAlign = 'center';
      context.fillStyle = 'white';
      context.fillText(String(Math.ceil(bot.health)), bot.x, bot.y - 47);
      drawFighterName(bot.nickname, bot.x, bot.y - 62, bot.team === 0 ? '#3db4ff' : '#ff6565');
      context.fillStyle = bot.character === 'null' ? '#ff6565' : '#79e1ff';
      const required = bot.character === 'null' ? 5 : 6;
      context.fillRect(bot.x - 25, bot.y - 34, 50 * bot.charge / required, 3);
    }
    for (const shot of shots) {
      if (shot.character === 'null') {
        context.beginPath();
        context.strokeStyle = '#ff7777';
        context.lineWidth = 4;
        context.moveTo(shot.x - shot.dx * 12, shot.y - shot.dy * 12);
        context.lineTo(shot.x, shot.y);
        context.stroke();
      }
      context.beginPath();
      context.fillStyle = shot.character === 'null' || shot.team === 1 ? '#ff4545' : '#42bfff';
      context.arc(shot.x, shot.y, 6, 0, Math.PI * 2);
      context.fill();
    }
    for (const zone of zones) {
      context.beginPath();
      context.fillStyle = '#ff292936';
      context.strokeStyle = '#ff4545';
      context.arc(zone.x, zone.y, 70, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
    context.fillStyle = 'white';
    context.font = 'bold 18px system-ui';
    context.textAlign = 'center';
    context.fillText('Noqueo · Ronda ' + round + ' · ' + score[0] + ' — ' + score[1], 480, 25);
    if (message) context.fillText(message, 480, 55);
  }

  return {
    obstacles, bots, start, update, draw,
    isPlaying: () => phase === 'playing',
    isFinished: () => phase === 'finished',
    getResult: () => ({ victory: score[0] === 2, score: [...score] })
  };
}
