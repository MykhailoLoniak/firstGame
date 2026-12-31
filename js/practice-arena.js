// La arena de prueba se encarga del movimiento y de la puntería.
function createPracticeArena(canvas, drawPlayer, onFinished) {
  const context = canvas.getContext('2d');
  const keys = new Set();
  const player = { x: 480, y: 270, radius: 15 };
  const knockout = createKnockout();
  let matchMode = false;
  let ballMode = false;
  let kickoffCountdown = 0;
  let playerNickname = 'Tú';
  const ball = { x: 0, y: 0, vx: 0, vy: 0, holder: null, pickupDelay: 0, passer: null };
  const ballScore = [0, 0];
  const ballRadius = 13;
  const goalHalfHeight = 66;
  const goalLine = 44;
  const ballTeams = createBallBots(canvas.width, canvas.height, goalLine);
  const ballBounce = 0.4;
  const ballObstacles = [
    { x: 345, y: 145, width: 70, height: 48 },
    { x: 545, y: 347, width: 70, height: 48 }
  ];
  const pointer = { x: 600, y: 270 };
  const projectiles = [];
  const enemyProjectiles = [];
  const steveAttack = { speed: 480, range: 350, radius: 7, cooldown: 250 };
  const nullAttack = { speed: 400, range: 380, radius: 6, cooldown: 250 };
  const zones = [];
  let ultimateCharge = 0;
  let maxPlayerHealth = 2500;
  let damageMultiplier = 1;
  const maxRobotHealth = 1000;
  const reloadSeconds = 1.5;
  const healingDelay = 3;
  const healingPerSecond = 400;
  const robots = [
    { x: 700, y: 270, shooter: true },
    { x: 320, y: 350, shooter: false },
    { x: 600, y: 160, shooter: false }
  ];
  let health = maxPlayerHealth;
  let timeSinceDamage = 0;
  let ammo = 3;
  let reloadProgress = 0;
  let active = false;
  let frame = 0;
  let lastTime = 0;
  let theme = 'crystal';
  let character = 'steve';
  let lastShot = -Infinity;
  let stats;
  let standings;
  let playerRespawn = 0;
  const impacts = [];

  function addImpact(x, y, damage, color) {
    gameAudio.effect('hit');
    impacts.push({ x, y, damage, color, start: performance.now() });
    if (impacts.length > 40) impacts.shift();
  }

  function drawImpacts(timestamp) {
    for (let index = impacts.length - 1; index >= 0; index--) {
      const hit = impacts[index];
      const age = Math.max(0, (timestamp - hit.start) / 650);
      if (age >= 1) {
        impacts.splice(index, 1);
        continue;
      }
      context.save();
      context.globalAlpha = 1 - age;
      context.fillStyle = hit.color;
      for (let spark = 0; spark < 7; spark++) {
        const angle = spark * Math.PI * 2 / 7;
        const radius = 8 + age * 26;
        context.beginPath();
        context.arc(hit.x + Math.cos(angle) * radius, hit.y + Math.sin(angle) * radius, 3 * (1 - age), 0, Math.PI * 2);
        context.fill();
      }
      context.font = 'bold 15px system-ui';
      context.textAlign = 'center';
      context.strokeStyle = '#172033';
      context.lineWidth = 3;
      const label = String(Math.round(hit.damage));
      context.strokeText(label, hit.x, hit.y - 20 - age * 22);
      context.fillStyle = '#fff0ad';
      context.fillText(label, hit.x, hit.y - 20 - age * 22);
      context.restore();
    }
  }

  function dropBall(holder) {
    if (ball.holder !== holder) return;
    Object.assign(ball, { holder: null, x: holder.x, y: holder.y, vx: 0, vy: 0, pickupDelay: 0.18, passer: null });
  }

  function damagePlayer(damage, attacker) {
    const actual = Math.min(health, damage);
    if (actual > 0) addImpact(player.x, player.y, actual, '#ff6868');
    standings.hit(attacker, player, actual, health);
    stats.damageReceived += actual;
    health -= actual;
    timeSinceDamage = 0;
    if (actual > 0) speakFighterHurt(character, health === 0);
    if (health === 0 && actual > 0) {
      stats.deaths++;
      if (ballMode) {
        dropBall(player);
        playerRespawn = 3;
      }
    }
  }

  function damageTarget(target, damage) {
    const actual = Math.min(target.health, damage);
    if (actual > 0) addImpact(target.x, target.y, actual, '#ffd568');
    standings.hit(player, target, actual, target.health);
    target.health -= actual;
    target.timeSinceDamage = 0;
    if (matchMode || ballMode) {
      stats.damageDealt += actual;
      if (target.health === 0) {
        stats.kills++;
        speakFighter(character, 'kill');
      }
    }
  }

  function resetRobots() {
    for (const robot of robots) {
      robot.health = maxRobotHealth;
      robot.respawn = 0;
      robot.fireTimer = 2;
    }
  }

  function hitsObstacle(x, y, radius) {
    return obstacles.some(obstacle => {
      const nearestX = Math.max(obstacle.x, Math.min(x, obstacle.x + obstacle.width));
      const nearestY = Math.max(obstacle.y, Math.min(y, obstacle.y + obstacle.height));
      return Math.hypot(x - nearestX, y - nearestY) <= radius;
    });
  }

  const practiceObstacles = [
    { x: 220, y: 140, width: 90, height: 45 },
    { x: 650, y: 355, width: 90, height: 45 },
    { x: 420, y: 100, width: 120, height: 30 }
  ];
  let obstacles = practiceObstacles;

  function targets() {
    if (ballMode) return ballTeams.bots.filter(bot => bot.team === 1);
    return matchMode ? knockout.bots.filter(bot => bot.team === 1) : robots;
  }

  function resetBall() {
    Object.assign(ball, { x: canvas.width / 2, y: canvas.height / 2, vx: 0, vy: 0, holder: null, pickupDelay: 0, passer: null });
    player.x = canvas.width / 4;
    player.y = canvas.height / 2;
    ballTeams.reset();
  }

  function shootBall(targetX, targetY, speed = 510) {
    ball.x = ball.holder.x;
    ball.y = ball.holder.y;
    const dx = targetX - ball.x;
    const dy = targetY - ball.y;
    const distance = Math.hypot(dx, dy);
    if (!distance) return false;
    ball.holder = null;
    ball.passer = null;
    ball.pickupDelay = 0.18;
    ball.vx = dx / distance * speed;
    ball.vy = dy / distance * speed;
    return true;
  }

  function passBall(receiver) {
    const sender = ball.holder;
    shootBall(receiver.x, receiver.y);
    if (ball.holder === sender) return false;
    ball.passer = sender;
    return true;
  }

  function passToAimedAlly() {
    const aim = Math.atan2(pointer.y - player.y, pointer.x - player.x);
    let receiver = null;
    let closestAngle = Math.PI / 6;
    for (const bot of ballTeams.bots) {
      if (bot.team !== 0 || bot.health <= 0) continue;
      const dx = bot.x - player.x;
      const dy = bot.y - player.y;
      if (Math.hypot(dx, dy) > 280) continue;
      const offset = Math.atan2(dy, dx) - aim;
      const angle = Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset)));
      if (angle >= closestAngle) continue;
      closestAngle = angle;
      receiver = bot;
    }
    if (receiver) passBall(receiver);
  }

  function checkGoal(previousX, previousY) {
    const rightLine = canvas.width - goalLine;
    for (const [line, crossed, team] of [
      [rightLine, previousX < rightLine && ball.x >= rightLine, 0],
      [goalLine, previousX > goalLine && ball.x <= goalLine, 1]
    ]) {
      if (!crossed) continue;
      const goalY = previousY + (ball.y - previousY) * (line - previousX) / (ball.x - previousX);
      if (Math.abs(goalY - canvas.height / 2) <= goalHalfHeight - ballRadius) {
        ballScore[team]++;
        resetBall();
        health = maxPlayerHealth;
        timeSinceDamage = 0;
        playerRespawn = 0;
        ammo = 3;
        reloadProgress = 0;
        projectiles.length = 0;
        enemyProjectiles.length = 0;
        zones.length = 0;
        return true;
      }
    }
    return false;
  }

  function advanceBall(delta) {
    const steps = Math.max(1, Math.ceil(Math.hypot(ball.vx, ball.vy) * delta / 4));
    for (let step = 0; step < steps; step++) {
      const { x, y } = ball;
      const nextX = x + ball.vx * delta / steps;
      const nextY = y + ball.vy * delta / steps;
      if (hitsObstacle(nextX, y, ballRadius)) ball.vx *= -ballBounce;
      else ball.x = nextX;
      if (hitsObstacle(ball.x, nextY, ballRadius)) ball.vy *= -ballBounce;
      else ball.y = nextY;
      if (checkGoal(x, y)) return true;

      const top = 32 + ballRadius;
      const bottom = canvas.height - top;
      if (ball.y < top || ball.y > bottom) {
        ball.y = Math.max(top, Math.min(bottom, ball.y));
        ball.vy *= -ballBounce;
      }
      if (Math.abs(ball.y - canvas.height / 2) > goalHalfHeight - ballRadius) {
        const left = goalLine + ballRadius;
        const right = canvas.width - left;
        if (ball.x < left || ball.x > right) {
          ball.x = Math.max(left, Math.min(right, ball.x));
          ball.vx *= -ballBounce;
        }
      }
    }
    return false;
  }

  function updateBall(delta) {
    if (ballScore.includes(2)) return;
    if (ball.holder) {
      const { x, y } = ball;
      ball.x = ball.holder.x;
      ball.y = ball.holder.y;
      checkGoal(x, y);
      return;
    }

    ball.pickupDelay = Math.max(0, ball.pickupDelay - delta);
    if (advanceBall(delta)) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    const slowdown = speed ? Math.max(0, 1 - 420 * delta / speed) : 0;
    ball.vx *= slowdown;
    ball.vy *= slowdown;
    if (ball.passer || ball.pickupDelay === 0) {
      let closestDistance = Infinity;
      const candidates = ballTeams.bots.filter(bot => bot.health > 0);
      if (health > 0) candidates.unshift(player);
      for (const candidate of candidates) {
        if (candidate === ball.passer && ball.pickupDelay > 0) continue;
        const distance = Math.hypot(ball.x - candidate.x, ball.y - candidate.y);
        if (distance > candidate.radius + ballRadius || distance >= closestDistance) continue;
        ball.holder = candidate;
        closestDistance = distance;
      }
      if (ball.holder) {
        ball.vx = 0;
        ball.vy = 0;
        ball.passer = null;
      }
    }
  }

  function drawRaisedBlock(block, warm) {
    const { x, y, width: w, height: h } = block;
    const depth = 9;
    context.save();
    context.fillStyle = '#101a3055';
    context.fillRect(x + 5, y + 6, w + 3, h);
    context.fillStyle = warm ? '#713a19' : '#16374f';
    context.fillRect(x, y, w, h);
    context.fillStyle = warm ? '#a65722' : '#245a7c';
    context.fillRect(x, y + h - depth, w, depth);
    const top = context.createLinearGradient(x, y, x + w * 0.3, y + h);
    top.addColorStop(0, warm ? '#ffd178' : '#a6eaff');
    top.addColorStop(1, warm ? '#e89435' : '#50add8');
    context.fillStyle = top;
    context.fillRect(x + 2, y + 2, w - 4, h - depth - 2);
    context.fillStyle = '#ffffff55';
    context.fillRect(x + 3, y + 3, w - 6, 2);
    context.fillStyle = '#101a3033';
    for (let offset = 15; offset < w - 4; offset += 18) {
      context.fillRect(x + offset, y + h - depth + 2, 2, depth - 3);
    }
    context.restore();
  }

  function drawFieldLight(width, height) {
    context.save();
    const light = context.createRadialGradient(width * 0.32, height * 0.2, 15, width * 0.45, height * 0.4, width * 0.75);
    light.addColorStop(0, '#fff3c526');
    light.addColorStop(1, '#101a3038');
    context.fillStyle = light;
    context.fillRect(0, 0, width, height);
    context.restore();
  }

  function drawBallField() {
    const { width, height } = canvas;
    const centerX = width / 2;
    const centerY = height / 2;
    context.fillStyle = '#9b4925';
    context.fillRect(0, 0, width, height);
    for (let x = 0; x < width; x += 160) {
      context.fillStyle = '#b65b30';
      context.fillRect(x, 0, 80, height);
    }
    drawFieldLight(width, height);

    context.strokeStyle = '#ffe3b5';
    context.lineWidth = 3;
    context.strokeRect(44, 32, width - 88, height - 64);
    context.beginPath();
    context.moveTo(centerX, 32);
    context.lineTo(centerX, height - 32);
    context.stroke();
    for (const obstacle of ballObstacles) {
      drawRaisedBlock(obstacle, true);
    }
    context.beginPath();
    context.arc(centerX, centerY, 62, 0, Math.PI * 2);
    context.stroke();
    for (const [x, color] of [[12, '#64ccff'], [width - goalLine, '#ff8177']]) {
      context.fillStyle = '#352132';
      context.fillRect(x, centerY - 66, 32, 132);
      context.strokeStyle = color;
      context.strokeRect(x, centerY - 66, 32, 132);
      for (let y = centerY - 54; y < centerY + 66; y += 12) {
        context.fillStyle = color;
        context.fillRect(x + 2, y, 28, 1);
      }
    }

    context.beginPath();
    context.fillStyle = '#fff9e9';
    context.strokeStyle = '#28243a';
    const ballY = ball.holder ? ball.y + 16 : ball.y;
    context.arc(ball.x, ballY, ballRadius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.beginPath();
    context.fillStyle = '#28243a';
    context.arc(ball.x, ballY, 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff9e9';
    context.font = 'bold 18px system-ui';
    context.textAlign = 'center';
    const outcome = ballScore[0] === 2 ? ' · Victoria' : ballScore[1] === 2 ? ' · Derrota' : '';
    context.fillText(ballScore.join(' — ') + outcome, centerX, 24);
  }

  function drawTeamPreview(timestamp) {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    context.fillStyle = '#141d34';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#253d62';
    context.fillRect(36, 82, centerX - 56, canvas.height - 164);
    context.fillStyle = '#582e44';
    context.fillRect(centerX + 20, 82, centerX - 56, canvas.height - 164);

    context.textAlign = 'center';
    context.font = 'bold 28px system-ui';
    context.fillStyle = '#fff';
    context.fillText(matchMode ? 'Noqueo' : 'Brawl Ball', centerX, 50);
    context.fillStyle = '#79d5ff';
    context.fillText('Tu equipo', centerX / 2, 132);
    context.fillStyle = '#ff9d9d';
    context.fillText('Rivales', centerX * 1.5, 132);

    for (const team of [0, 1]) {
      const bots = matchMode ? knockout.bots : ballTeams.bots;
      const roster = bots.filter(bot => bot.team === team);
      if (team === 0) roster.unshift({ character, nickname: playerNickname, controlled: true });
      for (const [index, fighter] of roster.entries()) {
        const x = centerX * team + centerX / 2 + (index - 1) * 112;
        const y = centerY + 6;
        drawPlayer(context, fighter.character, x, y, timestamp);
        const name = fighter.character === 'null' ? 'Null' : 'Steve';
        context.fillStyle = fighter.controlled ? '#55ef72' : '#fff';
        context.font = 'bold 20px system-ui';
        context.textAlign = 'center';
        context.fillText(fighter.nickname, x, y + 52, 106);
        context.fillStyle = '#d7e0f0';
        context.font = '16px system-ui';
        context.fillText(name, x, y + 76);
      }
    }

    context.fillStyle = '#fff';
    context.font = 'bold 36px system-ui';
    context.fillText('Empieza en ' + Math.ceil(kickoffCountdown), centerX, canvas.height - 34);
  }

  function canMove(x, y) {
    const radius = player.radius;
    if (ballMode && (x < goalLine + radius || x > canvas.width - goalLine - radius)) {
      return false;
    }
    if (x < radius || y < radius || x > canvas.width - radius || y > canvas.height - radius) {
      return false;
    }
    return !obstacles.some(obstacle => {
      const nearestX = Math.max(obstacle.x, Math.min(x, obstacle.x + obstacle.width));
      const nearestY = Math.max(obstacle.y, Math.min(y, obstacle.y + obstacle.height));
      return Math.hypot(x - nearestX, y - nearestY) < radius - 0.000001;
    });
  }

  function moveAxis(axis, distance) {
    if (!distance) return;
    const start = player[axis];
    const destination = start + distance;
    const canReach = value => axis === 'x'
      ? canMove(value, player.y)
      : canMove(player.x, value);

    if (canReach(destination)) {
      player[axis] = destination;
      return;
    }

    // Nos acercamos al borde del obstáculo sin atravesarlo.
    let allowed = 0;
    let blocked = 1;
    for (let step = 0; step < 12; step++) {
      const fraction = (allowed + blocked) / 2;
      if (canReach(start + distance * fraction)) {
        allowed = fraction;
      } else {
        blocked = fraction;
      }
    }
    player[axis] = start + distance * allowed;
  }

  function movePlayer(delta) {
    let dx = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    let dy = Number(keys.has('KeyS')) - Number(keys.has('KeyW'));
    const length = Math.hypot(dx, dy);
    if (!length) return;
    dx = dx / length * 220 * delta;
    dy = dy / length * 220 * delta;
    moveAxis('x', dx);
    moveAxis('y', dy);
  }

  function drawMap() {
    const orange = theme === 'orange';
    context.fillStyle = orange ? '#ad642a' : '#24547a';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = orange ? '#c57b3b' : '#32698e';
    context.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 40) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, canvas.height);
      context.stroke();
    }
    for (let y = 0; y < canvas.height; y += 40) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(canvas.width, y);
      context.stroke();
    }
    drawFieldLight(canvas.width, canvas.height);
    for (const obstacle of obstacles) drawRaisedBlock(obstacle, orange);
  }

  function drawAim() {
    const angle = Math.atan2(pointer.y - player.y, pointer.x - player.x);
    context.strokeStyle = '#ffffffaa';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(player.x, player.y);
    context.lineTo(player.x + Math.cos(angle) * 55, player.y + Math.sin(angle) * 55);
    context.stroke();
    context.beginPath();
    context.arc(pointer.x, pointer.y, 8, 0, Math.PI * 2);
    context.stroke();
  }

  function fireAttack() {
    const now = performance.now();
    const attack = character === 'null' ? nullAttack : steveAttack;
    if (ammo === 0 || now - lastShot < attack.cooldown) return;
    const dx = pointer.x - player.x;
    const dy = pointer.y - player.y;
    const length = Math.hypot(dx, dy);
    if (!length) return;
    projectiles.push({
      x: player.x, y: player.y,
      originX: player.x, originY: player.y,
      dx: dx / length, dy: dy / length,
      remaining: attack.range, travelled: 0,
      attack, character
    });
    ammo--;
    lastShot = now;
    gameAudio.effect('shot');
    animateAttack(player, dx, dy);
    timeSinceDamage = 0;
  }

  function useUltimate() {
    if (health <= 0 || (matchMode && !knockout.isPlaying())) return;
    const required = character === 'null' ? 5 : 6;
    if (ultimateCharge < required) return;
    const dx = pointer.x - player.x;
    const dy = pointer.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (ballMode && ball.holder === player) {
      if (!shootBall(pointer.x, pointer.y, 710)) return;
    } else if (character === 'null') {
      const scale = distance > 260 ? 260 / distance : 1;
      zones.push({ x: player.x + dx * scale, y: player.y + dy * scale, elapsed: 0, ticks: 0 });
    } else {
      const angle = distance ? Math.atan2(dy, dx) : 0;
      for (let index = -2; index <= 2; index++) {
        const direction = angle + index * 0.16;
        projectiles.push({
          x: player.x, y: player.y, originX: player.x, originY: player.y,
          dx: Math.cos(direction), dy: Math.sin(direction),
          remaining: steveAttack.range, travelled: 0,
          attack: steveAttack, character: 'steve', ultimate: true
        });
      }
    }
    animateAttack(player, dx, dy, true);
    speakFighter(character, 'ultimate');
    ultimateCharge = 0;
    timeSinceDamage = 0;
  }

  function updateZones(delta) {
    for (let index = zones.length - 1; index >= 0; index--) {
      const zone = zones[index];
      zone.elapsed += delta;
      while (zone.ticks < 4 && zone.elapsed + 0.000001 >= (zone.ticks + 1) * 0.6) {
        zone.ticks++;
        for (const robot of targets()) {
          if (robot.health <= 0) continue;
          if (Math.hypot(robot.x - zone.x, robot.y - zone.y) <= 70 + 20) {
            damageTarget(robot, Math.round(120 * damageMultiplier));
            if (!robot.health) {
              robot.respawn = 3;
              if (ballMode) dropBall(robot);
            }
          }
        }
      }
      if (zone.ticks === 4) zones.splice(index, 1);
    }
  }

  function updateReload(delta) {
    if (ammo === 3) {
      reloadProgress = 0;
      return;
    }
    reloadProgress += delta;
    while (reloadProgress >= reloadSeconds && ammo < 3) {
      reloadProgress -= reloadSeconds;
      ammo++;
    }
    if (ammo === 3) reloadProgress = 0;
  }

  function updateHealing(delta) {
    const previousTime = timeSinceDamage;
    timeSinceDamage += delta;
    const healingTime = Math.max(0, timeSinceDamage - healingDelay) -
      Math.max(0, previousTime - healingDelay);
    const previousHealth = health;
    health = Math.min(maxPlayerHealth, health + healingPerSecond * healingTime);
    if (matchMode || ballMode) stats.healing += health - previousHealth;
  }

  function updateRobots(delta) {
    for (const robot of robots) {
      if (robot.health <= 0) {
        robot.respawn -= delta;
        if (robot.respawn <= 0) {
          robot.health = maxRobotHealth;
          robot.fireTimer = 2;
        }
        continue;
      }
      if (!robot.shooter) continue;
      robot.fireTimer -= delta;
      if (robot.fireTimer > 0) continue;
      const dx = player.x - robot.x;
      const dy = player.y - robot.y;
      const length = Math.hypot(dx, dy);
      if (length > 0) {
        enemyProjectiles.push({ x: robot.x, y: robot.y, dx: dx / length, dy: dy / length, remaining: 650 });
      }
      robot.fireTimer = 2;
    }
  }

  function fireBallBot(bot, target) {
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const length = Math.hypot(dx, dy);
    if (!length) return;
    const attack = bot.character === 'null' ? nullAttack : steveAttack;
    animateAttack(bot, dx, dy);
    projectiles.push({
      x: bot.x, y: bot.y, originX: bot.x, originY: bot.y,
      dx: dx / length, dy: dy / length, remaining: attack.range,
      travelled: 0, attack, character: bot.character, owner: bot
    });
  }

  function updateProjectiles(delta) {
    for (let index = projectiles.length - 1; index >= 0; index--) {
      const shot = projectiles[index];
      let distance = Math.min(shot.attack.speed * delta, shot.remaining);
      let blocked = false;
      while (distance > 0) {
        const step = Math.min(distance, 4);
        shot.travelled += step;
        const sway = shot.character === 'null'
          ? Math.sin(shot.travelled * Math.PI * 2 / 80) * 12 * Math.min(1, shot.travelled / 20)
          : 0;
        shot.x = shot.originX + shot.dx * shot.travelled - shot.dy * sway;
        shot.y = shot.originY + shot.dy * shot.travelled + shot.dx * sway;
        shot.remaining -= step;
        distance -= step;
        blocked = shot.x < 0 || shot.y < 0 || shot.x > canvas.width || shot.y > canvas.height ||
          hitsObstacle(shot.x, shot.y, shot.attack.radius);
        if (!blocked) {
          const candidates = shot.owner
            ? ballTeams.bots.filter(bot => bot.team !== shot.owner.team)
            : targets();
          const robot = candidates.find(item => item.health > 0 &&
            Math.hypot(shot.x - item.x, shot.y - item.y) <= (ballMode ? item.radius : 20) + shot.attack.radius);
          const baseDamage = shot.ultimate ? 160 : shot.character === 'null' ? 200 : 250;
          const damage = Math.round(baseDamage * (shot.owner ? 1 : damageMultiplier));
          if (robot && shot.owner) {
            standings.hit(shot.owner, robot, damage, robot.health);
            robot.health = Math.max(0, robot.health - damage);
            robot.timeSinceDamage = 0;
          } else if (robot) {
            damageTarget(robot, damage);
            if (!shot.ultimate) {
              const required = shot.character === 'null' ? 5 : 6;
              ultimateCharge = Math.min(required, ultimateCharge + 1);
            }
          }
          if (robot) {
            if (!robot.health && !matchMode) {
              robot.respawn = 3;
              if (ballMode) dropBall(robot);
            }
            blocked = true;
          } else if (shot.owner?.team === 1 && health > 0 &&
            Math.hypot(shot.x - player.x, shot.y - player.y) <= player.radius + shot.attack.radius) {
            damagePlayer(damage, shot.owner);
            blocked = true;
          }
        }
        if (blocked) break;
      }
      if (blocked || shot.remaining <= 0) projectiles.splice(index, 1);
    }
  }

  function drawProjectiles() {
    for (const shot of projectiles) {
      if (shot.character === 'null') {
        context.beginPath();
        context.strokeStyle = '#ff454580';
        context.lineWidth = 5;
        context.moveTo(shot.x - shot.dx * 14, shot.y - shot.dy * 14);
        context.lineTo(shot.x, shot.y);
        context.stroke();
        context.beginPath();
        context.fillStyle = '#ff3030';
        context.arc(shot.x, shot.y, shot.attack.radius, 0, Math.PI * 2);
        context.fill();
        continue;
      }
      context.beginPath();
      context.fillStyle = '#42bfff';
      context.arc(shot.x, shot.y, steveAttack.radius, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.fillStyle = '#d5f7ff';
      context.arc(shot.x - 2, shot.y - 2, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawZones() {
    for (const zone of zones) {
      context.beginPath();
      context.fillStyle = '#ff292936';
      context.strokeStyle = '#ff4545';
      context.lineWidth = 3;
      context.arc(zone.x, zone.y, 70, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.fillStyle = '#ff6565';
      for (let index = 0; index < 12; index++) {
        const angle = index * Math.PI / 6 + zone.elapsed;
        const x = zone.x + Math.cos(angle) * 65;
        const y = zone.y + Math.sin(angle) * 65;
        context.fillRect(x - 2, y - 2, 5, 5);
      }
    }
    context.fillStyle = '#fff';
    context.font = 'bold 16px system-ui';
    context.textAlign = 'left';
    const name = character === 'null' ? 'Null' : 'Steve';
    const required = character === 'null' ? 5 : 6;
    context.fillText('Ulti ' + name + ': ' + ultimateCharge + '/' + required + ' · Q', 16, canvas.height - 16);
  }

  function updateEnemyProjectiles(delta) {
    for (let index = enemyProjectiles.length - 1; index >= 0; index--) {
      const shot = enemyProjectiles[index];
      let distance = Math.min(220 * delta, shot.remaining);
      let hit = false;
      while (distance > 0) {
        const step = Math.min(distance, 4);
        shot.x += shot.dx * step;
        shot.y += shot.dy * step;
        shot.remaining -= step;
        distance -= step;
        hit = hitsObstacle(shot.x, shot.y, 6) ||
          shot.x < 0 || shot.y < 0 || shot.x > canvas.width || shot.y > canvas.height;
        if (hit) break;
        if (Math.hypot(shot.x - player.x, shot.y - player.y) <= player.radius + 6) {
          health = Math.max(0, health - 150);
          timeSinceDamage = 0;
          hit = true;
          break;
        }
      }
      if (hit || shot.remaining <= 0) enemyProjectiles.splice(index, 1);
    }
    if (health === 0) {
      health = maxPlayerHealth;
      timeSinceDamage = 0;
      ammo = 3;
      reloadProgress = 0;
      player.x = 480;
      player.y = 270;
      enemyProjectiles.length = 0;
    }
  }

  function drawHealth(x, y, current, maximum, width) {
    context.fillStyle = '#131a28';
    context.fillRect(x - width / 2 - 2, y - 2, width + 4, 10);
    context.fillStyle = '#e65353';
    context.fillRect(x - width / 2, y, width, 6);
    context.fillStyle = '#5de478';
    context.fillRect(x - width / 2, y, width * current / maximum, 6);
    context.font = 'bold 12px system-ui';
    context.textAlign = 'center';
    context.lineWidth = 3;
    context.strokeStyle = '#131a28';
    context.strokeText(String(Math.ceil(current)), x, y - 4);
    context.fillStyle = 'white';
    context.fillText(String(Math.ceil(current)), x, y - 4);
  }

  function drawFighterName(name, x, y, color) {
    context.save();
    context.font = 'bold 12px system-ui';
    context.textAlign = 'center';
    context.lineWidth = 3;
    context.strokeStyle = '#131a28';
    context.fillStyle = color;
    context.strokeText(name, x, y, 110);
    context.fillText(name, x, y, 110);
    context.restore();
  }

  function drawRobots() {
    for (const robot of robots) {
      if (robot.health <= 0) continue;
      const { x, y } = robot;
      context.fillStyle = '#171d2d';
      context.fillRect(x - 16, y + 8, 12, 14);
      context.fillRect(x + 4, y + 8, 12, 14);
      context.fillStyle = '#657389';
      context.fillRect(x - 12, y - 5, 24, 22);
      context.fillRect(x - 21, y, 8, 14);
      context.fillRect(x + 13, y, 8, 14);
      context.fillStyle = '#171d2d';
      context.fillRect(x - 20, y - 25, 40, 23);
      context.fillStyle = '#8d9cb2';
      context.fillRect(x - 18, y - 23, 36, 4);
      context.fillStyle = '#ff5757';
      context.fillRect(x - 12, y - 15, 8, 4);
      context.fillRect(x + 4, y - 15, 8, 4);
      drawHealth(x, y - 39, robot.health, maxRobotHealth, 52);
    }
  }

  function drawPlayerStatus() {
    const statusY = Math.max(34, player.y - 54);
    drawHealth(player.x, statusY, health, maxPlayerHealth, 64);
    if (matchMode || ballMode) drawFighterName(playerNickname, player.x, statusY - 19, '#55ef72');
    for (let index = 0; index < 3; index++) {
      const x = player.x - 19 + index * 14;
      const y = statusY + 10;
      const fraction = index < ammo ? 1 : index === ammo ? reloadProgress / reloadSeconds : 0;
      context.fillStyle = '#182031';
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + 12, y);
      context.lineTo(x + 10, y + 9);
      context.lineTo(x + 2, y + 9);
      context.closePath();
      context.fill();
      context.save();
      context.clip();
      context.fillStyle = '#ffce55';
      context.fillRect(x + 1, y + 8 - 7 * fraction, 10, 7 * fraction);
      context.restore();
    }
  }

  function drawEnemyProjectiles() {
    for (const shot of enemyProjectiles) {
      context.beginPath();
      context.fillStyle = '#ff4545';
      context.arc(shot.x, shot.y, 6, 0, Math.PI * 2);
      context.fill();
    }
  }

  function tick(timestamp) {
    if (!active) return;
    const delta = lastTime ? Math.min((timestamp - lastTime) / 1000, 0.05) : 0;
    lastTime = timestamp;
    if (kickoffCountdown > 0) {
      kickoffCountdown = Math.max(0, kickoffCountdown - delta);
      if (kickoffCountdown > 0) {
        drawTeamPreview(timestamp);
        frame = requestAnimationFrame(tick);
        return;
      }
    }
    if (matchMode) {
      if (knockout.isPlaying()) {
        if (health > 0) {
          movePlayer(delta);
          updateReload(delta);
          updateHealing(delta);
        }
        updateProjectiles(delta);
        updateZones(delta);
      }
      const newRound = knockout.update(delta, player, health, canMove, hitsObstacle, damagePlayer, standings.hit);
      if (knockout.isFinished()) {
        active = false;
        keys.clear();
        onFinished({ mode: 'Noqueo', ...knockout.getResult(), ...stats, star: standings.playerIsStar(knockout.bots) });
        return;
      }
      if (newRound) {
        health = maxPlayerHealth;
        timeSinceDamage = 0;
        ammo = 3;
        reloadProgress = 0;
        projectiles.length = 0;
        zones.length = 0;
        keys.clear();
      }
    } else {
      if (ballMode && health <= 0) {
        playerRespawn -= delta;
        if (playerRespawn <= 0) {
          health = maxPlayerHealth;
          player.x = canvas.width / 4;
          player.y = canvas.height / 2;
          ammo = 3;
          reloadProgress = 0;
          timeSinceDamage = 0;
        }
      }
      if (health > 0) movePlayer(delta);
      if (ballMode) {
        ballTeams.update(delta, ball, health > 0 ? player : null, canMove, shootBall, hitsObstacle, fireBallBot, passBall);
        updateBall(delta);
        if (ballScore.includes(2)) {
          active = false;
          keys.clear();
          onFinished({ mode: 'Brawl Ball', victory: ballScore[0] === 2, score: [...ballScore], ...stats, star: standings.playerIsStar(ballTeams.bots) });
          return;
        }
      }
      if (health > 0) {
        updateReload(delta);
        updateHealing(delta);
      }
      if (!ballMode) updateRobots(delta);
      updateProjectiles(delta);
      updateZones(delta);
      if (!ballMode) updateEnemyProjectiles(delta);
    }
    if (ballMode) {
      drawBallField();
      for (const bot of ballTeams.bots) {
        if (bot.health <= 0) continue;
        context.beginPath();
        context.strokeStyle = bot.team === 0 ? '#3db4ff' : '#ff4444';
        context.lineWidth = 4;
        context.arc(bot.x, bot.y + 8, 21, 0, Math.PI * 2);
        context.stroke();
        drawPlayer(context, bot.character, bot.x, bot.y, timestamp, bot);
        const statusY = Math.max(34, bot.y - 48);
        drawHealth(bot.x, statusY, bot.health, 2500, 52);
        drawFighterName(bot.nickname, bot.x, statusY - 19, bot.team === 0 ? '#3db4ff' : '#ff6565');
        context.fillStyle = '#ffce55';
        for (let index = 0; index < bot.ammo; index++) {
          context.fillRect(bot.x - 12 + index * 9, statusY + 10, 7, 4);
        }
      }
    }
    else drawMap();
    if (matchMode) knockout.draw(context, drawPlayer, timestamp, drawFighterName);
    else if (!ballMode) drawRobots();
    if (health > 0) {
      drawAim();
      if (matchMode || ballMode) {
        context.beginPath();
        context.strokeStyle = '#55ef72';
        context.lineWidth = 4;
        context.arc(player.x, player.y + 8, 21, 0, Math.PI * 2);
        context.stroke();
      }
      drawPlayer(context, character, player.x, player.y, timestamp, player);
    }
    drawProjectiles();
    drawZones();
    drawEnemyProjectiles();
    drawImpacts(timestamp);
    if (health > 0) drawPlayerStatus();
    else if (ballMode) {
      context.fillStyle = 'white';
      context.font = 'bold 18px system-ui';
      context.textAlign = 'center';
      context.fillText('Reapareces en ' + Math.ceil(playerRespawn), canvas.width / 2, 48);
    }
    frame = requestAnimationFrame(tick);
  }

  window.addEventListener('keydown', event => {
    if (kickoffCountdown > 0) return;
    if (active && ballMode && event.code === 'KeyE' && !event.repeat && ball.holder === player) {
      event.preventDefault();
      passToAimedAlly();
    }
    if (active && event.code === 'KeyQ' && !event.repeat) {
      event.preventDefault();
      useUltimate();
    }
    if (active && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) {
      event.preventDefault();
      if (!event.repeat) keys.add(event.code);
    }
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => {
    keys.clear();
    lastTime = 0;
  });
  function updatePointer(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - bounds.left) * canvas.width / bounds.width;
    pointer.y = (event.clientY - bounds.top) * canvas.height / bounds.height;
  }
  canvas.addEventListener('pointermove', updatePointer);
  canvas.addEventListener('pointerdown', event => {
    updatePointer(event);
    if (active && kickoffCountdown === 0 && event.button === 0 && health > 0 && (!matchMode || knockout.isPlaying())) {
      if (ballMode && ballScore.includes(2)) return;
      if (ballMode && ball.holder === player) shootBall(pointer.x, pointer.y);
      else fireAttack();
    }
    if (event.button === 2) {
      event.preventDefault();
    }
  });
  canvas.addEventListener('contextmenu', event => {
    event.preventDefault();
  });
  canvas.addEventListener('pointerleave', () => keys.clear());

  return {
    start(selectedCharacter, mapTheme, mode = 'training', nickname = '', level = 1, shield = false) {
      if (active) return;
      const fighter = fighterStats(level);
      maxPlayerHealth = fighter.maxHealth + (shield && level >= 8 ? 300 : 0);
      damageMultiplier = fighter.damageMultiplier;
      character = selectedCharacter;
      theme = mapTheme;
      matchMode = mode === 'knockout';
      stats = { damageDealt: 0, damageReceived: 0, healing: 0, deaths: 0, kills: 0 };
      standings = createMatchStandings(player);
      playerRespawn = 0;
      ballMode = mode === 'ball';
      playerNickname = nickname || 'Tú';
      kickoffCountdown = ballMode || matchMode ? 3 : 0;
      obstacles = matchMode ? knockout.obstacles : ballMode ? ballObstacles : practiceObstacles;
      player.x = ballMode ? canvas.width / 4 : 480;
      player.y = 270;
      pointer.x = 600;
      pointer.y = 270;
      lastTime = 0;
      lastShot = -Infinity;
      player.attackPose = null;
      impacts.length = 0;
      projectiles.length = 0;
      zones.length = 0;
      ultimateCharge = 0;
      enemyProjectiles.length = 0;
      health = maxPlayerHealth;
      timeSinceDamage = 0;
      ammo = 3;
      reloadProgress = 0;
      resetRobots();
      if (matchMode) knockout.start(player);
      if (ballMode) {
        ballScore.fill(0);
        resetBall();
      }
      active = true;
      frame = requestAnimationFrame(tick);
    },
    stop() {
      active = false;
      kickoffCountdown = 0;
      cancelAnimationFrame(frame);
      keys.clear();
      projectiles.length = 0;
      zones.length = 0;
      enemyProjectiles.length = 0;
    }
  };
}
